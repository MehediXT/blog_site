import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, ShieldIcon } from '../../../../components/icons';
import { EmptyState, FatwaCard, initials, languageName, PageShell } from '../../../../components/site';
import { getFatwas, getJsonScholar, isLocale, type Locale } from '../../../../lib/api';

function asList(value: string[] | string | undefined) {
  if (!value) return [];
  return (Array.isArray(value) ? value : value.split(',')).map((item) => item.trim()).filter(Boolean);
}

type Props = { params: Promise<{ locale: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale, id } = await params;
  if (!isLocale(rawLocale)) return {};
  const data = await getJsonScholar(id);
  if (!data?.scholar) return {};
  const scholar = data.scholar;
  const description = scholar.biography?.replace(/\s+/g, ' ').slice(0, 160) || `${scholar.name} — verified scholar at Universe of Ilm.`;
  return {
    title: scholar.name,
    description,
    alternates: { canonical: `/${rawLocale}/scholars/${id}` },
    openGraph: { type: 'profile', title: scholar.name, description },
    twitter: { card: 'summary', title: scholar.name, description },
  };
}

export default async function ScholarDetailPage({ params }: Props) {
  const { locale: rawLocale, id } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const [data, fatwaData] = await Promise.all([getJsonScholar(id), getFatwas('', '', '', '', id, 6)]);
  if (!data?.scholar) notFound();
  const scholar = data.scholar;
  const isBangla = locale === 'bn';
  const specialties = asList(scholar.specialties);
  const languages = asList(scholar.languages);
  const qualifications = typeof scholar.qualifications === 'string' ? scholar.qualifications : asList(scholar.qualifications).join('\n');
  const answers = fatwaData?.results || [];

  return (
    <PageShell locale={locale} className="scholar-detail-page">
      <Link className="back-link" href={`/${locale}/scholars`}><ArrowLeft size={15} /> {isBangla ? 'সব আলেম' : 'All scholars'}</Link>

      <section className="profile-hero">
        <span className="avatar avatar-xl" aria-hidden="true">{initials(scholar.name)}</span>
        <div>
          <p className="chip chip-success"><ShieldIcon size={14} />{isBangla ? 'যাচাইকৃত আলেম' : 'Verified scholar'}</p>
          <h1>{scholar.name}</h1>
          {scholar.institution ? <p className="directory-institution">{scholar.institution}</p> : null}
        </div>
      </section>

      <div className="profile-layout">
        <div className="profile-main">
          {scholar.biography ? (
            <section>
              <h2>{isBangla ? 'পরিচিতি' : 'About'}</h2>
              <p className="profile-biography">{scholar.biography}</p>
            </section>
          ) : null}
          {qualifications ? (
            <section>
              <h2>{isBangla ? 'যোগ্যতা' : 'Qualifications'}</h2>
              <p className="profile-biography">{qualifications}</p>
            </section>
          ) : null}
        </div>
        <aside className="aside-card profile-facts">
          {specialties.length ? <div><p className="aside-label">{isBangla ? 'বিশেষত্ব' : 'Specialties'}</p><ul className="tag-list">{specialties.map((item) => <li key={item}>{item}</li>)}</ul></div> : null}
          {languages.length ? <div><p className="aside-label">{isBangla ? 'ভাষা' : 'Languages'}</p><p>{languages.map((code) => languageName(code, locale)).join(' · ')}</p></div> : null}
          <div><p className="aside-label">{isBangla ? 'প্রকাশিত উত্তর' : 'Published answers'}</p><p className="profile-count">{fatwaData ? fatwaData.count : '—'}</p></div>
        </aside>
      </div>

      <section className="section" aria-labelledby="scholar-answers">
        <div className="section-heading">
          <div><p className="section-kicker">{isBangla ? 'উত্তরসমূহ' : 'Answers'}</p><h2 id="scholar-answers">{isBangla ? 'এই আলেমের সাম্প্রতিক উত্তর' : 'Recent answers by this scholar'}</h2></div>
          {fatwaData && fatwaData.count > answers.length ? <Link className="text-link" href={`/${locale}/fatwas?scholar=${scholar.id}`}>{isBangla ? 'সব দেখুন' : 'See all'} <ArrowRight size={15} /></Link> : null}
        </div>
        {answers.length ? <div className="fatwa-grid">{answers.map((fatwa) => <FatwaCard key={fatwa.id} fatwa={fatwa} locale={locale} />)}</div> : <EmptyState title={isBangla ? 'এখনও কোনো উত্তর প্রকাশিত হয়নি।' : 'No answers published yet.'} />}
      </section>
    </PageShell>
  );
}
