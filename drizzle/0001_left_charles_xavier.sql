CREATE INDEX `idx_plans_product_created_at` ON `plans` (`product_name`,`created_at`);
--> statement-breakpoint
PRAGMA optimize;
