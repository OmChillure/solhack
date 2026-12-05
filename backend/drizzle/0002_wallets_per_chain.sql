DROP INDEX "platform_wallets_user_key";--> statement-breakpoint
CREATE UNIQUE INDEX "platform_wallets_user_chain_key" ON "platform_wallets" USING btree ("user_id","chain");