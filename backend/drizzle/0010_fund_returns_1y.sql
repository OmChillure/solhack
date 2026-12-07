ALTER TABLE "fund_returns" ADD COLUMN "change_365d" double precision;--> statement-breakpoint
UPDATE "fund_returns" SET "updated_at" = 'epoch';