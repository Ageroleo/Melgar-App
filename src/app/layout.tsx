import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/plus-jakarta-sans';
import './globals.css';
import { BARANGAY_INFO } from '@/lib/constants/barangay';

export const metadata: Metadata = {
  title: {
    default: `${BARANGAY_INFO.name} — Digital Portal`,
    template: `%s | ${BARANGAY_INFO.name}`,
  },
  description: `Official mobile-first digital citizen portal for ${BARANGAY_INFO.name}, ${BARANGAY_INFO.municipality}. Request barangay certificates, stay informed on Sitio announcements, file confidential incident reports, and reserve barangay facilities.`,
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#3B82F6',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F8FAFC] text-[#0F172A] antialiased selection:bg-[#DBEAFE] selection:text-[#1D4ED8]">
        {children}
      </body>
    </html>
  );
}
