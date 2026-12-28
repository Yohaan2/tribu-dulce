import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/errors';
import { PredictionsService } from '@/services/predictions.service';
import { AuditService } from '@/services/audit.service';
import { UpdatePredictionItemSchema } from '@/schemas/prediction.schema';
import { AuthenticatedRequest, withAuth, withRole } from '@/lib/auth/withAuth';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export const PATCH = withAuth(withRole('ADMIN', 'SUPERADMIN')(async (request: AuthenticatedRequest, { params }: RouteParams) => {
  try {
    const { id } = await params;
    const validation = UpdatePredictionItemSchema.safeParse(await request.json());

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID de item requerido' }, { status: 400 });
    }

    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: 'Datos de validación incorrectos', details: validation.error.flatten() },
        { status: 400 }
      );
    }

    await PredictionsService.updateItem(id, validation.data);

    if (request.user) {
      await AuditService.record({
        user_id: request.user.id,
        action: 'PREDICTION_ITEM_UPDATED',
        entity_type: 'prediction_item',
        entity_id: id,
      });
    }
    const updatedSummary = await PredictionsService.getActiveSummary();
    return NextResponse.json({ success: true, data: updatedSummary });
  } catch (error) {
    return errorResponse(error, 'Error al actualizar item de previsión');
  }
}));

export const DELETE = withAuth(withRole('ADMIN', 'SUPERADMIN')(async (request: AuthenticatedRequest, { params }: RouteParams) => {
  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID de item requerido' }, { status: 400 });
    }

    await PredictionsService.deleteItem(id);

    if (request.user) {
      await AuditService.record({
        user_id: request.user.id,
        action: 'PREDICTION_ITEM_DELETED',
        entity_type: 'prediction_item',
        entity_id: id,
      });
    }

    const updatedSummary = await PredictionsService.getActiveSummary();
    return NextResponse.json({ success: true, data: updatedSummary });
  } catch (error) {
    return errorResponse(error, 'Error al eliminar item de previsión');
  }
}));
