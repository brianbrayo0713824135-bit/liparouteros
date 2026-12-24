import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'LipaRouter OS — Unified ISP Operating System',
  description: 'One unified operating system for OpenWrt captive portals, vouchers, M-Pesa billing, and router management.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
