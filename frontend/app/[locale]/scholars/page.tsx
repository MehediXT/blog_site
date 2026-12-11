import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, GlobeIcon } from '../../../components/icons';
import { EmptyState, initials, languageName, PageHeading, PageShell } from '../../../components/site';
import { getScholars, isLocale, type Locale } from '../../../lib/api';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const isBangla = locale === 'bn';
  return {
    title: isBangla ? 'আলেমগণ' : 'Scholars',
    description: isBangla ? 'ইউনিভার্স অব ইলমের যাচাইকৃত আলেমদের পরিচিতি।' : 'Meet the verified scholars who write and review answers on Universe of Ilm.',
    alternates: { canonical: `/${isBangla ? 'bn' : 'en'}/scholars`, languages: { bn: '/bn/scholars', en: '/en/scholars' } },
  };
}

function asList(value: string[] | string) {
  return (Array.isArray(value) ? value : value.split(',')).map((item) => item.trim()).filter(Boolean);
}

export default async function ScholarsPage({ params }: Props) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const data = await getScholars();
  const scholars = data?.results || [];
  const isBangla = locale === 'bn';

  return (
    <PageShell locale={locale} className="directory-page">
      <PageHeading
        kicker={isBangla ? 'আলেমদের পরিচিতি' : 'Our scholars'}
        title={isBangla ? 'যাঁরা জ্ঞানের যত্ন নেন' : 'The people behind the answers'}
        intro={isBangla ? 'প্রতিটি আলেমের যোগ্যতা প্রশাসনিকভাবে যাচাই করা হয়েছে। তাঁদের অভিজ্ঞতা, বিষয় ও ভাষা সম্পর্কে জানুন।' : 'Every scholar listed here has had their credentials verified. Learn about their background, specialties, and languages.'}
      />

      {scholars.length ? (
        <div className="scholar-directory">
          {scholars.map((scholar) => (
            <article className="directory-card" key={scholar.id}>
              <div className="directory-card-top">
                <span className="avatar avatar-lg" aria-hidden="true">{initials(scholar.name)}</span>
                <div>
                  <h2><Link className="card-link" href={`/${locale}/scholars/${scholar.id}`}>{scholar.name}</Link></h2>
                  {scholar.institution ? <p className="directory-institution">{scholar.institution}</p> : null}
                </div>
              </div>
              {asList(scholar.specialties).length ? <ul className="tag-list">{asList(scholar.specialties).slice(0, 4).map((item) => <li key={item}>{item}</li>)}</ul> : null}
              <div className="directory-card-footer">
                <span><GlobeIcon size={14} />{asList(scholar.languages).map((code) => languageName(code, locale)).join(' · ')}</span>
                <span className="text-link" aria-hidden="true">{isBangla ? 'প্রোফাইল' : 'Profile'} <ArrowRight size={14} /></span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState title={isBangla ? 'এখনও কোনো আলেম প্রোফাইল প্রকাশিত হয়নি।' : 'No scholar profiles are published yet.'} />
      )}

      <section className="join-band">
        <div>
          <p className="section-kicker">{isBangla ? 'আলেমদের জন্য' : 'For scholars'}</p>
          <h2>{isBangla ? 'আমাদের সঙ্গে জ্ঞানের সেবায় যুক্ত হোন' : 'Serve the community with us'}</h2>
          <p>{isBangla ? 'যোগ্যতা যাচাইয়ের জন্য প্রোফাইল জমা দিন। অনুমোদনের পর আপনার প্রোফাইল এখানে দেখা যাবে।' : 'Submit your credentials for verification. Approved profiles appear in this directory.'}</p>
        </div>
        <Link className="button" href={`/${locale}/scholar/apply`}>{isBangla ? 'স্কলার প্রোফাইল তৈরি করুন' : 'Apply as a scholar'} <ArrowRight size={16} /></Link>
      </section>
    </PageShell>
  );
}
