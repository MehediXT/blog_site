'use client';

import Link from 'next/link';
import { StarMark } from '../../components/icons';

export default function LocaleError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="standalone-state">
      <div className="state-mark" aria-hidden="true"><StarMark size={30} /></div>
      <p className="section-kicker">Something went wrong · কিছু সমস্যা হয়েছে</p>
      <h1>We could not open this page.</h1>
      <p>অনুগ্রহ করে আবার চেষ্টা করুন। If the problem continues, please try again in a few minutes.</p>
      <div className="state-actions">
        <button className="button" type="button" onClick={reset}>Try again · আবার চেষ্টা করুন</button>
        <Link className="button button-ghost" href="/">Home · প্রচ্ছদ</Link>
      </div>
    </main>
  );
}
