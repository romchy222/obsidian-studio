import type {
  AttributeId,
  BodyMeasurement,
  DictWord,
  FoodItem,
  HabitItem,
  HabitMarksMap,
  KairosState,
  NutritionRecipe,
  ProfileData,
  YearlyGoal,
} from './types';

export const ATTRIBUTES: Array<{ id: AttributeId; name: string; color: string }> = [
  { id: 'health', name: 'Здоровье', color: 'var(--pg-attr-health)' },
  { id: 'intellect', name: 'Интеллект', color: 'var(--pg-attr-intellect)' },
  { id: 'spirit', name: 'Духовность', color: 'var(--pg-attr-spirit)' },
  { id: 'social', name: 'Социум', color: 'var(--pg-attr-social)' },
  { id: 'career', name: 'Карьера', color: 'var(--pg-attr-career)' },
  { id: 'finance', name: 'Финансы', color: 'var(--pg-attr-finance)' },
];

export const RANKS = [
  { id: 'E', name: 'E', min: 1, max: 9 },
  { id: 'D', name: 'D', min: 10, max: 24 },
  { id: 'C', name: 'C', min: 25, max: 49 },
  { id: 'B', name: 'B', min: 50, max: 74 },
  { id: 'A', name: 'A', min: 75, max: 94 },
  { id: 'S', name: 'S', min: 95, max: 99 },
  { id: 'P', name: 'Парагон', min: 100, max: 100 },
] as const;

export const ACCENTS = [
  { id: 'violet' as const, name: 'Фиолетовый', rgb: '139,92,246' },
  { id: 'blue' as const, name: 'Синий', rgb: '59,130,246' },
  { id: 'cyan' as const, name: 'Бирюзовый', rgb: '34,211,238' },
  { id: 'emerald' as const, name: 'Изумрудный', rgb: '16,185,129' },
  { id: 'amber' as const, name: 'Янтарный', rgb: '245,158,11' },
  { id: 'rose' as const, name: 'Розовый', rgb: '244,63,94' },
];

// Base 30-year curve constants (approved in spec)
const BASE_A = 1115.5;
const BASE_R = 1.0342;
const BASE_FIRST_COSTS = [400, 600, 800, 1000];
export const MAX_LEVEL = 100;
export const BASE_TARGET_YEARS = 30;
export const DAILY_HABIT_XP = 60;
export const GOAL_YEAR_REWARD_XP = 14600;

export function clamp(x: number, lo: number, hi: number): number {
  if (!Number.isFinite(x)) return lo;
  return Math.min(hi, Math.max(lo, x));
}

export function pad2(n: number): string {
  return (n < 10 ? '0' : '') + n;
}

export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function workDate(now = new Date(), endHour = 4): string {
  const h = clamp(endHour, 0, 6);
  return toDateStr(new Date(now.getTime() - h * 3600000));
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function daysBetween(a: string, b: string): number {
  const [ya, ma, da] = a.split('-').map(Number);
  const [yb, mb, db] = b.split('-').map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
}

export function ageOn(birth: string, today: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth)) return null;
  const [by, bm, bd] = birth.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age--;
  return age >= 0 && age < 130 ? age : null;
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Adaptive XP step cost for moving from level L -> L+1
 * Scales cleanly with user-selected targetYears (default 30 years -> exact 876,013 XP for Level 100).
 */
export function stepCost(level: number, targetYears = BASE_TARGET_YEARS): number {
  const l = Math.floor(clamp(level, 1, MAX_LEVEL - 1));
  const scale = clamp(targetYears, 1, 50) / BASE_TARGET_YEARS;
  const baseCost =
    l <= 4 ? BASE_FIRST_COSTS[l - 1] : BASE_A * Math.pow(BASE_R, l - 1);
  return Math.max(20, Math.round(baseCost * scale));
}

/** Cumulative XP required to reach `level` (1..100) */
export function totalXpForLevel(level: number, targetYears = BASE_TARGET_YEARS): number {
  const target = Math.floor(clamp(level, 1, MAX_LEVEL));
  let sum = 0;
  for (let l = 1; l < target; l++) {
    sum += stepCost(l, targetYears);
  }
  return sum;
}

