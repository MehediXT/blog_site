'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  addBookmark,
  ApiFailure,
  getBookmarks,
  removeBookmark,
  reportFatwa,
  savedUser,
  type Locale,
} from '../lib/api';
import { useNoteDialog } from './dialog';
import { BookmarkIcon, FlagIcon, PrintIcon, ShareIcon } from './icons';

export function FatwaActions({ publicationId, locale }: { publicationId: number; locale: Locale }) {
  const isBangla = locale === 'bn';
  const [signedIn, setSignedIn] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [dialog, askForNote] = useNoteDialog();

  useEffect(() => {
    const user = savedUser();
    setSignedIn(Boolean(user));
    if (!user) return;
    getBookmarks().then(({ results }) => {
      setBookmarked(results.some((item) => item.fatwa.id === publicationId));
    }).catch(() => undefined);
  }, [publicationId]);

  async function toggleBookmark() {
    setBusy(true);
    setNotice('');
    try {
      if (bookmarked) {
        await removeBookmark(publicationId);
        setBookmarked(false);
        setNotice(isBangla ? 'বুকমার্ক সরানো হয়েছে।' : 'Removed from bookmarks.');
      } else {
        await addBookmark(publicationId);
        setBookmarked(true);
        setNotice(isBangla ? 'বুকমার্কে রাখা হয়েছে।' : 'Saved to your bookmarks.');
      }
    } catch (caught) {
      const failure = caught as ApiFailure;
      setNotice(failure.message || (isBangla ? 'লগইন করে আবার চেষ্টা করুন।' : 'Please sign in and try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function report() {
    const reason = await askForNote({
      title: isBangla ? 'সমস্যা রিপোর্ট করুন' : 'Report an issue',
      description: isBangla ? 'একজন মডারেটর আপনার রিপোর্টটি পর্যালোচনা করবেন। আপনার পরিচয় আলেমের কাছে প্রকাশ করা হয় না।' : 'A moderator will review your report. Your identity is not shared with the scholar.',
      label: isBangla ? 'সমস্যাটি সংক্ষেপে লিখুন' : 'What is wrong with this answer?',
      placeholder: isBangla ? 'যেমন: একটি তথ্যসূত্র ভুল মনে হচ্ছে…' : 'e.g. A reference appears to be incorrect…',
      confirmLabel: isBangla ? 'রিপোর্ট পাঠান' : 'Send report',
      cancelLabel: isBangla ? 'বাতিল' : 'Cancel',
    });
    if (!reason) return;
    try {
      await reportFatwa(publicationId, reason);
      setNotice(isBangla ? 'রিপোর্টটি পর্যালোচনার জন্য পাঠানো হয়েছে।' : 'Thank you. Your report was sent for review.');
    } catch (caught) {
      const failure = caught as ApiFailure;
      setNotice(failure.message || (isBangla ? 'রিপোর্ট পাঠানো যায়নি।' : 'The report could not be sent.'));
    }
  }

  async function share() {
    const shareData = { title: document.title, url: window.location.href };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setNotice(isBangla ? 'লিংক কপি করা হয়েছে।' : 'Link copied to your clipboard.');
      }
    } catch {
      // Closing the native share sheet is not an error the reader needs to see.
    }
  }

  return (
    <div className="detail-actions">
      {dialog}
      {signedIn ? (
        <button className="button button-wide" type="button" disabled={busy} onClick={toggleBookmark} aria-pressed={bookmarked}>
          <BookmarkIcon size={16} filled={bookmarked} />
          {bookmarked ? (isBangla ? 'সংরক্ষিত' : 'Saved') : (isBangla ? 'সংরক্ষণ করুন' : 'Save answer')}
        </button>
      ) : (
        <Link className="button button-wide" href={`/${locale}/auth`}><BookmarkIcon size={16} />{isBangla ? 'সংরক্ষণ করতে লগইন করুন' : 'Sign in to save'}</Link>
      )}
      <div className="icon-actions">
        <button className="icon-button" type="button" onClick={share}><ShareIcon size={16} /><span>{isBangla ? 'শেয়ার' : 'Share'}</span></button>
        <button className="icon-button" type="button" onClick={() => window.print()}><PrintIcon size={16} /><span>{isBangla ? 'প্রিন্ট' : 'Print'}</span></button>
        {signedIn ? <button className="icon-button" type="button" onClick={report}><FlagIcon size={16} /><span>{isBangla ? 'রিপোর্ট' : 'Report'}</span></button> : null}
      </div>
      {notice ? <p className="action-notice" role="status">{notice}</p> : null}
    </div>
  );
}
