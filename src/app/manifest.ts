import type { MetadataRoute } from 'next';
import { THEME_COLOR } from '@/lib/brand';

const shortcutIcons = [{ src: '/icon-192x192.png', sizes: '192x192', type: 'image/png' }];

export default function manifest(): MetadataRoute.Manifest {
  return {
    // Mantiene la identidad de las instalaciones que ya existen, que abrían en "/"
    id: '/',
    name: 'Tribu Dulce - Gestión de Ventas',
    short_name: 'Tribu Dulce',
    description: 'Gestión de ventas y cuentas por cobrar',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: THEME_COLOR,
    theme_color: THEME_COLOR,
    orientation: 'portrait',
    lang: 'es',
    icons: ['192x192', '512x512'].flatMap((sizes) =>
      (['any', 'maskable'] as const).map((purpose) => ({ src: `/icon-${sizes}.png`, sizes, type: 'image/png', purpose }))
    ),
    shortcuts: [
      { name: 'Nueva venta', url: '/sales', icons: shortcutIcons },
      { name: 'Deudas', url: '/debts', icons: shortcutIcons },
    ],
    screenshots: [
      { src: '/screenshots/venta.png', sizes: '780x1688', type: 'image/png', form_factor: 'narrow', label: 'Nueva venta' },
      { src: '/screenshots/deudas.png', sizes: '780x1688', type: 'image/png', form_factor: 'narrow', label: 'Cuentas por cobrar' },
    ],
  };
}
