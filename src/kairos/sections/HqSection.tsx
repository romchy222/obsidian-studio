import React, { useMemo } from 'react';
import {
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  Flame,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import type { KairosSectionId, KairosState } from '../types';
import {
  ATTRIBUTES,
  addDays,
  clamp,
  evaluateKairos,
  habitDayRatio,
} from '../engine';
import { Heatmap26, ProgressRing, RadarChart, RankBadge } from '../components/SvgCharts';

interface HqSectionProps {
  state: KairosState;
  today: string;
  onMarkHabit: (habitId: string, value: number) => void;
  onToggleTask: (goalId: string, projectId: string, taskId: string) => void;
  onNavigate: (sec: KairosSectionId) => void;
}

export const HqSection: React.FC<HqSectionProps> = ({
  state,
  today,
  onMarkHabit,
  onToggleTask,
  onNavigate,
}) => {
  const evalRes = useMemo(() => evaluateKairos(state, today), [state, today]);
  const activeHabits = useMemo(() => state.habits.filter((h) => !h.archived), [state.habits]);
  const todayMarks = state.marks[today] ?? {};

  const doneHabitsToday = activeHabits.filter((h) => {
    const val = todayMarks[h.id] ?? 0;
    return h.kind === 'binary' ? val >= 1 : val >= h.norm;
  }).length;

  // Today & Overdue tasks from active/draft goal projects
  const { todayTasks, overdueTasks } = useMemo(() => {
    const tList: Array<{ goalId: string; projectId: string; projectTitle: string; task: KairosState['goals'][0]['projects'][0]['tasks'][0] }> = [];
    const oList: typeof tList = [];
    for (const g of state.goals) {
      for (const p of g.projects) {
        for (const task of p.tasks) {
          if (task.done || !task.dueDate) continue;
          if (task.dueDate === today) tList.push({ goalId: g.id, projectId: p.id, projectTitle: p.title, task });
          else if (task.dueDate < today) oList.push({ goalId: g.id, projectId: p.id, projectTitle: p.title, task });
        }
      }
    }
    return { todayTasks: tList, overdueTasks: oList };
  }, [state.goals, today]);

  // 26-week Heatmap (182 days ending today)
  const heatCells = useMemo(() => {
    const cells: Array<{ date: string; ratio: number }> = [];
    for (let i = 181; i >= 0; i--) {
      const d = addDays(today, -i);
      const vals: number[] = [];
      for (const a of ATTRIBUTES) {
        const r = habitDayRatio(state.habits, state.marks, d, a.id);
        if (r !== null) vals.push(r);
      }
      const avg = vals.length > 0 ? vals.reduce((s, x) => s + x, 0) / vals.length : 0;
      cells.push({ date: d, ratio: avg });
    }
    return cells;
  }, [state.habits, state.marks, today]);

  // Word of the Day (deterministic by date)
  const wordOfDay = useMemo(() => {
    const pool = state.words.filter((w) => w.lang === 'Русский');
    const list = pool.length > 0 ? pool : state.words;
    if (list.length === 0) return null;
    const dayNum = Number(today.replace(/-/g, '')) || 1;
    return list[dayNum % list.length];
  }, [state.words, today]);

  const activeReminders = state.reminders.filter((r) => r.enabled).slice(0, 4);

  return (
    <div className="pg-stack">
      {/* Hero Banner */}
      <div className="pg-hero">
        <div className="pg-between">
          <div>
            <div className="pg-row" style={{ marginBottom: 8 }}>
              <RankBadge level={evalRes.charLevel} />
              <span className="pg-chip pg-tone-ok">
                <Zap size={12} /> XP в реальном времени
              </span>
              <span className="pg-chip pg-tone-info">
                Горизонт 100 ур.: {evalRes.targetYears} л.
              </span>
            </div>
            <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.3px' }}>
              {state.profile.name || 'Пользователь'} · Уровень {evalRes.charLevel}
            </div>
            <div className="pg-hint" style={{ marginTop: 6 }}>
              Гармоническое среднее атрибутов: <strong>{evalRes.harmonic.toFixed(2)}</strong> · Быстрее всего поднимет уровень прокачка атрибута{' '}
              <strong style={{ color: evalRes.weakest.color }}>{evalRes.weakest.name}</strong> (нужно ~{evalRes.xpToNextWeak.toLocaleString('ru-RU')} XP до ур. {evalRes.weakest.level + 1}).
            </div>
          </div>

          <ProgressRing
            value={evalRes.harmonic - Math.floor(evalRes.harmonic)}
            size={84}
            stroke={8}
            label={`${Math.round((evalRes.harmonic - Math.floor(evalRes.harmonic)) * 100)}%`}
          />
        </div>
      </div>

      {/* System Activation Checklist (only if incomplete) */}
      {!evalRes.systemActivated && (
        <div className="pg-card" style={{ borderColor: 'var(--pg-warn)' }}>
          <div className="pg-card-head">
            <div className="pg-card-title">
              <div className="pg-card-icon"><Sparkles size={17} /></div>
              <div>
                <div className="pg-card-name">Активация Системы</div>
                <div className="pg-card-sub">Заполните базовую настройку для полного расчёта баланса</div>
              </div>
            </div>
          </div>
          <div className="pg-row">
            <span className={`pg-chip ${evalRes.profileComplete ? 'pg-tone-ok' : 'pg-tone-warn'}`}>
              Профиль: {evalRes.profileComplete ? 'Готово' : 'Заполните рост и дату рождения'}
            </span>
            <span className={`pg-chip ${evalRes.missingHabitAttrs.length === 0 ? 'pg-tone-ok' : 'pg-tone-warn'}`}>
              Привычки: {evalRes.missingHabitAttrs.length === 0 ? 'Все 6 атрибутов' : `Нет в: ${evalRes.missingHabitAttrs.join(', ')}`}
            </span>
            <span className={`pg-chip ${evalRes.missingGoalAttrs.length === 0 ? 'pg-tone-ok' : 'pg-tone-warn'}`}>
              Цели года: {evalRes.missingGoalAttrs.length === 0 ? 'Все 6 атрибутов' : `Нет в: ${evalRes.missingGoalAttrs.join(', ')}`}
            </span>
          </div>
        </div>
      )}

      {/* 4 Top Stats */}
      <div className="pg-grid">
        <div className="pg-col-3">
          <div className="pg-stat pg-tone-ok">
            <div className="pg-stat-label"><CheckCircle2 size={14} /> Сегодня</div>
            <div className="pg-stat-value">{doneHabitsToday} из {activeHabits.length}</div>
            <div className="pg-stat-hint">привычек выполнено ({today})</div>
          </div>
        </div>
        <div className="pg-col-3">
          <div className={`pg-stat pg-tone-${evalRes.formStatus.tone}`}>
            <div className="pg-stat-label"><Flame size={14} /> Индекс формы</div>
            <div className="pg-stat-value">{evalRes.formIndex}%</div>
            <div className="pg-stat-hint">за 14 дней · {evalRes.formStatus.label}</div>
          </div>
        </div>
        <div className="pg-col-3">
          <div className="pg-stat pg-tone-info">
            <div className="pg-stat-label"><Zap size={14} /> Суммарный XP</div>
            <div className="pg-stat-value">{evalRes.totalXp.toLocaleString('ru-RU')}</div>
            <div className="pg-stat-hint">привычки + цели в реальном времени</div>
          </div>
        </div>
        <div className="pg-col-3">
          <div className={`pg-stat ${overdueTasks.length > 0 ? 'pg-tone-warn' : ''}`}>
            <div className="pg-stat-label"><Target size={14} /> Задачи проектов</div>
            <div className="pg-stat-value">{todayTasks.length} / {overdueTasks.length}</div>
            <div className="pg-stat-hint">сегодня / просрочено</div>
          </div>
        </div>
      </div>

      {/* Attributes + Radar */}
      <div className="pg-grid">
        <div className="pg-col-8">
          <div className="pg-card" style={{ height: '100%' }}>
            <div className="pg-card-head">
              <div className="pg-card-title">
                <div className="pg-card-icon"><Sparkles size={17} /></div>
                <div>
                  <div className="pg-card-name">Шесть атрибутов</div>
                  <div className="pg-card-sub">Мгновенный пересчёт XP при каждой отметке</div>
                </div>
              </div>
              <button className="pg-btn pg-btn-sm" onClick={() => onNavigate('map')}>
                Карта пути →
              </button>
            </div>
            <div className="pg-attr-tiles">
              {evalRes.attributes.map((a) => (
                <div key={a.id} className="pg-attr-tile" style={{ ['--c' as string]: a.color }}>
                  <div className="pg-attr-head">
                    <span style={{ fontWeight: 600, fontSize: 13 }}>{a.name}</span>
                    <span className="pg-hint">{a.xp.toLocaleString('ru-RU')} XP</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                    <span className="pg-attr-num">{a.level}</span>
                    <span className="pg-hint">ур. ({Math.round(a.progress * 100)}%)</span>
                  </div>
                  <div className="pg-bar">
                    <div
                      className="pg-bar-fill"
                      style={{ width: `${(a.progress * 100).toFixed(1)}%`, background: a.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="pg-col-4">
          <div className="pg-card" style={{ height: '100%' }}>
            <div className="pg-card-head">
              <div className="pg-card-title">
                <div className="pg-card-icon"><Compass size={17} /></div>
                <div>
                  <div className="pg-card-name">Баланс персонажа</div>
                  <div className="pg-card-sub">Радар по 6 направлениям</div>
                </div>
              </div>
            </div>
            <RadarChart
              items={evalRes.attributes.map((a) => ({
                label: a.name,
                value: a.fractional,
                max: Math.max(5, ...evalRes.attributes.map((x) => x.fractional * 1.15)),
                color: a.color,
              }))}
            />
          </div>
        </div>
      </div>

      {/* Quests (Today's Habits) + Today/Overdue Tasks */}
      <div className="pg-grid">
        <div className="pg-col-7">
          <div className="pg-card">
            <div className="pg-card-head">
              <div className="pg-card-title">
                <div className="pg-card-icon"><CheckCircle2 size={17} /></div>
                <div>
                  <div className="pg-card-name">Квесты на сегодня ({today})</div>
                  <div className="pg-card-sub">Отмечайте здесь — XP и уровень обновляются мгновенно</div>
                </div>
              </div>
              <button className="pg-btn pg-btn-sm" onClick={() => onNavigate('habits')}>
                Все привычки
              </button>
            </div>
            <div className="pg-stack" style={{ gap: 8 }}>
              {activeHabits.map((h) => {
                const attr = ATTRIBUTES.find((a) => a.id === h.attr)!;
                const val = todayMarks[h.id] ?? 0;
                const isDone = h.kind === 'binary' ? val >= 1 : val >= h.norm;
                return (
                  <div key={h.id} className="pg-list-row">
                    <div className="pg-row" style={{ flex: 1, minWidth: 0 }}>
                      {h.kind === 'binary' ? (
                        <button
                          className={`pg-check-circle ${isDone ? 'is-done' : ''}`}
                          onClick={() => onMarkHabit(h.id, isDone ? 0 : 1)}
                        >
                          {isDone && <Check size={14} />}
                        </button>
                      ) : (
                        <span
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            background: isDone ? 'var(--pg-ok)' : attr.color,
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 550, fontSize: 13.5 }}>{h.title}</div>
                        <div className="pg-hint" style={{ fontSize: 11.5 }}>
                          <span style={{ color: attr.color }}>{attr.name}</span>
                          {h.kind === 'numeric' ? ` · норма ${h.norm} ${h.unit}` : ''}
                        </div>
                      </div>
                    </div>

                    {h.kind === 'numeric' ? (
                      <div className="pg-row" style={{ gap: 6 }}>
                        <input
                          type="number"
                          className="pg-input"
                          style={{ width: 88, height: 30, textAlign: 'right' }}
                          value={val}
                          min={0}
                          onChange={(e) =>
                            onMarkHabit(h.id, clamp(Number(e.target.value), 0, h.norm * 10))
                          }
                        />
                        <span className="pg-hint">{h.unit}</span>
                      </div>
                    ) : (
                      <span className={`pg-chip ${isDone ? 'pg-tone-ok' : ''}`}>
                        {isDone ? 'Выполнено' : 'Ждёт'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="pg-col-5">
          <div className="pg-stack">
            <div className="pg-card">
              <div className="pg-card-head">
                <div className="pg-card-title">
                  <div className="pg-card-icon"><Target size={17} /></div>
                  <div>
                    <div className="pg-card-name">Задачи на сегодня и просрочено</div>
                    <div className="pg-card-sub">Из проектов годовых целей</div>
                  </div>
                </div>
                <button className="pg-btn pg-btn-sm" onClick={() => onNavigate('goals')}>
                  Цели
                </button>
              </div>
              {overdueTasks.length === 0 && todayTasks.length === 0 ? (
                <div className="pg-hint">На сегодня срочных задач из проектов нет.</div>
              ) : (
                <div className="pg-stack" style={{ gap: 8 }}>
                  {overdueTasks.map((item) => (
                    <div key={item.task.id} className="pg-list-row" style={{ borderColor: 'rgba(251,113,133,0.35)' }}>
                      <div className="pg-row">
                        <button
                          className="pg-check-circle"
                          onClick={() => onToggleTask(item.goalId, item.projectId, item.task.id)}
                        />
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 550 }}>{item.task.title}</div>
                          <div className="pg-hint" style={{ fontSize: 11.5, color: 'var(--pg-bad)' }}>
                            Просрочено ({item.task.dueDate}) · {item.projectTitle}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                  {todayTasks.map((item) => (
                    <div key={item.task.id} className="pg-list-row">
                      <div className="pg-row">
                        <button
                          className="pg-check-circle"
                          onClick={() => onToggleTask(item.goalId, item.projectId, item.task.id)}
                        />
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 550 }}>{item.task.title}</div>
                          <div className="pg-hint" style={{ fontSize: 11.5 }}>
                            Сегодня · {item.projectTitle}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Mission + Word of the Day + Reminders */}
            <div className="pg-card">
              <div className="pg-card-head">
                <div className="pg-card-title">
                  <div className="pg-card-icon"><Compass size={17} /></div>
                  <div className="pg-card-name">Миссия</div>
                </div>
              </div>
              <div style={{ fontSize: 13.5, lineHeight: 1.55, color: 'var(--pg-text-2)' }}>
                {state.profile.mission || 'Добавьте свою миссию в разделе «Профиль».'}
              </div>
            </div>

            {wordOfDay && (
              <div className="pg-card">
                <div className="pg-card-head" style={{ marginBottom: 8 }}>
                  <div className="pg-card-title">
                    <div className="pg-card-icon"><BookOpen size={16} /></div>
                    <div className="pg-card-name">Слово дня · {wordOfDay.word}</div>
                  </div>
                  <button className="pg-btn pg-btn-sm" onClick={() => onNavigate('dictionaries')}>
                    Словари
                  </button>
                </div>
                <div className="pg-hint">{wordOfDay.translation}</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Heatmap + Reminders */}
      <div className="pg-grid">
        <div className="pg-col-8">
          <div className="pg-card">
            <div className="pg-card-head">
              <div className="pg-card-title">
                <div className="pg-card-icon"><Flame size={17} /></div>
                <div>
                  <div className="pg-card-name">Тепловая карта активности (26 недель)</div>
                  <div className="pg-card-sub">Среднее выполнение привычек по дням</div>
                </div>
              </div>
            </div>
            <Heatmap26 cells={heatCells} />
          </div>
        </div>

        <div className="pg-col-4">
          <div className="pg-card" style={{ height: '100%' }}>
            <div className="pg-card-head">
              <div className="pg-card-title">
                <div className="pg-card-icon"><Bell size={16} /></div>
                <div className="pg-card-name">Напоминания ПК</div>
              </div>
              <button className="pg-btn pg-btn-sm" onClick={() => onNavigate('profile')}>
                Настроить
              </button>
            </div>
            <div className="pg-stack" style={{ gap: 6 }}>
              {activeReminders.map((r) => (
                <div key={r.id} className="pg-kv">
                  <span className="pg-kv-k">{r.title}</span>
                  <span className="pg-kv-v">{r.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
