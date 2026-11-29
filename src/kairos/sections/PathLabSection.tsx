import React, { useMemo, useState } from 'react';
import { FlaskConical, Map as MapIcon, Sliders } from 'lucide-react';
import type { KairosState } from '../types';
import {
  DAILY_HABIT_XP,
  GOAL_YEAR_REWARD_XP,
  MAX_LEVEL,
  RANKS,
  clamp,
  evaluateKairos,
  levelFromXp,
  totalXpForLevel,
} from '../engine';
import { LineChart, RankBadge } from '../components/SvgCharts';

interface PathLabProps {
  mode: 'map' | 'lab';
  state: KairosState;
  today: string;
  onUpdateTargetYears: (years: number) => void;
}

const HORIZON_PRESETS = [1, 3, 5, 10, 15, 20, 30];

export const PathLabSection: React.FC<PathLabProps> = ({
  mode,
  state,
  today,
  onUpdateTargetYears,
}) => {
  const evalRes = useMemo(() => evaluateKairos(state, today), [state, today]);
  const [scenarioPct, setScenarioPct] = useState(80);
  const [targetLevel, setTargetLevel] = useState(25);

  const targetYears = state.profile.targetYears || 30;
  // Yearly XP per attribute at 100% = 365 * 60 + 14600 = 36500 XP
  const annualMaxXp = 365 * DAILY_HABIT_XP + GOAL_YEAR_REWARD_XP;

  // Curve points across years 0..targetYears for 50%, 80%, 100%
  const projectionSeries = useMemo(() => {
    const avgCurXp = evalRes.totalXp / 6;
    const steps = Math.min(targetYears, 15);
    const makeCurve = (pct: number, name: string, color: string) => {
      const pts: Array<{ label: string; value: number }> = [];
      for (let i = 0; i <= steps; i++) {
        const y = (targetYears * i) / steps;
        const projectedXp = avgCurXp + annualMaxXp * (pct / 100) * y;
        const lvl = levelFromXp(projectedXp, targetYears).fractional;
        pts.push({ label: `${y.toFixed(y < 5 ? 1 : 0)} г.`, value: +lvl.toFixed(1) });
      }
      return { name, color, points: pts };
    };
    return [
      makeCurve(100, '100% темп', '#34d399'),
      makeCurve(scenarioPct, `Выбранный (${scenarioPct}%)`, '#8b5cf6'),
      makeCurve(50, '50% темп', '#fbbf24'),
    ];
  }, [annualMaxXp, evalRes.totalXp, scenarioPct, targetYears]);

  // Milestones table for ranks
  const milestones = useMemo(() => {
    const dailyRate = (annualMaxXp * (scenarioPct / 100)) / 365;
    const avgCurXp = evalRes.totalXp / 6;
    return [2, 5, 10, 25, 50, 75, 95, 100].map((lvl) => {
      const reqXp = totalXpForLevel(lvl, targetYears);
      const remXp = Math.max(0, reqXp - avgCurXp);
      const days = Math.ceil(remXp / Math.max(1, dailyRate));
      return { lvl, reqXp, remXp: Math.round(remXp), days };
    });
  }, [annualMaxXp, evalRes.totalXp, scenarioPct, targetYears]);

  // Shortest path to targetLevel
  const planToLevel = useMemo(() => {
    const reqXp = totalXpForLevel(targetLevel, targetYears);
    const dailyRate = (annualMaxXp * (scenarioPct / 100)) / 365;
    const perAttr = evalRes.attributes.map((a) => {
      const need = Math.max(0, reqXp - a.xp);
      const days = Math.ceil(need / Math.max(1, dailyRate));
      return { ...a, need, days };
    });
    const maxDays = Math.max(...perAttr.map((x) => x.days));
    const totalNeed = perAttr.reduce((s, x) => s + x.need, 0);
    return { reqXp, perAttr, maxDays, totalNeed };
  }, [annualMaxXp, evalRes.attributes, scenarioPct, targetLevel, targetYears]);

  return (
    <div className="pg-stack">
      {/* Horizon Adapter Card (Requirement #9!) */}
      <div className="pg-card">
        <div className="pg-card-head">
          <div className="pg-card-title">
            <div className="pg-card-icon"><Sliders size={17} /></div>
            <div>
              <div className="pg-card-name">Горизонт достижения 100 уровня (Ранг Парагон)</div>
              <div className="pg-card-sub">
                Формула кривой XP автоматически масштабируется под выбранный срок при ~80% стабильности
              </div>
            </div>
          </div>
          <span className="pg-chip pg-tone-info">
            100 ур. = {totalXpForLevel(MAX_LEVEL, targetYears).toLocaleString('ru-RU')} XP / атрибут
          </span>
        </div>

        <div className="pg-between">
          <div className="pg-row">
            {HORIZON_PRESETS.map((yr) => (
              <button
                key={yr}
                className={`pg-btn pg-btn-sm ${targetYears === yr ? 'pg-btn-primary' : ''}`}
                onClick={() => onUpdateTargetYears(yr)}
              >
                {yr} {yr === 1 ? 'год' : yr < 5 ? 'года' : 'лет'}
              </button>
            ))}
          </div>
          <div className="pg-row">
            <span className="pg-hint">Свой срок (лет):</span>
            <input
              type="number"
              className="pg-input"
              style={{ width: 82, height: 30 }}
              min={1}
              max={50}
              value={targetYears}
              onChange={(e) => onUpdateTargetYears(clamp(Number(e.target.value) || 1, 1, 50))}
            />
          </div>
        </div>
      </div>

      {mode === 'map' ? (
        <>
          <div className="pg-card">
            <div className="pg-card-head">
              <div className="pg-card-title">
                <div className="pg-card-icon"><MapIcon size={17} /></div>
                <div>
                  <div className="pg-card-name">Прогноз роста уровней на {targetYears} л.</div>
                  <div className="pg-card-sub">Сравнение темпов 50%, {scenarioPct}% и 100%</div>
                </div>
              </div>
            </div>
            <LineChart series={projectionSeries} height={240} unit=" ур." />
          </div>

          <div className="pg-card">
            <div className="pg-card-head">
              <div className="pg-card-name">Контрольные вехи рангов (при темпе {scenarioPct}%)</div>
            </div>
            <table className="pg-table">
              <thead>
                <tr>
                  <th>Уровень</th>
                  <th>Ранг</th>
                  <th>Всего XP на атрибут</th>
                  <th>Осталось (среднее)</th>
                  <th>Оценка срока</th>
                </tr>
              </thead>
              <tbody>
                {milestones.map((m) => (
                  <tr key={m.lvl}>
                    <td><strong>Ур. {m.lvl}</strong></td>
                    <td><RankBadge level={m.lvl} /></td>
                    <td>{m.reqXp.toLocaleString('ru-RU')} XP</td>
                    <td>{m.remXp.toLocaleString('ru-RU')} XP</td>
                    <td>
                      {m.days === 0
                        ? 'Достигнуто'
                        : m.days < 60
                        ? `~${m.days} дн.`
                        : m.days < 365
                        ? `~${(m.days / 30).toFixed(1)} мес.`
                        : `~${(m.days / 365).toFixed(1)} л.`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          {/* Lab Scenario Simulator */}
          <div className="pg-grid">
            <div className="pg-col-6">
              <div className="pg-card">
                <div className="pg-card-head">
                  <div className="pg-card-title">
                    <div className="pg-card-icon"><FlaskConical size={17} /></div>
                    <div>
                      <div className="pg-card-name">Симулятор темпа</div>
                      <div className="pg-card-sub">Выберите процент выполнения привычек и целей</div>
                    </div>
                  </div>
                </div>
                <div className="pg-row pg-mb">
                  {[50, 65, 80, 100].map((p) => (
                    <button
                      key={p}
                      className={`pg-btn pg-btn-sm ${scenarioPct === p ? 'pg-btn-primary' : ''}`}
                      onClick={() => setScenarioPct(p)}
                    >
                      {p}%
                    </button>
                  ))}
                  {evalRes.formIndex > 0 && (
                    <button
                      className={`pg-btn pg-btn-sm ${scenarioPct === evalRes.formIndex ? 'pg-btn-primary' : ''}`}
                      onClick={() => setScenarioPct(evalRes.formIndex)}
                    >
                      Мой темп ({evalRes.formIndex}%)
                    </button>
                  )}
                </div>
                <div className="pg-field">
                  <label className="pg-field-label">Точный темп: {scenarioPct}% (~{Math.round((annualMaxXp * scenarioPct) / 100 / 365)} XP/день на атрибут)</label>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={scenarioPct}
                    onChange={(e) => setScenarioPct(Number(e.target.value))}
                  />
                </div>
              </div>
            </div>

            <div className="pg-col-6">
              <div className="pg-card">
                <div className="pg-card-head">
                  <div className="pg-card-name">План «До уровня {targetLevel}»</div>
                  <RankBadge level={targetLevel} />
                </div>
                <div className="pg-field pg-mb">
                  <label className="pg-field-label">Целевой уровень: {targetLevel} (нужно {planToLevel.reqXp.toLocaleString('ru-RU')} XP на атрибут)</label>
                  <input
                    type="range"
                    min={2}
                    max={100}
                    value={targetLevel}
                    onChange={(e) => setTargetLevel(Number(e.target.value))}
                  />
                </div>
                <div className="pg-kv">
                  <span className="pg-kv-k">Суммарно до цели по 6 атрибутам</span>
                  <span className="pg-kv-v">{planToLevel.totalNeed.toLocaleString('ru-RU')} XP</span>
                </div>
                <div className="pg-kv">
                  <span className="pg-kv-k">Оценка срока при темпе {scenarioPct}%</span>
                  <span className="pg-kv-v">
                    {planToLevel.maxDays < 365
                      ? `~${planToLevel.maxDays} дн.`
                      : `~${(planToLevel.maxDays / 365).toFixed(1)} л.`}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="pg-card">
            <div className="pg-card-head">
              <div className="pg-card-name">Разбивка по атрибутам до уровня {targetLevel}</div>
            </div>
            <table className="pg-table">
              <thead>
                <tr>
                  <th>Атрибут</th>
                  <th>Текущий уровень</th>
                  <th>Текущий XP</th>
                  <th>Не хватает XP</th>
                  <th>Срок при {scenarioPct}%</th>
                </tr>
              </thead>
              <tbody>
                {planToLevel.perAttr.map((a) => (
                  <tr key={a.id}>
                    <td style={{ color: a.color, fontWeight: 600 }}>{a.name}</td>
                    <td>Ур. {a.level}</td>
                    <td>{a.xp.toLocaleString('ru-RU')}</td>
                    <td>{a.need.toLocaleString('ru-RU')}</td>
                    <td>{a.days === 0 ? 'Готово' : `~${a.days} дн.`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
