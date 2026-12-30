import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPasswordChangedAt1797940800000 implements MigrationInterface {
  name = 'AddPasswordChangedAt1797940800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user" ADD "passwordChangedAt" TIMESTAMP WITH TIME ZONE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user" DROP COLUMN "passwordChangedAt"`,
    );
  }
}