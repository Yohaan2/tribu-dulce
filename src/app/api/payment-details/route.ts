import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth/withAuth';

/** Datos para recibir pagos. Viven en el servidor porque el JavaScript de la app se descarga sin iniciar sesión. */
export const GET = withAuth(() =>
  NextResponse.json({ success: true, data: process.env.PAYMENT_DETAILS?.trim() || null })
);
