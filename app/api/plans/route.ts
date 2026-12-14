import { NextResponse } from 'next/server';
import { ensurePlansSchema, getD1 } from '@/db';
import { generatePlan, IdeasExhaustedError, normalizeHook } from '@/lib/production-plan';
import type { GeneratedPlan, ProductInput } from '@/lib/plan-types';

type PlanRow = {
  id: string;
  plan_json: string;
};

function clean(value: unknown, maxLength: number) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function parseInput(body: unknown): ProductInput | null {
  if (!body || typeof body !== 'object') return null;
  const source = body as Record<string, unknown>;
  const required = {
    productName: clean(source.productName, 80),
    category: clean(source.category, 80),
    audience: clean(source.audience, 160),
    sellingPoints: clean(source.sellingPoints, 500),
    duration: clean(source.duration, 20),
    platform: clean(source.platform, 40),
  };
  if (!Object.values(required).every(Boolean)) return null;
  return {
    ...required,
    genderPreference: clean(source.genderPreference, 20) || 'auto',
    directionPreference: clean(source.directionPreference, 40) || 'auto',
    productReference: clean(source.productReference, 120),
    moleReference: clean(source.moleReference, 120),
    scabReference: clean(source.scabReference, 120),
    outputMode: source.outputMode === 'silent_batch' ? 'silent_batch' : source.outputMode === 'single' ? 'single' : 'silent',
    batchCount: [3, 5, 10].includes(Number(source.batchCount)) ? Number(source.batchCount) : 3,
    customHook: clean(source.customHook, 60),
    moleLocation: clean(source.moleLocation, 60),
    productHeight: ['2', '2.5', '3', '4', '5'].includes(String(source.productHeight)) ? String(source.productHeight) : '3',
    personReference: clean(source.personReference, 120),
    excludedHooks: clean(source.excludedHooks, 4000),
  };
}

export async function GET() {
  await ensurePlansSchema();
  const { results } = await getD1()
    .prepare('SELECT id, plan_json FROM plans ORDER BY created_at DESC LIMIT 50')
    .all<PlanRow>();

  const plans = results.flatMap((row) => {
    try {
      return [JSON.parse(row.plan_json) as GeneratedPlan];
    } catch {
      return [];
    }
  });
  return NextResponse.json({ plans });
}

export async function POST(request: Request) {
  const input = parseInput(await request.json().catch(() => null));
  if (!input) {
    return NextResponse.json({ error: '请完整填写产品信息。' }, { status: 400 });
  }

  const createdAt = Date.now();
  await ensurePlansSchema();
  const d1 = getD1();
  const count = input.outputMode === 'silent_batch' ? input.batchCount || 3 : 1;
  for (let attempt = 0; attempt < 3; attempt++) {
    // Full-site ledger: opening a new tab, changing mode or product name cannot reset it.
    const { results: ledger } = await d1.prepare('SELECT key FROM creative_uses').all<{ key: string }>();
    const { results: previous } = await d1.prepare('SELECT DISTINCT direction_title FROM plans').all<{ direction_title: string }>();
    const usedHooks = [...previous.map(p => p.direction_title), ...ledger.filter(r => r.key.startsWith('hook:')).map(r => r.key.slice(5))];
    const usedConcepts = ledger.filter(r => r.key.startsWith('concept:')).map(r => r.key.slice(8));
    const plans: GeneratedPlan[] = [];
    try {
      for (let index = 0; index < count; index++) {
        const plan = generatePlan(input, crypto.randomUUID(), createdAt + index, undefined, usedHooks, usedConcepts);
        usedHooks.push(plan.direction.title);
        usedConcepts.push(plan.conceptKey!);
        plans.push(plan);
      }
    } catch (error) {
      if (error instanceof IdeasExhaustedError) return NextResponse.json({ error: error.message, code: 'IDEAS_EXHAUSTED' }, { status: 409 });
      throw error;
    }
    try {
      await d1.batch(plans.flatMap(plan => [
        d1.prepare('INSERT INTO creative_uses (key, plan_id) VALUES (?, ?)').bind(`concept:${plan.conceptKey}`, plan.id),
        d1.prepare('INSERT INTO creative_uses (key, plan_id) VALUES (?, ?)').bind(`hook:${normalizeHook(plan.direction.title)}`, plan.id),
        d1
      .prepare(`INSERT INTO plans (
      id, product_name, category, audience, selling_points,
      duration, platform, direction_title, plan_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`) 
      .bind(
      plan.id,
      input.productName,
      input.category,
      input.audience,
      input.sellingPoints,
      input.duration,
      input.platform,
      plan.direction.title,
      JSON.stringify(plan),
      plan.createdAt,
    ),
      ]));
      return NextResponse.json({ plan: plans[0], plans }, { status: 201 });
    } catch (error) {
      if (!String(error).includes('UNIQUE constraint failed')) throw error;
      // D1 batch rolls back all claims and plans before retrying concurrent requests.
    }
  }
  return NextResponse.json({ error: '另一个任务刚使用了候选创意，请重试；本次未保存重复方案。' }, { status: 409 });
}
