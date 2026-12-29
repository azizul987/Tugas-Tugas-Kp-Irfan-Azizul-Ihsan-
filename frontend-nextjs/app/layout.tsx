import type { Metadata } from 'next';
import { Nunito, Pacifico } from 'next/font/google';
import './globals.css';

const nunito = Nunito({
  subsets: ['latin'],
  weight: ['400', '600', '700', '800', '900'],
  variable: '--font-nunito',
});

const pacifico = Pacifico({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-pacifico',
});

export const metadata: Metadata = {
  title: 'Frame it! — Frame your best moment',
  description: 'Online photobooth migrated to Next.js, Express, and Angular',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${nunito.variable} ${pacifico.variable}`}>
      <body>{children}</body>
    </html>
  );
}
