import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, BookIcon, CheckIcon, GlobeIcon, LockIcon, QuillIcon, SearchIcon, ShieldIcon, SparkIcon, StarMark, UsersIcon } from '../../components/icons';
import { CategoryList, EmptyState, FatwaCard, formatNumber, PageShell, text } from '../../components/site';
import { getCategories, getFatwas, getSiteStats, isLocale, type Locale } from '../../lib/api';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const isBangla = locale === 'bn';
  return {
    title: isBangla ? 'পর্যালোচিত ইসলামি দিকনির্দেশনা' : 'Reviewed Islamic guidance',
    description: isBangla
      ? 'যোগ্য আলেমের উত্তর ও স্বতন্ত্র পর্যালোচনায় বিশ্বস্ত ইসলামি প্রশ্নোত্তর।'
      : 'Trusted Islamic questions and answers from qualified scholars, independently reviewed.',
    alternates: { canonical: `/${isBangla ? 'bn' : 'en'}`, languages: { bn: '/bn', en: '/en' } },
  };
}

const processCopy = {
  bn: [
    { icon: LockIcon, title: 'আপনি প্রশ্ন করেন', body: 'প্রশ্ন ডিফল্টভাবে ব্যক্তিগত থাকে। আপনি চাইলে শুধু পরিচয়মুক্ত একটি সংস্করণ প্রকাশের অনুমতি দেন।' },
    { icon: QuillIcon, title: 'আলেম উত্তর দেন', body: 'বিষয় ও ভাষার সঙ্গে মিলিয়ে একজন যাচাইকৃত আলেম দলিলসহ উত্তর প্রস্তুত করেন।' },
    { icon: ShieldIcon, title: 'স্বতন্ত্র পর্যালোচনা', body: 'ভিন্ন একজন আলেম উত্তরটি যাচাই করেন। অনুমোদনের পরই তা আপনার কাছে পৌঁছায়।' },
  ],
  en: [
    { icon: LockIcon, title: 'You ask, privately', body: 'Questions are private by default. You decide whether an anonymised version may ever be shared.' },
    { icon: QuillIcon, title: 'A scholar responds', body: 'A verified scholar matched by subject and language prepares an answer with evidence and references.' },
    { icon: ShieldIcon, title: 'Another scholar reviews', body: 'A different scholar checks the answer. Only an approved answer is released to you.' },
  ],
} as const;

const pillars = {
  bn: [
    { icon: UsersIcon, title: 'যাচাইকৃত আলেম', body: 'প্রতিটি আলেমের যোগ্যতা প্রশাসনিকভাবে যাচাই করা হয়।' },
    { icon: ShieldIcon, title: 'দুই স্তরের দায়িত্ব', body: 'উত্তরদাতা ও পর্যালোচক সবসময় ভিন্ন ব্যক্তি।' },
    { icon: LockIcon, title: 'গোপনীয়তা আগে', body: 'প্রশ্নকারীর পরিচয় কখনও প্রকাশ করা হয় না।' },
    { icon: GlobeIcon, title: 'বাংলা ও ইংরেজি', body: 'নিজের ভাষায় প্রশ্ন করুন, নিজের ভাষায় পড়ুন।' },
  ],
  en: [
    { icon: UsersIcon, title: 'Verified scholars', body: 'Every scholar’s credentials are checked by an administrator.' },
    { icon: ShieldIcon, title: 'Two-scholar accountability', body: 'The answering scholar and reviewer are always different people.' },
    { icon: LockIcon, title: 'Privacy by default', body: 'The person asking is never identified publicly.' },
    { icon: GlobeIcon, title: 'Bangla & English', body: 'Ask and read in the language you think in.' },
  ],
} as const;

