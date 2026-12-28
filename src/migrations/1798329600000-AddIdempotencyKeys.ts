import { MigrationInterface, QueryRunner } from 'typeorm';

/** Identifica cada intento de venta o pago para que un reintento no lo registre dos veces. */
export class AddIdempotencyKeys1798329600000 implements MigrationInterface {
  name = 'AddIdempotencyKeys1798329600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "sales" ADD COLUMN "idempotency_key" uuid');
    await queryRunner.query('ALTER TABLE "payments" ADD COLUMN "idempotency_key" uuid');
    await queryRunner.query('CREATE UNIQUE INDEX "UQ_sales_idempotency_key" ON "sales" ("idempotency_key")');
    // Un pago del cliente puede repartirse entre varias ventas, pero solo una vez en cada una
    await queryRunner.query('CREATE UNIQUE INDEX "UQ_payments_idempotency_key_sale" ON "payments" ("idempotency_key", "sale_id")');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX "UQ_payments_idempotency_key_sale"');
    await queryRunner.query('DROP INDEX "UQ_sales_idempotency_key"');
    await queryRunner.query('ALTER TABLE "payments" DROP COLUMN "idempotency_key"');
    await queryRunner.query('ALTER TABLE "sales" DROP COLUMN "idempotency_key"');
  }
}
