import { NextResponse } from 'next/server';
import { SalesService } from '@/services/sales.service';
import { AuditService } from '@/services/audit.service';
import { errorResponse } from '@/lib/errors';
import { UpdateSaleSchema } from '@/schemas/sale.schema';
import { AuthenticatedRequest, withAuth } from '@/lib/auth/withAuth';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export const GET = withAuth(async (request: AuthenticatedRequest, { params }: RouteParams) => {
  try {
    const { id } = await params;
    const sale = await SalesService.getById(id);
    if (request.user?.role === 'EMPLOYEE' && sale.created_by !== request.user.id) return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    return NextResponse.json({ success: true, data: sale });
  } catch (error) {
    return errorResponse(error, 'Error al obtener la venta');
  }
});

export const DELETE = withAuth(async (request: AuthenticatedRequest, { params }: RouteParams) => {
  try {
    const { id } = await params;
    if (request.user?.role === 'EMPLOYEE') return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    await SalesService.delete(id);

    if (request.user) {
      await AuditService.record({
        user_id: request.user.id,
        action: 'SALE_DELETED',
        entity_type: 'sale',
        entity_id: id,
      });
    }

    return NextResponse.json({ success: true, data: null });
  } catch (error) {
    return errorResponse(error, 'Error al eliminar la venta');
  }
});

export const PATCH = withAuth(async (request: AuthenticatedRequest, { params }: RouteParams) => {
  try {
    const { id } = await params;
    const body = await request.json();
    if (request.user?.role === 'EMPLOYEE') return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    const validation = UpdateSaleSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ success: false, error: validation.error.issues[0].message }, { status: 400 });
    }

    const updatedSale = await SalesService.updateSale(id, validation.data);

    if (request.user) {
      await AuditService.record({
        user_id: request.user.id,
        action: 'SALE_UPDATED',
        entity_type: 'sale',
        entity_id: id,
        details: { status: updatedSale.status, total_usd: updatedSale.total_usd },
      });
    }

    return NextResponse.json({ success: true, data: updatedSale });
  } catch (error) {
    return errorResponse(error, 'Error al actualizar la venta');
  }
});
