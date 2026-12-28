/** Ruta a la que volver tras el login. Solo acepta pantallas de la propia app. */
export function safeReturnPath(value: string | null): string {
  return value && /^\/[a-z][a-z-]*$/.test(value) && value !== '/login' ? value : '/dashboard';
}
