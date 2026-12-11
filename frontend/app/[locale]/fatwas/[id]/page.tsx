import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FatwaActions } from '../../../../components/fatwa-actions';
import { ArrowRight, ClockIcon, GlobeIcon, ShieldIcon } from '../../../../components/icons';
import { formatDate, humanize, initials, languageName, PageShell, readingMinutes, text } from '../../../../components/site';
import { getFatwa, isLocale, type Locale } from '../../../../lib/api';

type Props = { params: Promise<{ locale: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale, id } = await params;
  if (!isLocale(rawLocale)) return {};
  const data = await getFatwa(rawLocale, id);
  if (!data?.fatwa) return {};
  const description = data.fatwa.question.replace(/\s+/g, ' ').slice(0, 160);
  return {
    title: data.fatwa.title,
    description,
    alternates: { canonical: `/${data.fatwa.language === 'en' ? 'en' : 'bn'}/fatwas/${id}` },
    openGraph: { type: 'article', title: data.fatwa.title, description, publishedTime: data.fatwa.published_at || undefined, authors: [data.fatwa.scholar.name] },
    twitter: { card: 'summary_large_image', title: data.fatwa.title, description },
  };
}

export default async function FatwaDetail({ params }: Props) {
  const { locale: rawLocale, id } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const data = await getFatwa(locale, id);
  if (!data?.fatwa) notFound();
  const fatwa = data.fatwa;
  const t = text(locale);
  const isBangla = locale === 'bn';
  const references = (Array.isArray(fatwa.references) ? fatwa.references : [fatwa.references]).filter(Boolean);
  const minutes = readingMinutes(`${fatwa.question} ${fatwa.answer}`, locale);
  const otherLanguage = fatwa.language !== locale;

  // QAPage structured data lets search engines show the reviewed answer.
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'QAPage',
    mainEntity: {
      '@type': 'Question',
      name: fatwa.title,
      text: fatwa.question,
      answerCount: 1,
      datePublished: fatwa.published_at || undefined,
      inLanguage: fatwa.language,
      acceptedAnswer: {
        '@type': 'Answer',
        text: fatwa.answer,
        datePublished: fatwa.published_at || undefined,
        author: { '@type': 'Person', name: fatwa.scholar.name },
      },
    },
  };

  return (
    <PageShell locale={locale} className="detail-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />

      <nav className="breadcrumbs" aria-label={isBangla ? 'অবস্থান' : 'Breadcrumb'}>
        <Link href={`/${locale}`}>{isBangla ? 'প্রচ্ছদ' : 'Home'}</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/${locale}/fatwas`}>{t.library}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{fatwa.title}</span>
      </nav>

      <div className="detail-layout">
        <article className="fatwa-detail" lang={fatwa.language}>
          <header className="detail-header">
            <div className="detail-meta">
              <span className="chip chip-success"><ShieldIcon size={14} />{t.published}</span>
              {fatwa.methodology ? <span className="chip">{humanize(fatwa.methodology)}</span> : null}
              <span className="detail-meta-item"><ClockIcon size={14} />{isBangla ? `${minutes} মিনিট পড়া` : `${minutes} min read`}</span>
            </div>
            <h1>{fatwa.title}</h1>
            {otherLanguage ? (
              <p className="language-notice" lang={locale}><GlobeIcon size={16} />{isBangla ? `এই উত্তরটি ${languageName(fatwa.language, locale)} ভাষায় প্রকাশিত।` : `This answer is published in ${languageName(fatwa.language, locale)}.`}</p>
            ) : null}
          </header>

          <section className="question-block" aria-labelledby="question-heading">
            <p className="section-kicker" id="question-heading">{isBangla ? 'প্রশ্ন' : 'Question'}</p>
            <p>{fatwa.question}</p>
          </section>

          <section className="answer-block" aria-labelledby="answer-heading">
            <p className="section-kicker" id="answer-heading">{isBangla ? 'পর্যালোচিত উত্তর' : 'Reviewed answer'}</p>
            <div className="rich-copy">{fatwa.answer}</div>
          </section>

          {references.length ? (
            <section className="references" aria-labelledby="references-heading">
              <h2 id="references-heading">{t.references}</h2>
              <ol>{references.map((reference, index) => <li key={`${reference}-${index}`}>{reference}</li>)}</ol>
            </section>
          ) : null}
        </article>

        <aside className="detail-aside">
          <div className="aside-card">
            <p className="aside-label">{t.scholar}</p>
            <Link className="aside-scholar" href={`/${locale}/scholars/${fatwa.scholar.id}`}>
              <span className="avatar avatar-lg" aria-hidden="true">{initials(fatwa.scholar.name)}</span>
              <span><strong>{fatwa.scholar.name}</strong><small>{isBangla ? 'প্রোফাইল দেখুন' : 'View profile'}</small></span>
            </Link>
            {fatwa.published_at ? (
              <dl className="aside-facts">
                <div><dt>{isBangla ? 'প্রকাশিত' : 'Published'}</dt><dd><time dateTime={fatwa.published_at}>{formatDate(fatwa.published_at, locale, 'long')}</time></dd></div>
                <div><dt>{isBangla ? 'ভাষা' : 'Language'}</dt><dd>{languageName(fatwa.language, locale)}</dd></div>
              </dl>
            ) : null}
            <FatwaActions publicationId={fatwa.id} locale={locale} />
          </div>
          <div className="aside-card aside-assurance">
            <ShieldIcon size={20} />
            <p>{isBangla ? 'প্রকাশের আগে ভিন্ন একজন যোগ্য আলেম এই উত্তরটি স্বতন্ত্রভাবে পর্যালোচনা করেছেন।' : 'A different qualified scholar independently reviewed this answer before it was published.'}</p>
            <Link className="text-link" href={`/${locale}/methodology`}>{isBangla ? 'পদ্ধতি জানুন' : 'How review works'} <ArrowRight size={14} /></Link>
          </div>
          <div className="aside-card aside-ask">
            <p>{isBangla ? 'আপনার পরিস্থিতি আলাদা?' : 'Is your situation different?'}</p>
            <Link className="button button-small" href={`/${locale}/ask`}>{t.ask}</Link>
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
