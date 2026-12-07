CREATE TABLE "fund_stocks" (
	"key" text PRIMARY KEY NOT NULL,
	"rwa_id" text,
	"name" text,
	"icon" text,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "fund_stocks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "fund_tokens" (
	"mint" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"ticker" text NOT NULL,
	"issuer" text NOT NULL,
	"coin_id" text NOT NULL,
	"symbol" text NOT NULL,
	"name" text NOT NULL,
	"icon" text,
	"cost_1k" double precision,
	"routable" boolean,
	"checked_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "fund_tokens" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "fund_tokens_key_idx" ON "fund_tokens" USING btree ("key");