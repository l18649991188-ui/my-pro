import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const creativeUses = sqliteTable('creative_uses', {
  key: text('key').primaryKey(),
  planId: text('plan_id').notNull(),
});

export const plans = sqliteTable(
  'plans',
  {
    id: text('id').primaryKey(),
    productName: text('product_name').notNull(),
    category: text('category').notNull(),
    audience: text('audience').notNull(),
    sellingPoints: text('selling_points').notNull(),
    duration: text('duration').notNull(),
    platform: text('platform').notNull(),
    directionTitle: text('direction_title').notNull(),
    planJson: text('plan_json').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('idx_plans_created_at').on(table.createdAt),
    index('idx_plans_product_created_at').on(table.productName, table.createdAt),
  ],
);
