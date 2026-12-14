CREATE TABLE `plans` (
	`id` text PRIMARY KEY NOT NULL,
	`product_name` text NOT NULL,
	`category` text NOT NULL,
	`audience` text NOT NULL,
	`selling_points` text NOT NULL,
	`duration` text NOT NULL,
	`platform` text NOT NULL,
	`direction_title` text NOT NULL,
	`plan_json` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_plans_created_at` ON `plans` (`created_at`);
--> statement-breakpoint
PRAGMA optimize;
