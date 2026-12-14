-- CreateEnum
CREATE TYPE "HomeBoostStatus" AS ENUM ('pending', 'paid');

-- CreateTable
CREATE TABLE "home_banner_boosts" (
    "id" UUID NOT NULL,
    "creator_id" UUID NOT NULL,
    "days" INTEGER NOT NULL,
    "price_cents" INTEGER NOT NULL,
    "price_label" TEXT NOT NULL,
    "banner_path" TEXT NOT NULL,
    "status" "HomeBoostStatus" NOT NULL DEFAULT 'paid',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "home_banner_boosts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "home_banner_boosts_status_is_active_ends_at_idx" ON "home_banner_boosts"("status", "is_active", "ends_at");

-- AddForeignKey
ALTER TABLE "home_banner_boosts" ADD CONSTRAINT "home_banner_boosts_creator_id_fkey" FOREIGN KEY ("creator_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;