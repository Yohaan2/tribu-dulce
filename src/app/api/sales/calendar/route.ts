import { NextResponse } from 'next/server';
import { AuthenticatedRequest, withAuth } from '@/lib/auth/withAuth';
import { errorResponse } from '@/lib/errors';
import { SalesService } from '@/services/sales.service';

export const GET = withAuth(async (request: AuthenticatedRequest) => {
  try {
    const month = new URL(request.url).searchParams.get('month') ?? '';
    if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(month)) {
      return NextResponse.json({ success: false, error: 'Mes no válido' }, { status: 400 });
    }
    const data = await SalesService.getDaily(month, request.user?.role === 'EMPLOYEE' ? request.user.id : undefined);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return errorResponse(error, 'Error al obtener el calendario');
  }
});
