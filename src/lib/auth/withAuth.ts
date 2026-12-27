import { NextResponse } from 'next/server';
import { verifyToken, TokenPayload } from './jwt';
import { getDataSource, ProfileEntity } from '@/lib/db/postgres';
import { UserRole } from '@/types';

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

export type AuthenticatedHandler = (
  req: AuthenticatedRequest,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  context?: any
) => Promise<Response> | Response;

function getCookie(req: Request, name: string): string | null {
  const pair = (req.headers.get('cookie') || '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return pair ? decodeURIComponent(pair.slice(name.length + 1)) : null;
}

/** El navegador envía la cookie solo, así que al escribir con ella la petición debe salir de la propia app. */
function isSafeForCookie(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  const origin = req.headers.get('origin');
  return !!origin && URL.canParse(origin) && new URL(origin).host === (req.headers.get('host') || new URL(req.url).host);
}

/** Sesión de la petición: cabecera Authorization o, si falta o venció, la cookie. */
export function getTokenPayload(req: Request): TokenPayload | null {
  const header = req.headers.get('Authorization');
  const fromHeader = header?.startsWith('Bearer ') ? verifyToken(header.slice(7)) : null;
  if (fromHeader) return fromHeader;

  const cookie = getCookie(req, 'auth_token');
  return cookie && isSafeForCookie(req) ? verifyToken(cookie) : null;
}

export function setSessionCookie(response: NextResponse, token: string | null) {
  response.cookies.set('auth_token', token ?? '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: token ? 8 * 60 * 60 : 0,
  });
}

export function withAuth(handler: AuthenticatedHandler): AuthenticatedHandler {
  return async (req, context) => {
    const payload = getTokenPayload(req);
    if (!payload) {
      return NextResponse.json({ success: false, error: 'Tu sesión ha expirado' }, { status: 401 });
    }

    const ds = await getDataSource();
    const profile = await ds.getRepository(ProfileEntity).findOne({ where: { id: payload.id } });
    if (!profile || !profile.is_active || profile.deleted_at) {
      const response = NextResponse.json({ success: false, error: 'Cuenta inactiva o no disponible' }, { status: 401 });
      setSessionCookie(response, null);
      return response;
    }

    // Rol y datos siempre actuales, no los que tenía el token al emitirse
    req.user = { id: profile.id, email: profile.email, name: profile.name, role: profile.role };
    return handler(req, context);
  };
}

export function withRole(...roles: UserRole[]) {
  return (handler: AuthenticatedHandler): AuthenticatedHandler => {
    return async (req, context) => {
      if (!req.user) {
        return NextResponse.json({ success: false, error: 'Tu sesión ha expirado' }, { status: 401 });
      }

      if (!roles.includes(req.user.role)) {
        return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
      }

      return handler(req, context);
    };
  };
}
