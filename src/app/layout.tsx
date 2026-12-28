import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Providers from "@/app/providers";
import { THEME_COLOR } from "@/lib/brand";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
};

const title = 'Tribu Dulce - Gestión de Ventas';
const description = 'Gestión de ventas y cuentas por cobrar';

export const metadata: Metadata = {
  metadataBase: new URL('https://tribu-dulce.shop'),
  title,
  description,
  applicationName: 'Tribu Dulce',
  // Herramienta interna: no debe aparecer en buscadores
  robots: { index: false, follow: false },
  openGraph: {
    title: 'Tribu Dulce',
    description,
    url: '/',
    siteName: 'Tribu Dulce',
    locale: 'es_VE',
    type: 'website',
    images: [{ url: '/share.png', width: 1200, height: 630, alt: 'Tribu Dulce' }],
  },
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/icon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: [{ url: '/icon-192x192.png', sizes: '192x192', type: 'image/png' }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background-alt text-foreground antialiased font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
