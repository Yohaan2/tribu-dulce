import { NextResponse } from 'next/server';
import { SalesService } from '@/services/sales.service';
import { AuditService } from '@/services/audit.service';
import { CreateSaleSchema, SALE_STATUS_FILTERS, SalesQuerySchema } from '@/schemas/sale.schema';
import { errorResponse } from '@/lib/errors';
import { AuthenticatedRequest, withAuth } from '@/lib/auth/withAuth';

export const GET = withAuth(async (request: AuthenticatedRequest) => {
  try {
    const query = SalesQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!query.success) {
      return NextResponse.json({ success: false, error: query.error.issues[0].message }, { status: 400 });
    }
    const { status, ...filter } = query.data;

    const { data, total } = await SalesService.getPage({
      ...filter,
      statuses: status && SALE_STATUS_FILTERS[status],
      sellerId: request.user?.role === 'EMPLOYEE' ? request.user.id : undefined,
    });
    return NextResponse.json({
      success: true,
      data,
      pagination: { page: filter.page, limit: filter.limit, total, totalPages: Math.ceil(total / filter.limit) },
    });
  } catch (error) {
    return errorResponse(error, 'Error al obtener ventas');
  }
});

export const POST = withAuth(async (request: AuthenticatedRequest) => {
  try {
    const body = await request.json();

    const validation = CreateSaleSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error.issues[0].message },
        { status: 400 }
      );
    }

    const { sale: newSale, created } = await SalesService.create(validation.data, request.user!);

    if (created && request.user) {
      await AuditService.record({
        user_id: request.user.id,
        action: 'SALE_CREATED',
        entity_type: 'sale',
        entity_id: newSale.id,
        details: { client_id: newSale.client_id, total_usd: newSale.total_usd },
      });
    }

    return NextResponse.json({ success: true, data: newSale }, { status: created ? 201 : 200 });
  } catch (error) {
    return errorResponse(error, 'Error al registrar la venta');
  }
});
