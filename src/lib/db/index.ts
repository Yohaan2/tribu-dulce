import { DatabaseAdapter } from './interface';
import { PostgresAdapter } from './postgres';

// Instancia única para toda la aplicación
export const db: DatabaseAdapter = new PostgresAdapter();

export * from './interface';
