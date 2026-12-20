import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261220190007 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "drop_interest" drop constraint if exists "drop_interest_drop_id_email_unique";`);
    this.addSql(`alter table if exists "drop" drop constraint if exists "drop_handle_unique";`);
    this.addSql(`create table if not exists "drop" ("id" text not null, "handle" text not null, "title" text not null, "subtitle" text null, "description" text null, "hero_image" text null, "launches_at" timestamptz not null, "status" text check ("status" in ('draft', 'upcoming', 'live', 'ended')) not null default 'draft', "launched_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "drop_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_drop_handle_unique" ON "drop" ("handle") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_drop_deleted_at" ON "drop" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "drop_interest" ("id" text not null, "email" text not null, "phone" text null, "sms_opt_in" boolean not null default false, "notified_at" timestamptz null, "drop_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "drop_interest_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_drop_interest_drop_id" ON "drop_interest" ("drop_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_drop_interest_deleted_at" ON "drop_interest" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_drop_interest_drop_id_email_unique" ON "drop_interest" ("drop_id", "email") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "drop_interest" add constraint "drop_interest_drop_id_foreign" foreign key ("drop_id") references "drop" ("id") on update cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "drop_interest" drop constraint if exists "drop_interest_drop_id_foreign";`);

    this.addSql(`drop table if exists "drop" cascade;`);

    this.addSql(`drop table if exists "drop_interest" cascade;`);
  }

}
