'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import {
  ApiFailure,
  Methodology,
  Question,
  ReviewFeedback,
  ReviewItem,
  User,
  getCurrentUser,
  getReviewQueue,
  getScholarAssignments,
  reviewRevision,
  saveAnswer,
} from '../lib/api';
import { useNoteDialog } from './dialog';

type Locale = 'bn' | 'en';

function messageFor(error: unknown) {
  const failure = error as ApiFailure;
  if (failure.fields) {
    const field = Object.values(failure.fields).find((value) => Array.isArray(value) && value.length);
    if (Array.isArray(field) && typeof field[0] === 'string') return field[0];
  }
  return failure.message || 'Something went wrong. Please try again.';
}

function statusText(status: string, locale: Locale) {
  const labels: Record<string, [string, string]> = {
    assigned: ['Assigned', 'নির্ধারিত'],
    in_progress: ['In progress', 'কাজ চলছে'],
    needs_clarification: ['Needs clarification', 'আরও ব্যাখ্যা প্রয়োজন'],
    answered: ['Published', 'প্রকাশিত'],
  };
  return labels[status]?.[locale === 'bn' ? 1 : 0] || status;
}

function decisionText(decision: ReviewFeedback['decision'], locale: Locale) {
  const labels: Record<ReviewFeedback['decision'], [string, string]> = {
    approved: ['Approved', 'অনুমোদিত'],
    changes_requested: ['Changes requested', 'সংশোধন চাওয়া হয়েছে'],
    rejected: ['Rejected', 'প্রত্যাখ্যাত'],
  };
  return labels[decision][locale === 'bn' ? 1 : 0];
}

