import React, { useMemo, useState } from 'react';
import { Archive, Check, Lock, Plus, Target, Trash2 } from 'lucide-react';
import type { AttributeId, HabitItem, KairosState, YearlyGoal } from '../types';
import {
  ATTRIBUTES,
  DAILY_HABIT_XP,
  GOAL_YEAR_REWARD_XP,
  addDays,
  clamp,
  computeGoalProgress,
  uid,
} from '../engine';

/* ================= HABITS SECTION ================= */

interface HabitsProps {
  state: KairosState;
  today: string;
  onMarkHabit: (habitId: string, value: number) => void;
  onAddHabit: (habit: HabitItem) => void;
  onToggleArchiveHabit: (habitId: string) => void;
}

export const HabitsSection: React.FC<HabitsProps> = ({
  state,
  today,
  onMarkHabit,
  onAddHabit,
  onToggleArchiveHabit,
}) => {
  const [filterAttr, setFilterAttr] = useState<AttributeId | 'all'>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    title: '',
    attr: 'health' as AttributeId,
    kind: 'binary' as 'binary' | 'numeric',
    norm: 1,
    unit: 'раз',
  });

  const todayMarks = state.marks[today] ?? {};

  const visible = useMemo(
    () =>
      state.habits.filter(
        (h) =>
          (showArchived ? h.archived : !h.archived) &&
          (filterAttr === 'all' || h.attr === filterAttr)
      ),
    [filterAttr, showArchived, state.habits]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const countInAttr = state.habits.filter((h) => !h.archived && h.attr === form.attr).length;
    if (countInAttr >= 7) {
      alert('Лимит: не более 7 активных привычек на один атрибут.');
      return;
    }
    onAddHabit({
      id: uid('hab'),
      attr: form.attr,
      title: form.title.trim().slice(0, 60),
      kind: form.kind,
      norm: form.kind === 'binary' ? 1 : Math.max(1, form.norm),
      unit: form.kind === 'binary' ? 'раз' : form.unit.trim() || 'ед.',
      created: today,
      archived: false,
    });
    setForm({ title: '', attr: 'health', kind: 'binary', norm: 1, unit: 'раз' });
    setShowAdd(false);
  };

  return (
    <div className="pg-stack">
      <div className="pg-card">
        <div className="pg-between">
          <div className="pg-row">
            <button
              className={`pg-btn pg-btn-sm ${filterAttr === 'all' ? 'pg-btn-primary' : ''}`}
              onClick={() => setFilterAttr('all')}
            >
              Все ({state.habits.filter((h) => !h.archived).length})
            </button>
            {ATTRIBUTES.map((a) => (
              <button
                key={a.id}
                className={`pg-btn pg-btn-sm ${filterAttr === a.id ? 'pg-btn-primary' : ''}`}
                onClick={() => setFilterAttr(a.id)}
              >
                {a.name}
              </button>
            ))}
          </div>
          <div className="pg-row">
            <button
              className="pg-btn pg-btn-sm"
              onClick={() => setShowArchived((v) => !v)}
            >
              <Archive size={14} /> {showArchived ? 'Активные' : 'Архив'}
            </button>
            <button className="pg-btn pg-btn-primary pg-btn-sm" onClick={() => setShowAdd(true)}>
              <Plus size={14} /> Новая привычка
            </button>
          </div>
        </div>
      </div>

      <div className="pg-card">
        <div className="pg-card-head">
          <div>
            <div className="pg-card-name">
              {showArchived ? 'Архив привычек' : `Привычки на ${today}`}
            </div>
            <div className="pg-card-sub">
              Награда на атрибут: {DAILY_HABIT_XP} XP × среднее выполнение привычек атрибута (обновляется в реальном времени)
            </div>
          </div>
        </div>

        <div className="pg-stack" style={{ gap: 8 }}>
          {visible.length === 0 ? (
            <div className="pg-hint">Нет привычек в этом фильтре.</div>
          ) : (
            visible.map((h) => {
              const attr = ATTRIBUTES.find((a) => a.id === h.attr)!;
              const val = todayMarks[h.id] ?? 0;
              const pct = h.kind === 'binary' ? (val >= 1 ? 1 : 0) : clamp(val / h.norm, 0, 1);
              return (
                <div key={h.id} className="pg-list-row">
                  <div className="pg-row" style={{ flex: 1 }}>
                    {!h.archived && h.kind === 'binary' && (
                      <button
                        className={`pg-check-circle ${val >= 1 ? 'is-done' : ''}`}
                        onClick={() => onMarkHabit(h.id, val >= 1 ? 0 : 1)}
                      >
                        {val >= 1 && <Check size={14} />}
                      </button>
                    )}
                    <div>
                      <div style={{ fontWeight: 600 }}>{h.title}</div>
                      <div className="pg-hint" style={{ fontSize: 12 }}>
                        <span style={{ color: attr.color }}>{attr.name}</span> ·{' '}
                        {h.kind === 'binary' ? 'Да / Нет' : `Норма: ${h.norm} ${h.unit}`} · {Math.round(pct * 100)}%
                      </div>
                    </div>
                  </div>

                  <div className="pg-row">
                    {!h.archived && h.kind === 'numeric' && (
                      <>
                        <input
                          type="number"
                          className="pg-input"
                          style={{ width: 90, height: 30 }}
                          value={val}
                          min={0}
                          onChange={(e) =>
                            onMarkHabit(h.id, clamp(Number(e.target.value), 0, h.norm * 10))
                          }
                        />
                        <span className="pg-hint">{h.unit}</span>
                      </>
                    )}
                    <button
                      className="pg-btn pg-btn-ghost pg-btn-sm"
                      title={h.archived ? 'Вернуть из архива' : 'В архив'}
                      onClick={() => onToggleArchiveHabit(h.id)}
                    >
                      <Archive size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {showAdd && (
        <div className="pg-modal-overlay" onClick={() => setShowAdd(false)}>
          <form className="pg-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleCreate}>
            <div className="pg-modal-head">
              <div className="pg-modal-title">Новая ежедневная привычка</div>
            </div>
            <div className="pg-modal-body pg-form-grid">
              <div className="pg-field pg-span-2">
                <label className="pg-field-label">Название</label>
                <input
                  className="pg-input"
                  autoFocus
                  required
                  placeholder="Например: Чтение 30 минут"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div className="pg-field">
                <label className="pg-field-label">Атрибут</label>
                <select
                  className="pg-select"
                  value={form.attr}
                  onChange={(e) => setForm({ ...form, attr: e.target.value as AttributeId })}
                >
                  {ATTRIBUTES.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div className="pg-field">
                <label className="pg-field-label">Тип</label>
                <div className="pg-seg">
                  <button
                    type="button"
                    className={`pg-seg-btn ${form.kind === 'binary' ? 'is-active' : ''}`}
                    onClick={() => setForm({ ...form, kind: 'binary' })}
                  >
                    Да / Нет
                  </button>
                  <button
                    type="button"
                    className={`pg-seg-btn ${form.kind === 'numeric' ? 'is-active' : ''}`}
                    onClick={() => setForm({ ...form, kind: 'numeric' })}
                  >
                    Количество
                  </button>
                </div>
              </div>
              {form.kind === 'numeric' && (
                <>
                  <div className="pg-field">
                    <label className="pg-field-label">Дневная норма</label>
                    <input
                      type="number"
                      className="pg-input"
                      min={1}
                      value={form.norm}
                      onChange={(e) => setForm({ ...form, norm: Number(e.target.value) })}
                    />
                  </div>
                  <div className="pg-field">
                    <label className="pg-field-label">Единица</label>
                    <input
                      className="pg-input"
                      value={form.unit}
                      onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    />
                  </div>
                </>
              )}
            </div>
            <div className="pg-modal-foot">
              <button type="button" className="pg-btn" onClick={() => setShowAdd(false)}>Отмена</button>
              <button type="submit" className="pg-btn pg-btn-primary">Создать</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* ================= GOALS SECTION ================= */

interface GoalsProps {
  state: KairosState;
  today: string;
  onUpdateGoals: (next: YearlyGoal[]) => void;
}

export const GoalsSection: React.FC<GoalsProps> = ({ state, today, onUpdateGoals }) => {
  const year = Number(today.slice(0, 4));
  const [selectedAttr, setSelectedAttr] = useState<AttributeId>('career');
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newProjTitle, setNewProjTitle] = useState('');
  const [taskModal, setTaskModal] = useState<{ goalId: string; projectId: string } | null>(null);
  const [taskMode, setTaskMode] = useState<'single' | 'series'>('single');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDate, setTaskDate] = useState(today);
  const [seriesDays, setSeriesDays] = useState(7);
  const [newKpi, setNewKpi] = useState({ title: '', target: 10, unit: 'шт.' });

  const goal = state.goals.find((g) => g.attr === selectedAttr && g.year === year) ?? null;
  const attrInfo = ATTRIBUTES.find((a) => a.id === selectedAttr)!;

  const patchGoal = (goalId: string, updater: (g: YearlyGoal) => YearlyGoal) => {
    onUpdateGoals(
      state.goals.map((g) => {
        if (g.id !== goalId) return g;
        const next = updater(g);
        const prog = computeGoalProgress(next);
        return {
          ...next,
          recordG: next.status === 'active' ? Math.max(next.recordG, prog) : next.recordG,
        };
      })
    );
  };

  const createGoal = () => {
    if (!newGoalTitle.trim()) return;
    const g: YearlyGoal = {
      id: uid('goal'),
      year,
      attr: selectedAttr,
      title: newGoalTitle.trim(),
      status: 'active',
      created: today,
      recordG: 0,
      projects: [],
      kpis: [],
    };
    onUpdateGoals([...state.goals, g]);
    setNewGoalTitle('');
  };

  const addProject = () => {
    if (!goal || !newProjTitle.trim()) return;
    patchGoal(goal.id, (g) => ({
      ...g,
      projects: [...g.projects, { id: uid('proj'), title: newProjTitle.trim(), tasks: [] }],
    }));
    setNewProjTitle('');
  };

  const submitTasks = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskModal || !taskTitle.trim()) return;
    patchGoal(taskModal.goalId, (g) => ({
      ...g,
      projects: g.projects.map((p) => {
        if (p.id !== taskModal.projectId) return p;
        if (taskMode === 'single') {
          return {
            ...p,
            tasks: [
              ...p.tasks,
              { id: uid('tsk'), title: taskTitle.trim(), dueDate: taskDate || undefined, done: false },
            ],
          };
        }
        const n = clamp(seriesDays, 2, 365);
        const generated = Array.from({ length: n }, (_, i) => ({
          id: uid('tsk'),
          title: `${taskTitle.trim()} · день ${i + 1} из ${n}`,
          dueDate: addDays(taskDate || today, i),
          done: false,
        }));
        return { ...p, tasks: [...p.tasks, ...generated] };
      }),
    }));
    setTaskTitle('');
    setTaskModal(null);
  };

  const addKpi = () => {
    if (!goal || !newKpi.title.trim()) return;
    patchGoal(goal.id, (g) => ({
      ...g,
      kpis: [
        ...g.kpis,
        {
          id: uid('kpi'),
          title: newKpi.title.trim(),
          current: 0,
          target: Math.max(1, newKpi.target),
          unit: newKpi.unit.trim() || 'ед.',
        },
      ],
    }));
    setNewKpi({ title: '', target: 10, unit: 'шт.' });
  };

  const liveProgress = goal ? computeGoalProgress(goal) : 0;
  const liveXp = goal && goal.status === 'active' ? Math.round(GOAL_YEAR_REWARD_XP * Math.max(goal.recordG, liveProgress)) : 0;

  return (
    <div className="pg-stack">
      <div className="pg-card">
        <div className="pg-row">
          {ATTRIBUTES.map((a) => {
            const g = state.goals.find((x) => x.attr === a.id && x.year === year);
            const pct = g ? Math.round(computeGoalProgress(g) * 100) : 0;
            return (
              <button
                key={a.id}
                className={`pg-btn pg-btn-sm ${selectedAttr === a.id ? 'pg-btn-primary' : ''}`}
                onClick={() => setSelectedAttr(a.id)}
              >
                <span>{a.name}</span>
                <span style={{ opacity: 0.75 }}>{pct}%</span>
              </button>
            );
          })}
        </div>
      </div>

      {!goal ? (
        <div className="pg-card">
          <div className="pg-card-name pg-mb">Цель на {year} год — {attrInfo.name}</div>
          <div className="pg-row">
            <input
              className="pg-input"
              style={{ flex: 1 }}
              placeholder="Сформулируйте главную годовую цель атрибута…"
              value={newGoalTitle}
              onChange={(e) => setNewGoalTitle(e.target.value)}
            />
            <button className="pg-btn pg-btn-primary" onClick={createGoal}>
              Создать цель
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="pg-hero">
            <div className="pg-between">
              <div>
                <div className="pg-row" style={{ marginBottom: 6 }}>
                  <span className="pg-chip" style={{ color: attrInfo.color }}>{attrInfo.name} · {year}</span>
                  <span className={`pg-chip ${goal.status === 'active' ? 'pg-tone-ok' : 'pg-tone-warn'}`}>
                    {goal.status === 'active' ? 'Активна · Real-time XP' : 'Черновик'}
                  </span>
                </div>
                <div style={{ fontSize: 20, fontWeight: 700 }}>{goal.title}</div>
                <div className="pg-hint" style={{ marginTop: 4 }}>
                  Прогресс: <strong>{Math.round(liveProgress * 100)}%</strong> · Рекорд R: {Math.round(goal.recordG * 100)}% · Начислено: <strong>{liveXp.toLocaleString('ru-RU')} XP</strong> (из {GOAL_YEAR_REWARD_XP.toLocaleString('ru-RU')})
                </div>
              </div>
              {goal.status === 'draft' && (
                <button
                  className="pg-btn pg-btn-primary"
                  onClick={() => patchGoal(goal.id, (g) => ({ ...g, status: 'active' }))}
                >
                  <Lock size={14} /> Зафиксировать
                </button>
              )}
            </div>
            <div className="pg-bar pg-mt">
              <div
                className="pg-bar-fill"
                style={{ width: `${(liveProgress * 100).toFixed(1)}%`, background: attrInfo.color }}
              />
            </div>
          </div>

          <div className="pg-grid">
            {/* Projects & Tasks */}
            <div className="pg-col-7">
              <div className="pg-card">
                <div className="pg-card-head">
                  <div className="pg-card-title">
                    <div className="pg-card-icon"><Target size={16} /></div>
                    <div className="pg-card-name">Проекты и задачи</div>
                  </div>
                </div>
                <div className="pg-row pg-mb">
                  <input
                    className="pg-input"
                    style={{ flex: 1 }}
                    placeholder="Новый проект цели…"
                    value={newProjTitle}
                    onChange={(e) => setNewProjTitle(e.target.value)}
                  />
                  <button className="pg-btn pg-btn-sm" onClick={addProject}>
                    <Plus size={14} /> Проект
                  </button>
                </div>

                <div className="pg-stack">
                  {goal.projects.map((p) => {
                    const done = p.tasks.filter((t) => t.done).length;
                    const pct = p.tasks.length ? Math.round((done / p.tasks.length) * 100) : 0;
                    return (
                      <div key={p.id} style={{ padding: 12, borderRadius: 10, background: 'var(--pg-bg-1)', border: '1px solid var(--pg-line-1)' }}>
                        <div className="pg-between" style={{ marginBottom: 8 }}>
                          <strong>{p.title} ({pct}%)</strong>
                          <button
                            className="pg-btn pg-btn-sm"
                            onClick={() => setTaskModal({ goalId: goal.id, projectId: p.id })}
                          >
                            <Plus size={13} /> Задачи / Серия
                          </button>
                        </div>
                        <div className="pg-stack" style={{ gap: 6 }}>
                          {p.tasks.map((t) => (
                            <div key={t.id} className="pg-between" style={{ fontSize: 13 }}>
                              <label className="pg-row" style={{ cursor: 'pointer', gap: 8 }}>
                                <input
                                  type="checkbox"
                                  checked={t.done}
                                  onChange={() =>
                                    patchGoal(goal.id, (g) => ({
                                      ...g,
                                      projects: g.projects.map((pr) =>
                                        pr.id === p.id
                                          ? {
                                              ...pr,
                                              tasks: pr.tasks.map((tk) =>
                                                tk.id === t.id ? { ...tk, done: !tk.done } : tk
                                              ),
                                            }
                                          : pr
                                      ),
                                    }))
                                  }
                                />
                                <span style={{ textDecoration: t.done ? 'line-through' : 'none', opacity: t.done ? 0.6 : 1 }}>
                                  {t.title}
                                </span>
                              </label>
                              <div className="pg-row" style={{ gap: 6 }}>
                                {t.dueDate && <span className="pg-hint" style={{ fontSize: 11.5 }}>{t.dueDate}</span>}
                                <button
                                  className="pg-btn pg-btn-ghost pg-btn-sm"
                                  onClick={() =>
                                    patchGoal(goal.id, (g) => ({
                                      ...g,
                                      projects: g.projects.map((pr) =>
                                        pr.id === p.id
                                          ? { ...pr, tasks: pr.tasks.filter((tk) => tk.id !== t.id) }
                                          : pr
                                      ),
                                    }))
                                  }
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* KPIs */}
            <div className="pg-col-5">
              <div className="pg-card">
                <div className="pg-card-head">
                  <div className="pg-card-name">Показатели (KPI)</div>
                </div>
                <div className="pg-stack" style={{ gap: 10 }}>
                  {goal.kpis.map((k) => {
                    const pct = clamp(k.current / Math.max(1, k.target), 0, 1);
                    return (
                      <div key={k.id} style={{ padding: 10, borderRadius: 10, background: 'var(--pg-bg-1)', border: '1px solid var(--pg-line-1)' }}>
                        <div className="pg-between" style={{ marginBottom: 6 }}>
                          <strong style={{ fontSize: 13 }}>{k.title}</strong>
                          <span className="pg-hint">{Math.round(pct * 100)}%</span>
                        </div>
                        <div className="pg-row" style={{ marginBottom: 8 }}>
                          <input
                            type="number"
                            className="pg-input"
                            style={{ width: 105, height: 30 }}
                            value={k.current}
                            onChange={(e) =>
                              patchGoal(goal.id, (g) => ({
                                ...g,
                                kpis: g.kpis.map((item) =>
                                  item.id === k.id ? { ...item, current: Number(e.target.value) } : item
                                ),
                              }))
                            }
                          />
                          <span className="pg-hint">из {k.target.toLocaleString('ru-RU')} {k.unit}</span>
                        </div>
                        <div className="pg-bar">
                          <div className="pg-bar-fill" style={{ width: `${(pct * 100).toFixed(1)}%`, background: attrInfo.color }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pg-form-grid pg-mt">
                  <input
                    className="pg-input pg-span-2"
                    placeholder="Новый KPI (напр. Книг прочитано)"
                    value={newKpi.title}
                    onChange={(e) => setNewKpi({ ...newKpi, title: e.target.value })}
                  />
                  <input
                    type="number"
                    className="pg-input"
                    placeholder="Цель"
                    value={newKpi.target}
                    onChange={(e) => setNewKpi({ ...newKpi, target: Number(e.target.value) })}
                  />
                  <input
                    className="pg-input"
                    placeholder="Ед."
                    value={newKpi.unit}
                    onChange={(e) => setNewKpi({ ...newKpi, unit: e.target.value })}
                  />
                  <button className="pg-btn pg-btn-sm pg-span-2" onClick={addKpi}>
                    <Plus size={14} /> Добавить KPI
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {taskModal && (
        <div className="pg-modal-overlay" onClick={() => setTaskModal(null)}>
          <form className="pg-modal" onClick={(e) => e.stopPropagation()} onSubmit={submitTasks}>
            <div className="pg-modal-head">
              <div className="pg-modal-title">Добавить задачи в проект</div>
            </div>
            <div className="pg-modal-body pg-form-grid">
              <div className="pg-field pg-span-2">
                <div className="pg-seg">
                  <button
                    type="button"
                    className={`pg-seg-btn ${taskMode === 'single' ? 'is-active' : ''}`}
                    onClick={() => setTaskMode('single')}
                  >
                    Обычная задача
                  </button>
                  <button
                    type="button"
                    className={`pg-seg-btn ${taskMode === 'series' ? 'is-active' : ''}`}
                    onClick={() => setTaskMode('series')}
                  >
                    Серия задач (N дней)
                  </button>
                </div>
              </div>
              <div className="pg-field pg-span-2">
                <label className="pg-field-label">Название</label>
                <input
                  className="pg-input"
                  autoFocus
                  required
                  placeholder={taskMode === 'series' ? 'Например: Учить слова 15 мин' : 'Название задачи'}
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                />
              </div>
              <div className="pg-field">
                <label className="pg-field-label">{taskMode === 'series' ? 'Дата начала' : 'Срок (необяз.)'}</label>
                <input type="date" className="pg-input" value={taskDate} onChange={(e) => setTaskDate(e.target.value)} />
              </div>
              {taskMode === 'series' && (
                <div className="pg-field">
                  <label className="pg-field-label">Число дней (2–365)</label>
                  <input
                    type="number"
                    className="pg-input"
                    min={2}
                    max={365}
                    value={seriesDays}
                    onChange={(e) => setSeriesDays(Number(e.target.value))}
                  />
                </div>
              )}
            </div>
            <div className="pg-modal-foot">
              <button type="button" className="pg-btn" onClick={() => setTaskModal(null)}>Отмена</button>
              <button type="submit" className="pg-btn pg-btn-primary">Добавить</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
