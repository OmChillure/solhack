CREATE TABLE "fund_returns" (
	"key" text PRIMARY KEY NOT NULL,
	"coin_id" text NOT NULL,
	"change_30d" double precision,
	"change_90d" double precision,
	"change_180d" double precision,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "fund_returns" ENABLE ROW LEVEL SECURITY;