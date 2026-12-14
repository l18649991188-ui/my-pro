import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generatePlan } from './production-plan.ts';

const input = { productName: '点痣膏', category: '美妆', audience: '18-60岁女性男性', sellingPoints: '真实说明', duration: '15秒', platform: '抖音', outputMode: 'silent' };
test('supported durations add up and silent shots have no spoken lines', () => {
  for (const duration of ['12秒', '15秒', '20秒']) {
    const p = generatePlan({ ...input, duration }, duration, 1);
    assert.equal(p.shots.reduce((sum, s) => sum + parseInt(s.seconds), 0), parseInt(duration));
    assert(p.shots.every(s => !s.video.includes('自然说')));
    assert.equal(p.voicePrompt, undefined);
    assert(p.characterPrompt?.includes('仅一颗'));
    assert(p.shots[1].video.includes('3厘米'));
  }
});
test('10 automatic hooks are unique even when the random seed repeats', () => {
  const used = [];
  for (let i = 0; i < 10; i++) {
    const p = generatePlan(input, 'same-id', i, used.at(-1), used);
    assert(!used.includes(p.direction.title));
    used.push(p.direction.title);
  }
});
test('oral mode, references, overrides and scenario-specific location', () => {
  const p = generatePlan({ ...input, outputMode: 'single', directionPreference: 'social', moleLocation: '眉毛上方', personReference: '@person', productReference: 'bottle', customHook: '风来了', productHeight: '3' }, 'one', 1);
  assert.equal(p.direction.title, '风来了');
  assert(p.characterPrompt?.includes('@person'));
  assert(p.characterPrompt?.includes('眉毛上方'));
  assert(p.shots[1].video.includes('@bottle'));
  assert(p.voicePrompt);
  assert(p.shots.every(s => s.video.includes('自然说')));
  assert(!p.shots[0].video.includes('好痛'));
});
test('gender preference is honored even with incompatible stale direction', () => {
  const p = generatePlan({ ...input, genderPreference: 'male', directionPreference: 'female_date' }, 'two', 1);
  assert(p.characterPrompt?.includes('男性'));
});
