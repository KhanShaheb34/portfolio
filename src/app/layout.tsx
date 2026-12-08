import type { Metadata } from 'next';
import { Instrument_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { Analytics } from '@vercel/analytics/next';
import SiteFooter from '@/components/site/SiteFooter';
import { PRE_PAINT_SCRIPT } from '@/lib/theme';
import PosthogProvider from './posthog-provider';

const instrumentSans = Instrument_Sans({
  variable: '--font-instrument',
  subsets: ['latin'],
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-jetbrains',
  subsets: ['latin'],
  display: 'swap',
  weight: '400',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://shakirul.com'),
  title: 'Shakirul Hasan Khan',
  description:
    "Software engineer in Bangladesh. I work on Peaches at Ramble and write Montu Mia's System Design.",
  keywords: [
    'Shakirul Hasan Khan',
    'Software Engineer',
    'Ramble',
    'Peaches',
    'Thinking Lab',
    'Montu Mia',
    'React',
    'Next.js',
    'TypeScript',
    'Python',
    'Swift',
  ],
  authors: [{ name: 'Shakirul Hasan Khan' }],
  creator: 'Shakirul Hasan Khan',
  publisher: 'Shakirul Hasan Khan',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://shakirul.com',
    title: 'Shakirul Hasan Khan',
    description:
      "Software engineer in Bangladesh. I work on Peaches at Ramble and write Montu Mia's System Design.",
    siteName: 'Shakirul Hasan Khan',
    images: [
      {
        url: 'https://shakirul.com/opengraph-image',
        width: 1200,
        height: 630,
        alt: 'Shakirul Hasan Khan, software engineer',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Shakirul Hasan Khan',
    description:
      "Software engineer in Bangladesh. I work on Peaches at Ramble and write Montu Mia's System Design.",
    site: '@shaakirul',
    creator: '@shaakirul',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: '/icons/favicon-32x32.png',
    shortcut: '/icons/favicon-16x16.png',
    apple: '/icons/apple-touch-icon.png',
    other: [
      {
        rel: 'icon',
        type: 'image/x-icon',
        url: '/icons/favicon.ico',
      },
    ],
  },
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: Fixed string that sets the theme before the first paint
          dangerouslySetInnerHTML={{ __html: PRE_PAINT_SCRIPT }}
        />
      </head>
      <body
        className={`${instrumentSans.variable} ${jetbrainsMono.variable} antialiased`}
      >
        <PosthogProvider>
          {children}
          <SiteFooter />
        </PosthogProvider>
        <Analytics />
      </body>
    </html>
  );
}