export function levelFromXp(xp: number, targetYears = BASE_TARGET_YEARS): {
  level: number;
  fractional: number;
  intoLevel: number;
  neededForNext: number;
  progress: number;
  overdrive: boolean;
} {
  const cleanXp = Math.max(0, xp);
  let acc = 0;
  for (let l = 1; l < MAX_LEVEL; l++) {
    const cost = stepCost(l, targetYears);
    if (cleanXp < acc + cost) {
      const into = cleanXp - acc;
      const progress = into / cost;
      return {
        level: l,
        fractional: l + progress,
        intoLevel: Math.round(into),
        neededForNext: cost,
        progress,
        overdrive: false,
      };
    }
    acc += cost;
  }
  return {
    level: MAX_LEVEL,
    fractional: MAX_LEVEL,
    intoLevel: Math.round(cleanXp - acc),
    neededForNext: stepCost(MAX_LEVEL - 1, targetYears),
    progress: 1,
    overdrive: true,
  };
}

export function rankForLevel(level: number) {
  const l = Math.floor(clamp(level, 1, MAX_LEVEL));
  return RANKS.find((r) => l >= r.min && l <= r.max) ?? RANKS[0];
}

/** Calculate single goal progress G (0..1) */
export function computeGoalProgress(goal: YearlyGoal): number {
  const projectPcts: number[] = [];
  for (const p of goal.projects) {
    if (p.tasks.length === 0) continue;
    const done = p.tasks.filter((t) => t.done).length;
    projectPcts.push(done / p.tasks.length);
  }
  const kpiPcts: number[] = [];
  for (const k of goal.kpis) {
    if (k.target <= 0) continue;
    kpiPcts.push(clamp(k.current / k.target, 0, 1));
  }

  const avgProj =
    projectPcts.length > 0
      ? projectPcts.reduce((a, b) => a + b, 0) / projectPcts.length
      : null;
  const avgKpi =
    kpiPcts.length > 0 ? kpiPcts.reduce((a, b) => a + b, 0) / kpiPcts.length : null;

  if (avgProj !== null && avgKpi !== null) return (avgProj + avgKpi) / 2;
  if (avgProj !== null) return avgProj;
  if (avgKpi !== null) return avgKpi;
  return 0;
}

/** Calculate daily habit completion ratio (0..1) for a specific attribute on a date */
export function habitDayRatio(
  habits: HabitItem[],
  marks: HabitMarksMap,
  date: string,
  attr: AttributeId
): number | null {
  const active = habits.filter((h) => !h.archived && h.attr === attr && h.created <= date);
  if (active.length === 0) return null;
  const dayMarks = marks[date] ?? {};
  let sum = 0;
  for (const h of active) {
    const val = dayMarks[h.id] ?? 0;
    const ratio = h.kind === 'binary' ? (val >= 1 ? 1 : 0) : clamp(val / Math.max(1, h.norm), 0, 1);
    sum += ratio;
  }
  return sum / active.length;
}

/**
 * REAL-TIME XP EVALUATION (Requirement #1: no day-closing mechanic!)
 * Every mark on habits and every goal progress updates XP live in real time.
 */
