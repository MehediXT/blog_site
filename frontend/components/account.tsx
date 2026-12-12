'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import {
  ApiFailure,
  Category,
  Fatwa,
  Notification,
  Question,
  User,
  clearAuth,
  confirmPasswordReset,
  clarifyQuestion,
  createQuestion,
  getBookmarks,
  getCurrentUser,
  getMyQuestions,
  getNotifications,
  login,
  logout,
  register,
  requestPasswordReset,
  resendVerification,
  savedUser,
  submitQuestion,
  updateCurrentUser,
  updateQuestion,
  verifyEmail,
  withdrawQuestion,
} from '../lib/api';
import { CheckIcon, LockIcon, ShieldIcon, StarMark } from './icons';

type Locale = 'bn' | 'en';

function errorMessage(error: unknown) {
  const failure = error as ApiFailure;
  if (failure.fields) {
    const firstField = Object.values(failure.fields).find((value) => Array.isArray(value) && value.length);
    if (Array.isArray(firstField) && typeof firstField[0] === 'string') return firstField[0];
  }
  return failure.message || 'Something went wrong. Please try again.';
}

export function AuthNav({ locale }: { locale: Locale }) {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const cachedUser = savedUser();
    setUser(cachedUser);
    if (cachedUser) getCurrentUser().then(setUser).catch(() => undefined);
  }, []);

  const isBangla = locale === 'bn';
  if (!user) {
    return (
      <>
        <Link className="nav-signin" href={`/${locale}/auth`}>{isBangla ? 'লগইন' : 'Sign in'}</Link>
        <Link className="button button-small nav-auth" href={`/${locale}/ask`}>{isBangla ? 'প্রশ্ন করুন' : 'Ask a question'}</Link>
      </>
    );
  }
  const name = user.display_name || user.username;
  return (
    <>
      {user.scholar ? <Link className="nav-role" href={`/${locale}/scholar`}>{isBangla ? 'স্কলার প্যানেল' : 'Scholar panel'}</Link> : null}
      {user.moderator ? <Link className="nav-role" href={`/${locale}/moderation`}>{isBangla ? 'মডারেশন' : 'Moderation'}</Link> : null}
      <Link className="button button-small nav-auth" href={`/${locale}/ask`}>{isBangla ? 'প্রশ্ন করুন' : 'Ask'}</Link>
      <Link className="account-chip" href={`/${locale}/account`} aria-label={isBangla ? `অ্যাকাউন্ট: ${name}` : `Account: ${name}`}>
        <span className="avatar avatar-sm">{name.slice(0, 1).toUpperCase()}</span>
        <span className="account-chip-name">{name}</span>
      </Link>
    </>
  );
}

