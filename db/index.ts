import { env } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';
import * as schema from './schema';

export function getDb() {
  if (!env.DB) {
    throw new Error(
      'Cloudflare D1 binding `DB` is unavailable. Set the `d1` field in .openai/hosting.json to `DB` or let your control plane inject the real binding values before using the database.',
    );
  }

  return drizzle(env.DB, { schema });
}

export function getD1() {
  if (!env.DB) {
    throw new Error('Cloudflare D1 binding `DB` is unavailable.');
  }
  return env.DB;
}

export async function ensurePlansSchema() {
  const d1 = getD1();
  await d1.batch([
    d1.prepare(`CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY NOT NULL,
      product_name TEXT NOT NULL,
      category TEXT NOT NULL,
      audience TEXT NOT NULL,
      selling_points TEXT NOT NULL,
      duration TEXT NOT NULL,
      platform TEXT NOT NULL,
      direction_title TEXT NOT NULL,
      plan_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )`),
    d1.prepare('CREATE INDEX IF NOT EXISTS idx_plans_created_at ON plans(created_at)'),
    d1.prepare('CREATE INDEX IF NOT EXISTS idx_plans_product_created_at ON plans(product_name, created_at)'),
    d1.prepare('PRAGMA optimize'),
  ]);
}
