import { NextResponse } from 'next/server';

/** Error con un mensaje pensado para mostrarse al usuario y su código HTTP. */
export class AppError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

/** Respuesta de error de la API. Los fallos inesperados se registran, pero no se exponen al navegador. */
export function errorResponse(error: unknown, fallback: string) {
  if (error instanceof AppError) {
    return NextResponse.json({ success: false, error: error.message }, { status: error.status });
  }
  console.error(`${fallback}:`, error);
  return NextResponse.json({ success: false, error: fallback }, { status: 500 });
}
