import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261222183411 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "size_chart" ("id" text not null, "name" text not null, "unit" text check ("unit" in ('in', 'cm')) not null default 'in', "table" jsonb not null, "notes" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "size_chart_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_size_chart_deleted_at" ON "size_chart" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "size_chart" cascade;`);
  }

}
