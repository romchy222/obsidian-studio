import React, { useMemo, useState } from 'react';
import {
  ChefHat,
  ChevronDown,
  ChevronRight,
  Droplets,
  Dumbbell,
  Plus,
  Trash2,
  Utensils,
} from 'lucide-react';
import type {
  ExerciseDef,
  FoodItem,
  KairosState,
  MealLogEntry,
  MealType,
  MuscleGroup,
  NutritionRecipe,
  TrainingSet,
  WaterLogEntry,
} from '../types';
import { BUILTIN_EXERCISES, BUILTIN_FOODS, MUSCLE_GROUPS } from '../catalog';
import {
  computeNutritionTargets,
  computeRecipeNutrition,
  epley1RM,
  uid,
} from '../engine';
import { BarChart } from '../components/SvgCharts';

/* ================= TRAINING SECTION ================= */

interface TrainingProps {
  state: KairosState;
  today: string;
  onAddSets: (sets: TrainingSet[]) => void;
  onDeleteSet: (id: string) => void;
  onAddExercise: (ex: ExerciseDef) => void;
}

export const TrainingSection: React.FC<TrainingProps> = ({
  state,
  today,
  onAddSets,
  onDeleteSet,
  onAddExercise,
}) => {
  const allEx = useMemo(
    () => [...BUILTIN_EXERCISES, ...state.customExercises.filter((e) => !e.archived)],
    [state.customExercises]
  );

  const [group, setGroup] = useState<MuscleGroup>('chest');
  const groupExercises = useMemo(() => allEx.filter((e) => e.group === group), [allEx, group]);
  const [exCode, setExCode] = useState(groupExercises[0]?.code ?? 'b01');
  const [date, setDate] = useState(today);
  const [load, setLoad] = useState(80);
  const [reps, setReps] = useState(8);
  const [secs, setSecs] = useState(60);
  const [repeatSets, setRepeatSets] = useState(3);
  const [newExName, setNewExName] = useState('');

  const selectedEx = allEx.find((e) => e.code === exCode) ?? groupExercises[0];

  const handleGroupChange = (g: MuscleGroup) => {
    setGroup(g);
    const first = allEx.find((e) => e.group === g);
    if (first) setExCode(first.code);
  };

  const handleAddSet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEx) return;
    const count = Math.max(1, Math.min(20, repeatSets));
    const list: TrainingSet[] = Array.from({ length: count }, () => ({
      id: uid('set'),
      date,
      ex: selectedEx.code,
      reps: selectedEx.kind === 't' ? 1 : reps,
      load: selectedEx.kind === 'w' ? load : 0,
      secs: selectedEx.kind === 't' ? secs : 0,
    }));
    onAddSets(list);
  };

  // Volume & records
  const totalVolume = useMemo(
    () => Math.round(state.trainingSets.reduce((s, x) => s + x.load * x.reps, 0)),
    [state.trainingSets]
  );

  const groupBars = useMemo(() => {
    const counts: Record<MuscleGroup, number> = {
      chest: 0, back: 0, legs: 0, shoulders: 0, arms: 0, core: 0, full: 0,
    };
    for (const s of state.trainingSets) {
      const ex = allEx.find((e) => e.code === s.ex);
      if (ex) counts[ex.group]++;
    }
    return (Object.keys(MUSCLE_GROUPS) as MuscleGroup[]).map((g) => ({
      label: MUSCLE_GROUPS[g].label,
      value: counts[g],
      color: MUSCLE_GROUPS[g].color,
    }));
  }, [allEx, state.trainingSets]);

  const records = useMemo(() => {
    const map = new Map<string, { name: string; best1rm: number; bestLoad: number; bestReps: number }>();
    for (const s of state.trainingSets) {
      const ex = allEx.find((e) => e.code === s.ex);
      if (!ex || ex.kind !== 'w') continue;
      const rm = epley1RM(s.load, s.reps) ?? s.load;
      const prev = map.get(ex.code);
      if (!prev || rm > prev.best1rm) {
        map.set(ex.code, { name: ex.name, best1rm: rm, bestLoad: s.load, bestReps: s.reps });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.best1rm - a.best1rm).slice(0, 8);
  }, [allEx, state.trainingSets]);

  return (
    <div className="pg-stack">
      <div className="pg-grid">
        <div className="pg-col-4">
          <div className="pg-stat">
            <div className="pg-stat-label"><Dumbbell size={14} /> Всего подходов</div>
            <div className="pg-stat-value">{state.trainingSets.length}</div>
            <div className="pg-stat-hint">справочник: {allEx.length} упражнений</div>
          </div>
        </div>
        <div className="pg-col-4">
          <div className="pg-stat pg-tone-ok">
            <div className="pg-stat-label">Суммарный тоннаж</div>
            <div className="pg-stat-value">{totalVolume.toLocaleString('ru-RU')} кг</div>
            <div className="pg-stat-hint">вес × повторения</div>
          </div>
        </div>
        <div className="pg-col-4">
          <div className="pg-stat pg-tone-info">
            <div className="pg-stat-label">Топ 1ПМ (Эпли)</div>
            <div className="pg-stat-value">{records[0] ? `${records[0].best1rm} кг` : '—'}</div>
            <div className="pg-stat-hint">{records[0]?.name ?? 'Добавьте подход с весом'}</div>
          </div>
        </div>
      </div>

      <div className="pg-grid">
        {/* Add Set Form */}
        <div className="pg-col-5">
          <form className="pg-card pg-stack" onSubmit={handleAddSet}>
            <div className="pg-card-name">Записать подходы</div>
            <div className="pg-form-grid">
              <div className="pg-field">
                <label className="pg-field-label">Дата</label>
                <input type="date" className="pg-input" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="pg-field">
                <label className="pg-field-label">Группа мышц</label>
                <select className="pg-select" value={group} onChange={(e) => handleGroupChange(e.target.value as MuscleGroup)}>
                  {(Object.keys(MUSCLE_GROUPS) as MuscleGroup[]).map((g) => (
                    <option key={g} value={g}>{MUSCLE_GROUPS[g].label}</option>
                  ))}
                </select>
              </div>
              <div className="pg-field pg-span-2">
                <label className="pg-field-label">Упражнение</label>
                <select className="pg-select" value={selectedEx?.code ?? ''} onChange={(e) => setExCode(e.target.value)}>
                  {groupExercises.map((e) => (
                    <option key={e.code} value={e.code}>{e.name}</option>
                  ))}
                </select>
              </div>

              {selectedEx?.kind === 'w' && (
                <div className="pg-field">
                  <label className="pg-field-label">Вес (кг)</label>
                  <input type="number" step="0.5" className="pg-input" value={load} onChange={(e) => setLoad(Number(e.target.value))} />
                </div>
              )}
              {selectedEx?.kind !== 't' ? (
                <div className="pg-field">
                  <label className="pg-field-label">Повторения</label>
                  <input type="number" min={1} className="pg-input" value={reps} onChange={(e) => setReps(Number(e.target.value))} />
                </div>
              ) : (
                <div className="pg-field">
                  <label className="pg-field-label">Время (сек)</label>
                  <input type="number" min={1} className="pg-input" value={secs} onChange={(e) => setSecs(Number(e.target.value))} />
                </div>
              )}
              <div className="pg-field">
                <label className="pg-field-label">Одинаковых подходов</label>
                <input type="number" min={1} max={20} className="pg-input" value={repeatSets} onChange={(e) => setRepeatSets(Number(e.target.value))} />
              </div>
            </div>
            <button type="submit" className="pg-btn pg-btn-primary">
              <Plus size={14} /> Записать ({repeatSets} подх.)
            </button>

            <div style={{ borderTop: '1px solid var(--pg-line-1)', paddingTop: 12, marginTop: 4 }}>
              <div className="pg-hint" style={{ marginBottom: 6 }}>Добавить своё упражнение в группу «{MUSCLE_GROUPS[group].label}»:</div>
              <div className="pg-row">
                <input className="pg-input" style={{ flex: 1 }} placeholder="Название упражнения" value={newExName} onChange={(e) => setNewExName(e.target.value)} />
                <button
                  type="button"
                  className="pg-btn pg-btn-sm"
                  onClick={() => {
                    if (!newExName.trim()) return;
                    const ex: ExerciseDef = { code: `u:${uid('ex')}`, name: newExName.trim(), group, kind: 'w', custom: true };
                    onAddExercise(ex);
                    setExCode(ex.code);
                    setNewExName('');
                  }}
                >
                  Добавить
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Chart + Records */}
        <div className="pg-col-7">
          <div className="pg-stack">
            <div className="pg-card">
              <div className="pg-card-head">
                <div className="pg-card-name">Подходы по группам мышц</div>
              </div>
              <BarChart items={groupBars} height={180} unit=" подх." />
            </div>

            <div className="pg-card">
              <div className="pg-card-head"><div className="pg-card-name">Рекорды (расчётный 1ПМ по Эпли)</div></div>
              <table className="pg-table">
                <thead>
                  <tr><th>Упражнение</th><th>Лучший подход</th><th>1ПМ (Эпли)</th></tr>
                </thead>
                <tbody>
                  {records.map((r) => (
                    <tr key={r.name}>
                      <td><strong>{r.name}</strong></td>
                      <td>{r.bestLoad} кг × {r.bestReps}</td>
                      <td><span className="pg-chip pg-tone-ok">{r.best1rm} кг</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* History */}
      <div className="pg-card">
        <div className="pg-card-head"><div className="pg-card-name">Последние подходы</div></div>
        <table className="pg-table">
          <thead>
            <tr><th>Дата</th><th>Упражнение</th><th>Результат</th><th>1ПМ</th><th /></tr>
          </thead>
          <tbody>
            {[...state.trainingSets].reverse().slice(0, 20).map((s) => {
              const ex = allEx.find((e) => e.code === s.ex);
              const rm = ex?.kind === 'w' ? epley1RM(s.load, s.reps) : null;
              return (
                <tr key={s.id}>
                  <td>{s.date}</td>
                  <td><strong>{ex?.name ?? s.ex}</strong></td>
                  <td>
                    {ex?.kind === 't' ? `${s.secs} сек` : ex?.kind === 'b' ? `${s.reps} повт.` : `${s.load} кг × ${s.reps}`}
                  </td>
                  <td>{rm ? `${rm} кг` : '—'}</td>
                  <td>
                    <button className="pg-btn pg-btn-ghost pg-btn-sm" onClick={() => onDeleteSet(s.id)}>
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ================= NUTRITION + RECIPES SECTION (Requirement #4!) ================= */

interface NutritionProps {
  state: KairosState;
  today: string;
  onAddMeal: (entry: MealLogEntry) => void;
  onDeleteMeal: (id: string) => void;
  onAddWater: (entry: WaterLogEntry) => void;
  onAddRecipe: (recipe: NutritionRecipe) => void;
  onDeleteRecipe: (id: string) => void;
  onAddCustomFood: (food: FoodItem) => void;
}

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Завтрак',
  lunch: 'Обед',
  dinner: 'Ужин',
  snack: 'Перекус',
};

export const NutritionSection: React.FC<NutritionProps> = ({
  state,
  today,
  onAddMeal,
  onDeleteMeal,
  onAddWater,
  onAddRecipe,
  onDeleteRecipe,
  onAddCustomFood,
}) => {
  const allFoods = useMemo(() => [...BUILTIN_FOODS, ...state.customFoods], [state.customFoods]);
  const latestWeight = useMemo(() => {
    const sorted = [...state.body].filter((b) => b.weight).sort((a, b) => a.date.localeCompare(b.date));
    return sorted[sorted.length - 1]?.weight ?? null;
  }, [state.body]);

  const targets = useMemo(
    () => computeNutritionTargets(state.profile, latestWeight, today),
    [latestWeight, state.profile, today]
  );

  const todayMeals = useMemo(() => state.mealLogs.filter((m) => m.date === today), [state.mealLogs, today]);
  const todayWater = useMemo(
    () => state.waterLogs.filter((w) => w.date === today).reduce((s, x) => s + x.ml, 0),
    [state.waterLogs, today]
  );

  const totals = useMemo(() => {
    return todayMeals.reduce(
      (acc, m) => ({
        kcal: acc.kcal + m.kcal,
        p: acc.p + m.p,
        f: acc.f + m.f,
        c: acc.c + m.c,
        fiber: acc.fiber + (m.fiber ?? 0),
      }),
      { kcal: 0, p: 0, f: 0, c: 0, fiber: 0 }
    );
  }, [todayMeals]);

  const [subTab, setSubTab] = useState<'diary' | 'recipes' | 'foods'>('diary');
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [selectedFoodCode, setSelectedFoodCode] = useState(allFoods[0].code);
  const [grams, setGrams] = useState(150);
  const [showMicro, setShowMicro] = useState(false);

  // Recipe builder state
  const [recName, setRecName] = useState('');
  const [recServings, setRecServings] = useState(2);
  const [recInstr, setRecInstr] = useState('');
  const [recIngs, setRecIngs] = useState<Array<{ foodCode: string; grams: number }>>([
    { foodCode: 'f01', grams: 200 },
    { foodCode: 'f13', grams: 200 },
  ]);

  // Custom food form
  const [cf, setCf] = useState({ name: '', kcal: 200, p: 15, f: 8, c: 20, fiber: 3 });

  const addFoodToMeal = (foodCode: string, g: number) => {
    const food = allFoods.find((x) => x.code === foodCode);
    if (!food || g <= 0) return;
    const mult = g / 100;
    onAddMeal({
      id: uid('ml'),
      date: today,
      meal: mealType,
      foodCode: food.code,
      label: food.name,
      grams: g,
      kcal: Math.round(food.kcal * mult),
      p: +(food.p * mult).toFixed(1),
      f: +(food.f * mult).toFixed(1),
      c: +(food.c * mult).toFixed(1),
      fiber: +((food.fiber ?? 0) * mult).toFixed(1),
    });
  };

  const addRecipeToMeal = (recipe: NutritionRecipe) => {
    const calc = computeRecipeNutrition(recipe, allFoods);
    onAddMeal({
      id: uid('ml'),
      date: today,
      meal: mealType,
      recipeId: recipe.id,
      label: `${recipe.name} (1 порц.)`,
      grams: calc.perServing.grams,
      kcal: calc.perServing.kcal,
      p: calc.perServing.p,
      f: calc.perServing.f,
      c: calc.perServing.c,
    });
  };

  const saveRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recName.trim() || recIngs.length === 0) return;
    onAddRecipe({
      id: uid('rec'),
      name: recName.trim(),
      servings: Math.max(1, recServings),
      ingredients: recIngs.filter((i) => i.grams > 0),
      instructions: recInstr.trim() || undefined,
    });
    setRecName('');
    setRecInstr('');
  };

  const macroBar = (label: string, val: number, norm: number, unit: string, color: string) => {
    const pct = Math.min(100, (val / Math.max(1, norm)) * 100);
    return (
      <div className="pg-stat">
        <div className="pg-stat-label">{label}</div>
        <div className="pg-stat-value" style={{ fontSize: 20 }}>
          {Math.round(val)} <span className="pg-hint">/ {norm} {unit}</span>
        </div>
        <div className="pg-bar" style={{ marginTop: 4 }}>
          <div className="pg-bar-fill" style={{ width: `${pct.toFixed(1)}%`, background: color }} />
        </div>
      </div>
    );
  };

  return (
    <div className="pg-stack">
      {/* Always-visible KBJU + Water bars (5 equal columns) */}
      <div className="pg-grid-5">
        {macroBar('Калории', totals.kcal, targets?.kcal ?? 2200, 'ккал', '#8b5cf6')}
        {macroBar('Белки', totals.p, targets?.protein ?? 140, 'г', '#34d399')}
        {macroBar('Жиры', totals.f, targets?.fat ?? 70, 'г', '#fbbf24')}
        {macroBar('Углеводы', totals.c, targets?.carbs ?? 240, 'г', '#60a5fa')}
        {macroBar('Вода', todayWater, targets?.waterMl ?? 2500, 'мл', '#22d3ee')}
      </div>

      {/* Water quick buttons + Subtabs */}
      <div className="pg-card">
        <div className="pg-between">
          <div className="pg-seg">
            <button className={`pg-seg-btn ${subTab === 'diary' ? 'is-active' : ''}`} onClick={() => setSubTab('diary')}>
              Дневник ({today})
            </button>
            <button className={`pg-seg-btn ${subTab === 'recipes' ? 'is-active' : ''}`} onClick={() => setSubTab('recipes')}>
              Рецепты ({state.recipes.length})
            </button>
            <button className={`pg-seg-btn ${subTab === 'foods' ? 'is-active' : ''}`} onClick={() => setSubTab('foods')}>
              Продукты ({allFoods.length})
            </button>
          </div>
          <div className="pg-row">
            <Droplets size={15} style={{ color: '#22d3ee' }} />
            {[200, 250, 500].map((ml) => (
              <button
                key={ml}
                className="pg-btn pg-btn-sm"
                onClick={() =>
                  onAddWater({ id: uid('w'), date: today, ml, time: new Date().toTimeString().slice(0, 5) })
                }
              >
                +{ml} мл
              </button>
            ))}
          </div>
        </div>
      </div>

      {subTab === 'diary' && (
        <div className="pg-grid">
          <div className="pg-col-5">
            <div className="pg-card pg-stack">
              <div className="pg-card-name">Добавить в приём пищи</div>
              <div className="pg-seg">
                {(Object.keys(MEAL_LABELS) as MealType[]).map((m) => (
                  <button
                    key={m}
                    className={`pg-seg-btn ${mealType === m ? 'is-active' : ''}`}
                    onClick={() => setMealType(m)}
                  >
                    {MEAL_LABELS[m]}
                  </button>
                ))}
              </div>
              <div className="pg-form-grid">
                <div className="pg-field pg-span-2">
                  <label className="pg-field-label">Продукт (на 100 г справочно)</label>
                  <select className="pg-select" value={selectedFoodCode} onChange={(e) => setSelectedFoodCode(e.target.value)}>
                    {allFoods.map((f) => (
                      <option key={f.code} value={f.code}>
                        {f.name} ({f.kcal} ккал · Б{f.p}/Ж{f.f}/У{f.c})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="pg-field">
                  <label className="pg-field-label">Граммы</label>
                  <input type="number" min={1} max={5000} className="pg-input" value={grams} onChange={(e) => setGrams(Number(e.target.value))} />
                </div>
                <div className="pg-field" style={{ justifyContent: 'flex-end' }}>
                  <button className="pg-btn pg-btn-primary" onClick={() => addFoodToMeal(selectedFoodCode, grams)}>
                    <Plus size={14} /> Добавить
                  </button>
                </div>
              </div>

              {/* Quick Recipes chips */}
              {state.recipes.length > 0 && (
                <div style={{ borderTop: '1px solid var(--pg-line-1)', paddingTop: 10 }}>
                  <div className="pg-hint" style={{ marginBottom: 6 }}>Быстро добавить из ваших рецептов ({MEAL_LABELS[mealType]}):</div>
                  <div className="pg-stack" style={{ gap: 6 }}>
                    {state.recipes.map((r) => {
                      const calc = computeRecipeNutrition(r, allFoods);
                      return (
                        <div key={r.id} className="pg-list-row" style={{ padding: '7px 10px' }}>
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 600 }}>{r.name}</div>
                            <div className="pg-hint" style={{ fontSize: 11.5 }}>
                              1 порц. ({calc.perServing.grams} г): {calc.perServing.kcal} ккал · Б {calc.perServing.p} · Ж {calc.perServing.f} · У {calc.perServing.c}
                            </div>
                          </div>
                          <button className="pg-btn pg-btn-sm" onClick={() => addRecipeToMeal(r)}>+ В рацион</button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pg-col-7">
            <div className="pg-card pg-stack">
              <div className="pg-card-head" style={{ marginBottom: 0 }}>
                <div className="pg-card-title">
                  <div className="pg-card-icon"><Utensils size={16} /></div>
                  <div>
                    <div className="pg-card-name">Рацион за {today}</div>
                    <div className="pg-card-sub">
                      {targets
                        ? `BMR ${targets.bmr} · TDEE ${targets.tdee} ккал (Миффлин — Сан-Жеор)`
                        : 'Заполните рост, пол, возраст и вес для расчёта норм'}
                    </div>
                  </div>
                </div>
              </div>
              {todayMeals.length === 0 ? (
                <div className="pg-hint">За сегодня приёмов пищи ещё нет.</div>
              ) : (
                <table className="pg-table">
                  <thead>
                    <tr><th>Приём</th><th>Блюдо / продукт</th><th>Гр.</th><th>Ккал</th><th>Б/Ж/У</th><th /></tr>
                  </thead>
                  <tbody>
                    {todayMeals.map((m) => (
                      <tr key={m.id}>
                        <td><span className="pg-chip">{MEAL_LABELS[m.meal]}</span></td>
                        <td><strong>{m.label}</strong></td>
                        <td>{m.grams}</td>
                        <td>{m.kcal}</td>
                        <td className="pg-muted">{m.p}/{m.f}/{m.c}</td>
                        <td>
                          <button className="pg-btn pg-btn-ghost pg-btn-sm" onClick={() => onDeleteMeal(m.id)}>
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {/* Collapsible Micronutrients */}
              <div>
                <button className="pg-btn pg-btn-ghost pg-btn-sm" onClick={() => setShowMicro((v) => !v)}>
                  {showMicro ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  <span>Микронутриенты и клетчатка (справочно)</span>
                </button>
                {showMicro && (
                  <div className="pg-row pg-mt">
                    <span className="pg-chip">Клетчатка: {totals.fiber.toFixed(1)} / 25 г</span>
                    <span className="pg-chip">Натрий: ориентир &lt; 2 г (ВОЗ)</span>
                    <span className="pg-chip">Вода EFSA: {targets?.waterMl ?? 2500} мл</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'recipes' && (
        <div className="pg-grid">
          <div className="pg-col-6">
            <form className="pg-card pg-stack" onSubmit={saveRecipe}>
              <div className="pg-card-title">
                <div className="pg-card-icon"><ChefHat size={17} /></div>
                <div>
                  <div className="pg-card-name">Конструктор рецепта</div>
                  <div className="pg-card-sub">КБЖУ на 100 г и на порцию считаются автоматически</div>
                </div>
              </div>
              <div className="pg-form-grid">
                <input className="pg-input pg-span-2" required placeholder="Название рецепта" value={recName} onChange={(e) => setRecName(e.target.value)} />
                <div className="pg-field">
                  <label className="pg-field-label">Число порций</label>
                  <input type="number" min={1} max={20} className="pg-input" value={recServings} onChange={(e) => setRecServings(Number(e.target.value))} />
                </div>
              </div>
              <div className="pg-stack" style={{ gap: 8 }}>
                {recIngs.map((ing, idx) => (
                  <div key={idx} className="pg-row" style={{ flexWrap: 'nowrap' }}>
                    <select
                      className="pg-select"
                      style={{ flex: 1 }}
                      value={ing.foodCode}
                      onChange={(e) =>
                        setRecIngs(recIngs.map((x, i) => (i === idx ? { ...x, foodCode: e.target.value } : x)))
                      }
                    >
                      {allFoods.map((f) => (
                        <option key={f.code} value={f.code}>{f.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      className="pg-input"
                      style={{ width: 88 }}
                      value={ing.grams}
                      min={1}
                      onChange={(e) =>
                        setRecIngs(recIngs.map((x, i) => (i === idx ? { ...x, grams: Number(e.target.value) } : x)))
                      }
                    />
                    <span className="pg-hint">г</span>
                    <button
                      type="button"
                      className="pg-btn pg-btn-ghost pg-btn-sm"
                      onClick={() => setRecIngs(recIngs.filter((_, i) => i !== idx))}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="pg-btn pg-btn-sm"
                  onClick={() => setRecIngs([...recIngs, { foodCode: allFoods[0].code, grams: 100 }])}
                >
                  <Plus size={13} /> Добавить ингредиент
                </button>
              </div>
              <textarea className="pg-textarea" placeholder="Способ приготовления (необязательно)…" value={recInstr} onChange={(e) => setRecInstr(e.target.value)} />
              <button type="submit" className="pg-btn pg-btn-primary">Сохранить рецепт</button>
            </form>
          </div>

          <div className="pg-col-6">
            <div className="pg-card pg-stack">
              <div className="pg-card-name">Книга рецептов ({state.recipes.length})</div>
              {state.recipes.map((r) => {
                const calc = computeRecipeNutrition(r, allFoods);
                return (
                  <div key={r.id} className="pg-list-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                    <div className="pg-between">
                      <strong>{r.name}</strong>
                      <div className="pg-row" style={{ gap: 6 }}>
                        <button className="pg-btn pg-btn-primary pg-btn-sm" onClick={() => { addRecipeToMeal(r); setSubTab('diary'); }}>
                          + В рацион
                        </button>
                        <button className="pg-btn pg-btn-ghost pg-btn-sm" onClick={() => onDeleteRecipe(r.id)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                    <div className="pg-hint">
                      Выход: {calc.totalGrams} г ({r.servings} порц.) · На порцию: <strong>{calc.perServing.kcal} ккал</strong> (Б {calc.perServing.p} / Ж {calc.perServing.f} / У {calc.perServing.c}) · На 100 г: {calc.per100.kcal} ккал
                    </div>
                    {r.instructions && <div className="pg-hint">{r.instructions}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {subTab === 'foods' && (
        <div className="pg-grid">
          <div className="pg-col-5">
            <form
              className="pg-card pg-stack"
              onSubmit={(e) => {
                e.preventDefault();
                if (!cf.name.trim()) return;
                onAddCustomFood({ code: `u:${uid('fd')}`, ...cf, name: cf.name.trim(), custom: true });
                setCf({ name: '', kcal: 200, p: 15, f: 8, c: 20, fiber: 3 });
              }}
            >
              <div className="pg-card-name">Добавить свой продукт (на 100 г)</div>
              <input className="pg-input" required placeholder="Название продукта" value={cf.name} onChange={(e) => setCf({ ...cf, name: e.target.value })} />
              <div className="pg-form-grid">
                <div className="pg-field"><label className="pg-field-label">Ккал</label><input type="number" className="pg-input" value={cf.kcal} onChange={(e) => setCf({ ...cf, kcal: Number(e.target.value) })} /></div>
                <div className="pg-field"><label className="pg-field-label">Белки (г)</label><input type="number" step="0.1" className="pg-input" value={cf.p} onChange={(e) => setCf({ ...cf, p: Number(e.target.value) })} /></div>
                <div className="pg-field"><label className="pg-field-label">Жиры (г)</label><input type="number" step="0.1" className="pg-input" value={cf.f} onChange={(e) => setCf({ ...cf, f: Number(e.target.value) })} /></div>
                <div className="pg-field"><label className="pg-field-label">Углеводы (г)</label><input type="number" step="0.1" className="pg-input" value={cf.c} onChange={(e) => setCf({ ...cf, c: Number(e.target.value) })} /></div>
              </div>
              <button type="submit" className="pg-btn pg-btn-primary">Сохранить продукт</button>
            </form>
          </div>
          <div className="pg-col-7">
            <div className="pg-card" style={{ maxHeight: 420, overflowY: 'auto' }}>
              <div className="pg-card-head"><div className="pg-card-name">Справочник продуктов (на 100 г)</div></div>
              <table className="pg-table">
                <thead><tr><th>Продукт</th><th>Ккал</th><th>Б</th><th>Ж</th><th>У</th></tr></thead>
                <tbody>
                  {allFoods.map((f) => (
                    <tr key={f.code}>
                      <td>{f.name} {f.custom && <span className="pg-chip pg-tone-info">свой</span>}</td>
                      <td>{f.kcal}</td><td>{f.p}</td><td>{f.f}</td><td>{f.c}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <div className="pg-disclaimer">
        Справочная информация (ориентиры ВОЗ, EFSA, ISSN), не медицинская рекомендация.
      </div>
    </div>
  );
};
