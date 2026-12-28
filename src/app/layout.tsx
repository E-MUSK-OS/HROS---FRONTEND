import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { SocketProvider } from '@/context/SocketContext';
import { ToastProvider } from '@/components/ui/Toast';
import { ConfirmProvider } from '@/components/ui/ConfirmModal';
import { ThemeProvider } from '@/context/ThemeContext';
import { APP_NAME, APP_TAGLINE } from '@/config/app';
import { PwaInstallPrompt } from '@/components/pwa/PwaInstallPrompt';
import { ConnectionStatusMonitor } from '@/components/pwa/ConnectionStatusMonitor';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#021024',
};

export const metadata: Metadata = {
  title: `${APP_NAME} | ${APP_TAGLINE}`,
  description: `${APP_NAME} is a complete, secure enterprise ${APP_TAGLINE} platform.`,
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: APP_NAME,
  },
  icons: {
    icon: [
      { url: '/favicon.ico?v=3', sizes: 'any' },
      { url: '/icon.svg?v=3', type: 'image/svg+xml' },
      { url: '/icon.png?v=3', type: 'image/png', sizes: '32x32' },
    ],
    shortcut: '/favicon.ico?v=3',
    apple: [
      { url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" data-theme="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var saved = localStorage.getItem('hros_theme');
                var mode = (saved === 'light' || saved === 'dark' || saved === 'system') ? saved : 'system';
                var resolved = mode === 'system'
                  ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
                  : mode;
                document.documentElement.setAttribute('data-theme', resolved);
                document.documentElement.setAttribute('data-theme-mode', mode);
                document.documentElement.style.colorScheme = resolved;
                if (resolved === 'light') {
                  document.documentElement.classList.remove('dark');
                  document.documentElement.classList.add('light');
                } else {
                  document.documentElement.classList.add('dark');
                  document.documentElement.classList.remove('light');
                }
              } catch (e) {}
              window.addEventListener('beforeinstallprompt', function(e) {
                e.preventDefault();
                window.__HROS_DEFERRED_INSTALL_PROMPT = e;
                window.dispatchEvent(new CustomEvent('hros_install_prompt_ready'));
              });
            `,
          }}
        />
      </head>
      <body className="bg-slate-950 text-slate-100 min-h-screen min-h-[100dvh] overflow-x-clip antialiased selection:bg-brand-500 selection:text-brand-text transition-colors duration-200">
        <ThemeProvider>
          <ToastProvider>
            <ConfirmProvider>
              <AuthProvider>
                <SocketProvider>
                  {children}
                  <PwaInstallPrompt />
                  <ConnectionStatusMonitor />
                </SocketProvider>
              </AuthProvider>
            </ConfirmProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
