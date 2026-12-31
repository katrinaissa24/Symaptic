import type { Metadata } from 'next';
import { Bricolage_Grotesque, Geist, IBM_Plex_Sans_Arabic } from 'next/font/google';
import { connection } from 'next/server';
import { Analytics } from '@vercel/analytics/next';
import { LeaveGuard } from '@/components/ui/LeaveGuard';
import './globals.css';

// adjustFontFallback is off on purpose. It would add an Arial stand-in ahead of the
// Arabic font, and Arial covers Arabic, so Plex would never be used.
// subsets are only what loads up front. Other letters still arrive when a page uses them.
const geist = Geist({ subsets: ['latin'], variable: '--geist', adjustFontFallback: false });
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], axes: ['opsz'], variable: '--bricolage', adjustFontFallback: false });
const arabic = IBM_Plex_Sans_Arabic({ subsets: ['arabic'], weight: ['400', '500', '600', '700'], variable: '--arabic', preload: false, adjustFontFallback: false });

export const metadata: Metadata = {
  title: 'Symaptic',
  description: 'Symaptic is the simplest way to brainstorm. Get everything out, then watch it take shape.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The Content Security Policy uses a fresh nonce per request, so pages render per request.
  await connection();
  return (
    <html lang="en" className={`${geist.variable} ${bricolage.variable} ${arabic.variable}`}>
      <body>
        {children}
        <LeaveGuard />
        <Analytics />
      </body>
    </html>
  );
}
