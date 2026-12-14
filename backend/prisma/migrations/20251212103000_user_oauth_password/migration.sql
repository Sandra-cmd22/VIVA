-- Login social (Google): conta sem senha local
ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL;