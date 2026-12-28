import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/errors';
import { PredictionsService } from '@/services/predictions.service';
import { withAuth, withRole } from '@/lib/auth/withAuth';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export const GET = withAuth(withRole('ADMIN', 'SUPERADMIN')(async (request: Request, { params }: RouteParams) => {
  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID de previsión requerido' }, { status: 400 });
    }

    const summary = await PredictionsService.getByIdSummary(id);
    if (!summary) {
      return NextResponse.json({ success: false, error: 'Previsión no encontrada' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: summary });
  } catch (error) {
    return errorResponse(error, 'Error al obtener la previsión');
  }
}));
