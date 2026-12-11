import Link from 'next/link';
import type { Category, Fatwa, Locale } from '../lib/api';
import { AuthNav } from './account';
import { ArrowRight, StarMark } from './icons';
import { LocaleSwitch } from './locale-switch';
import { MobileMenu, PrimaryNav } from './nav';
import { ThemeToggle } from './theme-toggle';

const copy = {
  bn: {
    brand: 'ইউনিভার্স অব ইলম',
    tagline: 'পর্যালোচিত ইসলামি জ্ঞান',
    library: 'ফতোয়া লাইব্রেরি',
    assistant: 'এআই সহকারী',
    scholars: 'আলেমগণ',
    about: 'আমাদের সম্পর্কে',
    methodology: 'পর্যালোচনা পদ্ধতি',
    eyebrow: 'বিশ্বস্ত জ্ঞান · স্বতন্ত্র পর্যালোচনা',
    title: 'জিজ্ঞাসা থেকে নিশ্চয়তার পথে।',
    intro: 'যোগ্য আলেমের উত্তর, ভিন্ন একজন আলেমের পর্যালোচনা—যাতে ইসলামি দিকনির্দেশনা হয় যত্নশীল, স্বচ্ছ ও সহজবোধ্য।',
    browse: 'ফতোয়া পড়ুন',
    ask: 'প্রশ্ন করুন',
    search: 'কোন বিষয়ে জানতে চান?',
    searchButton: 'খুঁজুন',
    empty: 'এই মুহূর্তে কোনো প্রকাশিত ফতোয়া পাওয়া যায়নি।',
    categories: 'বিষয় ধরে খুঁজুন',
    reviewed: 'প্রতিটি উত্তর প্রকাশের আগে ভিন্ন একজন যোগ্য আলেম পর্যালোচনা করেন।',
    readMore: 'উত্তর পড়ুন',
    back: 'ফতোয়া লাইব্রেরিতে ফিরুন',
    published: 'পর্যালোচিত',
    scholar: 'উত্তরদাতা',
    references: 'তথ্যসূত্র',
    footerIntro: 'বাংলা ও ইংরেজিতে যত্নসহ পর্যালোচিত ইসলামি প্রশ্নোত্তরের একটি উন্মুক্ত পাঠাগার।',
    explore: 'অনুসন্ধান',
    trust: 'বিশ্বাস ও নীতি',
    privacy: 'গোপনীয়তা',
    terms: 'ব্যবহারের শর্ত',
    verification: 'আলেম যাচাই',
    contact: 'যোগাযোগ',
    menu: 'মেনু',
    account: 'আমার অ্যাকাউন্ট',
    more: 'আরও',
    mainNav: 'প্রধান নেভিগেশন',
    home: 'প্রচ্ছদ',
    motto: 'জ্ঞান · যত্ন · আমানতদারিতা',
    disclaimer: 'এই প্ল্যাটফর্মের উত্তর সাধারণ দিকনির্দেশনা; জরুরি বা স্থানীয় পরিস্থিতিতে নিকটস্থ আলেমের সঙ্গে সরাসরি পরামর্শ করুন।',
  },
  en: {
    brand: 'Universe of Ilm',
    tagline: 'Reviewed Islamic guidance',
    library: 'Fatwa library',
    assistant: 'AI assistant',
    scholars: 'Scholars',
    about: 'About us',
    methodology: 'Review method',
    eyebrow: 'Trusted knowledge · Independent review',
    title: 'From questions to clarity.',
    intro: 'Answers from qualified scholars, reviewed by another scholar—so Islamic guidance is careful, transparent, and easier to understand.',
    browse: 'Browse fatwas',
    ask: 'Ask a question',
    search: 'What would you like to understand?',
    searchButton: 'Search',
    empty: 'There are no published fatwas to show right now.',
    categories: 'Explore by topic',
    reviewed: 'Every answer is checked by a different qualified scholar before it is released.',
    readMore: 'Read the answer',
    back: 'Back to the fatwa library',
    published: 'Reviewed',
    scholar: 'Answering scholar',
    references: 'References',
    footerIntro: 'An open library of carefully reviewed Islamic questions and answers in Bangla and English.',
    explore: 'Explore',
    trust: 'Trust & policy',
    privacy: 'Privacy',
    terms: 'Terms',
    verification: 'Scholar verification',
    contact: 'Contact',
    menu: 'Menu',
    account: 'My account',
    more: 'More',
    mainNav: 'Main navigation',
    home: 'home',
    motto: 'Knowledge · Care · Trust',
    disclaimer: 'Answers here are general guidance. For urgent or local circumstances, consult a trusted scholar near you directly.',
  },
} as const;

