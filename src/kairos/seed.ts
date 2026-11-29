import type { KairosState } from './types';

const STORAGE_KEY = 'kairos_os_state_v2';

/** Clean production initial state (no test/demo data; only standard finance categories) */
export function createEmptyState(): KairosState {
  return {
    profile: {
      name: '',
      sex: 'male',
      birth: '',
      height: 0,
      endHour: 4,
      mission: '',
      accent: 'violet',
      theme: 'dark',
      targetYears: 30,
      lastBackup: '',
      customQuestions: [],
      activityFactor: 1.55,
      nutritionGoal: 'maintain',
    },
    habits: [],
    marks: {},
    goals: [],
    pauseDays: [],
    body: [],
    health: {
      courses: [],
      labs: [],
      illnesses: [],
      vitals: [],
    },
    customExercises: [],
    trainingSets: [],
    customFoods: [],
    favoriteFoodCodes: [],
    recipes: [],
    mealLogs: [],
    waterLogs: [],
    accounts: [],
    categories: [
      { id: 'ce_food', name: 'Продукты', type: 'e', archived: false },
      { id: 'ce_home', name: 'Жильё', type: 'e', archived: false },
      { id: 'ce_trans', name: 'Транспорт', type: 'e', archived: false },
      { id: 'ce_health', name: 'Здоровье', type: 'e', archived: false },
      { id: 'ce_cloth', name: 'Одежда', type: 'e', archived: false },
      { id: 'ce_fun', name: 'Развлечения', type: 'e', archived: false },
      { id: 'ce_edu', name: 'Образование', type: 'e', archived: false },
      { id: 'ce_sub', name: 'Подписки', type: 'e', archived: false },
      { id: 'ce_gift', name: 'Подарки', type: 'e', archived: false },
      { id: 'ce_other', name: 'Прочее', type: 'e', archived: false },
      { id: 'ci_sal', name: 'Зарплата', type: 'i', archived: false },
      { id: 'ci_biz', name: 'Бизнес и фриланс', type: 'i', archived: false },
      { id: 'ci_inv', name: 'Инвестиционный доход', type: 'i', archived: false },
      { id: 'ci_other', name: 'Прочее', type: 'i', archived: false },
    ],
    operations: [],
    people: [],
    journals: [],
    resources: [],
    quotes: [],
    words: [],
    reminders: [],
  };
}

export function mergeWithEmptyState(parsed: Partial<KairosState>): KairosState {
  const base = createEmptyState();
  return {
    ...base,
    ...parsed,
    profile: { ...base.profile, ...(parsed.profile ?? {}) },
    health: { ...base.health, ...(parsed.health ?? {}) },
    categories:
      Array.isArray(parsed.categories) && parsed.categories.length > 0
        ? parsed.categories
        : base.categories,
  };
}

export function loadKairosState(): KairosState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyState();
    return mergeWithEmptyState(JSON.parse(raw) as Partial<KairosState>);
  } catch {
    return createEmptyState();
  }
}

export function saveKairosState(state: KairosState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Kairos state save failed:', err);
  }
}

export function exportKairosBackup(state: KairosState): void {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
  const blob = new Blob(
    [JSON.stringify({ app: 'Kairos OS', exportedAt: new Date().toISOString(), state }, null, 2)],
    { type: 'application/json' }
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kairos-os-backup-${stamp}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
