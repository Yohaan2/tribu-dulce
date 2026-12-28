import { NextResponse, type NextRequest } from 'next/server';
import { verifyToken } from './lib/auth/jwt';

const matches = (path: string, routes: string[]) =>
  routes.some((route) => path === route || path.startsWith(`${route}/`));

const PROTECTED = ['/dashboard', '/clients', '/products', '/sales', '/sales-history', '/debts', '/predictions', '/calendar', '/settings', '/audit', '/users'];
const NOT_FOR_SELLERS = ['/products', '/predictions', '/calendar', '/settings', '/audit', '/users'];

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const redirectTo = (target: string) => NextResponse.redirect(new URL(target, request.url));

  const token = request.cookies.get('auth_token')?.value;
  const user = token ? verifyToken(token) : null;

  if (!user) return matches(path, PROTECTED) ? redirectTo(`/login?redirect=${encodeURIComponent(path)}`) : NextResponse.next();

  if (path === '/login' || path === '/') return redirectTo('/dashboard');
  if (user.role === 'EMPLOYEE' && matches(path, NOT_FOR_SELLERS)) return redirectTo('/dashboard');
  if (user.role !== 'SUPERADMIN' && matches(path, ['/users'])) return redirectTo('/dashboard');

  return NextResponse.next();
}

export const config = {
  // La API valida su propia sesión y los archivos estáticos son públicos
  matcher: ['/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
