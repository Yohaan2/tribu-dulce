import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/errors';
import { AuditService } from '@/services/audit.service';
import { withAuth, withRole, AuthenticatedRequest } from '@/lib/auth/withAuth';

export const GET = withAuth(
  withRole('SUPERADMIN', 'ADMIN')(async (request: AuthenticatedRequest) => {
    try {
      const { searchParams } = new URL(request.url);
      const parsedPage = parseInt(searchParams.get('page') || '1', 10);
      const parsedLimit = parseInt(searchParams.get('limit') || '10', 10);
      const page = Number.isNaN(parsedPage) ? 1 : Math.max(1, parsedPage);
      const limit = Number.isNaN(parsedLimit) ? 10 : Math.max(1, parsedLimit);

      const startDate = searchParams.get('startDate') || undefined;
      const endDate = searchParams.get('endDate') || undefined;

      const { data, total, totalPages } = await AuditService.getAll(
        page,
        limit,
        startDate,
        endDate
      );

      return NextResponse.json({
        success: true,
        data,
        pagination: { page, limit, total, totalPages },
      });
    } catch (error) {
    return errorResponse(error, 'Error al obtener auditoría');
    }
  })
);
