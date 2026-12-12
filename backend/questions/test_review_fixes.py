"""Regression tests for the code-review fixes and the question/answer edit features."""
from unittest import mock

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from rest_framework.test import APITestCase

from accounts.models import EmailVerificationToken, ScholarProfile, UserProfile
from fatwas.models import AnswerRevision, Bookmark, Publication
from questions.models import Question


User = get_user_model()


class RegistrationFixTests(APITestCase):
    def setUp(self):
        cache.clear()

    def test_registration_requires_an_email(self):
        response = self.client.post('/api/v1/auth/register/', {
            'username': 'no-email', 'password': 'A-very-safe-pass-123',
        }, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('email', response.json())
        self.assertFalse(User.objects.filter(username='no-email').exists())

    def test_mail_failure_keeps_the_new_account(self):
        with mock.patch('api.views.send_mail', side_effect=OSError('smtp down')):
            response = self.client.post('/api/v1/auth/register/', {
                'username': 'mail-down', 'email': 'down@example.com', 'password': 'A-very-safe-pass-123',
            }, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertFalse(response.json()['verification_sent'])
        self.assertTrue(User.objects.filter(username='mail-down').exists())

    def test_verification_link_opens_the_site_and_post_verifies(self):
        response = self.client.post('/api/v1/auth/register/', {
            'username': 'linker', 'email': 'linker@example.com', 'password': 'A-very-safe-pass-123',
        }, format='json')
        self.assertEqual(response.status_code, 201)
        token = EmailVerificationToken.objects.get(user__username='linker').token
        self.assertIn(f'/bn/auth?verify_token={token}', mail.outbox[-1].body)
        self.assertNotIn('/api/v1/', mail.outbox[-1].body)

        verified = self.client.post(f'/api/v1/auth/verify-email/{token}/', {}, format='json')
        self.assertEqual(verified.status_code, 200)
        self.assertTrue(UserProfile.objects.get(user__username='linker').email_verified)

    def test_login_by_email_tries_every_account_on_that_address(self):
        User.objects.create_user(username='first', email='shared@example.com', password='First-pass-123!')
        User.objects.create_user(username='second', email='shared@example.com', password='Second-pass-123!')
        response = self.client.post('/api/v1/auth/login/', {
            'username': 'shared@example.com', 'password': 'Second-pass-123!',
        }, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['user']['username'], 'second')


class WorkflowFixTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.asker = User.objects.create_user(username='asker', password='SafePass123!', email='asker@example.com')
        UserProfile.objects.filter(user=self.asker).update(email_verified=True)
        self.scholar = User.objects.create_user(username='scholar', password='SafePass123!')
        self.reviewer = User.objects.create_user(username='reviewer', password='SafePass123!')
        for user in (self.scholar, self.reviewer):
            ScholarProfile.objects.create(user=user, verification_status='approved', public_bio='Verified scholar')
        self.moderator = User.objects.create_user(username='moderator', password='SafePass123!', is_staff=True)

    # Helpers -----------------------------------------------------------

    def _submit(self, is_public=True):
        self.client.force_authenticate(self.asker)
        created = self.client.post('/api/v1/me/questions/', {
            'title': 'Original title', 'body': 'Original private details.', 'language': 'en',
        }, format='json')
        question_id = created.json()['question']['id']
        payload = {'action': 'submit', 'is_public': is_public}
        if is_public:
            payload.update(public_title='Public title', public_body='Public wording.')
        response = self.client.post(f'/api/v1/me/questions/{question_id}/', payload, format='json')
        self.assertEqual(response.status_code, 200)
        return question_id

    def _assign(self, question_id):
        self.client.force_authenticate(self.moderator)
        response = self.client.post(f'/api/v1/moderation/questions/{question_id}/assign/', {
            'scholar_id': self.scholar.id, 'reviewer_id': self.reviewer.id,
        }, format='json')
        self.assertEqual(response.status_code, 200)

    def _answer(self, question_id, body, action='submit_for_review', **extra):
        self.client.force_authenticate(self.scholar)
        return self.client.post(f'/api/v1/scholar/questions/{question_id}/answer/', {
            'body': body, 'action': action, 'language': 'en', **extra,
        }, format='json')

    def _review(self, revision_id, action, feedback=''):
        self.client.force_authenticate(self.reviewer)
        with self.captureOnCommitCallbacks(execute=True):
            return self.client.post(f'/api/v1/reviews/{revision_id}/{action}/', {'feedback': feedback}, format='json')

    def _publish(self):
        question_id = self._submit()
        self._assign(question_id)
        answer = self._answer(question_id, 'First approved answer.')
        self.assertEqual(self._review(answer.json()['revision_id'], 'approve').status_code, 200)
        return question_id

    # Question editing --------------------------------------------------

    def test_owner_can_edit_a_submitted_question_but_not_its_consent(self):
        question_id = self._submit(is_public=False)
        self.client.force_authenticate(self.asker)
        response = self.client.patch(f'/api/v1/me/questions/{question_id}/', {
            'title': 'Edited title', 'body': 'Edited details.', 'is_public': True,
        }, format='json')
        self.assertEqual(response.status_code, 200)
        question = Question.objects.get(pk=question_id)
        self.assertEqual(question.original_title, 'Edited title')
        self.assertEqual(question.original_body, 'Edited details.')
        self.assertEqual(question.status, 'submitted')
        self.assertFalse(question.is_public)

    def test_question_cannot_be_edited_after_assignment(self):
        question_id = self._submit()
        self._assign(question_id)
        self.client.force_authenticate(self.asker)
        response = self.client.patch(f'/api/v1/me/questions/{question_id}/', {'title': 'Too late'}, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Question.objects.get(pk=question_id).original_title, 'Original title')

    # Withdrawn questions -----------------------------------------------

    def test_withdrawn_question_leaves_the_review_queue_and_detail(self):
        question_id = self._submit()
        self._assign(question_id)
        self._answer(question_id, 'An answer awaiting review.')
        self.client.force_authenticate(self.asker)
        self.client.post(f'/api/v1/me/questions/{question_id}/', {'action': 'withdraw'}, format='json')

        self.client.force_authenticate(self.reviewer)
        self.assertEqual(self.client.get('/api/v1/reviews/').json()['results'], [])
        self.assertEqual(self.client.get(f'/api/v1/me/questions/{question_id}/').status_code, 404)
        self.client.force_authenticate(self.asker)
        self.assertEqual(self.client.get(f'/api/v1/me/questions/{question_id}/').status_code, 200)

    # Answer drafts and feedback ----------------------------------------

    def test_reused_draft_picks_up_new_public_wording(self):
        question_id = self._submit()
        self._assign(question_id)
        self._answer(question_id, 'Draft body.', action='save')
        # The asker's public wording changes after the draft was written,
        # as happens when a question is rejected and submitted again.
        Question.objects.filter(pk=question_id).update(public_title='New public title', public_body='New wording.')
        answer = self._answer(question_id, 'Final body.')
        revision = AnswerRevision.objects.get(pk=answer.json()['revision_id'])
        self.assertEqual(revision.public_question_title, 'New public title')
        self.assertEqual(self._review(revision.id, 'approve').status_code, 200)

    def test_methodology_zero_is_rejected_cleanly(self):
        question_id = self._submit()
        self._assign(question_id)
        response = self._answer(question_id, 'Body.', action='save', methodology_id=0)
        self.assertEqual(response.status_code, 400)

    def test_assignments_include_saved_draft_and_reviewer_feedback(self):
        question_id = self._submit()
        self._assign(question_id)
        answer = self._answer(question_id, 'Needs more evidence.')
        self._review(answer.json()['revision_id'], 'request-changes', 'Please cite a hadith.')

        self.client.force_authenticate(self.scholar)
        item = self.client.get('/api/v1/scholar/assignments/').json()['results'][0]
        self.assertEqual(item['my_answer']['body'], 'Needs more evidence.')
        self.assertEqual(item['my_answer']['status'], 'changes_requested')
        self.assertEqual(item['review_feedback'][0]['feedback'], 'Please cite a hadith.')

    # Editing a published answer ----------------------------------------

    def test_published_answer_edit_goes_through_review(self):
        question_id = self._publish()
        publication = Publication.objects.get(answer__question_id=question_id)

        self.client.force_authenticate(self.scholar)
        listed = self.client.get('/api/v1/scholar/assignments/').json()['results']
        self.assertEqual(listed[0]['status'], 'answered')
        self.assertTrue(listed[0]['my_answer']['published'])

        edit = self._answer(question_id, 'Corrected answer.')
        self.assertEqual(edit.status_code, 201)
        # Until review, the asker and the public keep the approved text.
        self.assertEqual(Question.objects.get(pk=question_id).status, 'answered')
        public = self.client.get(f'/api/v1/fatwas/{publication.id}/').json()['fatwa']
        self.assertEqual(public['answer'], 'First approved answer.')

        self.assertEqual(self._review(edit.json()['revision_id'], 'approve').status_code, 200)
        public = self.client.get(f'/api/v1/fatwas/{publication.id}/').json()['fatwa']
        self.assertEqual(public['answer'], 'Corrected answer.')

    def test_rejected_edit_keeps_published_answer_and_assignment(self):
        question_id = self._publish()
        edit = self._answer(question_id, 'Worse answer.')
        self.assertEqual(self._review(edit.json()['revision_id'], 'reject', 'Keep the original.').status_code, 200)
        question = Question.objects.get(pk=question_id)
        self.assertEqual(question.status, 'answered')
        self.assertEqual(question.assigned_scholar_id, self.scholar.id)
        self.assertEqual(question.answer.approved_revision.body, 'First approved answer.')

    def test_edit_does_not_republish_a_withdrawn_fatwa(self):
        question_id = self._publish()
        Publication.objects.filter(answer__question_id=question_id).update(visibility='withdrawn')
        edit = self._answer(question_id, 'Corrected answer.')
        self._review(edit.json()['revision_id'], 'approve')
        self.assertEqual(Publication.objects.get(answer__question_id=question_id).visibility, 'withdrawn')

    # Moderation --------------------------------------------------------

    def test_suspending_a_scholar_returns_open_questions_to_moderation(self):
        question_id = self._submit()
        self._assign(question_id)
        self._answer(question_id, 'Awaiting review.')
        self.client.force_authenticate(self.moderator)
        response = self.client.patch(f'/api/v1/moderation/scholars/{self.scholar.id}/', {
            'action': 'suspend', 'note': 'Paused.',
        }, format='json')
        self.assertEqual(response.status_code, 200)
        question = Question.objects.get(pk=question_id)
        self.assertEqual(question.status, 'submitted')
        self.assertIsNone(question.assigned_scholar_id)
        self.assertFalse(AnswerRevision.objects.filter(answer__question=question, status='in_review').exists())

    def test_bookmark_on_withdrawn_fatwa_can_be_removed(self):
        question_id = self._publish()
        publication = Publication.objects.get(answer__question_id=question_id)
        Bookmark.objects.create(user=self.asker, publication=publication)
        Publication.objects.filter(pk=publication.pk).update(visibility='withdrawn')
        self.client.force_authenticate(self.asker)
        response = self.client.delete('/api/v1/me/bookmarks/', {'publication_id': publication.id}, format='json')
        self.assertEqual(response.status_code, 204)
        self.assertFalse(Bookmark.objects.filter(user=self.asker).exists())