export function text(locale: Locale) {
  return copy[locale];
}

/* ---------- formatting helpers ---------- */

export function formatNumber(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-GB').format(value);
}

export function formatDate(value: string | null | undefined, locale: Locale, month: 'short' | 'long' = 'short') {
  if (!value) return '';
  return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month, year: 'numeric' }).format(new Date(value));
}

/** "shafii-fiqh" → "Shafii Fiqh". Used until the API returns display names. */
export function humanize(slug: string | null | undefined) {
  if (!slug) return '';
  return slug.split(/[-_]/).filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
}

export function languageName(code: string, locale: Locale) {
  const names: Record<string, [string, string]> = { bn: ['Bangla', 'বাংলা'], en: ['English', 'ইংরেজি'], ar: ['Arabic', 'আরবি'] };
  return names[code]?.[locale === 'bn' ? 1 : 0] || code;
}

export function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase() || '·';
}

/** Rough reading time; Bangla words run slightly slower. */
export function readingMinutes(textValue: string, locale: Locale) {
  const words = textValue.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / (locale === 'bn' ? 160 : 220)));
}

/* ---------- layout ---------- */

const mainLinks = (locale: Locale) => {
  const t = text(locale);
  return [
    { href: `/${locale}/fatwas`, label: t.library },
    { href: `/${locale}/assistant`, label: t.assistant },
    { href: `/${locale}/scholars`, label: t.scholars },
    { href: `/${locale}/methodology`, label: t.methodology },
    { href: `/${locale}/about`, label: t.about },
  ];
};

export function Brand({ locale, compact = false }: { locale: Locale; compact?: boolean }) {
  const t = text(locale);
  return (
    <Link className="brand" href={`/${locale}`} aria-label={`${t.brand} — ${t.home}`}>
      <span className="brand-mark"><StarMark size={20} /></span>
      <span className="brand-copy">
        <strong>{t.brand}</strong>
        {compact ? null : <small>{t.tagline}</small>}
      </span>
    </Link>
  );
}

export function Header({ locale }: { locale: Locale }) {
  const t = text(locale);
  const links = mainLinks(locale);

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Brand locale={locale} />
        <PrimaryNav items={links} label={t.mainNav} />
        <div className="nav-actions">
          <AuthNav locale={locale} />
          <ThemeToggle locale={locale} />
          <LocaleSwitch locale={locale} />
          <MobileMenu
            label={t.menu}
            items={[...links, { href: `/${locale}/ask`, label: t.ask }, { href: `/${locale}/account`, label: t.account }]}
          />
        </div>
      </div>
    </header>
  );
}

