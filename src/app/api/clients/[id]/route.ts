import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/errors';
import { ClientsService } from '@/services/clients.service';
import { AuditService } from '@/services/audit.service';
import { UpdateClientSchema } from '@/schemas/client.schema';
import { AuthenticatedRequest, withAuth } from '@/lib/auth/withAuth';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export const GET = withAuth(async (request: AuthenticatedRequest, { params }: RouteParams) => {
  try {
    const { id } = await params;
    const client = await ClientsService.getById(id);
    return NextResponse.json({ success: true, data: client });
  } catch (error) {
    return errorResponse(error, 'Cliente no encontrado');
  }
});

export const PATCH = withAuth(async (request: AuthenticatedRequest, { params }: RouteParams) => {
  try {
    const { id } = await params;
    if (request.user?.role === 'EMPLOYEE') return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    const body = await request.json();

    const validation = UpdateClientSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: 'Datos de validación incorrectos', details: validation.error.flatten() },
        { status: 400 }
      );
    }

    const updatedClient = await ClientsService.update(id, validation.data);

    if (request.user) {
      await AuditService.record({
        user_id: request.user.id,
        action: 'CLIENT_UPDATED',
        entity_type: 'client',
        entity_id: id,
        details: { name: updatedClient.name, phone: updatedClient.phone },
      });
    }

    return NextResponse.json({ success: true, data: updatedClient });
  } catch (error) {
    return errorResponse(error, 'Error al actualizar cliente');
  }
});

export const DELETE = withAuth(async (request: AuthenticatedRequest, { params }: RouteParams) => {
  try {
    const { id } = await params;
    if (request.user?.role === 'EMPLOYEE') return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    await ClientsService.delete(id);

    if (request.user) {
      await AuditService.record({
        user_id: request.user.id,
        action: 'CLIENT_DELETED',
        entity_type: 'client',
        entity_id: id,
        details: { client_id: id },
      });
    }

    return NextResponse.json({ success: true, message: 'Cliente eliminado correctamente' });
  } catch (error) {
    return errorResponse(error, 'Error al eliminar cliente');
  }
});
