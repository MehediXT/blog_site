'use client';

import Link from 'next/link';
import { Fragment, useEffect, useRef, useState } from 'react';
import { assistantChatUrl, type Locale } from '../lib/api';
import { ArrowRight, BookIcon, RefreshIcon, SendIcon, SparkIcon, StopIcon } from './icons';

type Source = { id: number; title: string; scholar: string; language: string };
type Message = {
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
  error?: string;
  pending?: boolean;
};

const STORAGE_KEY = 'ilm-assistant-chat';

const copy = {
  bn: {
    kicker: 'এআই সহকারী',
    title: 'লাইব্রেরি থেকে উত্তর খুঁজুন',
    intro: 'আপনার প্রশ্ন লিখুন। সহকারী আমাদের প্রকাশিত, পর্যালোচিত ফতোয়া থেকে প্রাসঙ্গিক উত্তর খুঁজে সংক্ষেপে বুঝিয়ে দেবে এবং মূল ফতোয়ার লিংক দেবে।',
    placeholder: 'যেমন: সফরে থাকলে নামাজ কসর করার নিয়ম কী?',
    send: 'পাঠান',
    stop: 'থামান',
    reset: 'নতুন কথোপকথন',
    you: 'আপনি',
    assistant: 'সহকারী',
    sources: 'যে ফতোয়াগুলো দেখা হয়েছে',
    noSources: 'লাইব্রেরিতে মিলে যায় এমন কোনো ফতোয়া পাওয়া যায়নি।',
    thinking: 'লাইব্রেরি খোঁজা হচ্ছে…',
    disclaimer: 'এই সহকারী নিজে কোনো ফতোয়া দেয় না; শুধু প্রকাশিত ফতোয়ার সারাংশ দেয়। এআই ভুল করতে পারে, তাই সিদ্ধান্তের আগে মূল ফতোয়াটি পড়ুন।',
    askScholar: 'উত্তর পাননি? আলেমকে সরাসরি জিজ্ঞাসা করুন',
    suggestionsTitle: 'শুরু করতে পারেন',
    suggestions: ['সফরে নামাজ কসর করার নিয়ম কী?', 'সঞ্চয়ের উপর যাকাত কীভাবে হিসাব করব?', 'অসুস্থ অবস্থায় রোজা রাখার বিধান কী?'],
    errors: {
      busy: 'সহকারী এখন ব্যস্ত। কিছুক্ষণ পর আবার চেষ্টা করুন।',
      throttled: 'আপনি অল্প সময়ে অনেক প্রশ্ন করেছেন। কিছুক্ষণ পর আবার চেষ্টা করুন।',
      refused: 'এই প্রশ্নের উত্তর সহকারী দিতে পারছে না। অনুগ্রহ করে একজন আলেমকে সরাসরি জিজ্ঞাসা করুন।',
      unavailable: 'সহকারী এই মুহূর্তে চালু নেই। একটু পরে আবার চেষ্টা করুন।',
      network: 'সংযোগে সমস্যা হয়েছে। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।',
      truncated: 'উত্তরটি দীর্ঘ হওয়ায় মাঝপথে থেমে গেছে।',
    },
  },
  en: {
    kicker: 'AI assistant',
    title: 'Find answers in the library',
    intro: 'Ask in your own words. The assistant searches our published, reviewed fatwas, explains what they say in brief, and links you to the original answers.',
    placeholder: 'e.g. How do I shorten prayers while travelling?',
    send: 'Send',
    stop: 'Stop',
    reset: 'New conversation',
    you: 'You',
    assistant: 'Assistant',
    sources: 'Fatwas consulted',
    noSources: 'No matching fatwas were found in the library.',
    thinking: 'Searching the library…',
    disclaimer: 'This assistant does not issue fatwas; it only summarises published ones. AI can make mistakes, so read the original fatwa before acting on it.',
    askScholar: 'Not answered? Ask a scholar directly',
    suggestionsTitle: 'Try asking',
    suggestions: ['How do I shorten prayers while travelling?', 'How is zakat calculated on savings?', 'Can I skip fasting when I am ill?'],
    errors: {
      busy: 'The assistant is busy right now. Please try again in a moment.',
      throttled: 'You have asked a lot of questions in a short time. Please try again later.',
      refused: 'The assistant can’t help with this question. Please ask a scholar directly.',
      unavailable: 'The assistant isn’t available right now. Please try again later.',
      network: 'Connection problem. Check your internet connection and try again.',
      truncated: 'The answer was cut short because it ran long.',
    },
  },
} as const;

