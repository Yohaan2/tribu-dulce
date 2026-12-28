import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/errors';
import { ClientsService } from '@/services/clients.service';
import { AuditService } from '@/services/audit.service';
import { CreateClientSchema } from '@/schemas/client.schema';
import { AuthenticatedRequest, withAuth } from '@/lib/auth/withAuth';

export const GET = withAuth(async (request: AuthenticatedRequest) => {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim();

    const parsedPage = parseInt(searchParams.get('page') || '1', 10);
    const parsedLimit = parseInt(searchParams.get('limit') || '10', 10);
    const page = Number.isNaN(parsedPage) ? 1 : Math.max(1, parsedPage);
    const limit = Number.isNaN(parsedLimit) ? 10 : Math.min(100, Math.max(1, parsedLimit));

    const { data, total } = await ClientsService.getClients(page, limit, search);
    const totalPages = Math.ceil(total / limit);

    return NextResponse.json({
      success: true,
      data,
      pagination: { page, limit, total, totalPages },
    });
  } catch (error) {
    return errorResponse(error, 'Error al obtener clientes');
  }
});

export const POST = withAuth(async (request: AuthenticatedRequest) => {
  try {
    const body = await request.json();
    
    // Validar esquema
    const validation = CreateClientSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: 'Datos de validación incorrectos', details: validation.error.flatten() },
        { status: 400 }
      );
    }

    const newClient = await ClientsService.create(validation.data);

    // Registrar la acción en auditoría
    if (request.user) {
      await AuditService.record({
        user_id: request.user.id,
        action: 'CLIENT_CREATED',
        entity_type: 'client',
        entity_id: newClient.id,
        details: { name: newClient.name, phone: newClient.phone },
      });
    }

    return NextResponse.json({ success: true, data: newClient }, { status: 201 });
  } catch (error) {
    return errorResponse(error, 'Error al crear cliente');
  }
});

