import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'S3Lens - S3 Explorer',
  description: 'Simple S3 bucket explorer with limited access',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
