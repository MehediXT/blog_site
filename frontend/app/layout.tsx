import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Inter, Newsreader, Noto_Sans_Bengali, Noto_Serif_Bengali } from 'next/font/google';
import { headers } from 'next/headers';
import { themeScript } from '../lib/theme';

// Latin text uses Inter / Newsreader; Bengali glyphs fall through to the Noto
// families in the same stack, so one set of CSS rules serves both locales.
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const newsreader = Newsreader({ subsets: ['latin'], variable: '--font-newsreader', display: 'swap', style: ['normal', 'italic'] });
const notoSansBengali = Noto_Sans_Bengali({ subsets: ['bengali'], variable: '--font-noto-sans-bn', display: 'swap' });
const notoSerifBengali = Noto_Serif_Bengali({ subsets: ['bengali'], variable: '--font-noto-serif-bn', display: 'swap' });

export const viewport: Viewport = {
  themeColor: '#0e3b2e',
  width: 'device-width',
  initialScale: 1,
};

export async function generateMetadata(): Promise<Metadata> {
  const incomingHeaders = await headers();
  const host = incomingHeaders.get('x-forwarded-host') || incomingHeaders.get('host') || 'localhost:3000';
  const protocol = incomingHeaders.get('x-forwarded-proto') || (host.startsWith('localhost') ? 'http' : 'https');
  const baseUrl = `${protocol}://${host}`;
  const title = 'Universe of Ilm';
  const description = 'Reviewed Islamic guidance in Bangla and English, with privacy and independent scholarly review built in.';

  return {
    metadataBase: new URL(baseUrl),
    title: { default: title, template: `%s — ${title}` },
    description,
    applicationName: title,
    keywords: ['Islamic guidance', 'fatwa', 'Bangla', 'scholars', 'reviewed answers'],
    openGraph: {
      type: 'website',
      siteName: title,
      title,
      description,
      images: [{ url: `${baseUrl}/og.png`, width: 1733, height: 907, alt: 'Universe of Ilm — reviewed guidance, shared with care' }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [`${baseUrl}/og.png`],
    },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = (await headers()).get('x-ilm-locale') === 'en' ? 'en' : 'bn';
  const fontClasses = [inter.variable, newsreader.variable, notoSansBengali.variable, notoSerifBengali.variable].join(' ');
  return (
    // The theme script sets data-theme before React hydrates, so the server
    // markup intentionally differs from the client on that one attribute.
    <html lang={locale} className={fontClasses} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a className="skip-link" href="#site-content">{locale === 'bn' ? 'মূল বিষয়ে যান' : 'Skip to content'}</a>
        <div id="site-content">{children}</div>
      </body>
    </html>
  );
}
