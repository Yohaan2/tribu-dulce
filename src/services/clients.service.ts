import { db } from '@/lib/db';
import { Client } from '@/types';
import { CreateClientInput, UpdateClientInput } from '@/schemas/client.schema';

export class ClientsService {
  static async getClients(page: number = 1, limit: number = 10, search?: string): Promise<{ data: Client[]; total: number }> {
    return await db.getClients(page, limit, search);
  }

  static async getById(id: string): Promise<Client> {
    return await db.getClientById(id);
  }

  static async create(input: CreateClientInput): Promise<Client> {
    return await db.createClient(input);
  }

  static async update(id: string, input: UpdateClientInput): Promise<Client> {
    return await db.updateClient(id, input);
  }

  static async delete(id: string): Promise<void> {
    await db.deleteClient(id);
  }
}