type ErrorCode = keyof (typeof copy)['en']['errors'];

/* ---------- a tiny, safe Markdown renderer (no HTML injection) ---------- */

function renderInline(textValue: string, locale: Locale, keyPrefix: string) {
  const parts: React.ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\(fatwa:(\d+)\)|\*\*([^*]+)\*\*|\[([^\]]+)\]\((?:https?:)?[^)]*\)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = pattern.exec(textValue))) {
    if (match.index > last) parts.push(textValue.slice(last, match.index));
    const key = `${keyPrefix}-${index++}`;
    if (match[2]) {
      parts.push(<Link key={key} className="assistant-cite" href={`/${locale}/fatwas/${match[2]}`}>{match[1]}</Link>);
    } else if (match[3]) {
      parts.push(<strong key={key}>{match[3]}</strong>);
    } else {
      parts.push(match[4]);
    }
    last = pattern.lastIndex;
  }
  if (last < textValue.length) parts.push(textValue.slice(last));
  return parts;
}

function Markdown({ source, locale }: { source: string; locale: Locale }) {
  const blocks = source.trim().split(/\n{2,}/);
  return (
    <>
      {blocks.map((block, blockIndex) => {
        const lines = block.split('\n').filter((line) => line.trim());
        const key = `b${blockIndex}`;
        if (lines.length && lines.every((line) => /^\s*([-*•]|\d+[.)])\s+/.test(line))) {
          const ordered = /^\s*\d/.test(lines[0]);
          const items = lines.map((line, i) => <li key={`${key}-${i}`}>{renderInline(line.replace(/^\s*([-*•]|\d+[.)])\s+/, ''), locale, `${key}-${i}`)}</li>);
          return ordered ? <ol key={key}>{items}</ol> : <ul key={key}>{items}</ul>;
        }
        if (lines.length === 1 && /^#{1,4}\s/.test(lines[0])) {
          return <p key={key} className="assistant-heading">{renderInline(lines[0].replace(/^#+\s/, ''), locale, key)}</p>;
        }
        return (
          <p key={key}>
            {lines.map((line, i) => (
              <Fragment key={`${key}-${i}`}>{i ? <br /> : null}{renderInline(line.replace(/^#+\s/, ''), locale, `${key}-${i}`)}</Fragment>
            ))}
          </p>
        );
      })}
    </>
  );
}

/* ---------- chat ---------- */

export function AssistantChat({ locale }: { locale: Locale }) {
  const t = copy[locale];
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Keep the conversation for this browser tab only.
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEY);
      if (saved) setMessages((JSON.parse(saved) as Message[]).filter((message) => !message.pending));
    } catch {
      /* ignore corrupt storage */
    }
  }, []);

  useEffect(() => {
    if (!busy) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, busy]);

  useEffect(() => () => abortRef.current?.abort(), []);

  function updateLast(change: (message: Message) => Message) {
    setMessages((current) => current.map((message, index) => (index === current.length - 1 ? change(message) : message)));
  }

  async function send(question: string) {
    const content = question.trim();
    if (!content || busy) return;

    // The API needs strictly alternating turns. Keep only complete exchanges:
    // a user turn followed by an assistant reply that has text. A failed or
    // stopped reply drops its question too, so two user turns never end up
    // next to each other anywhere in the history (not just at the end).
    const history: Array<{ role: 'user' | 'assistant'; content: string }> = [];
    for (let index = 0; index < messages.length - 1; index += 1) {
      const turn = messages[index];
      const reply = messages[index + 1];
      if (turn.role === 'user' && reply.role === 'assistant' && reply.content) {
        history.push({ role: 'user', content: turn.content }, { role: 'assistant', content: reply.content });
        index += 1;
      }
    }
    const outgoing = [...history, { role: 'user' as const, content }];

    setMessages((current) => [...current, { role: 'user', content }, { role: 'assistant', content: '', pending: true }]);
    setDraft('');
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(assistantChatUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({ messages: outgoing }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const code: ErrorCode = response.status === 429 ? 'throttled' : response.status === 503 ? 'unavailable' : 'busy';
        updateLast((message) => ({ ...message, pending: false, error: t.errors[code] }));
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';
        for (const raw of events) {
          if (!raw.startsWith('data: ')) continue;
          const event = JSON.parse(raw.slice(6)) as
            | { type: 'sources'; sources: Source[] }
            | { type: 'text'; text: string }
            | { type: 'done'; truncated?: boolean }
            | { type: 'error'; code: ErrorCode };
          if (event.type === 'sources') updateLast((message) => ({ ...message, sources: event.sources }));
          else if (event.type === 'text') updateLast((message) => ({ ...message, content: message.content + event.text }));
          else if (event.type === 'done' && event.truncated) updateLast((message) => ({ ...message, error: t.errors.truncated }));
          else if (event.type === 'error') updateLast((message) => ({ ...message, error: t.errors[event.code] || t.errors.unavailable }));
        }
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        updateLast((message) => ({ ...message, error: t.errors.network }));
      }
    } finally {
      updateLast((message) => ({ ...message, pending: false }));
      setBusy(false);
      abortRef.current = null;
      inputRef.current?.focus();
    }
  }

  function reset() {
    abortRef.current?.abort();
    setMessages([]);
    window.sessionStorage.removeItem(STORAGE_KEY);
    inputRef.current?.focus();
  }

  return (
    <div className="assistant">
      <header className="assistant-intro">
        <p className="section-kicker"><SparkIcon size={14} />{t.kicker}</p>
        <h1>{t.title}</h1>
        <p>{t.intro}</p>
      </header>

      <section className="assistant-panel" aria-label={t.kicker}>
        <div className="assistant-log" ref={logRef} aria-live="polite" aria-busy={busy}>
          {messages.length === 0 ? (
            <div className="assistant-empty">
              <span className="assistant-orb" aria-hidden="true"><SparkIcon size={26} /></span>
              <p className="assistant-empty-title">{t.suggestionsTitle}</p>
              <div className="assistant-suggestions">
                {t.suggestions.map((suggestion) => (
                  <button key={suggestion} type="button" onClick={() => send(suggestion)}>{suggestion}<ArrowRight size={14} /></button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message, index) => (
              <article key={index} className={`assistant-message assistant-message-${message.role}`}>
                <span className="visually-hidden">{message.role === 'user' ? t.you : t.assistant}: </span>
                {message.role === 'assistant' ? <span className="assistant-avatar" aria-hidden="true"><SparkIcon size={16} /></span> : null}
                <div className="assistant-bubble">
                  {message.role === 'user' ? <p>{message.content}</p> : null}
                  {message.role === 'assistant' && message.content ? <Markdown source={message.content} locale={locale} /> : null}
                  {message.pending && !message.content ? <p className="assistant-thinking"><span className="assistant-dots" aria-hidden="true"><i /><i /><i /></span>{t.thinking}</p> : null}
                  {message.error ? <p className="form-error">{message.error}</p> : null}
                  {message.role === 'assistant' && message.sources && !message.pending ? (
                    message.sources.length ? (
                      <details className="assistant-sources">
                        <summary><BookIcon size={14} />{t.sources} ({message.sources.length})</summary>
                        <ul>
                          {message.sources.map((source) => (
                            <li key={source.id}>
                              <Link href={`/${locale}/fatwas/${source.id}`}>{source.title}</Link>
                              <small>{source.scholar}</small>
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : (
                      <p className="assistant-no-sources">{t.noSources} <Link href={`/${locale}/ask`}>{t.askScholar}</Link></p>
                    )
                  ) : null}
                </div>
              </article>
            ))
          )}
        </div>

        <form
          className="assistant-composer"
          onSubmit={(event) => {
            event.preventDefault();
            send(draft);
          }}
        >
          <label className="visually-hidden" htmlFor="assistant-input">{t.placeholder}</label>
          <textarea
            id="assistant-input"
            ref={inputRef}
            rows={1}
            maxLength={2000}
            value={draft}
            placeholder={t.placeholder}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                send(draft);
              }
            }}
          />
          {busy ? (
            <button className="assistant-send" type="button" onClick={() => abortRef.current?.abort()} aria-label={t.stop}><StopIcon size={18} /></button>
          ) : (
            <button className="assistant-send" type="submit" disabled={!draft.trim()} aria-label={t.send}><SendIcon size={18} /></button>
          )}
        </form>
      </section>

      <footer className="assistant-footer">
        <p>{t.disclaimer}</p>
        <div>
          {messages.length ? <button className="text-button" type="button" onClick={reset}><RefreshIcon size={14} /> {t.reset}</button> : null}
          <Link className="text-link" href={`/${locale}/ask`}>{t.askScholar} <ArrowRight size={14} /></Link>
        </div>
      </footer>
    </div>
  );
}
