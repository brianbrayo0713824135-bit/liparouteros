import { NextResponse } from 'next/server';

const INSTALLER_URL =
  'https://github.com/brianbrayo0713824135-bit/liparouteros/releases/download/v2.0.0/LipaRouter%20OS%20Installer%20Setup%202.0.0.exe';

export async function GET() {
  // Initiate a real browser download via a 302 redirect to the installer
  // asset. The browser follows the redirect and downloads the file with a
  // proper filename; no GitHub release page is ever shown to the visitor.
  return NextResponse.redirect(INSTALLER_URL, 302);
}