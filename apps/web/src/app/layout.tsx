import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Fira_Sans } from 'next/font/google';
import { getServerI18n } from '@/lib/i18n-server';
import { Providers } from './providers';
import './globals.css';

const font = Fira_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-fira-sans',
});

export const metadata: Metadata = {
  title: {
    default: 'BonusCard - Digital Loyalty Platform',
    template: '%s | BonusCard',
  },
  description:
    'Create digital stamp cards and loyalty programs for your business. NFC, QR, and POS integrations. Free to start.',
  metadataBase: new URL('https://bonuscard.app'),
  openGraph: {
    title: 'BonusCard - Digital Loyalty Platform',
    description:
      'Create digital stamp cards and loyalty programs for your business. NFC, QR, and POS integrations.',
    siteName: 'BonusCard',
    type: 'website',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { locale, messages } = await getServerI18n();

  return (
    <html lang={locale} className={`${font.variable} ${font.className}`} suppressHydrationWarning>
      <body className="bg-background text-foreground">
        <Providers locale={locale} messages={messages}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
