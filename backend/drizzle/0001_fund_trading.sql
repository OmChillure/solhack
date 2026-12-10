CREATE TABLE "fund_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'quoted' NOT NULL,
	"wallet" text NOT NULL,
	"legs" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "fund_orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "fund_positions" (
	"user_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"units" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"net_deposit_usd" double precision DEFAULT 0 NOT NULL,
	"auto_rebalance" boolean DEFAULT false NOT NULL,
	"privy_wallet_id" text,
	"rebalanced_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fund_positions_user_id_slug_pk" PRIMARY KEY("user_id","slug")
);
--> statement-breakpoint
ALTER TABLE "fund_positions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "fund_orders" ADD CONSTRAINT "fund_orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fund_positions" ADD CONSTRAINT "fund_positions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fund_orders_user_idx" ON "fund_orders" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "fund_positions_auto_idx" ON "fund_positions" USING btree ("auto_rebalance");