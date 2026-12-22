import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261222183412 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "distributor_order" drop constraint if exists "distributor_order_order_id_distributor_id_unique";`);
    this.addSql(`create table if not exists "distributor" ("id" text not null, "name" text not null, "kind" text check ("kind" in ('pod', 'warehouse')) not null, "adapter" text not null, "is_enabled" boolean not null default true, "settings" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "distributor_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_distributor_deleted_at" ON "distributor" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "distributor_order" ("id" text not null, "order_id" text not null, "status" text check ("status" in ('pending', 'submitted', 'failed', 'shipped', 'canceled')) not null default 'pending', "items" jsonb not null, "external_id" text null, "fulfillment_id" text null, "attempts" integer not null default 0, "last_error" text null, "next_attempt_at" timestamptz null, "submitted_at" timestamptz null, "shipped_at" timestamptz null, "tracking" jsonb null, "distributor_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "distributor_order_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_distributor_order_distributor_id" ON "distributor_order" ("distributor_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_distributor_order_deleted_at" ON "distributor_order" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_distributor_order_order_id" ON "distributor_order" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_distributor_order_status" ON "distributor_order" ("status") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_distributor_order_order_id_distributor_id_unique" ON "distributor_order" ("order_id", "distributor_id") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "distributor_order" add constraint "distributor_order_distributor_id_foreign" foreign key ("distributor_id") references "distributor" ("id") on update cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "distributor_order" drop constraint if exists "distributor_order_distributor_id_foreign";`);

    this.addSql(`drop table if exists "distributor" cascade;`);

    this.addSql(`drop table if exists "distributor_order" cascade;`);
  }

}