function AnswerEditor({ question, locale, methodologies, onSaved }: { question: Question; locale: Locale; methodologies: Methodology[]; onSaved: () => void }) {
  const isBangla = locale === 'bn';
  const saved = question.my_answer;
  const published = question.status === 'answered';
  // Reopen with what the scholar last wrote: the saved draft, the revision the
  // reviewer sent back, or (when editing) the published answer.
  const [body, setBody] = useState(saved?.body || '');
  const [references, setReferences] = useState((saved?.references || []).join('\n'));
  const [methodology, setMethodology] = useState(saved?.methodology_id ? String(saved.methodology_id) : '');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const awaitingReview = saved?.status === 'in_review';
  const feedback = question.review_feedback || [];

  async function submit(event: FormEvent<HTMLFormElement>, action: 'save' | 'submit_for_review') {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await saveAnswer(question.id, {
        body,
        language: question.language,
        references: references.split('\n').map((item) => item.trim()).filter(Boolean),
        methodology_id: methodology ? Number(methodology) : null,
        action,
      });
      setNotice(action === 'save'
        ? (isBangla ? 'খসড়া সংরক্ষিত হয়েছে।' : 'Draft saved.')
        : published
          ? (isBangla ? 'সম্পাদিত উত্তর পর্যালোচনায় গেছে। অনুমোদনের আগ পর্যন্ত প্রকাশিত উত্তরটি অপরিবর্তিত থাকবে।' : 'Your edit was sent for review. The published answer stays as it is until it is approved.')
          : (isBangla ? 'উত্তর পর্যালোচনার জন্য জমা হয়েছে।' : 'Answer submitted for independent review.'));
      onSaved();
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  }

  return <form className="answer-editor" onSubmit={(event) => submit(event, 'save')}>
    {feedback.length ? <div className="clarification-thread"><p className="section-kicker">{isBangla ? 'পর্যালোচকের মতামত' : 'Reviewer feedback'}</p>{feedback.map((item) => <div key={`${item.revision_number}-${item.created_at}`}><p><strong>{isBangla ? `সংস্করণ ${item.revision_number}` : `Revision ${item.revision_number}`} · {decisionText(item.decision, locale)}</strong></p>{item.feedback ? <p style={{ whiteSpace: 'pre-wrap' }}>{item.feedback}</p> : null}<time>{new Date(item.created_at).toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-US')}</time></div>)}</div> : null}
    {awaitingReview ? <p className="form-success" role="status">{isBangla ? 'এই সংস্করণটি পর্যালোচনার অপেক্ষায় আছে। সিদ্ধান্তের পর আবার সম্পাদনা করতে পারবেন।' : 'This revision is waiting for review. You can edit again once the reviewer decides.'}</p> : null}
    {published && !awaitingReview ? <p className="muted-copy">{isBangla ? 'প্রকাশিত উত্তর সম্পাদনা করছেন। পরিবর্তনটি আবার পর্যালোচনা হবে; অনুমোদনের পরই প্রকাশিত উত্তর বদলাবে।' : 'You are editing a published answer. The change is reviewed again, and replaces the published text only once approved.'}</p> : null}
    <fieldset disabled={awaitingReview || busy} style={{ border: 0, padding: 0, margin: 0, display: 'contents' }}>
    <label><span>{isBangla ? 'আপনার উত্তর' : 'Your answer'}</span><textarea required rows={8} value={body} onChange={(event) => setBody(event.target.value)} placeholder={isBangla ? 'দলিল ও প্রাসঙ্গিক ব্যাখ্যাসহ উত্তর লিখুন…' : 'Write a careful answer with relevant reasoning and evidence…'} /></label>
    <div className="field-grid"><label><span>{isBangla ? 'পদ্ধতি' : 'Methodology'}</span><select value={methodology} onChange={(event) => setMethodology(event.target.value)}><option value="">{isBangla ? 'পদ্ধতি নির্বাচন করুন' : 'Select methodology'}</option>{methodologies.map((item) => <option key={item.id || item.slug} value={item.id}>{isBangla ? item.name_bn : item.name_en}</option>)}</select></label><label><span>{isBangla ? 'ভাষা' : 'Language'}</span><input readOnly value={question.language === 'bn' ? 'বাংলা' : 'English'} /></label></div>
    <label><span>{isBangla ? 'তথ্যসূত্র' : 'References'} <small>({isBangla ? 'প্রতি লাইনে একটি' : 'one per line'})</small></span><textarea rows={3} value={references} onChange={(event) => setReferences(event.target.value)} placeholder="Qur'an 2:286\nSahih al-Bukhari 1" /></label>
    </fieldset>
    {error ? <p className="form-error" role="alert">{error}</p> : null}{notice ? <p className="form-success" role="status">{notice}</p> : null}
    {awaitingReview ? null : <div className="answer-actions"><button className="button button-ghost" disabled={busy} type="submit">{busy ? (isBangla ? 'সংরক্ষণ…' : 'Saving…') : (isBangla ? 'খসড়া সংরক্ষণ' : 'Save draft')}</button><button className="button" disabled={busy} type="button" onClick={(event) => submit(event as unknown as FormEvent<HTMLFormElement>, 'submit_for_review')}>{published ? (isBangla ? 'সম্পাদনা পর্যালোচনায় পাঠান' : 'Submit edit for review') : (isBangla ? 'পর্যালোচনায় পাঠান' : 'Submit for review')}</button></div>}
  </form>;
}

function AssignmentCard({ question, locale, methodologies, onSaved }: { question: Question; locale: Locale; methodologies: Methodology[]; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const isBangla = locale === 'bn';
  const published = question.status === 'answered';
  return <article className="scholar-assignment"><button className="assignment-trigger" type="button" onClick={() => setOpen((value) => !value)}><div><span className="question-number">#{String(question.id).padStart(3, '0')} · {statusText(question.status, locale)}</span><h3>{question.original_title}</h3><p>{question.original_body}</p></div><span className="assignment-chevron">{open ? '−' : published ? (isBangla ? 'সম্পাদনা' : 'Edit') : '+'}</span></button>{open ? <div className="assignment-workspace"><div className="original-question"><p className="section-kicker">{isBangla ? 'প্রশ্ন' : 'Question'}</p><p>{question.original_body}</p>{question.is_public ? <span className="public-badge">{isBangla ? 'প্রকাশের অনুমতি আছে' : 'Public consent given'}</span> : <span className="private-badge">{isBangla ? 'ব্যক্তিগত' : 'Private'}</span>}</div><AnswerEditor question={question} locale={locale} methodologies={methodologies} onSaved={onSaved} /></div> : null}</article>;
}

export function ScholarPanel({ locale, methodologies }: { locale: Locale; methodologies: Methodology[] }) {
  const isBangla = locale === 'bn';
  const [user, setUser] = useState<User | null>(null);
  const [assignments, setAssignments] = useState<Question[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [tab, setTab] = useState<'assignments' | 'published' | 'reviews'>('assignments');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialog, askForNote] = useNoteDialog();

  async function loadQueues() {
    const profile = await getCurrentUser();
    setUser(profile);
    if (!profile.scholar) return;
    const [assignmentData, reviewData] = await Promise.all([getScholarAssignments(), getReviewQueue()]);
    setAssignments(assignmentData.results);
    setReviews(reviewData.results);
  }

  useEffect(() => {
    loadQueues().catch((caught) => setError(messageFor(caught))).finally(() => setLoading(false));
  }, []);

  // Reload after a save so each card shows the saved revision and its state.
  function refreshQueues() {
    loadQueues().catch((caught) => setError(messageFor(caught)));
  }

  const openAssignments = assignments.filter((item) => item.status !== 'answered');
  const publishedAnswers = assignments.filter((item) => item.status === 'answered');

  async function decide(revisionId: number, action: 'approve' | 'request-changes' | 'reject') {
    const feedback = action === 'approve' ? '' : await askForNote({
      title: action === 'reject' ? (isBangla ? 'উত্তর প্রত্যাখ্যান' : 'Reject this answer') : (isBangla ? 'সংশোধনের অনুরোধ' : 'Request changes'),
      description: action === 'reject'
        ? (isBangla ? 'প্রশ্নটি মডারেশনে ফিরে যাবে এবং নতুন করে নির্ধারণ করা হবে।' : 'The question returns to moderation to be reassigned.')
        : (isBangla ? 'উত্তরদাতা আলেম আপনার ফিডব্যাক দেখে নতুন সংস্করণ জমা দেবেন।' : 'The answering scholar will see your feedback and submit a new revision.'),
      label: isBangla ? 'আলেমের জন্য ফিডব্যাক' : 'Feedback for the scholar',
      confirmLabel: action === 'reject' ? (isBangla ? 'প্রত্যাখ্যান' : 'Reject answer') : (isBangla ? 'অনুরোধ পাঠান' : 'Send request'),
      cancelLabel: isBangla ? 'বাতিল' : 'Cancel',
      danger: action === 'reject',
    }) || '';
    if (action !== 'approve' && !feedback.trim()) return;
    try {
      await reviewRevision(revisionId, action, feedback);
      setReviews((items) => items.filter((item) => item.id !== revisionId));
    } catch (caught) {
      setError(messageFor(caught));
    }
  }

  if (loading) return <div className="loading-card">{isBangla ? 'স্কলার ওয়ার্কস্পেস লোড হচ্ছে…' : 'Loading your scholar workspace…'}</div>;
  if (error) return <div className="empty-state"><p>{error}</p><button className="button" type="button" onClick={() => { setError(''); setLoading(true); loadQueues().catch((caught) => setError(messageFor(caught))).finally(() => setLoading(false)); }}>{isBangla ? 'আবার চেষ্টা করুন' : 'Try again'}</button></div>;
  if (!user?.scholar) return <div className="scholar-gate"><span className="auth-required-mark">✦</span><p className="section-kicker">{isBangla ? 'অনুমোদিত স্কলারদের জন্য' : 'For approved scholars'}</p><h1>{isBangla ? 'আপনার স্কলার প্যানেল এখনও সক্রিয় নয়' : 'Your scholar panel is not active yet'}</h1><p>{isBangla ? 'স্কলার প্রোফাইল তৈরি করে যাচাইয়ের জন্য জমা দিন। অ্যাডমিন অনুমোদন করলে এখানে নির্ধারিত প্রশ্ন ও পর্যালোচনা দেখতে পাবেন।' : 'Create a scholar profile and submit it for verification. Once an administrator approves it, assigned questions and independent reviews will appear here.'}</p><div className="gate-actions"><Link className="button" href={`/${locale}/scholar/apply`}>{isBangla ? 'স্কলার প্রোফাইল তৈরি করুন' : 'Create scholar profile'}</Link><Link className="button button-ghost" href={`/${locale}/account`}>{isBangla ? 'অ্যাকাউন্টে ফিরুন' : 'Back to account'}</Link></div></div>;

  return <div className="scholar-page">{dialog}<div className="scholar-heading"><div><Link className="back-link" href={`/${locale}/account`}>← {isBangla ? 'অ্যাকাউন্টে ফিরুন' : 'Back to account'}</Link><p className="section-kicker">{isBangla ? 'স্কলার ওয়ার্কস্পেস' : 'Scholar workspace'}</p><h1>{isBangla ? 'জ্ঞানকে যত্নের সঙ্গে উত্তর দিন।' : 'Answer with knowledge and care.'}</h1><p>{isBangla ? 'নির্ধারিত প্রশ্নের উত্তর লিখুন এবং স্বাধীন পর্যালোচনার জন্য পাঠান।' : 'Respond to assigned questions and send each answer through independent review.'}</p></div></div><div className="scholar-stats"><div><strong>{openAssignments.length}</strong><span>{isBangla ? 'নির্ধারিত প্রশ্ন' : 'Assigned questions'}</span></div><div><strong>{assignments.filter((item) => item.status === 'needs_clarification').length}</strong><span>{isBangla ? 'ব্যাখ্যা প্রয়োজন' : 'Need clarification'}</span></div><div><strong>{reviews.length}</strong><span>{isBangla ? 'পর্যালোচনা অপেক্ষমাণ' : 'Reviews waiting'}</span></div></div><div className="scholar-tabs"><button className={tab === 'assignments' ? 'scholar-tab active' : 'scholar-tab'} type="button" onClick={() => setTab('assignments')}>{isBangla ? 'আমার নির্ধারিত প্রশ্ন' : 'My assignments'} <span>{openAssignments.length}</span></button><button className={tab === 'published' ? 'scholar-tab active' : 'scholar-tab'} type="button" onClick={() => setTab('published')}>{isBangla ? 'প্রকাশিত উত্তর' : 'Published answers'} <span>{publishedAnswers.length}</span></button><button className={tab === 'reviews' ? 'scholar-tab active' : 'scholar-tab'} type="button" onClick={() => setTab('reviews')}>{isBangla ? 'স্বাধীন পর্যালোচনা' : 'Review queue'} <span>{reviews.length}</span></button></div>{tab === 'assignments' ? <section className="scholar-queue">{openAssignments.length ? openAssignments.map((question) => <AssignmentCard key={question.id} question={question} locale={locale} methodologies={methodologies} onSaved={refreshQueues} />) : <div className="empty-state">{isBangla ? 'এখনও কোনো প্রশ্ন নির্ধারিত হয়নি।' : 'No questions have been assigned to you yet.'}</div>}</section> : tab === 'published' ? <section className="scholar-queue">{publishedAnswers.length ? publishedAnswers.map((question) => <AssignmentCard key={question.id} question={question} locale={locale} methodologies={methodologies} onSaved={refreshQueues} />) : <div className="empty-state">{isBangla ? 'এখনও আপনার কোনো উত্তর প্রকাশিত হয়নি।' : 'None of your answers have been published yet.'}</div>}</section> : <section className="scholar-queue">{reviews.length ? reviews.map((item) => <article className="review-card" key={item.id}><div className="review-meta"><span className="question-number">REVISION {item.revision_number} · QUESTION #{item.question.id}</span><time>{new Date(item.submitted_at).toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-US')}</time></div><h3>{item.question.original_title}</h3><div className="review-question"><p className="section-kicker">{isBangla ? 'প্রশ্ন' : 'Question'}</p><p>{item.question.original_body}</p></div><div className="review-answer"><p className="section-kicker">{isBangla ? 'উত্তর' : 'Answer'}</p><p>{item.body}</p></div><div className="review-actions"><button className="button button-ghost" type="button" onClick={() => decide(item.id, 'request-changes')}>{isBangla ? 'সংশোধন চান' : 'Request changes'}</button><button className="button button-danger" type="button" onClick={() => decide(item.id, 'reject')}>{isBangla ? 'প্রত্যাখ্যান' : 'Reject'}</button><button className="button" type="button" onClick={() => decide(item.id, 'approve')}>{isBangla ? 'অনুমোদন ও প্রকাশ' : 'Approve & release'}</button></div></article>) : <div className="empty-state">{isBangla ? 'এখনও কোনো উত্তর পর্যালোচনার জন্য অপেক্ষমাণ নয়।' : 'No answers are waiting for review.'}</div>}</section>}</div>;
}
