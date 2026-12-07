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
	"skipped" jsonb NOT NULL,
	"moves" jsonb NOT NULL,
	"rebalance" jsonb NOT NULL,
	CONSTRAINT "fund_baskets_slug_as_of_pk" PRIMARY KEY("slug","as_of")
);
--> statement-breakpoint
ALTER TABLE "fund_baskets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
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
	"key" text PRIMARY KEY NOT NULL,
	"ticker" text NOT NULL,
	"symbol" text NOT NULL,
	"mint" text NOT NULL,
	"name" text NOT NULL,
	"icon" text,
	"decimals" integer NOT NULL,
	"impact_1k" double precision,
	"routable" boolean,
	"checked_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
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
CREATE INDEX "fund_trades_date_idx" ON "fund_trades" USING btree ("date");