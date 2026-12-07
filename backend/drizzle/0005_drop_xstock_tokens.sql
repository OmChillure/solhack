DROP TABLE "fund_tokens" CASCADE;--> statement-breakpoint
-- Baskets built from the old xStocks-only token table have a different holding shape; the next run rebuilds them.
DELETE FROM "fund_baskets";
