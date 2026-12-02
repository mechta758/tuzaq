// Тест геометрии полосок (раздел 11.1 п. 1 ТЗ). Запуск: npm run test:bars
import assert from 'node:assert/strict';
const { barFraction, barWidth, sparklineWorthIt } = await import('../src/lib/bars.ts');

// равные значения → равные полоски
assert.equal(barWidth(1, 3), barWidth(1, 3));
assert.deepEqual([1, 1, 1].map((v) => barWidth(v, 1)), ['100%', '100%', '100%']);
// 1 из 3 → 33,3 %, 2 из 3 → 66,7 %
assert.equal(Math.round(barFraction(1, 3) * 1000) / 10, 33.3);
assert.equal(Math.round(barFraction(2, 3) * 1000) / 10, 66.7);
assert.equal(barWidth(3, 3), '100%');
// ноль и пустой максимум
assert.equal(barWidth(0, 5), '0%');
assert.equal(barWidth(2, 0), '0%');
// мини-график
assert.equal(sparklineWorthIt([5]), false);
assert.equal(sparklineWorthIt([1, 2]), false);
assert.equal(sparklineWorthIt([1, 1, 1, 1]), false);
assert.equal(sparklineWorthIt([0, 1, 1]), true);
console.log('OK: полоски — строго value / max * 100%');
