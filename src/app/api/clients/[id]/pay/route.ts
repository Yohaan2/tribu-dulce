import { NextResponse } from 'next/server';
import { PaymentsService } from '@/services/payments.service';
import { AuditService } from '@/services/audit.service';
import { CreateClientPaymentSchema } from '@/schemas/payment.schema';
import { errorResponse } from '@/lib/errors';
import { AuthenticatedRequest, withAuth } from '@/lib/auth/withAuth';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export const POST = withAuth(async (request: AuthenticatedRequest, { params }: RouteParams) => {
  try {
    if (request.user?.role === 'EMPLOYEE') return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    const { id } = await params;
    const body = await request.json();

    const paymentInput = {
      ...body,
      client_id: id,
    };

    const validation = CreateClientPaymentSchema.safeParse(paymentInput);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error.issues[0].message },
        { status: 400 }
      );
    }

    const { created } = await PaymentsService.register(validation.data);

    if (created && request.user) {
      await AuditService.record({
        user_id: request.user.id,
        action: 'CLIENT_PAYMENT_CREATED',
        entity_type: 'client_payment',
        entity_id: id,
        details: {
          client_id: id,
          amount_usd: validation.data.amount_usd,
          amount_bs: validation.data.amount_bs,
        },
      });
    }

    return NextResponse.json({ success: true, message: 'Pago registrado con éxito' });
  } catch (error) {
    return errorResponse(error, 'Error al registrar el pago');
  }
});