export function evaluateKairos(state: KairosState, today: string) {
  const targetYears = state.profile.targetYears || BASE_TARGET_YEARS;
  const pauseSet = new Set(state.pauseDays);

  // Check System Activation checklist
  const profileComplete =
    Boolean(state.profile.name.trim()) &&
    Boolean(state.profile.birth) &&
    state.profile.height >= 80;
  const activeHabits = state.habits.filter((h) => !h.archived);
  const currentYear = Number(today.slice(0, 4));
  const missingHabitAttrs = ATTRIBUTES.filter(
    (a) => !activeHabits.some((h) => h.attr === a.id)
  ).map((a) => a.name);
  const missingGoalAttrs = ATTRIBUTES.filter(
    (a) => !state.goals.some((g) => g.attr === a.id && g.year === currentYear)
  ).map((a) => a.name);
  const systemActivated =
    profileComplete && missingHabitAttrs.length === 0 && missingGoalAttrs.length === 0;

  // Collect all dates present in marks
  const markDates = Object.keys(state.marks).sort();

  const attrXpMap: Record<AttributeId, { habitsXp: number; goalsXp: number; totalXp: number }> = {
    health: { habitsXp: 0, goalsXp: 0, totalXp: 0 },
    intellect: { habitsXp: 0, goalsXp: 0, totalXp: 0 },
    spirit: { habitsXp: 0, goalsXp: 0, totalXp: 0 },
    social: { habitsXp: 0, goalsXp: 0, totalXp: 0 },
    career: { habitsXp: 0, goalsXp: 0, totalXp: 0 },
    finance: { habitsXp: 0, goalsXp: 0, totalXp: 0 },
  };

  // 1. Live Habit XP across all non-paused dates
  for (const date of markDates) {
    if (pauseSet.has(date)) continue;
    for (const a of ATTRIBUTES) {
      const ratio = habitDayRatio(state.habits, state.marks, date, a.id);
      if (ratio !== null) {
        attrXpMap[a.id].habitsXp += DAILY_HABIT_XP * ratio;
      }
    }
  }

  // 2. Live Goal XP (immediate real-time update based on max(recordG, currentG))
  for (const g of state.goals) {
    if (g.status !== 'active') continue;
    const liveG = Math.max(g.recordG, computeGoalProgress(g));
    attrXpMap[g.attr].goalsXp += GOAL_YEAR_REWARD_XP * liveG;
  }

  // 3. Attribute levels & Harmonic mean
  const attributes = ATTRIBUTES.map((a) => {
    const entry = attrXpMap[a.id];
    entry.totalXp = Math.round(entry.habitsXp + entry.goalsXp);
    const lvl = levelFromXp(entry.totalXp, targetYears);
    return {
      ...a,
      habitsXp: Math.round(entry.habitsXp),
      goalsXp: Math.round(entry.goalsXp),
      xp: entry.totalXp,
      ...lvl,
    };
  });

  // Harmonic mean H = 6 / Σ(1 / L_i)
  const invSum = attributes.reduce((acc, a) => acc + 1 / Math.max(1, a.fractional), 0);
  const harmonic = 6 / invSum;
  const charLevel = Math.floor(clamp(harmonic, 1, MAX_LEVEL));
  const charRank = rankForLevel(charLevel);
  const totalXp = attributes.reduce((s, a) => s + a.xp, 0);

  // Bottleneck attribute (lowest fractional level boosts harmonic mean fastest!)
  const weakest = [...attributes].sort((a, b) => a.fractional - b.fractional)[0];
  const xpToNextWeak = Math.max(1, weakest.neededForNext - weakest.intoLevel);

  // Form Index (last 14 active non-paused days)
  const last14Ratios: number[] = [];
  for (let i = 0; i < 30 && last14Ratios.length < 14; i++) {
    const d = addDays(today, -i);
    if (pauseSet.has(d)) continue;
    const attrVals: number[] = [];
    for (const a of ATTRIBUTES) {
      const r = habitDayRatio(state.habits, state.marks, d, a.id);
      if (r !== null) attrVals.push(r);
    }
    if (attrVals.length > 0) {
      last14Ratios.push(attrVals.reduce((s, x) => s + x, 0) / attrVals.length);
    }
  }
  const formIndex =
    last14Ratios.length > 0
      ? Math.round((last14Ratios.reduce((s, x) => s + x, 0) / last14Ratios.length) * 100)
      : 0;
  const formStatus =
    markDates.length < 14
      ? { label: 'Набор данных', tone: 'info' as const }
      : formIndex >= 50
      ? { label: 'Норма', tone: 'ok' as const }
      : formIndex >= 20
      ? { label: 'Просадка', tone: 'warn' as const }
      : { label: 'Угасание', tone: 'bad' as const };

  return {
    systemActivated,
    profileComplete,
    missingHabitAttrs,
    missingGoalAttrs,
    attributes,
    harmonic,
    charLevel,
    charRank,
    totalXp,
    weakest,
    xpToNextWeak,
    formIndex,
    formStatus,
    targetYears,
    maxLevelXpPerAttr: totalXpForLevel(MAX_LEVEL, targetYears),
  };
}

/** Scientific Body Calculators (WHO / NICE / US Navy) */
export function computeBodyMetrics(
  latest: BodyMeasurement | undefined,
  profile: ProfileData,
  today: string
) {
  if (!latest) return null;
  const hM = profile.height / 100;
  const age = ageOn(profile.birth, today);
  const bmi = latest.weight && hM > 0 ? latest.weight / (hM * hM) : null;
  const whtr = latest.waist && profile.height > 0 ? latest.waist / profile.height : null;
  const whr = latest.waist && latest.hip ? latest.waist / latest.hip : null;

  let bodyFat: number | null = null;
  if (profile.sex === 'male' && latest.waist && latest.neck && latest.waist > latest.neck) {
    const val =
      495 /
        (1.0324 -
          0.19077 * Math.log10(latest.waist - latest.neck) +
          0.15456 * Math.log10(profile.height)) -
      450;
    if (val >= 2 && val <= 60) bodyFat = val;
  } else if (
    profile.sex === 'female' &&
    latest.waist &&
    latest.hip &&
    latest.neck &&
    latest.waist + latest.hip > latest.neck
  ) {
    const val =
      495 /
        (1.29579 -
          0.35004 * Math.log10(latest.waist + latest.hip - latest.neck) +
          0.221 * Math.log10(profile.height)) -
      450;
    if (val >= 2 && val <= 60) bodyFat = val;
  }

  const fatMass = bodyFat !== null && latest.weight ? (latest.weight * bodyFat) / 100 : null;
  const leanMass = fatMass !== null && latest.weight ? latest.weight - fatMass : null;

  return { age, bmi, whtr, whr, bodyFat, fatMass, leanMass };
}

