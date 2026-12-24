import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json(
    { error: 'Installer downloads are unavailable until a complete, hardware-verified Windows build is published.' },
    { status: 503 }
  );
}