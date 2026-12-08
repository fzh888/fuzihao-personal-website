import type { Metadata } from 'next';
import './globals.css';
import { Navbar } from '@/components/navbar';
import { Footer } from '@/components/footer';
import { CyberGridBg } from '@/components/cyber-grid-bg';
import SwarmCursor from '@/components/swarm-cursor';
import { SystemStatusBar } from '@/components/system-status-bar';
import { IterationProgress } from '@/components/iteration-progress';
import { FontPreload } from '@/components/font-preload';
import { BackToTop } from '@/components/back-to-top';
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from '@/lib/site';
import { PALETTE } from '@/lib/palette';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Banana | 工业机器人工程师 & 视觉内容创作者',
    template: '%s | Banana',
  },
  description: SITE_DESCRIPTION,
  keywords: [
    'Banana',
    '付子豪',
    '机器人工程师',
    'FANUC',
    'ABB',
    'PLC',
    '视频剪辑',
    '个人网站',
  ],
  authors: [{ name: 'Banana' }],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'Banana | 从产线调试到内容交付',
    description: '工业机器人现场交付工程师 & 视觉内容全栈创作者',
    locale: 'zh_CN',
    type: 'website',
    url: '/',
    siteName: SITE_NAME,
    images: [
      {
        url: absoluteUrl('/opengraph-image'),
        width: 1200,
        height: 630,
        alt: 'Banana 个人网站',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Banana | 从产线调试到内容交付',
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="dark" suppressHydrationWarning>
      <FontPreload />
      <body className="antialiased min-h-screen flex flex-col bg-[var(--background-deep)]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Person',
              name: '付子豪',
              alternateName: SITE_NAME,
              url: SITE_URL,
              jobTitle: '工业机器人工程师 / 视觉内容创作者',
              knowsAbout: ['FANUC', 'ABB', 'PLC', '视频剪辑', '视觉设计'],
            }).replace(/</g, '\\u003c'),
          }}
        />
        {/* Persistent background systems */}
        <CyberGridBg />
        <div className="pointer-events-none fixed inset-0 z-0">
          <SwarmCursor
            color={PALETTE.primary.hex}
            accentColor={PALETTE.accent.hex}
          />
        </div>
        <SystemStatusBar />
        <IterationProgress />

        {/* Scanlines overlay */}
        <div className="fixed inset-0 pointer-events-none z-[1] scanlines opacity-30" />

        <Navbar />
        <main className="flex-1 relative z-10 pt-6">
          {children}
        </main>
        <Footer />
        <BackToTop />
      </body>
    </html>
  );
}
