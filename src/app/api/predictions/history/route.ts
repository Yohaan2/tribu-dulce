import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/errors';
import { PredictionsService } from '@/services/predictions.service';
import { withAuth, withRole } from '@/lib/auth/withAuth';

export const GET = withAuth(withRole('ADMIN', 'SUPERADMIN')(async () => {
  try {
    const history = await PredictionsService.getHistory();
    return NextResponse.json({ success: true, data: history });
  } catch (error) {
    return errorResponse(error, 'Error al obtener el historial de previsiones');
  }
}));
