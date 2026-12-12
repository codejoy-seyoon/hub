import type { Metadata, Viewport } from "next";
import { isHubPwaEnabled } from '@/lib/pwa/config';
import HubPwaProvider from '@/components/pwa/HubPwaProvider';
import HubHeader from '@/components/one/HubHeader';
import { isHubSite } from '@/lib/one/hub-site';
import "./globals.css";

export const metadata: Metadata = {
  title: "BNI Korea Hub | THE REAL MBA",
  description: "BNI Korea 통합 허브 — 스토어 · 대관 예약 · 트레이닝 · 이북",
  ...(isHubPwaEnabled() ? {
    manifest: '/manifest.webmanifest',
    applicationName: 'BNI Hub',
    appleWebApp: { capable: true, title: 'BNI Hub', statusBarStyle: 'default' as const },
    icons: { apple: '/pwa/apple-touch-icon.png', icon: '/pwa/icon-192.png' },
  } : {}),
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, ...(isHubPwaEnabled() ? { themeColor: '#ffffff' } : {}) };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hub=isHubSite();
  const content=hub?<><HubHeader />{children}</>:children;
  return (
    <html lang="ko">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0&display=swap"
          rel="stylesheet"
        />
      </head>
      <body data-hub={hub?'true':undefined} className="min-h-screen bg-white text-bni-ink antialiased">
        {isHubPwaEnabled() ? <HubPwaProvider>{content}</HubPwaProvider> : content}
      </body>
    </html>
  );
}