/** Mifflin-St Jeor Nutrition Norms */
export function computeNutritionTargets(
  profile: ProfileData,
  latestWeightKg: number | null,
  today: string
) {
  const age = ageOn(profile.birth, today);
  if (!latestWeightKg || !profile.height || age === null || age < 18) return null;
  const bmr =
    profile.sex === 'male'
      ? 10 * latestWeightKg + 6.25 * profile.height - 5 * age + 5
      : 10 * latestWeightKg + 6.25 * profile.height - 5 * age - 161;
  const tdee = bmr * (profile.activityFactor || 1.55);
  const mult =
    profile.nutritionGoal === 'cut' ? 0.85 : profile.nutritionGoal === 'bulk' ? 1.1 : 1;
  const safeMin = profile.sex === 'male' ? 1500 : 1200;
  const kcal = Math.round(Math.max(bmr, safeMin, tdee * mult));
  const proteinPerKg = profile.activityFactor >= 1.55 ? 1.6 : 1.0;
  const protein = Math.round(latestWeightKg * proteinPerKg);
  const fat = Math.round((kcal * 0.27) / 9);
  const carbs = Math.max(50, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const waterMl = profile.sex === 'male' ? 2500 : 2000;
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, protein, fat, carbs, fiber: 25, waterMl };
}

/** Calculate Recipe Nutrition totals & per 100g */
export function computeRecipeNutrition(recipe: NutritionRecipe, allFoods: FoodItem[]) {
  let totalGrams = 0;
  let kcal = 0;
  let p = 0;
  let f = 0;
  let c = 0;
  let fiber = 0;
  for (const ing of recipe.ingredients) {
    const food = allFoods.find((x) => x.code === ing.foodCode);
    if (!food || ing.grams <= 0) continue;
    const mult = ing.grams / 100;
    totalGrams += ing.grams;
    kcal += food.kcal * mult;
    p += food.p * mult;
    f += food.f * mult;
    c += food.c * mult;
    fiber += (food.fiber ?? 0) * mult;
  }
  const per100 = totalGrams > 0 ? 100 / totalGrams : 0;
  const servings = Math.max(1, recipe.servings || 1);
  return {
    totalGrams: Math.round(totalGrams),
    per100: {
      kcal: Math.round(kcal * per100),
      p: +(p * per100).toFixed(1),
      f: +(f * per100).toFixed(1),
      c: +(c * per100).toFixed(1),
      fiber: +(fiber * per100).toFixed(1),
    },
    perServing: {
      grams: Math.round(totalGrams / servings),
      kcal: Math.round(kcal / servings),
      p: +(p / servings).toFixed(1),
      f: +(f / servings).toFixed(1),
      c: +(c / servings).toFixed(1),
    },
  };
}

/** Epley 1RM (valid for reps <= 10) */
export function epley1RM(load: number, reps: number): number | null {
  if (load <= 0 || reps <= 0 || reps > 10) return null;
  if (reps === 1) return load;
  return +(load * (1 + reps / 30)).toFixed(1);
}

/** Modified SM-2 Spaced Repetition */
export function applySm2(
  word: DictWord,
  grade: 'again' | 'hard' | 'good' | 'easy',
  today: string
): DictWord {
  let ef = word.ef || 2.5;
  let interval = word.interval || 0;
  let reps = word.reps || 0;

  if (grade === 'again') {
    ef = Math.max(1.3, +(ef - 0.2).toFixed(2));
    interval = 1;
    reps = 0;
  } else if (grade === 'hard') {
    ef = Math.max(1.3, +(ef - 0.15).toFixed(2));
    interval = Math.max(interval + 1, Math.round(interval * 1.2));
    reps += 1;
  } else if (grade === 'good') {
    if (reps === 0) interval = 1;
    else if (reps === 1) interval = 3;
    else interval = Math.round(interval * ef);
    reps += 1;
  } else {
    ef = +(ef + 0.15).toFixed(2);
    if (reps === 0) interval = 3;
    else interval = Math.round(interval * ef * 1.3);
    reps += 1;
  }

  interval = Math.min(365, Math.max(1, interval));
  return {
    ...word,
    ef,
    interval,
    reps,
    nextReview: addDays(today, interval),
  };
}

export function formatRub(amount: number): string {
  return (
    new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(amount) + '\u00a0₽'
  );
}
