import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  JournalEntry,
  JournalPersonLink,
  KairosState,
  PersonDossier,
  ReflectionPeriod,
} from '../types';
import { REFLECTION_LIBRARY, SWLS_QUESTIONS, WHO5_QUESTIONS } from '../catalog';
import { uid } from '../engine';

const PERIOD_LABELS: Record<ReflectionPeriod, string> = {
  day: 'День',
  week: 'Неделя',
  year: 'Год',
  stage: 'Этап (5 лет)',
};

const IMPACT_META = {
  positive: { label: 'Позитивное влияние', tone: 'ok' as const },
  neutral: { label: 'Нейтральное', tone: 'info' as const },
  challenging: { label: 'Вызов / урок', tone: 'warn' as const },
};

/* ================= JOURNALS SECTION (With People Tagging — Requirement #7!) ================= */

interface JournalsProps {
  state: KairosState;
  today: string;
  onAddJournal: (entry: JournalEntry) => void;
  onDeleteJournal: (id: string) => void;
  onOpenPerson: (personId: string) => void;
}

export const JournalsSection: React.FC<JournalsProps> = ({
  state,
  today,
  onAddJournal,
  onDeleteJournal,
  onOpenPerson,
}) => {
  const [period, setPeriod] = useState<ReflectionPeriod>('day');
  const [title, setTitle] = useState(`Рефлексия — ${today}`);
  const [mainDone, setMainDone] = useState(true);
  const [principles, setPrinciples] = useState(true);
  const [ans1, setAns1] = useState('');
  const [ans2, setAns2] = useState('');
  const [ans3, setAns3] = useState('');
  const [promptAns, setPromptAns] = useState('');
  const [who5, setWho5] = useState<number[]>([3, 3, 3, 3, 3]);
  const [swls, setSwls] = useState<number[]>([5, 5, 5, 5, 5]);
  const [linkedPeople, setLinkedPeople] = useState<JournalPersonLink[]>([]);
  const [pickPersonId, setPickPersonId] = useState(state.people[0]?.id ?? '');
  const [pickImpact, setPickImpact] = useState<JournalPersonLink['impact']>('positive');
  const [pickNote, setPickNote] = useState('');

  const dailyPrompt = useMemo(() => {
    const idx = Number(today.replace(/-/g, '')) % REFLECTION_LIBRARY.length;
    return REFLECTION_LIBRARY[idx];
  }, [today]);

  const addPersonTag = () => {
    if (!pickPersonId) return;
    if (linkedPeople.some((x) => x.personId === pickPersonId)) return;
    setLinkedPeople([...linkedPeople, { personId: pickPersonId, impact: pickImpact, note: pickNote.trim() || undefined }]);
    setPickNote('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const entry: JournalEntry = {
      id: uid('jrn'),
      period,
      date: today,
      title: title.trim() || `${PERIOD_LABELS[period]} — ${today}`,
      boolAnswers: period === 'day' ? { mainDone, principles } : undefined,
      answers: {
        q1: ans1.trim(),
        q2: ans2.trim(),
        q3: ans3.trim(),
        prompt: promptAns.trim(),
      },
      who5: period === 'week' ? who5 : undefined,
      swls: period === 'year' ? swls : undefined,
      people: linkedPeople,
      createdAt: Date.now(),
    };
    onAddJournal(entry);
    setAns1('');
    setAns2('');
    setAns3('');
    setPromptAns('');
    setLinkedPeople([]);
  };

  const who5Score = who5.reduce((s, x) => s + x, 0) * 4;
  const swlsScore = swls.reduce((s, x) => s + x, 0);

  return (
    <div className="pg-stack">
      <div className="pg-grid">
        {/* New Reflection Form */}
        <div className="pg-col-7">
          <form className="pg-card pg-stack" onSubmit={handleSave}>
            <div className="pg-between">
              <div className="pg-card-title">
                <div className="pg-card-icon"><BookOpen size={17} /></div>
                <div>
                  <div className="pg-card-name">Новая запись рефлексии</div>
                  <div className="pg-card-sub">Отмечайте людей, повлиявших на итоги — они появятся в их досье</div>
                </div>
              </div>
              <div className="pg-seg">
                {(Object.keys(PERIOD_LABELS) as ReflectionPeriod[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`pg-seg-btn ${period === p ? 'is-active' : ''}`}
                    onClick={() => {
                      setPeriod(p);
                      setTitle(`${PERIOD_LABELS[p]} — ${today}`);
                    }}
                  >
                    {PERIOD_LABELS[p]}
                  </button>
                ))}
              </div>
            </div>

            <input className="pg-input" placeholder="Заголовок периода" value={title} onChange={(e) => setTitle(e.target.value)} />

            {period === 'day' && (
              <div className="pg-row">
                <label className="pg-row" style={{ cursor: 'pointer' }}>
                  <input type="checkbox" checked={mainDone} onChange={(e) => setMainDone(e.target.checked)} />
                  <span>Главное дело дня сделано?</span>
                </label>
                <label className="pg-row" style={{ cursor: 'pointer' }}>
                  <input type="checkbox" checked={principles} onChange={(e) => setPrinciples(e.target.checked)} />
                  <span>Действовал(а) в согласии с принципами?</span>
                </label>
              </div>
            )}

            <div className="pg-field">
              <label className="pg-field-label">
                {period === 'day' ? 'Что сегодня было в моей власти, а что нет?' : 'Главные победы и результаты периода'}
              </label>
              <textarea className="pg-textarea" value={ans1} onChange={(e) => setAns1(e.target.value)} />
            </div>

            <div className="pg-field">
              <label className="pg-field-label">
                {period === 'day' ? 'Что я сделал(а) бы иначе?' : 'Главные уроки, ошибки и точки роста'}
              </label>
              <textarea className="pg-textarea" value={ans2} onChange={(e) => setAns2(e.target.value)} />
            </div>

            <div className="pg-field">
              <label className="pg-field-label">
                {period === 'day' ? 'Что получилось и стоит повторить?' : 'Главный фокус на следующий период'}
              </label>
              <textarea className="pg-textarea" value={ans3} onChange={(e) => setAns3(e.target.value)} />
            </div>

            <div className="pg-field">
              <label className="pg-field-label">Вопрос из библиотеки ({dailyPrompt.source}): {dailyPrompt.text}</label>
              <textarea className="pg-textarea" style={{ minHeight: 64 }} value={promptAns} onChange={(e) => setPromptAns(e.target.value)} />
            </div>

            {period === 'week' && (
              <div style={{ padding: 12, borderRadius: 10, background: 'var(--pg-bg-1)', border: '1px solid var(--pg-line-1)' }}>
                <div className="pg-between" style={{ marginBottom: 8 }}>
                  <strong>Шкала самочувствия WHO-5</strong>
                  <span className={`pg-chip pg-tone-${who5Score > 50 ? 'ok' : who5Score > 28 ? 'warn' : 'bad'}`}>
                    Индекс: {who5Score} / 100
                  </span>
                </div>
                {WHO5_QUESTIONS.map((q, i) => (
                  <div key={i} className="pg-kv">
                    <span className="pg-kv-k">{q}</span>
                    <input
                      type="range"
                      min={0}
                      max={5}
                      value={who5[i]}
                      onChange={(e) => setWho5(who5.map((v, idx) => (idx === i ? Number(e.target.value) : v)))}
                    />
                  </div>
                ))}
                {who5Score <= 50 && (
                  <div className="pg-hint" style={{ color: 'var(--pg-warn)', marginTop: 6 }}>
                    Показатель ниже ориентировочного порога (50). Это не диагноз; при сохранении состояния рекомендуем обратиться к специалисту.
                  </div>
                )}
              </div>
            )}

            {period === 'year' && (
              <div style={{ padding: 12, borderRadius: 10, background: 'var(--pg-bg-1)', border: '1px solid var(--pg-line-1)' }}>
                <div className="pg-between" style={{ marginBottom: 8 }}>
                  <strong>Удовлетворённость жизнью SWLS</strong>
                  <span className="pg-chip pg-tone-info">{swlsScore} / 35</span>
                </div>
                {SWLS_QUESTIONS.map((q, i) => (
                  <div key={i} className="pg-kv">
                    <span className="pg-kv-k">{q}</span>
                    <input
                      type="range"
                      min={1}
                      max={7}
                      value={swls[i]}
                      onChange={(e) => setSwls(swls.map((v, idx) => (idx === i ? Number(e.target.value) : v)))}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* People Influence Picker (Requirement #7!) */}
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--pg-bg-1)', border: '1px solid var(--pg-accent-line)' }}>
              <div className="pg-field-label" style={{ marginBottom: 8 }}>
                Люди, повлиявшие на итоги этого периода (автоматически отобразится в их досье):
              </div>
              <div className="pg-form-grid">
                <select className="pg-select" value={pickPersonId} onChange={(e) => setPickPersonId(e.target.value)}>
                  {state.people.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.role})</option>
                  ))}
                </select>
                <select className="pg-select" value={pickImpact} onChange={(e) => setPickImpact(e.target.value as JournalPersonLink['impact'])}>
                  <option value="positive">Позитивное влияние</option>
                  <option value="neutral">Нейтральное</option>
                  <option value="challenging">Вызов / сложный урок</option>
                </select>
                <input
                  className="pg-input pg-span-2"
                  placeholder="Как именно человек повлиял на итоги? (комментарий)"
                  value={pickNote}
                  onChange={(e) => setPickNote(e.target.value)}
                />
                <button type="button" className="pg-btn pg-btn-sm pg-span-2" onClick={addPersonTag}>
                  <Plus size={14} /> Привязать человека к рефлексии
                </button>
              </div>
              {linkedPeople.length > 0 && (
                <div className="pg-row pg-mt">
                  {linkedPeople.map((lp) => {
                    const person = state.people.find((p) => p.id === lp.personId);
                    return (
                      <span key={lp.personId} className={`pg-chip pg-tone-${IMPACT_META[lp.impact].tone}`}>
                        {person?.name ?? lp.personId}
                        {lp.note ? `: ${lp.note}` : ''}
                        <button
                          type="button"
                          style={{ border: 0, background: 'transparent', color: 'inherit', cursor: 'pointer' }}
                          onClick={() => setLinkedPeople(linkedPeople.filter((x) => x.personId !== lp.personId))}
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            <button type="submit" className="pg-btn pg-btn-primary">Сохранить рефлексию</button>
          </form>
        </div>

        {/* Archive of Reflections */}
        <div className="pg-col-5">
          <div className="pg-card pg-stack">
            <div className="pg-card-name">Журнал рефлексий ({state.journals.length})</div>
            {[...state.journals].sort((a, b) => b.createdAt - a.createdAt).map((j) => (
              <div key={j.id} className="pg-list-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                <div className="pg-between">
                  <div className="pg-row" style={{ gap: 6 }}>
                    <span className="pg-chip pg-tone-info">{PERIOD_LABELS[j.period]}</span>
                    <strong>{j.title}</strong>
                  </div>
                  <button className="pg-btn pg-btn-ghost pg-btn-sm" onClick={() => onDeleteJournal(j.id)}>
                    <Trash2 size={13} />
                  </button>
                </div>
                <div className="pg-hint" style={{ fontSize: 12 }}>
                  {j.date}
                  {j.who5 ? ` · WHO-5: ${j.who5.reduce((s, x) => s + x, 0) * 4}/100` : ''}
                  {j.swls ? ` · SWLS: ${j.swls.reduce((s, x) => s + x, 0)}/35` : ''}
                </div>
                {Object.values(j.answers)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((txt, idx) => (
                    <div key={idx} style={{ fontSize: 13, color: 'var(--pg-text-2)' }}>{txt}</div>
                  ))}
                {j.people.length > 0 && (
                  <div className="pg-row" style={{ marginTop: 4 }}>
                    {j.people.map((lp) => {
                      const p = state.people.find((x) => x.id === lp.personId);
                      if (!p) return null;
                      return (
                        <button
                          key={lp.personId}
                          className={`pg-chip pg-tone-${IMPACT_META[lp.impact].tone}`}
                          style={{ cursor: 'pointer' }}
                          onClick={() => onOpenPerson(p.id)}
                          title="Открыть досье человека"
                        >
                          <Users size={11} /> {p.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="pg-disclaimer">
        Рамки для личной рефлексии и самопознания, не медицинская терапия.
      </div>
    </div>
  );
};

/* ================= PEOPLE CRM SECTION (NEW ENTITY — Requirements #5 & #7!) ================= */

interface PeopleProps {
  state: KairosState;
  today: string;
  selectedPersonId: string | null;
  onSelectPerson: (id: string | null) => void;
  onAddPerson: (p: PersonDossier) => void;
  onUpdatePerson: (p: PersonDossier) => void;
  onDeletePerson: (id: string) => void;
}

export const PeopleSection: React.FC<PeopleProps> = ({
  state,
  today,
  selectedPersonId,
  onSelectPerson,
  onAddPerson,
  onUpdatePerson,
  onDeletePerson,
}) => {
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: '',
    role: 'Друг / Коллега',
    phone: '',
    telegram: '',
    email: '',
    socials: '',
    birthday: '',
    tags: '',
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return state.people;
    return state.people.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [search, state.people]);

  const activePerson =
    state.people.find((p) => p.id === selectedPersonId) ?? filtered[0] ?? null;

  // All reflections mentioning this person!
  const linkedReflections = useMemo(() => {
    if (!activePerson) return [];
    return state.journals
      .filter((j) => j.people.some((lp) => lp.personId === activePerson.id))
      .map((j) => ({
        journal: j,
        link: j.people.find((lp) => lp.personId === activePerson.id)!,
      }))
      .sort((a, b) => b.journal.createdAt - a.journal.createdAt);
  }, [activePerson, state.journals]);

  const createPerson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const p: PersonDossier = {
      id: uid('per'),
      name: form.name.trim(),
      role: form.role.trim() || 'Контакт',
      phone: form.phone.trim() || undefined,
      telegram: form.telegram.trim() || undefined,
      email: form.email.trim() || undefined,
      socials: form.socials.trim() || undefined,
      birthday: form.birthday || undefined,
      tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
      notes: form.notes.trim(),
      created: today,
    };
    onAddPerson(p);
    onSelectPerson(p.id);
    setForm({ name: '', role: 'Друг / Коллега', phone: '', telegram: '', email: '', socials: '', birthday: '', tags: '', notes: '' });
    setShowAdd(false);
  };

  return (
    <div className="pg-grid">
      {/* Left List */}
      <div className="pg-col-4">
        <div className="pg-card pg-stack">
          <div className="pg-between">
            <div className="pg-card-name">Люди ({state.people.length})</div>
            <button className="pg-btn pg-btn-primary pg-btn-sm" onClick={() => setShowAdd(true)}>
              <UserPlus size={14} /> Добавить
            </button>
          </div>
          <input
            className="pg-input"
            placeholder="Поиск по имени, роли, тегу…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="pg-stack" style={{ gap: 6 }}>
            {filtered.map((p) => {
              const refCount = state.journals.filter((j) =>
                j.people.some((lp) => lp.personId === p.id)
              ).length;
              const isSel = activePerson?.id === p.id;
              return (
                <div
                  key={p.id}
                  className="pg-list-row"
                  style={{
                    cursor: 'pointer',
                    borderColor: isSel ? 'var(--pg-accent)' : undefined,
                    background: isSel ? 'var(--pg-accent-soft)' : undefined,
                  }}
                  onClick={() => onSelectPerson(p.id)}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{p.name}</div>
                    <div className="pg-hint" style={{ fontSize: 12 }}>{p.role}</div>
                  </div>
                  <span className="pg-chip">{refCount} рефл.</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Dossier + Reflections Feed */}
      <div className="pg-col-8">
        {!activePerson ? (
          <div className="pg-card">
            <div className="pg-hint">Выберите человека слева или добавьте новое досье.</div>
          </div>
        ) : (
          <div className="pg-stack">
            <div className="pg-hero">
              <div className="pg-between">
                <div>
                  <div style={{ fontSize: 22, fontWeight: 700 }}>{activePerson.name}</div>
                  <div className="pg-hint" style={{ marginTop: 4 }}>{activePerson.role}</div>
                  <div className="pg-row" style={{ marginTop: 10 }}>
                    {activePerson.tags.map((t) => (
                      <span key={t} className="pg-chip">#{t}</span>
                    ))}
                  </div>
                </div>
                <button
                  className="pg-btn pg-btn-danger pg-btn-sm"
                  onClick={() => {
                    if (window.confirm(`Удалить досье «${activePerson.name}»?`)) {
                      onDeletePerson(activePerson.id);
                      onSelectPerson(null);
                    }
                  }}
                >
                  <Trash2 size={14} /> Удалить
                </button>
              </div>
            </div>

            <div className="pg-card">
              <div className="pg-card-head"><div className="pg-card-name">Контакты и досье</div></div>
              <div className="pg-grid">
                <div className="pg-col-6">
                  <div className="pg-kv">
                    <span className="pg-kv-k"><Phone size={13} /> Телефон</span>
                    <span className="pg-kv-v">{activePerson.phone || '—'}</span>
                  </div>
                  <div className="pg-kv">
                    <span className="pg-kv-k"><MessageCircle size={13} /> Telegram</span>
                    <span className="pg-kv-v">{activePerson.telegram || '—'}</span>
                  </div>
                  <div className="pg-kv">
                    <span className="pg-kv-k"><Mail size={13} /> Email</span>
                    <span className="pg-kv-v">{activePerson.email || '—'}</span>
                  </div>
                </div>
                <div className="pg-col-6">
                  <div className="pg-kv">
                    <span className="pg-kv-k"><Users size={13} /> Соцсети</span>
                    <span className="pg-kv-v">{activePerson.socials || '—'}</span>
                  </div>
                  <div className="pg-kv">
                    <span className="pg-kv-k"><Calendar size={13} /> День рождения</span>
                    <span className="pg-kv-v">{activePerson.birthday || '—'}</span>
                  </div>
                  <div className="pg-kv">
                    <span className="pg-kv-k">В досье с</span>
                    <span className="pg-kv-v">{activePerson.created}</span>
                  </div>
                </div>
              </div>

              <div className="pg-field pg-mt">
                <label className="pg-field-label">Заметки о человеке (сохраняются автоматически)</label>
                <textarea
                  className="pg-textarea"
                  value={activePerson.notes}
                  onChange={(e) => onUpdatePerson({ ...activePerson, notes: e.target.value })}
                />
              </div>
            </div>

            {/* Automatic Back-Feed of Journal Reflections! */}
            <div className="pg-card pg-stack">
              <div className="pg-between">
                <div>
                  <div className="pg-card-name">Упоминания в рефлексиях ({linkedReflections.length})</div>
                  <div className="pg-card-sub">Все периоды, на итоги которых повлиял(а) {activePerson.name}</div>
                </div>
              </div>
              {linkedReflections.length === 0 ? (
                <div className="pg-hint">
                  Пока нет привязанных рефлексий. Отмечайте этого человека при заполнении раздела «Журналы» — и история влияния появится здесь автоматически.
                </div>
              ) : (
                linkedReflections.map(({ journal, link }) => (
                  <div key={journal.id} className="pg-list-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                    <div className="pg-between">
                      <div className="pg-row" style={{ gap: 8 }}>
                        <span className="pg-chip pg-tone-info">{PERIOD_LABELS[journal.period]} · {journal.date}</span>
                        <strong>{journal.title}</strong>
                      </div>
                      <span className={`pg-chip pg-tone-${IMPACT_META[link.impact].tone}`}>
                        {IMPACT_META[link.impact].label}
                      </span>
                    </div>
                    {link.note && (
                      <div style={{ fontSize: 13.5, fontWeight: 550 }}>
                        Вклад: «{link.note}»
                      </div>
                    )}
                    {journal.answers.q1 && (
                      <div className="pg-hint">Контекст периода: {journal.answers.q1}</div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {showAdd && (
        <div className="pg-modal-overlay" onClick={() => setShowAdd(false)}>
          <form className="pg-modal" onClick={(e) => e.stopPropagation()} onSubmit={createPerson}>
            <div className="pg-modal-head"><div className="pg-modal-title">Новое досье человека</div></div>
            <div className="pg-modal-body pg-form-grid">
              <div className="pg-field"><label className="pg-field-label">Имя и фамилия</label><input className="pg-input" autoFocus required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="pg-field"><label className="pg-field-label">Роль / круг</label><input className="pg-input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} /></div>
              <div className="pg-field"><label className="pg-field-label">Телефон</label><input className="pg-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div className="pg-field"><label className="pg-field-label">Telegram</label><input className="pg-input" placeholder="@username" value={form.telegram} onChange={(e) => setForm({ ...form, telegram: e.target.value })} /></div>
              <div className="pg-field"><label className="pg-field-label">Соцсети</label><input className="pg-input" value={form.socials} onChange={(e) => setForm({ ...form, socials: e.target.value })} /></div>
              <div className="pg-field"><label className="pg-field-label">День рождения</label><input type="date" className="pg-input" value={form.birthday} onChange={(e) => setForm({ ...form, birthday: e.target.value })} /></div>
              <div className="pg-field pg-span-2"><label className="pg-field-label">Теги (через запятую)</label><input className="pg-input" placeholder="ментор, бизнес, спорт" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} /></div>
              <div className="pg-field pg-span-2"><label className="pg-field-label">Заметки</label><textarea className="pg-textarea" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            </div>
            <div className="pg-modal-foot">
              <button type="button" className="pg-btn" onClick={() => setShowAdd(false)}>Отмена</button>
              <button type="submit" className="pg-btn pg-btn-primary">Создать досье</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
