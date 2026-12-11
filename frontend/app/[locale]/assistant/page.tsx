import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AssistantChat } from '../../../components/assistant';
import { PageShell } from '../../../components/site';
import { isLocale, type Locale } from '../../../lib/api';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const isBangla = locale === 'bn';
  return {
    title: isBangla ? 'এআই সহকারী' : 'AI assistant',
    description: isBangla
      ? 'প্রকাশিত ও পর্যালোচিত ফতোয়া থেকে আপনার প্রশ্নের উত্তর খুঁজুন।'
      : 'Find answers to your question in our published, reviewed fatwas.',
    alternates: { canonical: `/${isBangla ? 'bn' : 'en'}/assistant`, languages: { bn: '/bn/assistant', en: '/en/assistant' } },
  };
}

export default async function AssistantPage({ params }: Props) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  return <PageShell locale={locale} className="assistant-main"><AssistantChat locale={locale} /></PageShell>;
}
