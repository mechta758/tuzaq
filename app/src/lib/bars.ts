// Геометрия полосок: итоговая длина строго value / max * 100%. Без минимумов и «подгонки» — иначе
// равные значения выглядят по-разному, а 1 из 3 перестаёт быть 33,3%. Проверка: npm run test:bars.

/** Доля полоски (0…1) от максимума. */
export function barFraction(value: number, max: number): number {
  if (!(max > 0) || !(value > 0)) return 0;
  return Math.min(1, value / max);
}

/** Ширина полоски для стиля: строка вида «33.333%». */
export function barWidth(value: number, max: number): `${number}%` {
  return `${barFraction(value, max) * 100}%`;
}

/** Мини-график имеет смысл, только если точек ≥ 3 и они не все одинаковые. */
export function sparklineWorthIt(values: number[]): boolean {
  return values.length >= 3 && values.some((v) => v !== values[0]);
}
