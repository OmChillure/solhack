CREATE TYPE "public"."watch_kind" AS ENUM('rwa', 'coin', 'token');--> statement-breakpoint
CREATE TABLE "fund_baskets" (
	"slug" text NOT NULL,
	"as_of" date NOT NULL,
	"built_at" timestamp with time zone DEFAULT now() NOT NULL,
	"listed" boolean NOT NULL,
	"reason" text,
	"coverage" double precision,
	"copied" double precision,
	"source_as_of" date,
	"holdings" jsonb NOT NULL,
	"moves" jsonb NOT NULL,
	"rebalance" jsonb NOT NULL,
	CONSTRAINT "fund_baskets_slug_as_of_pk" PRIMARY KEY("slug","as_of")
);
--> statement-breakpoint
ALTER TABLE "fund_baskets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "fund_returns" (
	"key" text PRIMARY KEY NOT NULL,
	"source" text DEFAULT 'token' NOT NULL,
	"coin_id" text,
	"change_30d" double precision,
	"change_90d" double precision,
	"change_180d" double precision,
	"change_365d" double precision,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "fund_returns" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "fund_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"ok" boolean,
	"report" jsonb
);
--> statement-breakpoint
ALTER TABLE "fund_runs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "fund_snapshots" (
	"fund" text NOT NULL,
	"as_of" date NOT NULL,
	"source" text NOT NULL,
	"holdings" jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fund_snapshots_fund_as_of_pk" PRIMARY KEY("fund","as_of")
);
--> statement-breakpoint
ALTER TABLE "fund_snapshots" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "fund_tokens" (
	"mint" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"ticker" text NOT NULL,
	"issuer" text NOT NULL,
	"coin_id" text,
	"symbol" text NOT NULL,
	"name" text NOT NULL,
	"icon" text,
	"volume_24h" double precision,
	"decimals" integer,
	"cost_1k" double precision,
	"routable" boolean,
	"checked_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "fund_tokens" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "fund_trades" (
	"fund" text NOT NULL,
	"date" date NOT NULL,
	"ticker" text NOT NULL,
	"name" text NOT NULL,
	"direction" text NOT NULL,
	"shares" double precision NOT NULL,
	"etf_percent" double precision NOT NULL,
	CONSTRAINT "fund_trades_fund_date_ticker_direction_pk" PRIMARY KEY("fund","date","ticker","direction")
);
--> statement-breakpoint
ALTER TABLE "fund_trades" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"privy_did" text NOT NULL,
	"wallet_address" text,
	"email" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "watchlist" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" "watch_kind" NOT NULL,
	"asset_id" text NOT NULL,
	"label" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "watchlist" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "watchlist" ADD CONSTRAINT "watchlist_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fund_tokens_key_idx" ON "fund_tokens" USING btree ("key");--> statement-breakpoint
CREATE INDEX "fund_trades_date_idx" ON "fund_trades" USING btree ("date");--> statement-breakpoint
CREATE UNIQUE INDEX "users_privy_did_key" ON "users" USING btree ("privy_did");--> statement-breakpoint
CREATE INDEX "users_wallet_idx" ON "users" USING btree ("wallet_address");--> statement-breakpoint
CREATE UNIQUE INDEX "watchlist_user_asset_key" ON "watchlist" USING btree ("user_id","kind","asset_id");