import type { Metadata } from 'next';
import '@fontsource-variable/dm-sans';
import './globals.css';

export const metadata: Metadata = {
  title: "Kidsnami | Kids' store Uganda",
  description:
    'Discover toys, clothes, books and more for little explorers. Shop in UGX and pay on delivery.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
