import { NextResponse } from 'next/server';

/** Versión que sirve el servidor. Una app abierta la compara con la suya para saber si hay otra nueva. */
export function GET() {
  return NextResponse.json({ version: process.env.APP_VERSION }, { headers: { 'Cache-Control': 'no-store' } });
}
