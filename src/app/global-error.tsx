'use client';

import './globals.css';
import ErrorPage from './error';

/** Reemplaza a la página entera cuando falla el propio layout, por eso incluye html y body. */
export default function GlobalError({ error }: { error: unknown }) {
  return (
    <html lang="es">
      <body>
        <title>Error - Tribu Dulce</title>
        <ErrorPage error={error} />
      </body>
    </html>
  );
}