export function AuthPanel({ locale }: { locale: Locale }) {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [recoveryMode, setRecoveryMode] = useState<'request' | 'confirm' | null>(null);
  const [recoveryUid, setRecoveryUid] = useState('');
  const [recoveryToken, setRecoveryToken] = useState('');
  const [recoveryMessage, setRecoveryMessage] = useState('');

  const isBangla = locale === 'bn';

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const uid = params.get('reset_uid');
    const token = params.get('reset_token');
    if (uid && token) {
      setRecoveryUid(uid);
      setRecoveryToken(token);
      setRecoveryMode('confirm');
    }
    // Email verification links open this page; confirming takes a POST, so a
    // mail scanner that merely fetches the link cannot use the token up.
    const verifyToken = params.get('verify_token');
    if (verifyToken) {
      window.history.replaceState({}, '', `/${locale}/auth`);
      verifyEmail(verifyToken).then(() => {
        setRecoveryMessage(isBangla ? 'আপনার ইমেইল যাচাই হয়েছে। এখন লগইন করুন।' : 'Your email is verified. You can now sign in.');
        if (savedUser()) getCurrentUser().catch(() => undefined);
      }).catch((caught) => setError(errorMessage(caught)));
    }
  }, [isBangla, locale]);

  async function handleRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setRecoveryMessage('');
    try {
      if (recoveryMode === 'request') {
        await requestPasswordReset(email);
        setRecoveryMessage(isBangla ? 'অ্যাকাউন্ট থাকলে পাসওয়ার্ড পরিবর্তনের লিংক ইমেইলে পাঠানো হয়েছে।' : 'If this email has an account, a reset link has been sent.');
      } else {
        await confirmPasswordReset(recoveryUid, recoveryToken, password);
        clearAuth();
        setPassword('');
        setRecoveryMode(null);
        window.history.replaceState({}, '', `/${locale}/auth`);
        setRecoveryMessage(isBangla ? 'পাসওয়ার্ড পরিবর্তন হয়েছে। এখন লগইন করুন।' : 'Password changed. You can now sign in.');
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode === 'login') await login(username, password);
      else await register(username, email, password);
      router.push(`/${locale}/account`);
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  if (recoveryMode) return (
    <div className="auth-layout">
      <Link className="auth-home" href={`/${locale}`}>← {isBangla ? 'প্রচ্ছদে ফিরুন' : 'Back to home'}</Link>
      <section className="auth-card">
        <h1 className="auth-card-title">{recoveryMode === 'request' ? (isBangla ? 'পাসওয়ার্ড পরিবর্তন' : 'Reset your password') : (isBangla ? 'নতুন পাসওয়ার্ড দিন' : 'Choose a new password')}</h1>
        <form className="stack-form" onSubmit={handleRecovery}>
          {recoveryMode === 'request' ? <label><span>{isBangla ? 'অ্যাকাউন্টের ইমেইল' : 'Account email'}</span><input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" /></label> : <label><span>{isBangla ? 'নতুন পাসওয়ার্ড' : 'New password'}</span><input required minLength={8} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" /></label>}
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          {recoveryMessage ? <p className="form-success" role="status">{recoveryMessage}</p> : null}
          <button className="button button-wide" type="submit" disabled={busy}>{busy ? (isBangla ? 'অপেক্ষা করুন…' : 'Please wait…') : recoveryMode === 'request' ? (isBangla ? 'লিংক পাঠান' : 'Send reset link') : (isBangla ? 'পাসওয়ার্ড সংরক্ষণ' : 'Save new password')}</button>
        </form>
        <button className="text-button" type="button" onClick={() => { setRecoveryMode(null); setError(''); }}>{isBangla ? 'লগইনে ফিরুন' : 'Back to login'}</button>
      </section>
    </div>
  );

  return (
    <div className="auth-layout">
      <Link className="auth-home" href={`/${locale}`}>← {isBangla ? 'প্রচ্ছদে ফিরুন' : 'Back to home'}</Link>
      <section className="auth-intro">
        <Link className="auth-brand" href={`/${locale}`}><StarMark size={20} /><span>{isBangla ? 'ইউনিভার্স অব ইলম' : 'Universe of Ilm'}</span></Link>
        <span className="eyebrow">{isBangla ? 'আপনার জ্ঞানের যাত্রা' : 'Your space for reflection'}</span>
        <h1>{isBangla ? 'প্রশ্ন করুন। বুঝুন। এগিয়ে চলুন।' : 'Ask with confidence. Learn with care.'}</h1>
        <p>{isBangla ? 'আপনার প্রশ্ন নিরাপদে সংরক্ষণ করুন এবং যোগ্য আলেমদের পর্যালোচিত উত্তরের পথে এগিয়ে যান।' : 'Keep your questions safe, follow their progress, and receive thoughtful guidance from qualified scholars.'}</p>
        <div className="trust-list">
          <div><span className="trust-icon"><LockIcon size={15} /></span><span>{isBangla ? 'গোপনীয়তা আপনার নিয়ন্ত্রণে' : 'Privacy stays in your hands'}</span></div>
          <div><span className="trust-icon"><ShieldIcon size={15} /></span><span>{isBangla ? 'পর্যালোচিত ও দায়িত্বশীল উত্তর' : 'Reviewed, responsible answers'}</span></div>
          <div><span className="trust-icon"><CheckIcon size={15} /></span><span>{isBangla ? 'আপনার প্রশ্নের অগ্রগতি দেখুন' : 'Track every question you ask'}</span></div>
        </div>
      </section>

      <section className="auth-card">
        <div className="auth-tabs" role="tablist">
          <button role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'auth-tab active' : 'auth-tab'} type="button" onClick={() => { setMode('login'); setError(''); }}>
            {isBangla ? 'লগইন' : 'Log in'}
          </button>
          <button role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'auth-tab active' : 'auth-tab'} type="button" onClick={() => { setMode('register'); setError(''); }}>
            {isBangla ? 'নতুন অ্যাকাউন্ট' : 'Create account'}
          </button>
        </div>
        <div className="auth-card-copy">
          <p className="section-kicker">{mode === 'login' ? (isBangla ? 'ফিরে আসুন' : 'Welcome back') : (isBangla ? 'আজই শুরু করুন' : 'Join the community')}</p>
          <h2>{mode === 'login' ? (isBangla ? 'আপনার অ্যাকাউন্টে প্রবেশ করুন' : 'Sign in to your account') : (isBangla ? 'আপনার নিরাপদ জায়গা তৈরি করুন' : 'Create your private space')}</h2>
        </div>
        <form className="stack-form" onSubmit={handleSubmit}>
          <label>
            <span>{mode === 'login' ? (isBangla ? 'ইউজারনেম বা ইমেইল' : 'Username or email') : (isBangla ? 'ইউজারনেম' : 'Username')}</span>
            <input required value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" placeholder={mode === 'login' ? 'you@example.com' : 'yourname'} />
          </label>
          {mode === 'register' ? (
            <label>
              <span>{isBangla ? 'ইমেইল' : 'Email address'}</span>
              <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="you@example.com" />
            </label>
          ) : null}
          <label>
            <span>{isBangla ? 'পাসওয়ার্ড' : 'Password'}</span>
            <input required minLength={8} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder={isBangla ? 'কমপক্ষে ৮ অক্ষর' : 'At least 8 characters'} />
          </label>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          {recoveryMessage ? <p className="form-success" role="status">{recoveryMessage}</p> : null}
          <button className="button button-wide" disabled={busy} type="submit">
            {busy ? (isBangla ? 'অপেক্ষা করুন…' : 'Please wait…') : mode === 'login' ? (isBangla ? 'লগইন করুন' : 'Log in') : (isBangla ? 'অ্যাকাউন্ট তৈরি করুন' : 'Create my account')}
          </button>
        </form>
        {mode === 'login' ? <button className="text-button" type="button" onClick={() => { setRecoveryMode('request'); setError(''); setRecoveryMessage(''); }}>{isBangla ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot your password?'}</button> : null}
        <p className="form-note">{isBangla ? 'অ্যাকাউন্ট খুললে আপনি প্রশ্ন সংরক্ষণ এবং তার অগ্রগতি অনুসরণ করতে পারবেন।' : 'Your account lets you save questions and follow their progress.'}</p>
      </section>
    </div>
  );
}

