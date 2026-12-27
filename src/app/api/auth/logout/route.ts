import { NextResponse } from 'next/server';
import { AuditService } from '@/services/audit.service';
import { getTokenPayload, setSessionCookie } from '@/lib/auth/withAuth';

// Sin withAuth: la cookie se borra siempre, aunque el token ya no sea válido
export async function POST(request: Request) {
  const user = getTokenPayload(request);

  if (user) {
    try {
      await AuditService.record({
        user_id: user.id,
        action: 'USER_LOGOUT',
        entity_type: 'user',
        entity_id: user.id,
        details: { email: user.email },
      });
    } catch (error) {
      console.error('No se pudo auditar el cierre de sesión:', error);
    }
  }

  const response = NextResponse.json({ success: true, message: 'Sesión cerrada correctamente' });
  setSessionCookie(response, null);
  return response;
}
