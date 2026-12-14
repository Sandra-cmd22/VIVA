-- Destaque de evento no banner (capa opcional; evento referenciado)
ALTER TABLE "home_banner_boosts" ALTER COLUMN "banner_path" DROP NOT NULL;

ALTER TABLE "home_banner_boosts" ADD COLUMN "event_id" UUID;

CREATE INDEX "home_banner_boosts_event_id_idx" ON "home_banner_boosts"("event_id");

ALTER TABLE "home_banner_boosts" ADD CONSTRAINT "home_banner_boosts_event_id_fkey"
  FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;