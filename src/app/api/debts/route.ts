import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/errors';
import { PaymentsService } from '@/services/payments.service';
import { AuthenticatedRequest, withAuth } from '@/lib/auth/withAuth';

export const GET = withAuth(async (request: AuthenticatedRequest) => {
  try {
    const debts = await PaymentsService.getDebts(request.user?.role === 'EMPLOYEE' ? request.user.id : undefined);
    return NextResponse.json({ success: true, data: debts });
  } catch (error) {
    return errorResponse(error, 'Error al obtener deudas');
  }
});
