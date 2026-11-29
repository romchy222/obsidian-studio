import React, { useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Download,
  Moon,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type { KairosState, ProfileData, ReminderItem } from '../types';
import { ACCENTS, clamp, totalXpForLevel, uid } from '../engine';
import { exportKairosBackup } from '../seed';

interface ProfileProps {
  state: KairosState;
  today: string;
  dataDir?: string;
  onChooseDataDir?: () => void;
  onUpdateProfile: (patch: Partial<ProfileData>) => void;
  onUpdateReminders: (next: ReminderItem[]) => void;
  onImportState: (next: KairosState) => void;
  onResetDemo: () => void;
  onNotify: (msg: string) => void;
}

const WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

export const ProfileSection: React.FC<ProfileProps> = ({
  state,
  today,
  dataDir,
  onChooseDataDir,
  onUpdateProfile,
  onUpdateReminders,
  onImportState,
  onResetDemo,
  onNotify,
}) => {
  const p = state.profile;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [notifPerm, setNotifPerm] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [remForm, setRemForm] = useState({
    title: '',
    category: 'custom' as ReminderItem['category'],
    time: '20:00',
    repeat: 'daily' as ReminderItem['repeat'],
    weekday: 0,
  });

  const requestDesktopNotif = async () => {
    if (typeof Notification === 'undefined') {
      onNotify('Браузер не поддерживает системные уведомления ПК');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      new Notification('Kairos OS', {
        body: 'Системные напоминания на ПК успешно подключены!',
      });
      onNotify('Уведомления ПК включены');
    } else {
      onNotify('Доступ к системным уведомлениям отклонён');
    }
  };

  const sendTestNotification = () => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification('Kairos OS · Тест напоминания', {
        body: 'Время проверить привычки, воду и курсы БАДов!',
      });
    }
    onNotify('Тестовое напоминание отправлено');
  };

  const addReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remForm.title.trim()) return;
    onUpdateReminders([
      ...state.reminders,
      {
        id: uid('rem'),
        title: remForm.title.trim(),
        category: remForm.category,
        time: remForm.time,
        repeat: remForm.repeat,
        weekday: remForm.repeat === 'weekly' ? remForm.weekday : undefined,
        enabled: true,
      },
    ]);
    setRemForm({ title: '', category: 'custom', time: '20:00', repeat: 'daily', weekday: 0 });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && parsed.state && parsed.state.profile) {
          onImportState(parsed.state as KairosState);
          onNotify('Резервная копия успешно восстановлена');
        } else {
          onNotify('Неверный формат файла резервной копии');
        }
      } catch {
        onNotify('Ошибка чтения JSON файла');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="pg-stack">
      <div className="pg-grid">
        {/* Profile & Core Parameters */}
        <div className="pg-col-6">
          <div className="pg-card pg-stack">
            <div className="pg-card-name">Профиль и параметры расчётов</div>
            <div className="pg-form-grid">
              <div className="pg-field">
                <label className="pg-field-label">Имя</label>
                <input className="pg-input" value={p.name} onChange={(e) => onUpdateProfile({ name: e.target.value })} />
              </div>
              <div className="pg-field">
                <label className="pg-field-label">Пол (для формул ВОЗ / US Navy)</label>
                <select className="pg-select" value={p.sex} onChange={(e) => onUpdateProfile({ sex: e.target.value as 'male' | 'female' })}>
                  <option value="male">Мужской</option>
                  <option value="female">Женский</option>
                </select>
              </div>
              <div className="pg-field">
                <label className="pg-field-label">Дата рождения</label>
                <input type="date" className="pg-input" value={p.birth} onChange={(e) => onUpdateProfile({ birth: e.target.value })} />
              </div>
              <div className="pg-field">
                <label className="pg-field-label">Рост (см)</label>
                <input type="number" className="pg-input" value={p.height} onChange={(e) => onUpdateProfile({ height: Number(e.target.value) })} />
              </div>
              <div className="pg-field">
                <label className="pg-field-label">Активность (для норм КБЖУ)</label>
                <select className="pg-select" value={p.activityFactor} onChange={(e) => onUpdateProfile({ activityFactor: Number(e.target.value) })}>
                  <option value={1.2}>1.2 — сидячий</option>
                  <option value={1.375}>1.375 — лёгкая (1–3 тр.)</option>
                  <option value={1.55}>1.55 — средняя (3–5 тр.)</option>
                  <option value={1.725}>1.725 — высокая (6–7 тр.)</option>
                  <option value={1.9}>1.9 — экстремальная</option>
                </select>
              </div>
              <div className="pg-field">
                <label className="pg-field-label">Цель по весу</label>
                <select className="pg-select" value={p.nutritionGoal} onChange={(e) => onUpdateProfile({ nutritionGoal: e.target.value as ProfileData['nutritionGoal'] })}>
                  <option value="maintain">Поддержание</option>
                  <option value="cut">Снижение (−15%)</option>
                  <option value="bulk">Набор (+10%)</option>
                </select>
              </div>
              <div className="pg-field pg-span-2">
                <label className="pg-field-label">
                  Горизонт достижения 100 уровня (Ранг Парагон): {p.targetYears} л. ({totalXpForLevel(100, p.targetYears).toLocaleString('ru-RU')} XP / атрибут)
                </label>
                <input
                  type="range"
                  min={1}
                  max={30}
                  value={p.targetYears}
                  onChange={(e) => onUpdateProfile({ targetYears: clamp(Number(e.target.value), 1, 50) })}
                />
              </div>
              <div className="pg-field pg-span-2">
                <label className="pg-field-label">Миссия</label>
                <textarea className="pg-textarea" value={p.mission} onChange={(e) => onUpdateProfile({ mission: e.target.value })} />
              </div>
            </div>
          </div>
        </div>

        {/* Appearance & Backup */}
        <div className="pg-col-6">
          <div className="pg-stack">
            <div className="pg-card pg-stack">
              <div className="pg-card-name">Оформление (Тёмная / Светлая тема и 6 акцентов)</div>
              <div className="pg-between">
                <span className="pg-hint">Цветовая тема интерфейса</span>
                <div className="pg-seg">
                  <button className={`pg-seg-btn ${p.theme === 'dark' ? 'is-active' : ''}`} onClick={() => onUpdateProfile({ theme: 'dark' })}>
                    <Moon size={13} /> Тёмная
                  </button>
                  <button className={`pg-seg-btn ${p.theme === 'light' ? 'is-active' : ''}`} onClick={() => onUpdateProfile({ theme: 'light' })}>
                    <Sun size={13} /> Светлая
                  </button>
                </div>
              </div>
              <div>
                <div className="pg-hint" style={{ marginBottom: 8 }}>Акцентный цвет (6 пресетов Kairos OS):</div>
                <div className="pg-row">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      className={`pg-accent-pick ${p.accent === a.id ? 'is-active' : ''}`}
                      style={{ ['--c' as string]: `rgb(${a.rgb})` }}
                      onClick={() => onUpdateProfile({ accent: a.id })}
                    >
                      <span className="pg-accent-dot" />
                      <span>{a.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pg-card pg-stack">
              <div className="pg-card-title">
                <div className="pg-card-icon"><ShieldCheck size={17} /></div>
                <div>
                  <div className="pg-card-name">Локальное хранилище и резервные копии</div>
                  <div className="pg-card-sub">
                    {dataDir ? `Папка на диске: ${dataDir}` : 'Хранение в браузере (localStorage)'} · Копия: {p.lastBackup || 'не создавалась'}
                  </div>
                </div>
              </div>
              <div className="pg-row">
                {onChooseDataDir && (
                  <button className="pg-btn pg-btn-primary" onClick={onChooseDataDir}>
                    Выбрать папку хранилища
                  </button>
                )}
                <button
                  className="pg-btn"
                  onClick={() => {
                    exportKairosBackup(state);
                    onUpdateProfile({ lastBackup: today });
                    onNotify('Резервная копия Kairos OS сохранена');
                  }}
                >
                  <Download size={14} /> Скачать копию (JSON)
                </button>
                <button className="pg-btn" onClick={() => fileInputRef.current?.click()}>
                  <Upload size={14} /> Восстановить
                </button>
                <input ref={fileInputRef} type="file" accept=".json" style={{ display: 'none' }} onChange={handleImportFile} />
                <button
                  className="pg-btn pg-btn-danger"
                  onClick={() => {
                    if (window.confirm('Очистить все данные Kairos OS? Это действие нельзя отменить.')) {
                      onResetDemo();
                    }
                  }}
                >
                  <RotateCcw size={14} /> Очистить всё
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Requirement #8: Desktop PC Reminders */}
      <div className="pg-card pg-stack">
        <div className="pg-between">
          <div className="pg-card-title">
            <div className="pg-card-icon"><Bell size={17} /></div>
            <div>
              <div className="pg-card-name">Система напоминаний на ПК</div>
              <div className="pg-card-sub">
                Статус системных уведомлений Windows/браузера:{' '}
                <strong>
                  {notifPerm === 'granted' ? 'Включены' : notifPerm === 'denied' ? 'Заблокированы в браузере' : 'Ожидают разрешения'}
                </strong>
              </div>
            </div>
          </div>
          <div className="pg-row">
            <button className="pg-btn pg-btn-primary pg-btn-sm" onClick={requestDesktopNotif}>
              <BellRing size={14} /> Разрешить уведомления ПК
            </button>
            <button className="pg-btn pg-btn-sm" onClick={sendTestNotification}>
              Тест уведомления
            </button>
          </div>
        </div>

        <div className="pg-grid">
          <div className="pg-col-7">
            <div className="pg-stack" style={{ gap: 8 }}>
              {state.reminders.map((r) => (
                <div key={r.id} className="pg-list-row">
                  <label className="pg-row" style={{ cursor: 'pointer', flex: 1 }}>
                    <input
                      type="checkbox"
                      checked={r.enabled}
                      onChange={() =>
                        onUpdateReminders(
                          state.reminders.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x))
                        )
                      }
                    />
                    <div>
                      <div style={{ fontWeight: 600, opacity: r.enabled ? 1 : 0.5 }}>{r.title}</div>
                      <div className="pg-hint" style={{ fontSize: 12 }}>
                        {r.time} · {r.repeat === 'daily' ? 'Ежедневно' : r.repeat === 'weekly' ? `Еженедельно (${WEEKDAYS[r.weekday ?? 0]})` : 'Разово'}
                      </div>
                    </div>
                  </label>
                  <button
                    className="pg-btn pg-btn-ghost pg-btn-sm"
                    onClick={() => onUpdateReminders(state.reminders.filter((x) => x.id !== r.id))}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="pg-col-5">
            <form className="pg-stack" onSubmit={addReminder}>
              <div className="pg-field-label">Новое напоминание</div>
              <input className="pg-input" required placeholder="Текст напоминания…" value={remForm.title} onChange={(e) => setRemForm({ ...remForm, title: e.target.value })} />
              <div className="pg-form-grid">
                <input type="time" className="pg-input" value={remForm.time} onChange={(e) => setRemForm({ ...remForm, time: e.target.value })} />
                <select className="pg-select" value={remForm.repeat} onChange={(e) => setRemForm({ ...remForm, repeat: e.target.value as ReminderItem['repeat'] })}>
                  <option value="daily">Ежедневно</option>
                  <option value="weekly">Еженедельно</option>
                  <option value="once">Один раз</option>
                </select>
                {remForm.repeat === 'weekly' && (
                  <select className="pg-select pg-span-2" value={remForm.weekday} onChange={(e) => setRemForm({ ...remForm, weekday: Number(e.target.value) })}>
                    {WEEKDAYS.map((d, i) => (
                      <option key={d} value={i}>{d}</option>
                    ))}
                  </select>
                )}
              </div>
              <button type="submit" className="pg-btn pg-btn-primary">
                <Plus size={14} /> Добавить напоминание
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
