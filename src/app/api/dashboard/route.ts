import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/errors';
import { DashboardService } from '@/services/dashboard.service';
import { AuthenticatedRequest, withAuth } from '@/lib/auth/withAuth';

export const GET = withAuth(async (request: AuthenticatedRequest) => {
  try {
    const stats = await DashboardService.getStats(request.user?.role === 'EMPLOYEE' ? request.user.id : undefined);
    return NextResponse.json({ success: true, data: stats });
  } catch (error) {
    return errorResponse(error, 'Error al obtener estadísticas del dashboard');
  }
});
