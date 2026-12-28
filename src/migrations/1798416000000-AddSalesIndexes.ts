import { MigrationInterface, QueryRunner } from 'typeorm';

const INDEXES = {
  IDX_sales_created_at: '"sales" ("created_at")',
  IDX_sales_client_id: '"sales" ("client_id")',
  IDX_sales_created_by_created_at: '"sales" ("created_by", "created_at")',
  IDX_sales_status: '"sales" ("status")',
  IDX_sale_items_sale_id: '"sale_items" ("sale_id")',
  IDX_payments_sale_id: '"payments" ("sale_id")',
};

/** Índices para las consultas de historial, deudas, clientes y dashboard. */
export class AddSalesIndexes1798416000000 implements MigrationInterface {
  name = 'AddSalesIndexes1798416000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [name, columns] of Object.entries(INDEXES)) {
      await queryRunner.query(`CREATE INDEX "${name}" ON ${columns}`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const name of Object.keys(INDEXES)) {
      await queryRunner.query(`DROP INDEX "${name}"`);
    }
  }
}