export function Footer({ locale }: { locale: Locale }) {
  const t = text(locale);
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-main">
          <div className="footer-brand">
            <Brand locale={locale} />
            <p>{t.footerIntro}</p>
            <Link className="button button-gold button-small" href={`/${locale}/ask`}>{t.ask} <ArrowRight size={15} /></Link>
          </div>
          <nav className="footer-column" aria-label={t.explore}>
            <strong>{t.explore}</strong>
            <Link href={`/${locale}/fatwas`}>{t.library}</Link>
            <Link href={`/${locale}/assistant`}>{t.assistant}</Link>
            <Link href={`/${locale}/scholars`}>{t.scholars}</Link>
            <Link href={`/${locale}/ask`}>{t.ask}</Link>
          </nav>
          <nav className="footer-column" aria-label={t.trust}>
            <strong>{t.trust}</strong>
            <Link href={`/${locale}/methodology`}>{t.methodology}</Link>
            <Link href={`/${locale}/verification`}>{t.verification}</Link>
            <Link href={`/${locale}/privacy`}>{t.privacy}</Link>
          </nav>
          <nav className="footer-column" aria-label={t.more}>
            <strong>{t.more}</strong>
            <Link href={`/${locale}/about`}>{t.about}</Link>
            <Link href={`/${locale}/contact`}>{t.contact}</Link>
            <Link href={`/${locale}/terms`}>{t.terms}</Link>
          </nav>
        </div>
        <p className="footer-disclaimer">{t.disclaimer}</p>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Universe of Ilm</span>
          <span>{t.motto}</span>
        </div>
      </div>
    </footer>
  );
}

/** Standard page frame: header, main landmark, footer. */
export function PageShell({ locale, children, className }: { locale: Locale; children: React.ReactNode; className?: string }) {
  return (
    <div className="page-frame">
      <Header locale={locale} />
      <main className={['site-shell', className].filter(Boolean).join(' ')}>{children}</main>
      <Footer locale={locale} />
    </div>
  );
}

export function PageHeading({ kicker, title, intro, children }: { kicker: string; title: string; intro?: string; children?: React.ReactNode }) {
  return (
    <header className="page-heading">
      <p className="section-kicker">{kicker}</p>
      <h1>{title}</h1>
      {intro ? <p className="page-intro">{intro}</p> : null}
      {children}
    </header>
  );
}

/* ---------- content blocks ---------- */

export function FatwaCard({ fatwa, locale }: { fatwa: Fatwa; locale: Locale }) {
  const t = text(locale);
  const href = `/${locale}/fatwas/${fatwa.id}`;

  return (
    <article className="fatwa-card">
      <div className="card-meta">
        <span className="chip">{humanize(fatwa.methodology) || t.published}</span>
        {fatwa.language !== locale ? <span className="chip chip-quiet">{languageName(fatwa.language, locale)}</span> : null}
      </div>
      <h3><Link className="card-link" href={href}>{fatwa.title}</Link></h3>
      <p className="question-preview">{fatwa.question}</p>
      <div className="card-footer">
        <span className="card-author"><span className="avatar avatar-sm" aria-hidden="true">{initials(fatwa.scholar.name)}</span>{fatwa.scholar.name}</span>
        {fatwa.published_at ? <time dateTime={fatwa.published_at}>{formatDate(fatwa.published_at, locale)}</time> : null}
      </div>
    </article>
  );
}

export function CategoryList({ categories, locale }: { categories: Category[]; locale: Locale }) {
  const t = text(locale);
  if (!categories.length) return null;

  return (
    <section className="section category-section" aria-labelledby="category-title">
      <div className="section-heading">
        <div>
          <p className="section-kicker">{locale === 'bn' ? 'বিষয়সমূহ' : 'Topics'}</p>
          <h2 id="category-title">{t.categories}</h2>
        </div>
        <Link className="text-link" href={`/${locale}/fatwas`}>{t.library} <ArrowRight size={15} /></Link>
      </div>
      <div className="category-grid">
        {categories.map((category, index) => (
          <Link key={category.slug} href={`/${locale}/fatwas?category=${category.slug}`} className="category-tile">
            <span className="category-index">{formatNumber(index + 1, locale).padStart(2, locale === 'bn' ? '০' : '0')}</span>
            <span className="category-name">{locale === 'bn' ? category.name_bn : category.name_en}</span>
            <ArrowRight size={16} className="category-arrow" />
          </Link>
        ))}
      </div>
    </section>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="empty-state">
      <span className="empty-mark"><StarMark size={22} /></span>
      <h3>{title}</h3>
      {body ? <p>{body}</p> : null}
      {action}
    </div>
  );
}
