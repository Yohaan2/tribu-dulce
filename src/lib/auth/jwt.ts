import jwt from 'jsonwebtoken';

export interface TokenPayload {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'EMPLOYEE' | 'SUPERADMIN';
}

// Se lee al usarlo, no al importar: así el build no necesita conocer el secreto
function getSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('Falta la variable de entorno JWT_SECRET.');
  return secret;
}

export function generateToken(user: TokenPayload): string {
  return jwt.sign(
    { id: user.id, email: user.email, name: user.name, role: user.role },
    getSecret(),
    { expiresIn: '8h' }
  );
}

export function verifyToken(token: string): TokenPayload | null {
  const secret = getSecret();
  try {
    return jwt.verify(token, secret, { algorithms: ['HS256'] }) as TokenPayload;
  } catch {
    // Vencido o manipulado: se trata como sesión cerrada
    return null;
  }
}
