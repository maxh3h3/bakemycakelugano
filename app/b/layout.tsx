import type { Metadata } from 'next';
import { inter, playfair } from '@/lib/fonts';
import '@/app/globals.css';

// Business order pages (/b/<token>). Outside [locale] on purpose: no site
// header, no chat widget, and no Google/Meta tags, which would send the
// secret URL to third parties.

export const metadata: Metadata = {
  title: 'Ordini | Bake My Cake',
  robots: { index: false, follow: false, nocache: true },
  referrer: 'no-referrer',
  icons: { icon: '/images/icons/bmk_logo.png' },
};

export default function BusinessLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it" className={`${inter.variable} ${playfair.variable}`} suppressHydrationWarning>
      <body className="antialiased bg-cream-50 font-body text-charcoal-900">{children}</body>
    </html>
  );
}
