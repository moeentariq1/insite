import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import { DataProvider } from '@/lib/data/DataProvider';
import { SITE_URL } from '@/lib/site';
import '@/styles/tokens.css';
import '@/styles/base.css';
import '@/styles/screens.css';
import '@/styles/motion.css';
import '@/styles/app.css';

const archivo = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-archivo',
  display: 'swap',
});


export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Insite: your running times, ranked', template: '%s · Insite' },
  description: 'Every PB attempt, lined up. Bests from 1k to the marathon, or any distance you type, ranked, with progression over time and any two runs compared km by km.',
  openGraph: {
    title: 'Insite: your running times, ranked',
    description: 'Every attempt at a distance, ranked, and any two runs compared km by km.',
    type: 'website',
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ececec',
};

// Light is the default. Applies a saved dark or match-device choice before first paint so there
// is no flash. Static string, no user input.
const THEME_BOOT = `try{var t=localStorage.getItem('insite.theme');if(t==='dark'||t==='system')document.documentElement.setAttribute('data-theme',t)}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en-GB" className={archivo.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body>
        <DataProvider>{children}</DataProvider>
      </body>
    </html>
  );
}
