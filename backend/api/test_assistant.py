import json
from types import SimpleNamespace
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from fatwas.models import Answer, AnswerRevision, Publication
from questions.models import Question

from . import assistant

User = get_user_model()


def make_fatwa(author, owner, title, body, answer, visibility='public', status='approved'):
    question = Question.objects.create(
        owner=owner, original_title=title, original_body=body, public_title=title,
        public_body=body, language='en', is_public=True, status='answered',
    )
    answer_obj = Answer.objects.create(question=question, author=author)
    revision = AnswerRevision.objects.create(
        answer=answer_obj, revision_number=1, language='en', body=answer,
        status=status, created_by=author,
    )
    return Publication.objects.create(
        answer=answer_obj, approved_revision=revision, slug=f'fatwa-{question.pk}',
        visibility=visibility, published_at=timezone.now(),
    )


class FakeStream:
    def __init__(self, chunks, stop_reason='end_turn'):
        self.text_stream = iter(chunks)
        self.stop_reason = stop_reason

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def get_final_message(self):
        return SimpleNamespace(stop_reason=self.stop_reason)


def events(response):
    body = b''.join(response.streaming_content).decode()
    return [json.loads(line[len('data: '):]) for line in body.split('\n\n') if line.startswith('data: ')]


class FindFatwasTests(APITestCase):
    def setUp(self):
        self.scholar = User.objects.create_user('scholar', password='x')
        self.asker = User.objects.create_user('asker', password='x')
        self.zakat = make_fatwa(self.scholar, self.asker, 'Zakat on gold jewellery',
                                'Do I pay zakat on gold I wear?', 'Zakat is due on gold above the nisab.')
        self.fasting = make_fatwa(self.scholar, self.asker, 'Fasting while travelling',
                                  'Can a traveller skip the fast?', 'A traveller may postpone fasting; gold is unrelated.')
        make_fatwa(self.scholar, self.asker, 'Zakat on savings', 'Hidden', 'Hidden', visibility='withdrawn')

    def test_ranks_title_matches_first_and_skips_non_public(self):
        results = assistant.find_fatwas('What is the zakat on gold?')
        self.assertEqual(results[0], self.zakat)
        self.assertIn(self.fasting, results)
        self.assertEqual(len(results), 2)

    def test_stopwords_only_returns_nothing(self):
        self.assertEqual(assistant.find_fatwas('what is the'), [])


@override_settings(ASSISTANT_ENABLED=True)
class AssistantChatTests(APITestCase):
    url = '/api/v1/assistant/chat/'

    def setUp(self):
        cache.clear()
        scholar = User.objects.create_user('scholar', password='x')
        self.fatwa = make_fatwa(scholar, scholar, 'Zakat on gold jewellery',
                                'Do I pay zakat on gold I wear?', 'Zakat is due on gold above the nisab.')

    def post(self, messages):
        return self.client.post(self.url, {'messages': messages}, format='json', HTTP_X_FORWARDED_PROTO='https')

    @mock.patch('api.assistant.anthropic.Anthropic')
    def test_bangla_question_finds_english_fatwa_through_keywords(self, client_class):
        client = client_class.return_value
        client.beta.messages.create.return_value = SimpleNamespace(
            stop_reason='end_turn',
            content=[SimpleNamespace(type='text', text='{"keywords": ["zakat", "gold", "যাকাত"]}')],
        )
        client.beta.messages.stream.return_value = FakeStream(['ok'])
        received = events(self.post([{'role': 'user', 'content': 'সোনার যাকাত কত?'}]))
        self.assertEqual(received[0]['sources'][0]['id'], self.fatwa.id)

    @mock.patch('api.assistant.anthropic.Anthropic')
    def test_keyword_failure_falls_back_to_raw_question(self, client_class):
        client = client_class.return_value
        client.beta.messages.create.side_effect = RuntimeError('boom')
        client.beta.messages.stream.return_value = FakeStream(['ok'])
        received = events(self.post([{'role': 'user', 'content': 'zakat on gold'}]))
        self.assertEqual(received[0]['sources'][0]['id'], self.fatwa.id)
        self.assertEqual(received[-1], {'type': 'done'})

    @mock.patch('api.assistant.anthropic.Anthropic')
    def test_streams_sources_then_answer(self, client_class):
        client_class.return_value.beta.messages.create.return_value = SimpleNamespace(stop_reason='end_turn', content=[SimpleNamespace(type='text', text='{"keywords": []}')])
        stream = client_class.return_value.beta.messages.stream
        stream.return_value = FakeStream(['Zakat ', 'is due.'])

        response = self.post([{'role': 'user', 'content': 'zakat on gold'}])

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Content-Type'], 'text/event-stream')
        received = events(response)
        self.assertEqual(received[0]['type'], 'sources')
        self.assertEqual(received[0]['sources'][0]['id'], self.fatwa.id)
        self.assertEqual(''.join(e['text'] for e in received if e['type'] == 'text'), 'Zakat is due.')
        self.assertEqual(received[-1], {'type': 'done'})

        sent = stream.call_args.kwargs['messages']
        self.assertIn(f'<fatwa id="{self.fatwa.id}"', sent[-1]['content'])
        self.assertIn('zakat on gold', sent[-1]['content'])

    @mock.patch('api.assistant.anthropic.Anthropic')
    def test_refusal_is_reported(self, client_class):
        client_class.return_value.beta.messages.create.return_value = SimpleNamespace(stop_reason='end_turn', content=[SimpleNamespace(type='text', text='{"keywords": []}')])
        client_class.return_value.beta.messages.stream.return_value = FakeStream([], stop_reason='refusal')
        received = events(self.post([{'role': 'user', 'content': 'zakat'}]))
        self.assertEqual(received[-1], {'type': 'error', 'code': 'refused'})

    def test_rejects_conversation_not_ending_with_user(self):
        response = self.post([
            {'role': 'user', 'content': 'hi'},
            {'role': 'assistant', 'content': 'hello'},
        ])
        self.assertEqual(response.status_code, 400)

    @override_settings(ASSISTANT_ENABLED=False)
    def test_disabled(self):
        self.assertEqual(self.post([{'role': 'user', 'content': 'hi'}]).status_code, 503)
