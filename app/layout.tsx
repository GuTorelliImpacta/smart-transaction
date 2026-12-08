import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/sora';
import '@fontsource-variable/jetbrains-mono';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';
import { Providers } from '@/components/layout/providers';
import { RegisterSW } from '@/components/layout/register-sw';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'Smart Transaction — Seu estoque no controle, em tempo real', template: '%s · Smart Transaction' },
  description:
    'Cadastre seus produtos, registre entradas e saídas pelo celular e saiba na hora o que repor e quanto dinheiro está parado no estoque.',
  applicationName: 'Smart Transaction',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Smart Transaction', statusBarStyle: 'black-translucent' },
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: 'Smart Transaction',
    title: 'Smart Transaction — Seu estoque no controle, em tempo real',
    description: 'Controle de estoque para pequenos comércios, pelo celular. Teste 14 dias grátis.',
  },
  twitter: { card: 'summary_large_image' },
  icons: { icon: [{ url: '/icons/icon.svg', type: 'image/svg+xml' }], apple: '/icons/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F7F8FC' },
    { media: '(prefers-color-scheme: dark)', color: '#0A1024' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-control focus:bg-surface focus:px-3 focus:py-2">
          Pular para o conteúdo
        </a>
        <Providers>{children}</Providers>
        <RegisterSW />
        <Analytics />
      </body>
    </html>
  );
}
