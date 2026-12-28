/** Un intento de guardar algo. Reintentar lo mismo reutiliza la clave y el servidor no lo registra dos veces. */
export interface Attempt {
  key: string;
  payload: string;
}

export function nextAttempt(previous: Attempt | null, data: unknown): Attempt {
  const payload = JSON.stringify(data);
  return previous?.payload === payload ? previous : { key: crypto.randomUUID(), payload };
}