function statusLabel(status: string, locale: Locale) {
  const labels: Record<string, [string, string]> = {
    draft: ['Draft', 'খসড়া'],
    submitted: ['Submitted', 'জমা হয়েছে'],
    assigned: ['Assigned', 'আলেমকে দেওয়া হয়েছে'],
    in_progress: ['In review', 'পর্যালোচনা চলছে'],
    needs_clarification: ['Needs clarification', 'আরও তথ্য প্রয়োজন'],
    answered: ['Answered', 'উত্তর প্রস্তুত'],
    rejected: ['Needs changes', 'সংশোধন প্রয়োজন'],
    withdrawn: ['Withdrawn', 'প্রত্যাহার করা হয়েছে'],
  };
  return labels[status]?.[locale === 'bn' ? 1 : 0] || status;
}

function QuestionItem({ question, locale, onUpdate }: { question: Question; locale: Locale; onUpdate: (question: Question) => void }) {
  const isBangla = locale === 'bn';
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [shareConsent, setShareConsent] = useState(question.is_public);
  const [publicTitle, setPublicTitle] = useState(question.public_title || '');
  const [publicBody, setPublicBody] = useState(question.public_body || '');
  const canSubmit = question.status === 'draft' || question.status === 'rejected';
  // Mirrors the backend: clarification only while a scholar is working on it.
  const canClarify = ['assigned', 'in_progress', 'needs_clarification'].includes(question.status);
  const canWithdraw = question.status !== 'answered' && question.status !== 'withdrawn';
  // Mirrors the backend: the wording is editable until a scholar is assigned.
  const canEdit = ['draft', 'submitted', 'rejected'].includes(question.status);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(question.original_title);
  const [editBody, setEditBody] = useState(question.original_body);
  const [editLanguage, setEditLanguage] = useState(question.language);

  function startEditing() {
    setEditTitle(question.original_title);
    setEditBody(question.original_body);
    setEditLanguage(question.language);
    setError('');
    setNotice('');
    setEditing(true);
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      onUpdate(await updateQuestion(question.id, { title: editTitle.trim(), body: editBody.trim(), language: editLanguage }));
      setEditing(false);
      setNotice(isBangla ? 'প্রশ্নটি হালনাগাদ হয়েছে।' : 'Your question was updated.');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  const editButton = canEdit ? <button className="text-button" type="button" onClick={startEditing} disabled={busy}>{isBangla ? 'সম্পাদনা' : 'Edit question'}</button> : null;

  async function submitDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      onUpdate(await submitQuestion(question.id, {
        is_public: shareConsent,
        public_title: shareConsent ? publicTitle.trim() : undefined,
        public_body: shareConsent ? publicBody.trim() : undefined,
      }));
      setNotice(isBangla ? 'প্রশ্নটি পর্যালোচনার জন্য জমা হয়েছে।' : 'Your question was submitted for review.');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function sendClarification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reply.trim()) return;
    setBusy(true);
    setError('');
    try {
      const updated = await clarifyQuestion(question.id, reply.trim());
      onUpdate(updated);
      setReply('');
      setNotice(isBangla ? 'আপনার উত্তর পাঠানো হয়েছে।' : 'Your clarification was sent.');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    const confirmed = window.confirm(isBangla ? 'আপনি কি প্রশ্নটি প্রত্যাহার করতে চান?' : 'Withdraw this question?');
    if (!confirmed) return;
    setBusy(true);
    setError('');
    try {
      onUpdate(await withdrawQuestion(question.id));
      setNotice(isBangla ? 'প্রশ্নটি প্রত্যাহার করা হয়েছে।' : 'The question was withdrawn.');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="question-item">
      <summary className="question-row">
        <div><span className="question-number">#{String(question.id).padStart(3, '0')}</span><h3>{question.original_title}</h3><p>{question.original_body}</p></div>
        <div className="question-row-meta"><span className={`status status-${question.status}`}>{statusLabel(question.status, locale)}</span><time>{new Date(question.created_at).toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</time><span className="question-expand" aria-hidden="true">+</span></div>
      </summary>
      <div className="question-detail-panel">
        <div className="question-detail-copy"><p className="section-kicker">{isBangla ? 'সম্পূর্ণ প্রশ্ন' : 'Full question'}</p><p>{question.original_body}</p><div className="question-flags"><span>{question.language === 'bn' ? 'বাংলা' : 'English'}</span><span>{question.is_public ? (isBangla ? 'বেনামে প্রকাশের অনুমতি' : 'Public consent given') : (isBangla ? 'ব্যক্তিগত' : 'Private')}</span></div></div>
        {question.approved_answer ? <div className="question-detail-copy"><p className="section-kicker">{isBangla ? 'পর্যালোচিত উত্তর' : 'Reviewed answer'}</p><p style={{ whiteSpace: 'pre-wrap' }}>{question.approved_answer.body}</p>{question.approved_answer.references.length ? <div><strong>{isBangla ? 'তথ্যসূত্র' : 'References'}</strong><ul>{question.approved_answer.references.map((reference, index) => <li key={`${index}-${reference}`}>{reference}</li>)}</ul></div> : null}</div> : null}
        {question.clarifications.length ? <div className="clarification-thread"><p className="section-kicker">{isBangla ? 'ব্যাখ্যা ও উত্তর' : 'Clarifications'}</p>{question.clarifications.map((item) => <div key={item.id}><p>{item.body}</p><time>{new Date(item.created_at).toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-US')}</time></div>)}</div> : null}
        {editing ? (
          <form className="clarification-form" onSubmit={saveEdit}>
            <p className="section-kicker">{isBangla ? 'প্রশ্ন সম্পাদনা' : 'Edit your question'}</p>
            <label><span>{isBangla ? 'শিরোনাম' : 'Question title'}</span><input required maxLength={240} value={editTitle} onChange={(event) => setEditTitle(event.target.value)} /></label>
            <label><span>{isBangla ? 'বিস্তারিত' : 'Details'}</span><textarea required rows={5} value={editBody} onChange={(event) => setEditBody(event.target.value)} /></label>
            <label><span>{isBangla ? 'ভাষা' : 'Answer language'}</span><select value={editLanguage} onChange={(event) => setEditLanguage(event.target.value)}><option value="bn">বাংলা</option><option value="en">English</option></select></label>
            <div><button className="button button-small" type="submit" disabled={busy || !editTitle.trim() || !editBody.trim()}>{busy ? (isBangla ? 'সংরক্ষণ…' : 'Saving…') : (isBangla ? 'পরিবর্তন সংরক্ষণ' : 'Save changes')}</button><button className="text-button" type="button" onClick={() => setEditing(false)} disabled={busy}>{isBangla ? 'বাতিল' : 'Cancel'}</button></div>
          </form>
        ) : canSubmit ? (
          <form className="clarification-form" onSubmit={submitDraft}>
            <p className="section-kicker">{question.status === 'draft' ? (isBangla ? 'খসড়া জমা দিন' : 'Submit this draft') : (isBangla ? 'আবার জমা দিন' : 'Submit again')}</p>
            <label className="checkbox-row"><input type="checkbox" checked={shareConsent} onChange={(event) => setShareConsent(event.target.checked)} /><span><strong>{isBangla ? 'পর্যালোচনার পর বেনামে প্রকাশ করা যেতে পারে' : 'Allow a redacted version to be published after review'}</strong><small>{isBangla ? 'আপনার পরিচয় কখনও প্রকাশ করা হবে না।' : 'Your identity is never published.'}</small></span></label>
            {shareConsent ? <div className="public-fields"><label><span>{isBangla ? 'প্রকাশ্য শিরোনাম' : 'Public title'}</span><input required maxLength={240} value={publicTitle} onChange={(event) => setPublicTitle(event.target.value)} /></label><label><span>{isBangla ? 'প্রকাশ্য প্রশ্ন' : 'Public wording'}</span><textarea required rows={3} value={publicBody} onChange={(event) => setPublicBody(event.target.value)} /></label></div> : null}
            <div><button className="button button-small" type="submit" disabled={busy}>{isBangla ? 'পর্যালোচনায় পাঠান' : 'Submit for review'}</button>{editButton}{canWithdraw ? <button className="text-button danger-link" type="button" onClick={withdraw} disabled={busy}>{isBangla ? 'প্রত্যাহার' : 'Withdraw'}</button> : null}</div>
          </form>
        ) : canClarify ? (
          <form className="clarification-form" onSubmit={sendClarification}><label><span>{question.status === 'needs_clarification' ? (isBangla ? 'আলেম আরও তথ্য চেয়েছেন — উত্তর দিন' : 'The scholar asked for more detail — reply here') : (isBangla ? 'আরও তথ্য যোগ করুন' : 'Add more context')}</span><textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={3} placeholder={isBangla ? 'প্রয়োজনীয় ব্যাখ্যা লিখুন…' : 'Write a clarification for the assigned team…'} /></label><div><button className="button button-small" type="submit" disabled={busy || !reply.trim()}>{isBangla ? 'পাঠান' : 'Send'}</button><button className="text-button danger-link" type="button" onClick={withdraw} disabled={busy}>{isBangla ? 'প্রত্যাহার' : 'Withdraw'}</button></div></form>
        ) : canWithdraw ? (
          <div className="clarification-form"><div><span className="muted-copy">{isBangla ? 'একজন মডারেটর শীঘ্রই আলেম নির্ধারণ করবেন।' : 'A moderator will assign scholars shortly.'}</span>{editButton}<button className="text-button danger-link" type="button" onClick={withdraw} disabled={busy}>{isBangla ? 'প্রত্যাহার' : 'Withdraw'}</button></div></div>
        ) : null}
        {error ? <p className="form-error" role="alert">{error}</p> : null}{notice ? <p className="form-success" role="status">{notice}</p> : null}
      </div>
    </details>
  );
}

export function AccountPanel({ locale }: { locale: Locale }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [bookmarks, setBookmarks] = useState<Fatwa[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');
  const [verificationNotice, setVerificationNotice] = useState('');
  const [verificationBusy, setVerificationBusy] = useState(false);
  const isBangla = locale === 'bn';

  useEffect(() => {
    let active = true;
    Promise.all([getCurrentUser(), getMyQuestions(), getBookmarks(), getNotifications()]).then(([profile, ownQuestions, bookmarkData, notificationData]) => {
      if (!active) return;
      setUser(profile);
      setDisplayName(profile.display_name || '');
      setQuestions(ownQuestions);
      setBookmarks(bookmarkData.results.map((item) => item.fatwa));
      setNotifications(notificationData.results);
    }).catch((caught) => {
      if (!active) return;
      // A network blip or 500 should not sign the user out.
      if ((caught as ApiFailure).status === 401) clearAuth();
      setError(errorMessage(caught));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  async function handleLogout() {
    await logout();
    router.push(`/${locale}`);
    router.refresh();
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileBusy(true);
    setProfileNotice('');
    try {
      const updated = await updateCurrentUser({ display_name: displayName.trim(), preferred_language: locale });
      setUser(updated);
      setProfileNotice(isBangla ? 'প্রোফাইল সংরক্ষিত হয়েছে।' : 'Profile saved.');
    } catch (caught) {
      setProfileNotice(errorMessage(caught));
    } finally {
      setProfileBusy(false);
    }
  }

  async function sendVerificationAgain() {
    setVerificationBusy(true);
    setVerificationNotice('');
    try {
      await resendVerification();
      setVerificationNotice(isBangla ? 'নতুন যাচাইকরণ লিংক ইমেইলে পাঠানো হয়েছে।' : 'A new verification link was emailed to you.');
    } catch (caught) {
      setVerificationNotice(errorMessage(caught));
    } finally {
      setVerificationBusy(false);
    }
  }

  function updateQuestion(updated: Question) {
    setQuestions((items) => items.map((item) => item.id === updated.id ? updated : item));
  }

  if (loading) return <div className="loading-card" aria-busy="true"><span className="spinner" aria-hidden="true" />{isBangla ? 'আপনার অ্যাকাউন্ট লোড হচ্ছে…' : 'Loading your account…'}</div>;
  if (error || !user) return <div className="auth-required"><span className="auth-required-mark"><LockIcon size={22} /></span><h1>{isBangla ? 'আপনার অ্যাকাউন্টে প্রবেশ করুন' : 'Sign in to your account'}</h1><p>{savedUser() ? error : (isBangla ? 'আপনার প্রশ্ন ও বুকমার্ক দেখতে লগইন করুন।' : 'Sign in to see your questions, bookmarks, and updates.')}</p><Link className="button" href={`/${locale}/auth`}>{isBangla ? 'লগইন' : 'Log in'}</Link></div>;

  return (
    <div className="account-page">
      <div className="account-heading">
        <div>
          <p className="section-kicker">{isBangla ? 'আপনার জায়গা' : 'Your space'}</p>
          <h1>{isBangla ? `স্বাগতম, ${user.display_name || user.username}` : `Welcome, ${user.display_name || user.username}`}</h1>
          <p>{isBangla ? 'আপনার প্রশ্ন, তাদের অগ্রগতি এবং আপনার গোপনীয়তা—সব এক জায়গায়।' : 'Your questions, their progress, and your privacy — all in one place.'}</p>
        </div>
        <div className="account-actions"><Link className="button" href={`/${locale}/ask`}>{isBangla ? '+ প্রশ্ন করুন' : '+ Ask a question'}</Link><Link className="button button-ghost" href={`/${locale}/scholar/apply`}>{isBangla ? 'স্কলার প্রোফাইল' : 'Scholar profile'}</Link><button className="button button-ghost" type="button" onClick={() => setProfileOpen((value) => !value)}>{isBangla ? 'প্রোফাইল' : 'Profile'}</button><button className="text-button" type="button" onClick={handleLogout}>{isBangla ? 'লগআউট' : 'Log out'}</button></div>
      </div>

      {profileOpen ? <form className="profile-editor" onSubmit={saveProfile}><div><p className="section-kicker">{isBangla ? 'অ্যাকাউন্ট সেটিংস' : 'Account settings'}</p><h2>{isBangla ? 'আপনার পরিচিতি' : 'Your profile'}</h2></div><label><span>{isBangla ? 'প্রদর্শিত নাম' : 'Display name'}</span><input maxLength={150} value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder={user.username} /></label><label><span>{isBangla ? 'ইন্টারফেস ভাষা' : 'Interface language'}</span><select value={locale} disabled><option value={locale}>{isBangla ? 'বাংলা' : 'English'}</option></select></label><button className="button button-small" type="submit" disabled={profileBusy}>{profileBusy ? (isBangla ? 'সংরক্ষণ…' : 'Saving…') : (isBangla ? 'সংরক্ষণ করুন' : 'Save profile')}</button>{profileNotice ? <p className="form-success" role="status">{profileNotice}</p> : null}</form> : null}

      <div className="account-stats">
        <div><strong>{questions.length}</strong><span>{isBangla ? 'মোট প্রশ্ন' : 'Total questions'}</span></div>
        <div><strong>{questions.filter((question) => question.status === 'answered').length}</strong><span>{isBangla ? 'উত্তর পাওয়া' : 'Answered'}</span></div>
        <div><strong>{user.email_verified ? '✓' : '!'}</strong><span>{user.email_verified ? (isBangla ? 'ইমেইল যাচাইকৃত' : 'Email verified') : (isBangla ? 'ইমেইল যাচাই বাকি' : 'Verify your email')}</span></div>
      </div>
      {!user.email_verified ? <div className="notice-banner" role="status"><div><strong>{isBangla ? 'ইমেইল যাচাই বাকি' : 'Verify your email'}</strong><p>{isBangla ? 'প্রশ্ন জমা দিতে ইমেইলে পাঠানো লিংকে ক্লিক করুন।' : 'Use the link we emailed you before submitting a question.'}</p></div><button className="button button-small" type="button" onClick={sendVerificationAgain} disabled={verificationBusy}>{verificationBusy ? (isBangla ? 'পাঠানো হচ্ছে…' : 'Sending…') : (isBangla ? 'নতুন লিংক পাঠান' : 'Resend verification link')}</button>{verificationNotice ? <p className="notice-banner-note">{verificationNotice}</p> : null}</div> : null}

      <section className="question-list-section">
        <div className="section-heading"><div><p className="section-kicker">{isBangla ? 'আপনার প্রশ্ন' : 'Your questions'}</p><h2>{isBangla ? 'যাত্রার অগ্রগতি' : 'Follow your journey'}</h2></div></div>
        {questions.length ? <div className="question-list">{questions.map((question) => <QuestionItem key={question.id} question={question} locale={locale} onUpdate={updateQuestion} />)}</div> : <div className="empty-state"><p>{isBangla ? 'এখনও কোনো প্রশ্ন করা হয়নি।' : 'You have not asked a question yet.'}</p><Link className="button" href={`/${locale}/ask`}>{isBangla ? 'প্রথম প্রশ্ন করুন' : 'Ask your first question'}</Link></div>}
      </section>
      <section className="account-secondary-grid">
        <div className="secondary-card"><p className="section-kicker">{isBangla ? 'সংরক্ষিত' : 'Saved for later'}</p><h2>{isBangla ? 'বুকমার্ক' : 'Bookmarks'}</h2>{bookmarks.length ? <ul className="compact-list">{bookmarks.map((fatwa) => <li key={fatwa.id}><Link href={`/${locale}/fatwas/${fatwa.id}`}>{fatwa.title}</Link></li>)}</ul> : <p className="muted-copy">{isBangla ? 'এখনও কিছু সংরক্ষণ করা হয়নি।' : 'You have not saved any fatwas yet.'}</p>}</div>
        <div className="secondary-card"><p className="section-kicker">{isBangla ? 'আপডেট' : 'Updates'}</p><h2>{isBangla ? 'নোটিফিকেশন' : 'Notifications'}</h2>{notifications.length ? <ul className="compact-list">{notifications.slice(0, 5).map((item) => <li key={item.id}>{item.target_url.startsWith('/') ? <Link href={item.target_url}><strong>{item.title}</strong></Link> : <strong>{item.title}</strong>}<small>{new Date(item.created_at).toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-US')}</small></li>)}</ul> : <p className="muted-copy">{isBangla ? 'নতুন কোনো আপডেট নেই।' : 'You are all caught up.'}</p>}</div>
      </section>
    </div>
  );
}

export function QuestionComposer({ locale, categories }: { locale: Locale; categories: Category[] }) {
  const [session, setSession] = useState<User | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [language, setLanguage] = useState(locale);
  const [category, setCategory] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [publicTitle, setPublicTitle] = useState('');
  const [publicBody, setPublicBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  // A draft saved by an attempt whose submit step failed. Retrying updates and
  // submits this draft instead of creating a duplicate question each time.
  const [draftId, setDraftId] = useState<number | null>(null);
  const isBangla = locale === 'bn';

  useEffect(() => {
    setSession(savedUser());
    setSessionReady(true);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      let questionId = draftId;
      if (questionId === null) {
        const question = await createQuestion({ title, body, language, category: category || null, is_public: isPublic });
        questionId = question.id;
        setDraftId(questionId);
      } else {
        await updateQuestion(questionId, { title, body, language, category: category || null });
      }
      try {
        await submitQuestion(questionId, { is_public: isPublic, public_title: isPublic ? publicTitle : undefined, public_body: isPublic ? publicBody : undefined });
        setMessage(isBangla ? 'আপনার প্রশ্ন সফলভাবে জমা হয়েছে।' : 'Your question has been submitted successfully.');
      } catch (caught) {
        const failure = caught as ApiFailure;
        if (failure.code === 'email_unverified') {
          setMessage(isBangla ? 'প্রশ্নটি ডাটাবেজে খসড়া হিসেবে সংরক্ষিত হয়েছে। জমা দিতে ইমেইল যাচাই করুন।' : 'Your question is safely saved as a draft. Verify your email to submit it for review.');
        } else {
          throw caught;
        }
      }
      setDraftId(null);
      setTitle('');
      setBody('');
      setCategory('');
      setIsPublic(false);
      setPublicTitle('');
      setPublicBody('');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  if (sessionReady && !session) {
    return <div className="auth-required"><span className="auth-required-mark"><LockIcon size={22} /></span><p className="section-kicker">{isBangla ? 'একটি নিরাপদ জায়গা তৈরি করুন' : 'A private space comes first'}</p><h1>{isBangla ? 'প্রশ্ন করতে লগইন করুন' : 'Log in to ask your question'}</h1><p>{isBangla ? 'আপনার প্রশ্ন নিরাপদে সংরক্ষণ এবং তার অগ্রগতি দেখতে একটি ফ্রি অ্যাকাউন্ট প্রয়োজন।' : 'Create a free account so your question is saved securely and you can follow its progress.'}</p><Link className="button" href={`/${locale}/auth`}>{isBangla ? 'লগইন বা রেজিস্টার' : 'Log in or create an account'}</Link></div>;
  }

  return (
    <div className="ask-layout">
      <section className="ask-intro"><Link className="back-link" href={`/${locale}/account`}>← {isBangla ? 'অ্যাকাউন্টে ফিরুন' : 'Back to account'}</Link><p className="section-kicker">{isBangla ? 'আপনার প্রশ্ন' : 'Your question'}</p><h1>{isBangla ? 'যা জানতে চান, বলুন।' : 'Bring your question into the light.'}</h1><p>{isBangla ? 'যত বেশি প্রেক্ষাপট দেবেন, আমাদের আলেমরা তত ভালোভাবে সাহায্য করতে পারবেন।' : 'Share the context that matters. The more we understand, the more thoughtfully our scholars can respond.'}</p><div className="privacy-callout"><span className="trust-icon"><LockIcon size={15} /></span><div><strong>{isBangla ? 'আপনার গোপনীয়তা আগে' : 'Privacy, by design'}</strong><p>{isBangla ? 'প্রশ্ন ডিফল্টভাবে ব্যক্তিগত থাকে। প্রকাশ করতে চাইলে আপনি আলাদা করে অনুমতি দেবেন।' : 'Questions are private by default. You choose separately if a redacted version may be shared publicly.'}</p></div></div></section>
      <section className="composer-card"><form className="stack-form" onSubmit={handleSubmit}><div className="form-section-heading"><span>01</span><div><p className="section-kicker">{isBangla ? 'বিষয়' : 'The essentials'}</p><h2>{isBangla ? 'প্রশ্নটি সংক্ষেপে বলুন' : 'Start with the essentials'}</h2></div></div><label><span>{isBangla ? 'শিরোনাম' : 'Question title'}</span><input required maxLength={240} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={isBangla ? 'যেমন: সফরে নামাজ সম্পর্কে জানতে চাই' : 'e.g. I have a question about prayer while travelling'} /></label><label><span>{isBangla ? 'বিস্তারিত' : 'Share the details'}</span><textarea required rows={7} value={body} onChange={(event) => setBody(event.target.value)} placeholder={isBangla ? 'আপনার পরিস্থিতি, প্রাসঙ্গিক তথ্য এবং আপনি যে বিষয়টি বুঝতে চান তা লিখুন…' : 'Describe your situation, the relevant context, and what you would like to understand…'} /></label><div className="field-grid"><label><span>{isBangla ? 'ভাষা' : 'Answer language'}</span><select value={language} onChange={(event) => setLanguage(event.target.value as Locale)}><option value="bn">বাংলা</option><option value="en">English</option></select></label><label><span>{isBangla ? 'বিষয়' : 'Topic'}</span><select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">{isBangla ? 'বিষয় নির্বাচন করুন' : 'Choose a topic'}</option>{categories.map((item) => <option key={item.slug} value={item.slug}>{isBangla ? item.name_bn : item.name_en}</option>)}</select></label></div><div className="form-section-heading consent-heading"><span>02</span><div><p className="section-kicker">{isBangla ? 'গোপনীয়তা' : 'Your choice'}</p><h2>{isBangla ? 'প্রকাশের অনুমতি' : 'Choose your privacy'}</h2></div></div><label className="checkbox-row"><input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} /><span><strong>{isBangla ? 'পর্যালোচনার পর বেনামে প্রকাশ করা যেতে পারে' : 'Allow a redacted version to be published after review'}</strong><small>{isBangla ? 'আপনার পরিচয় কখনও প্রকাশ করা হবে না।' : 'Your identity is never published.'}</small></span></label>{isPublic ? <div className="public-fields"><label><span>{isBangla ? 'প্রকাশ্য শিরোনাম' : 'Public title'}</span><input required maxLength={240} value={publicTitle} onChange={(event) => setPublicTitle(event.target.value)} /></label><label><span>{isBangla ? 'প্রকাশ্য প্রশ্ন' : 'Public wording'}</span><textarea required rows={4} value={publicBody} onChange={(event) => setPublicBody(event.target.value)} /></label></div> : null}{error ? <p className="form-error" role="alert">{error}</p> : null}{message ? <p className="form-success" role="status">{message}</p> : null}<button className="button button-wide" disabled={busy} type="submit">{busy ? (isBangla ? 'সংরক্ষণ হচ্ছে…' : 'Saving securely…') : (isBangla ? 'প্রশ্ন জমা দিন' : 'Save and submit question')}</button><p className="form-note">{isBangla ? 'প্রথমে আপনার প্রশ্নটি নিরাপদে সংরক্ষণ হবে, তারপর পর্যালোচনার জন্য জমা হবে।' : 'Your question is saved securely first, then sent for review.'}</p></form></section>
    </div>
  );
}
