export const CELEBRATION_STEPS = [1, 12, 30, 60, 90, 120] as const;
const DESCRIPTIONS = ['Первые подарки', 'Эльфы играют в снежки', 'Зажглись гирлянды', 'Гуляют жители и олени', 'Большой праздник', 'Золотой финал'] as const;
const NEXT = ['Первые подарки', 'Снежки на площади', 'Гирлянды', 'Праздничные прогулки', 'Большой праздник', 'Золотой финал'] as const;

export function cityProgress(stars: number) {
  const count = Number.isFinite(stars) ? Math.min(120, Math.max(0, Math.floor(stars))) : 0;
  const level = CELEBRATION_STEPS.filter(at => count >= at).length;
  return { level, label: DESCRIPTIONS[level - 1] ?? 'Город просыпается', next: CELEBRATION_STEPS[level] ?? null,
    nextLabel: NEXT[level] ?? '', ornaments: count ? Math.min(30, 1 + Math.floor(count / 4)) : 0 };
}
