import { NextResponse } from 'next/server';
import { PaymentsService } from '@/services/payments.service';
import { AuditService } from '@/services/audit.service';
import { CreatePaymentSchema } from '@/schemas/payment.schema';
import { errorResponse } from '@/lib/errors';
import { AuthenticatedRequest, withAuth } from '@/lib/auth/withAuth';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export const PATCH = withAuth(async (request: AuthenticatedRequest, { params }: RouteParams) => {
  try {
    if (request.user?.role === 'EMPLOYEE') return NextResponse.json({ success: false, error: 'Acceso denegado' }, { status: 403 });
    const { id } = await params;
    const body = await request.json();

    const paymentInput = {
      ...body,
      sale_id: id,
    };

    const validation = CreatePaymentSchema.safeParse(paymentInput);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error.issues[0].message },
        { status: 400 }
      );
    }

    const { payments: [newPayment], created } = await PaymentsService.register(validation.data);

    if (created && request.user) {
      await AuditService.record({
        user_id: request.user.id,
        action: 'PAYMENT_CREATED',
        entity_type: 'payment',
        entity_id: newPayment.id,
        details: {
          sale_id: id,
          amount_usd: newPayment.amount_usd,
          amount_bs: newPayment.amount_bs,
        },
      });
    }

    return NextResponse.json({ success: true, data: newPayment });
  } catch (error) {
    return errorResponse(error, 'Error al registrar el pago');
  }
});