export default async function LocaleHome({ params }: Props) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const t = text(locale);
  const isBangla = locale === 'bn';
  const [fatwaData, categoryData, stats] = await Promise.all([
    getFatwas(locale, '', '', '', '', 6),
    getCategories(),
    getSiteStats(),
  ]);
  const fatwas = fatwaData?.results || [];
  const categories = categoryData?.results || [];
  const statItems = [
    { value: stats.fatwas, label: isBangla ? 'পর্যালোচিত উত্তর' : 'Reviewed answers' },
    { value: stats.scholars, label: isBangla ? 'যাচাইকৃত আলেম' : 'Verified scholars' },
    { value: stats.categories, label: isBangla ? 'বিষয়' : 'Topics covered' },
  ].filter((item): item is { value: number; label: string } => item.value !== null);

  return (
    <PageShell locale={locale} className="home">
      <section className="hero">
        <div className="hero-pattern" aria-hidden="true" />
        <div className="hero-copy">
          <p className="eyebrow"><StarMark size={14} />{t.eyebrow}</p>
          <h1>{t.title}</h1>
          <p className="hero-intro">{t.intro}</p>
          <form className="hero-search" action={`/${locale}/fatwas`} role="search">
            <label className="visually-hidden" htmlFor="home-search">{t.search}</label>
            <SearchIcon className="hero-search-icon" size={20} />
            <input id="home-search" name="q" placeholder={isBangla ? 'যেমন: সফরে নামাজ, যাকাতের হিসাব…' : 'e.g. prayer while travelling, zakat on savings…'} />
            <button className="button" type="submit">{t.searchButton}</button>
          </form>
          <div className="hero-actions">
            <Link className="button button-gold" href={`/${locale}/ask`}>{t.ask} <ArrowRight size={16} /></Link>
            <Link className="button button-ghost" href={`/${locale}/assistant`}><SparkIcon size={16} />{t.assistant}</Link>
          </div>
        </div>

        <aside className="hero-panel" aria-label={isBangla ? 'আমাদের অঙ্গীকার' : 'Our promise'}>
          <div className="hero-panel-arch" aria-hidden="true"><StarMark size={44} /></div>
          <p className="hero-panel-kicker">{isBangla ? 'প্রতিটি উত্তরের পেছনে' : 'Behind every answer'}</p>
          <p className="hero-panel-title">{isBangla ? 'দুইজন আলেম, একটি দায়িত্ব' : 'Two scholars. One accountable answer.'}</p>
          <ul className="hero-panel-list">
            <li><CheckIcon size={16} />{isBangla ? 'যোগ্য আলেম উত্তর লেখেন' : 'Written by a verified scholar'}</li>
            <li><CheckIcon size={16} />{isBangla ? 'ভিন্ন আলেম পর্যালোচনা করেন' : 'Reviewed by a different scholar'}</li>
            <li><CheckIcon size={16} />{isBangla ? 'তথ্যসূত্র ও পদ্ধতি উল্লেখিত' : 'References and method stated'}</li>
          </ul>
          {statItems.length ? (
            <dl className="hero-stats">
              {statItems.map((item) => (
                <div key={item.label}><dt>{item.label}</dt><dd>{formatNumber(item.value, locale)}</dd></div>
              ))}
            </dl>
          ) : null}
        </aside>
      </section>

      <section className="pillars" aria-label={isBangla ? 'আমাদের মূলনীতি' : 'Our principles'}>
        {pillars[locale].map(({ icon: Icon, title, body }) => (
          <div className="pillar" key={title}>
            <span className="pillar-icon"><Icon size={20} /></span>
            <div><h3>{title}</h3><p>{body}</p></div>
          </div>
        ))}
      </section>

      <section className="assistant-band" aria-labelledby="assistant-band-title">
        <div className="assistant-band-copy">
          <p className="section-kicker"><SparkIcon size={14} />{t.assistant}</p>
          <h2 id="assistant-band-title">{isBangla ? 'প্রশ্ন লিখুন, লাইব্রেরি থেকে উত্তর পান।' : 'Ask in your words. Get answers from the library.'}</h2>
          <p>{isBangla
            ? 'আমাদের এআই সহকারী প্রকাশিত ও পর্যালোচিত ফতোয়া খুঁজে সংক্ষেপে বুঝিয়ে দেয়—প্রতিটি কথার সঙ্গে মূল ফতোয়ার লিংকসহ। এটি নিজে কোনো ফতোয়া দেয় না।'
            : 'Our AI assistant searches published, reviewed fatwas and explains them briefly, linking every point to the original answer. It never issues rulings of its own.'}</p>
          <Link className="button" href={`/${locale}/assistant`}>{isBangla ? 'সহকারীকে জিজ্ঞাসা করুন' : 'Ask the assistant'} <ArrowRight size={16} /></Link>
        </div>
        <div className="assistant-band-demo" aria-hidden="true">
          <div className="demo-bubble demo-user">{isBangla ? 'সফরে নামাজ কসর করার নিয়ম কী?' : 'How do I shorten prayers while travelling?'}</div>
          <div className="demo-bubble demo-bot">
            <span className="assistant-avatar"><SparkIcon size={14} /></span>
            <div>
              <p>{isBangla ? 'লাইব্রেরির ফতোয়া অনুযায়ী, নির্দিষ্ট দূরত্বের সফরে চার রাকাতের ফরজ নামাজ দুই রাকাত পড়া হয়…' : 'According to the fatwas in the library, on a journey of the qualifying distance the four-unit prayers are shortened to two…'}</p>
              <span className="demo-cite"><BookIcon size={12} />{isBangla ? 'সূত্র: ২টি ফতোয়া' : 'Sources: 2 fatwas'}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="recent-title">
        <div className="section-heading">
          <div>
            <p className="section-kicker">{t.library}</p>
            <h2 id="recent-title">{isBangla ? 'সাম্প্রতিক পর্যালোচিত উত্তর' : 'Recently reviewed answers'}</h2>
          </div>
          <Link className="text-link" href={`/${locale}/fatwas`}>{isBangla ? 'সব ফতোয়া দেখুন' : 'View the library'} <ArrowRight size={15} /></Link>
        </div>
        {fatwas.length ? (
          <div className="fatwa-grid">{fatwas.map((fatwa) => <FatwaCard key={fatwa.id} fatwa={fatwa} locale={locale} />)}</div>
        ) : (
          <EmptyState
            title={t.empty}
            body={isBangla ? 'এর মধ্যে আপনার প্রশ্নটি নিরাপদে জমা দিতে পারেন।' : 'In the meantime, you can submit your own question securely.'}
            action={<Link className="button button-ghost" href={`/${locale}/ask`}>{t.ask}</Link>}
          />
        )}
      </section>

      <CategoryList categories={categories} locale={locale} />

      <section className="section process" aria-labelledby="process-title">
        <div className="process-intro">
          <p className="section-kicker">{isBangla ? 'কীভাবে কাজ করে' : 'How it works'}</p>
          <h2 id="process-title">{isBangla ? 'একটি উত্তর। তিনটি যত্নশীল ধাপ।' : 'One answer. Three careful steps.'}</h2>
          <p>{isBangla ? 'বিশ্বাস শুধু পরিচয় থেকে আসে না—একটি স্বচ্ছ প্রক্রিয়া থেকেও আসে।' : 'Trust comes not only from credentials, but from a process you can see and understand.'}</p>
          <Link className="text-link" href={`/${locale}/methodology`}>{isBangla ? 'সম্পূর্ণ পদ্ধতি দেখুন' : 'Read the full methodology'} <ArrowRight size={15} /></Link>
        </div>
        <ol className="process-steps">
          {processCopy[locale].map(({ icon: Icon, title, body }, index) => (
            <li key={title}>
              <span className="process-number">{formatNumber(index + 1, locale)}</span>
              <span className="process-icon"><Icon size={22} /></span>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="quote-band">
        <StarMark size={28} className="quote-mark" />
        <blockquote>
          <p>{isBangla ? 'জানা আর না-জানার মাঝখানে সবচেয়ে গুরুত্বপূর্ণ হলো—বিশ্বস্তভাবে জিজ্ঞাসা করার একটি জায়গা।' : 'Between uncertainty and understanding, people need a place where questions are handled with trust.'}</p>
        </blockquote>
        <p className="quote-caption">{isBangla ? 'আমরা দ্রুততার চেয়ে যথার্থতা, পরিচয়ের চেয়ে গোপনীয়তা এবং একক মতের চেয়ে জবাবদিহিকে অগ্রাধিকার দিই।' : 'We prioritise care over speed, privacy over exposure, and accountability over any single voice.'}</p>
      </section>

      <section className="cta-band">
        <div>
          <p className="section-kicker">{isBangla ? 'আপনার প্রশ্ন গুরুত্বপূর্ণ' : 'Your question matters'}</p>
          <h2>{isBangla ? 'নিশ্চিন্তে জিজ্ঞাসা করুন।' : 'Ask without hesitation.'}</h2>
          <p>{isBangla ? 'ব্যক্তিগতভাবে শুরু করুন। প্রকাশের সিদ্ধান্ত সবসময় আপনার।' : 'Start privately. The decision to share always stays with you.'}</p>
        </div>
        <div className="cta-actions">
          <Link className="button button-gold" href={`/${locale}/ask`}>{t.ask} <ArrowRight size={16} /></Link>
          <Link className="button button-on-dark" href={`/${locale}/scholars`}>{isBangla ? 'আলেমদের চিনুন' : 'Meet the scholars'}</Link>
        </div>
      </section>
    </PageShell>
  );
}
