import type { Metadata, Viewport } from 'next';
// Fonts ship with the app (npm), so builds never depend on Google Fonts.
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/fraunces';
import './globals.css';
import { ToastProvider } from '@/components/ui';
import { PwaRegister } from '@/components/Pwa';

export const metadata: Metadata = {
  title: 'Tirupati Flat — Admin',
  description: 'Bookings for our 2-bedroom flat in Tirupati. For admins only.',
  manifest: '/manifest.webmanifest',
  applicationName: 'Tirupati Flat',
  appleWebApp: { capable: true, title: 'Tirupati Flat', statusBarStyle: 'default' },
  icons: {
    icon: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: '/icons/apple-touch-icon.png',
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#7A2018',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col font-sans">
        <ToastProvider>{children}</ToastProvider>
        <PwaRegister />
      </body>
    </html>
  );
}
