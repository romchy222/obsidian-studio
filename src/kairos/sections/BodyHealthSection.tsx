import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  FileSpreadsheet,
  HeartPulse,
  Moon,
  Pill,
  Plus,
  Ruler,
  Thermometer,
  Trash2,
} from 'lucide-react';
import type {
  BodyMeasurement,
  HealthData,
  IllnessRecord,
  KairosState,
  LabTestResult,
  MedicationCourse,
  VitalsLog,
} from '../types';
import { computeBodyMetrics, daysBetween, uid } from '../engine';
import { LineChart } from '../components/SvgCharts';

/* ================= BODY SECTION (Requirement #2: Start + Weekly + L/R Limbs) ================= */

interface BodyProps {
  state: KairosState;
  today: string;
  onUpdateBody: (next: BodyMeasurement[]) => void;
}

export const BodySection: React.FC<BodyProps> = ({ state, today, onUpdateBody }) => {
  const sorted = useMemo(
    () => [...state.body].sort((a, b) => a.date.localeCompare(b.date)),
    [state.body]
  );
  const latest = sorted[sorted.length - 1];
  const start = sorted.find((b) => b.isStart) ?? sorted[0];
  const metrics = useMemo(
    () => computeBodyMetrics(latest, state.profile, today),
    [latest, state.profile, today]
  );

  const [chartMetric, setChartMetric] = useState<'weight' | 'waist' | 'chest' | 'bicep' | 'thigh'>('weight');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState<Partial<BodyMeasurement>>({
    date: today,
    isStart: sorted.length === 0,
    weight: latest?.weight ?? 80,
    neck: latest?.neck ?? 39,
    chest: latest?.chest ?? 102,
    waist: latest?.waist ?? 84,
    hip: latest?.hip,
    bicepLeft: latest?.bicepLeft ?? 36,
    bicepRight: latest?.bicepRight ?? 36.2,
    forearmLeft: latest?.forearmLeft ?? 29,
    forearmRight: latest?.forearmRight ?? 29.3,
    thighLeft: latest?.thighLeft ?? 58,
    thighRight: latest?.thighRight ?? 58.2,
    calfLeft: latest?.calfLeft ?? 37.5,
    calfRight: latest?.calfRight ?? 37.7,
    note: '',
  });

  const daysSinceLast = latest ? daysBetween(latest.date, today) : 0;
  const nextWeeklyIn = Math.max(0, 7 - daysSinceLast);

  const chartSeries = useMemo(() => {
    if (chartMetric === 'bicep') {
      return [
        {
          name: 'Бицепс (П)',
          color: '#8b5cf6',
          points: sorted.filter((x) => x.bicepRight).map((x) => ({ label: x.date.slice(5), value: x.bicepRight! })),
        },
        {
          name: 'Бицепс (Л)',
          color: '#38bdf8',
          points: sorted.filter((x) => x.bicepLeft).map((x) => ({ label: x.date.slice(5), value: x.bicepLeft! })),
        },
      ];
    }
    if (chartMetric === 'thigh') {
      return [
        {
          name: 'Бедро (П)',
          color: '#34d399',
          points: sorted.filter((x) => x.thighRight).map((x) => ({ label: x.date.slice(5), value: x.thighRight! })),
        },
        {
          name: 'Бедро (Л)',
          color: '#fbbf24',
          points: sorted.filter((x) => x.thighLeft).map((x) => ({ label: x.date.slice(5), value: x.thighLeft! })),
        },
      ];
    }
    const key = chartMetric;
    const labelMap = { weight: 'Вес (кг)', waist: 'Талия (см)', chest: 'Грудь (см)' };
    return [
      {
        name: labelMap[key],
        color: '#8b5cf6',
        points: sorted.filter((x) => x[key]).map((x) => ({ label: x.date.slice(5), value: x[key]! })),
      },
    ];
  }, [chartMetric, sorted]);

  const saveMeasurement = (e: React.FormEvent) => {
    e.preventDefault();
    const rec: BodyMeasurement = {
      id: uid('bm'),
      date: form.date || today,
      isStart: !!form.isStart,
      weight: form.weight ? Number(form.weight) : undefined,
      neck: form.neck ? Number(form.neck) : undefined,
      chest: form.chest ? Number(form.chest) : undefined,
      waist: form.waist ? Number(form.waist) : undefined,
      hip: form.hip ? Number(form.hip) : undefined,
      bicepLeft: form.bicepLeft ? Number(form.bicepLeft) : undefined,
      bicepRight: form.bicepRight ? Number(form.bicepRight) : undefined,
      forearmLeft: form.forearmLeft ? Number(form.forearmLeft) : undefined,
      forearmRight: form.forearmRight ? Number(form.forearmRight) : undefined,
      thighLeft: form.thighLeft ? Number(form.thighLeft) : undefined,
      thighRight: form.thighRight ? Number(form.thighRight) : undefined,
      calfLeft: form.calfLeft ? Number(form.calfLeft) : undefined,
      calfRight: form.calfRight ? Number(form.calfRight) : undefined,
      note: form.note?.trim() || undefined,
    };
    const withoutSameDate = state.body.filter((b) => b.date !== rec.date);
    onUpdateBody([...withoutSameDate, rec]);
    setShowAdd(false);
  };

  const numInput = (label: string, key: keyof BodyMeasurement, step = '0.1') => (
    <div className="pg-field">
      <label className="pg-field-label">{label}</label>
      <input
        type="number"
        step={step}
        className="pg-input"
        value={(form[key] as number | undefined) ?? ''}
        onChange={(e) =>
          setForm({ ...form, [key]: e.target.value === '' ? undefined : Number(e.target.value) })
        }
      />
    </div>
  );

  const delta = (a?: number, b?: number) => {
    if (a === undefined || b === undefined) return '—';
    const d = +(a - b).toFixed(1);
    return `${d > 0 ? '+' : ''}${d}`;
  };

  return (
    <div className="pg-stack">
      <div className="pg-card">
        <div className="pg-between">
          <div>
            <div className="pg-card-name">Антропометрия и еженедельные замеры</div>
            <div className="pg-card-sub">
              Замеров: {sorted.length} · Последний: {latest?.date ?? 'нет'} ·{' '}
              {nextWeeklyIn === 0 ? 'Пора сделать еженедельный замер!' : `Следующий замер через ${nextWeeklyIn} дн.`}
            </div>
          </div>
          <button className="pg-btn pg-btn-primary" onClick={() => setShowAdd(true)}>
            <Plus size={15} /> Добавить замер
          </button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="pg-grid">
        <div className="pg-col-3">
          <div className="pg-stat">
            <div className="pg-stat-label">Вес</div>
            <div className="pg-stat-value">{latest?.weight ?? '—'} кг</div>
            <div className="pg-stat-hint">от старта: {delta(latest?.weight, start?.weight)} кг</div>
          </div>
        </div>
        <div className="pg-col-3">
          <div className="pg-stat">
            <div className="pg-stat-label">ИМТ (ВОЗ)</div>
            <div className="pg-stat-value">{metrics?.bmi ? metrics.bmi.toFixed(1) : '—'}</div>
            <div className="pg-stat-hint">норма 18.5 – 24.9</div>
          </div>
        </div>
        <div className="pg-col-3">
          <div className="pg-stat pg-tone-info">
            <div className="pg-stat-label">% жира (US Navy)</div>
            <div className="pg-stat-value">{metrics?.bodyFat ? `${metrics.bodyFat.toFixed(1)}%` : '—'}</div>
            <div className="pg-stat-hint">
              {metrics?.leanMass ? `сухая: ${metrics.leanMass.toFixed(1)} кг` : 'погрешность ±3–4 п.п.'}
            </div>
          </div>
        </div>
        <div className="pg-col-3">
          <div className="pg-stat">
            <div className="pg-stat-label">Талия / Рост (NICE)</div>
            <div className="pg-stat-value">{metrics?.whtr ? metrics.whtr.toFixed(2) : '—'}</div>
            <div className="pg-stat-hint">ориентир &lt; 0.50 · талия {latest?.waist ?? '—'} см</div>
          </div>
        </div>
      </div>

      {/* Dynamics + Symmetry Table (L vs R limbs!) */}
      <div className="pg-grid">
        <div className="pg-col-7">
          <div className="pg-card">
            <div className="pg-card-head">
              <div className="pg-card-title">
                <div className="pg-card-icon"><Ruler size={17} /></div>
                <div className="pg-card-name">Динамика замеров</div>
              </div>
              <div className="pg-seg">
                {(
                  [
                    ['weight', 'Вес'],
                    ['waist', 'Талия'],
                    ['chest', 'Грудь'],
                    ['bicep', 'Бицепсы Л/П'],
                    ['thigh', 'Бёдра Л/П'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    className={`pg-seg-btn ${chartMetric === k ? 'is-active' : ''}`}
                    onClick={() => setChartMetric(k)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
            <LineChart series={chartSeries} unit={chartMetric === 'weight' ? ' кг' : ' см'} />
          </div>
        </div>

        <div className="pg-col-5">
          <div className="pg-card" style={{ height: '100%' }}>
            <div className="pg-card-head">
              <div className="pg-card-name">Обхваты и симметрия (Л / П)</div>
            </div>
            <table className="pg-table">
              <thead>
                <tr>
                  <th>Зона</th>
                  <th>Левая</th>
                  <th>Правая</th>
                  <th>Разница</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Шея / Грудь / Талия</td>
                  <td colSpan={3}>
                    {latest?.neck ?? '—'} / {latest?.chest ?? '—'} / <strong>{latest?.waist ?? '—'}</strong> см
                  </td>
                </tr>
                {[
                  ['Бицепс', latest?.bicepLeft, latest?.bicepRight],
                  ['Предплечье', latest?.forearmLeft, latest?.forearmRight],
                  ['Бедро', latest?.thighLeft, latest?.thighRight],
                  ['Икра', latest?.calfLeft, latest?.calfRight],
                ].map(([label, l, r]) => (
                  <tr key={label as string}>
                    <td>{label}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{l ?? '—'} см</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{r ?? '—'} см</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{l && r ? `${((r as number) - (l as number)).toFixed(1)} см` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* History */}
      <div className="pg-card">
        <div className="pg-card-head">
          <div className="pg-card-name">История замеров</div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="pg-table">
            <thead>
              <tr>
                <th>Дата</th>
                <th>Вес</th>
                <th>Шея</th>
                <th>Грудь</th>
                <th>Талия</th>
                <th>Бицепс Л/П</th>
                <th>Предплечье Л/П</th>
                <th>Бедро Л/П</th>
                <th>Икра Л/П</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {[...sorted].reverse().map((b) => (
                <tr key={b.id}>
                  <td>
                    <strong>{b.date}</strong> {b.isStart && <span className="pg-chip pg-tone-info">Старт</span>}
                  </td>
                  <td>{b.weight ?? '—'}</td>
                  <td>{b.neck ?? '—'}</td>
                  <td>{b.chest ?? '—'}</td>
                  <td>{b.waist ?? '—'}</td>
                  <td>{b.bicepLeft ?? '—'} / {b.bicepRight ?? '—'}</td>
                  <td>{b.forearmLeft ?? '—'} / {b.forearmRight ?? '—'}</td>
                  <td>{b.thighLeft ?? '—'} / {b.thighRight ?? '—'}</td>
                  <td>{b.calfLeft ?? '—'} / {b.calfRight ?? '—'}</td>
                  <td>
                    <button
                      className="pg-btn pg-btn-ghost pg-btn-sm"
                      onClick={() => onUpdateBody(state.body.filter((x) => x.id !== b.id))}
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="pg-disclaimer">
        Справочная информация, не медицинская рекомендация. Замеры рекомендуется проводить на старте и затем раз в неделю утром в одинаковых условиях.
      </div>

      {showAdd && (
        <div className="pg-modal-overlay" onClick={() => setShowAdd(false)}>
          <form className="pg-modal" style={{ width: 660 }} onClick={(e) => e.stopPropagation()} onSubmit={saveMeasurement}>
            <div className="pg-modal-head">
              <div className="pg-modal-title">Замер тела (старт / еженедельный)</div>
            </div>
            <div className="pg-modal-body pg-form-grid">
              <div className="pg-field">
                <label className="pg-field-label">Дата</label>
                <input
                  type="date"
                  className="pg-input"
                  value={form.date ?? today}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </div>
              <div className="pg-field" style={{ justifyContent: 'flex-end' }}>
                <label className="pg-row" style={{ cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={!!form.isStart}
                    onChange={(e) => setForm({ ...form, isStart: e.target.checked })}
                  />
                  <span>Отметить как стартовый замер</span>
                </label>
              </div>
              {numInput('Вес (кг)', 'weight')}
              {numInput('Шея (см)', 'neck')}
              {numInput('Грудь (см)', 'chest')}
              {numInput('Талия (см)', 'waist')}
              {numInput('Бицепс левый (см)', 'bicepLeft')}
              {numInput('Бицепс правый (см)', 'bicepRight')}
              {numInput('Предплечье левое (см)', 'forearmLeft')}
              {numInput('Предплечье правое (см)', 'forearmRight')}
              {numInput('Бедро левое (см)', 'thighLeft')}
              {numInput('Бедро правое (см)', 'thighRight')}
              {numInput('Икра левая (см)', 'calfLeft')}
              {numInput('Икра правая (см)', 'calfRight')}
              {state.profile.sex === 'female' && numInput('Бёдра / таз (см, для US Navy)', 'hip')}
            </div>
            <div className="pg-modal-foot">
              <button type="button" className="pg-btn" onClick={() => setShowAdd(false)}>Отмена</button>
              <button type="submit" className="pg-btn pg-btn-primary">Сохранить замер</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* ================= HEALTH TRACKER SECTION (Rebuilt Clean Layout) ================= */

interface HealthProps {
  state: KairosState;
  today: string;
  onUpdateHealth: (next: HealthData) => void;
}

const COURSE_CAT_LABEL: Record<MedicationCourse['category'], { label: string; tone: 'ok' | 'info' | 'warn' }> = {
  vitamin: { label: 'Витамин', tone: 'ok' },
  supplement: { label: 'БАД', tone: 'info' },
  medication: { label: 'Лекарство', tone: 'warn' },
};

export const HealthSection: React.FC<HealthProps> = ({ state, today, onUpdateHealth }) => {
  const [tab, setTab] = useState<'courses' | 'vitals' | 'labs' | 'illnesses'>('courses');
  const h = state.health;

  const [newCourse, setNewCourse] = useState({
    name: '',
    category: 'supplement' as MedicationCourse['category'],
    dosage: '',
    schedule: '',
    startDate: today,
    endDate: '',
  });
  const [newLab, setNewLab] = useState({
    date: today,
    kind: 'analysis' as LabTestResult['kind'],
    name: '',
    value: '',
    unit: '',
    reference: '',
    status: 'normal' as LabTestResult['status'],
    notes: '',
  });
  const [newVital, setNewVital] = useState({
    date: today,
    sleepHours: 7.5,
    sleepQuality: 4,
    pulse: 60,
    systolic: 120,
    diastolic: 78,
  });
  const [newIll, setNewIll] = useState({
    startDate: today,
    endDate: '',
    title: '',
    symptoms: '',
    treatment: '',
    severity: 'mild' as IllnessRecord['severity'],
  });

  const sortedVitals = useMemo(
    () => [...h.vitals].sort((a, b) => a.date.localeCompare(b.date)),
    [h.vitals]
  );
  const lastVital = sortedVitals[sortedVitals.length - 1];

  const toggleTakeToday = (courseId: string) => {
    onUpdateHealth({
      ...h,
      courses: h.courses.map((c) => {
        if (c.id !== courseId) return c;
        const has = c.takenDates.includes(today);
        return {
          ...c,
          takenDates: has ? c.takenDates.filter((d) => d !== today) : [...c.takenDates, today],
        };
      }),
    });
  };

  const addCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourse.name.trim()) return;
    onUpdateHealth({
      ...h,
      courses: [
        ...h.courses,
        {
          id: uid('med'),
          name: newCourse.name.trim(),
          category: newCourse.category,
          dosage: newCourse.dosage.trim() || '1 порция',
          schedule: newCourse.schedule.trim() || '1 раз в день',
          startDate: newCourse.startDate || today,
          endDate: newCourse.endDate || undefined,
          active: true,
          takenDates: [],
        },
      ],
    });
    setNewCourse({ name: '', category: 'supplement', dosage: '', schedule: '', startDate: today, endDate: '' });
  };

  const addLab = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLab.name.trim() || !newLab.value.trim()) return;
    onUpdateHealth({
      ...h,
      labs: [{ id: uid('lab'), ...newLab, name: newLab.name.trim(), value: newLab.value.trim() }, ...h.labs],
    });
    setNewLab({ date: today, kind: 'analysis', name: '', value: '', unit: '', reference: '', status: 'normal', notes: '' });
  };

  const addVital = (e: React.FormEvent) => {
    e.preventDefault();
    const rec: VitalsLog = { id: uid('vit'), ...newVital };
    onUpdateHealth({
      ...h,
      vitals: [...h.vitals.filter((x) => x.date !== rec.date), rec],
    });
  };

  const addIllness = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIll.title.trim()) return;
    onUpdateHealth({
      ...h,
      illnesses: [{ id: uid('ill'), ...newIll, title: newIll.title.trim(), endDate: newIll.endDate || undefined }, ...h.illnesses],
    });
    setNewIll({ startDate: today, endDate: '', title: '', symptoms: '', treatment: '', severity: 'mild' });
  };

  const takenTodayCount = h.courses.filter((c) => c.active && c.takenDates.includes(today)).length;
  const activeCoursesCount = h.courses.filter((c) => c.active).length;

  return (
    <div className="pg-stack">
      {/* Top 4 Summary Cards */}
      <div className="pg-grid">
        <div className="pg-col-3">
          <div className="pg-stat pg-tone-ok">
            <div className="pg-stat-label"><Pill size={14} /> Курсы сегодня</div>
            <div className="pg-stat-value">{takenTodayCount} из {activeCoursesCount}</div>
            <div className="pg-stat-hint">лекарства и БАДы</div>
          </div>
        </div>
        <div className="pg-col-3">
          <div className="pg-stat pg-tone-info">
            <div className="pg-stat-label"><Moon size={14} /> Сон (последний)</div>
            <div className="pg-stat-value">{lastVital?.sleepHours ?? '—'} ч</div>
            <div className="pg-stat-hint">качество: {lastVital?.sleepQuality ?? '—'} / 5</div>
          </div>
        </div>
        <div className="pg-col-3">
          <div className="pg-stat">
            <div className="pg-stat-label"><HeartPulse size={14} /> Пульс · АД</div>
            <div className="pg-stat-value">
              <span>{lastVital?.pulse ?? '—'}</span>
              <span className="pg-hint" style={{ fontSize: 14 }}>
                · {lastVital?.systolic ?? '—'}/{lastVital?.diastolic ?? '—'}
              </span>
            </div>
            <div className="pg-stat-hint">уд/мин · мм рт. ст.</div>
          </div>
        </div>
        <div className="pg-col-3">
          <div className="pg-stat">
            <div className="pg-stat-label"><FileSpreadsheet size={14} /> Медкарта</div>
            <div className="pg-stat-value">{h.labs.length} / {h.illnesses.length}</div>
            <div className="pg-stat-hint">анализов / болезней</div>
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="pg-card" style={{ padding: '12px 16px' }}>
        <div className="pg-seg">
          <button className={`pg-seg-btn ${tab === 'courses' ? 'is-active' : ''}`} onClick={() => setTab('courses')}>
            Лекарства и БАДы ({h.courses.length})
          </button>
          <button className={`pg-seg-btn ${tab === 'vitals' ? 'is-active' : ''}`} onClick={() => setTab('vitals')}>
            Сон, пульс и давление ({h.vitals.length})
          </button>
          <button className={`pg-seg-btn ${tab === 'labs' ? 'is-active' : ''}`} onClick={() => setTab('labs')}>
            Анализы и исследования ({h.labs.length})
          </button>
          <button className={`pg-seg-btn ${tab === 'illnesses' ? 'is-active' : ''}`} onClick={() => setTab('illnesses')}>
            График болезней ({h.illnesses.length})
          </button>
        </div>
      </div>

      {/* TAB 1: MEDICATIONS & SUPPLEMENTS */}
      {tab === 'courses' && (
        <div className="pg-grid">
          <div className="pg-col-7">
            <div className="pg-card pg-stack">
              <div className="pg-between">
                <div>
                  <div className="pg-card-name">Приём на сегодня ({today})</div>
                  <div className="pg-card-sub">Нажмите на кружок слева, чтобы отметить приём</div>
                </div>
                <span className="pg-chip pg-tone-ok">{takenTodayCount} / {activeCoursesCount} принято</span>
              </div>

              {h.courses.length === 0 ? (
                <div className="pg-hint">Активных курсов пока нет. Добавьте первый курс в форме справа.</div>
              ) : (
                <div className="pg-stack" style={{ gap: 10 }}>
                  {h.courses.map((c) => {
                    const taken = c.takenDates.includes(today);
                    const cat = COURSE_CAT_LABEL[c.category];
                    return (
                      <div
                        key={c.id}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '28px minmax(0, 1fr) auto',
                          alignItems: 'center',
                          gap: 12,
                          padding: '12px 14px',
                          borderRadius: 'var(--pg-r-md)',
                          background: 'var(--pg-bg-1)',
                          border: taken ? '1px solid rgba(52, 211, 153, 0.35)' : '1px solid var(--pg-line-1)',
                        }}
                      >
                        <button
                          type="button"
                          className={`pg-check-circle ${taken ? 'is-done' : ''}`}
                          onClick={() => toggleTakeToday(c.id)}
                          title={taken ? 'Снять отметку' : 'Отметить приём сегодня'}
                        >
                          {taken && <Check size={14} />}
                        </button>

                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 3 }}>
                            <strong style={{ fontSize: 14, color: 'var(--pg-text-1)' }}>{c.name}</strong>
                            <span className={`pg-chip pg-tone-${cat.tone}`} style={{ height: 20, fontSize: 11 }}>{cat.label}</span>
                            <span className="pg-chip" style={{ height: 20, fontSize: 11 }}>{c.dosage}</span>
                          </div>
                          <div className="pg-hint" style={{ fontSize: 12 }}>
                            {c.schedule}
                          </div>
                          <div className="pg-hint" style={{ fontSize: 11.5, marginTop: 2 }}>
                            С {c.startDate}{c.endDate ? ` по ${c.endDate}` : ' · бессрочно'} · Приёмов отмечено: <strong>{c.takenDates.length}</strong>
                          </div>
                        </div>

                        <button
                          type="button"
                          className="pg-btn pg-btn-ghost pg-btn-sm"
                          title="Удалить курс"
                          onClick={() => onUpdateHealth({ ...h, courses: h.courses.filter((x) => x.id !== c.id) })}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="pg-col-5">
            <form className="pg-card pg-stack" onSubmit={addCourse}>
              <div>
                <div className="pg-card-name">Добавить курс лекарства / БАДа</div>
                <div className="pg-card-sub">Заполните название, дозировку и режим приёма</div>
              </div>

              <div className="pg-field">
                <label className="pg-field-label">Название препарата или добавки</label>
                <input
                  className="pg-input"
                  required
                  placeholder="Напр. Витамин D3 + K2, Магний, Омега-3"
                  value={newCourse.name}
                  onChange={(e) => setNewCourse({ ...newCourse, name: e.target.value })}
                />
              </div>

              <div className="pg-form-grid">
                <div className="pg-field">
                  <label className="pg-field-label">Категория</label>
                  <select
                    className="pg-select"
                    value={newCourse.category}
                    onChange={(e) => setNewCourse({ ...newCourse, category: e.target.value as MedicationCourse['category'] })}
                  >
                    <option value="supplement">БАД</option>
                    <option value="vitamin">Витамин</option>
                    <option value="medication">Лекарство</option>
                  </select>
                </div>
                <div className="pg-field">
                  <label className="pg-field-label">Дозировка</label>
                  <input
                    className="pg-input"
                    placeholder="Напр. 400 мг"
                    value={newCourse.dosage}
                    onChange={(e) => setNewCourse({ ...newCourse, dosage: e.target.value })}
                  />
                </div>
              </div>

              <div className="pg-field">
                <label className="pg-field-label">Режим приёма</label>
                <input
                  className="pg-input"
                  placeholder="Напр. 1 раз утром после еды"
                  value={newCourse.schedule}
                  onChange={(e) => setNewCourse({ ...newCourse, schedule: e.target.value })}
                />
              </div>

              <div className="pg-form-grid">
                <div className="pg-field">
                  <label className="pg-field-label">Дата начала</label>
                  <input
                    type="date"
                    className="pg-input"
                    value={newCourse.startDate}
                    onChange={(e) => setNewCourse({ ...newCourse, startDate: e.target.value })}
                  />
                </div>
                <div className="pg-field">
                  <label className="pg-field-label">Дата окончания (необяз.)</label>
                  <input
                    type="date"
                    className="pg-input"
                    value={newCourse.endDate}
                    onChange={(e) => setNewCourse({ ...newCourse, endDate: e.target.value })}
                  />
                </div>
              </div>

              <button type="submit" className="pg-btn pg-btn-primary">
                <Plus size={14} /> Добавить курс
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: SLEEP, PULSE & BLOOD PRESSURE */}
      {tab === 'vitals' && (
        <div className="pg-grid">
          <div className="pg-col-7">
            <div className="pg-stack">
              <div className="pg-card">
                <div className="pg-card-head">
                  <div className="pg-card-title">
                    <div className="pg-card-icon"><Moon size={16} /></div>
                    <div className="pg-card-name">Динамика сна (часы)</div>
                  </div>
                </div>
                <LineChart
                  series={[
                    {
                      name: 'Сон',
                      color: '#60a5fa',
                      points: sortedVitals.filter((v) => v.sleepHours).map((v) => ({ label: v.date.slice(5), value: v.sleepHours! })),
                    },
                  ]}
                  height={180}
                  unit=" ч"
                  referenceLine={8}
                />
              </div>
              <div className="pg-card">
                <div className="pg-card-head">
                  <div className="pg-card-title">
                    <div className="pg-card-icon"><Activity size={16} /></div>
                    <div className="pg-card-name">Пульс и артериальное давление</div>
                  </div>
                </div>
                <LineChart
                  series={[
                    { name: 'Систолическое', color: '#fb7185', points: sortedVitals.filter((v) => v.systolic).map((v) => ({ label: v.date.slice(5), value: v.systolic! })) },
                    { name: 'Диастолическое', color: '#fbbf24', points: sortedVitals.filter((v) => v.diastolic).map((v) => ({ label: v.date.slice(5), value: v.diastolic! })) },
                    { name: 'Пульс', color: '#34d399', points: sortedVitals.filter((v) => v.pulse).map((v) => ({ label: v.date.slice(5), value: v.pulse! })) },
                  ]}
                  height={190}
                />
              </div>
            </div>
          </div>

          <div className="pg-col-5">
            <form className="pg-card pg-stack" onSubmit={addVital}>
              <div className="pg-card-name">Записать сон, пульс и давление</div>
              <div className="pg-field">
                <label className="pg-field-label">Дата</label>
                <input type="date" className="pg-input" value={newVital.date} onChange={(e) => setNewVital({ ...newVital, date: e.target.value })} />
              </div>
              <div className="pg-form-grid">
                <div className="pg-field">
                  <label className="pg-field-label">Сон (часов)</label>
                  <input type="number" step="0.1" className="pg-input" value={newVital.sleepHours} onChange={(e) => setNewVital({ ...newVital, sleepHours: Number(e.target.value) })} />
                </div>
                <div className="pg-field">
                  <label className="pg-field-label">Качество сна (1–5)</label>
                  <input type="number" min={1} max={5} className="pg-input" value={newVital.sleepQuality} onChange={(e) => setNewVital({ ...newVital, sleepQuality: Number(e.target.value) })} />
                </div>
                <div className="pg-field">
                  <label className="pg-field-label">Пульс (уд/мин)</label>
                  <input type="number" className="pg-input" value={newVital.pulse} onChange={(e) => setNewVital({ ...newVital, pulse: Number(e.target.value) })} />
                </div>
                <div className="pg-field">
                  <label className="pg-field-label">Систолическое (верх.)</label>
                  <input type="number" className="pg-input" value={newVital.systolic} onChange={(e) => setNewVital({ ...newVital, systolic: Number(e.target.value) })} />
                </div>
                <div className="pg-field pg-span-2">
                  <label className="pg-field-label">Диастолическое (нижн.)</label>
                  <input type="number" className="pg-input" value={newVital.diastolic} onChange={(e) => setNewVital({ ...newVital, diastolic: Number(e.target.value) })} />
                </div>
              </div>
              <button type="submit" className="pg-btn pg-btn-primary">Сохранить показатели</button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: LABS & INSTRUMENTAL */}
      {tab === 'labs' && (
        <div className="pg-grid">
          <div className="pg-col-7">
            <div className="pg-card">
              <div className="pg-card-head"><div className="pg-card-name">Результаты анализов и исследований</div></div>
              <div style={{ overflowX: 'auto' }}>
                <table className="pg-table">
                  <thead>
                    <tr>
                      <th>Дата</th>
                      <th>Тип</th>
                      <th>Показатель</th>
                      <th>Результат</th>
                      <th>Референс</th>
                      <th>Статус</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {h.labs.map((l) => (
                      <tr key={l.id}>
                        <td style={{ whiteSpace: 'nowrap' }}>{l.date}</td>
                        <td>{l.kind === 'analysis' ? 'Анализ' : 'Инструм.'}</td>
                        <td><strong>{l.name}</strong></td>
                        <td style={{ whiteSpace: 'nowrap' }}>{l.value} {l.unit}</td>
                        <td className="pg-muted" style={{ whiteSpace: 'nowrap' }}>{l.reference}</td>
                        <td>
                          <span className={`pg-chip pg-tone-${l.status === 'normal' ? 'ok' : l.status === 'borderline' ? 'warn' : 'bad'}`}>
                            {l.status === 'normal' ? 'Норма' : l.status === 'borderline' ? 'Граница' : 'Отклонение'}
                          </span>
                        </td>
                        <td>
                          <button
                            className="pg-btn pg-btn-ghost pg-btn-sm"
                            onClick={() => onUpdateHealth({ ...h, labs: h.labs.filter((x) => x.id !== l.id) })}
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="pg-col-5">
            <form className="pg-card pg-stack" onSubmit={addLab}>
              <div className="pg-card-name">Добавить анализ / исследование</div>
              <div className="pg-form-grid">
                <div className="pg-field">
                  <label className="pg-field-label">Дата</label>
                  <input type="date" className="pg-input" value={newLab.date} onChange={(e) => setNewLab({ ...newLab, date: e.target.value })} />
                </div>
                <div className="pg-field">
                  <label className="pg-field-label">Тип</label>
                  <select className="pg-select" value={newLab.kind} onChange={(e) => setNewLab({ ...newLab, kind: e.target.value as LabTestResult['kind'] })}>
                    <option value="analysis">Анализ крови/мочи</option>
                    <option value="instrumental">УЗИ / ЭКГ / МРТ</option>
                  </select>
                </div>
                <div className="pg-field pg-span-2">
                  <label className="pg-field-label">Название показателя</label>
                  <input className="pg-input" required placeholder="Напр. Ферритин, ТТГ, УЗИ" value={newLab.name} onChange={(e) => setNewLab({ ...newLab, name: e.target.value })} />
                </div>
                <div className="pg-field">
                  <label className="pg-field-label">Значение</label>
                  <input className="pg-input" required placeholder="Напр. 84" value={newLab.value} onChange={(e) => setNewLab({ ...newLab, value: e.target.value })} />
                </div>
                <div className="pg-field">
                  <label className="pg-field-label">Ед. изм.</label>
                  <input className="pg-input" placeholder="мкг/л" value={newLab.unit} onChange={(e) => setNewLab({ ...newLab, unit: e.target.value })} />
                </div>
                <div className="pg-field">
                  <label className="pg-field-label">Референс</label>
                  <input className="pg-input" placeholder="30–300" value={newLab.reference} onChange={(e) => setNewLab({ ...newLab, reference: e.target.value })} />
                </div>
                <div className="pg-field">
                  <label className="pg-field-label">Статус</label>
                  <select className="pg-select" value={newLab.status} onChange={(e) => setNewLab({ ...newLab, status: e.target.value as LabTestResult['status'] })}>
                    <option value="normal">Норма</option>
                    <option value="borderline">Погранично</option>
                    <option value="abnormal">Отклонение</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="pg-btn pg-btn-primary">Сохранить результат</button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: ILLNESSES TIMELINE */}
      {tab === 'illnesses' && (
        <div className="pg-grid">
          <div className="pg-col-7">
            <div className="pg-card pg-stack">
              <div className="pg-card-title">
                <div className="pg-card-icon"><Thermometer size={16} /></div>
                <div className="pg-card-name">График и история болезней</div>
              </div>
              {h.illnesses.map((ill) => (
                <div key={ill.id} className="pg-list-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                  <div className="pg-between">
                    <strong>{ill.title}</strong>
                    <div className="pg-row" style={{ gap: 6 }}>
                      <span className={`pg-chip pg-tone-${ill.severity === 'mild' ? 'info' : ill.severity === 'moderate' ? 'warn' : 'bad'}`}>
                        {ill.startDate} → {ill.endDate ?? 'сейчас'}
                      </span>
                      <button
                        className="pg-btn pg-btn-ghost pg-btn-sm"
                        onClick={() => onUpdateHealth({ ...h, illnesses: h.illnesses.filter((x) => x.id !== ill.id) })}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <div className="pg-hint"><strong>Симптомы:</strong> {ill.symptoms || '—'}</div>
                  <div className="pg-hint"><strong>Лечение:</strong> {ill.treatment || '—'}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="pg-col-5">
            <form className="pg-card pg-stack" onSubmit={addIllness}>
              <div className="pg-card-name">Зафиксировать эпизод болезни</div>
              <div className="pg-field">
                <label className="pg-field-label">Название / диагноз</label>
                <input className="pg-input" required placeholder="Напр. ОРВИ, ангина" value={newIll.title} onChange={(e) => setNewIll({ ...newIll, title: e.target.value })} />
              </div>
              <div className="pg-form-grid">
                <div className="pg-field">
                  <label className="pg-field-label">Начало</label>
                  <input type="date" className="pg-input" value={newIll.startDate} onChange={(e) => setNewIll({ ...newIll, startDate: e.target.value })} />
                </div>
                <div className="pg-field">
                  <label className="pg-field-label">Выздоровление</label>
                  <input type="date" className="pg-input" value={newIll.endDate} onChange={(e) => setNewIll({ ...newIll, endDate: e.target.value })} />
                </div>
              </div>
              <div className="pg-field">
                <label className="pg-field-label">Тяжесть</label>
                <select className="pg-select" value={newIll.severity} onChange={(e) => setNewIll({ ...newIll, severity: e.target.value as IllnessRecord['severity'] })}>
                  <option value="mild">Лёгкое течение</option>
                  <option value="moderate">Среднее</option>
                  <option value="severe">Тяжёлое</option>
                </select>
              </div>
              <div className="pg-field">
                <label className="pg-field-label">Симптомы</label>
                <textarea className="pg-textarea" placeholder="Температура, насморк, слабость…" value={newIll.symptoms} onChange={(e) => setNewIll({ ...newIll, symptoms: e.target.value })} />
              </div>
              <div className="pg-field">
                <label className="pg-field-label">Лечение</label>
                <textarea className="pg-textarea" placeholder="Препараты, режим, рекомендации врача…" value={newIll.treatment} onChange={(e) => setNewIll({ ...newIll, treatment: e.target.value })} />
              </div>
              <button type="submit" className="pg-btn pg-btn-primary">Добавить запись</button>
            </form>
          </div>
        </div>
      )}

      <div className="pg-disclaimer">
        Справочная информация, не медицинская рекомендация. По вопросам диагнозов, дозировок и анализов консультируйтесь с врачом.
      </div>
    </div>
  );
};
