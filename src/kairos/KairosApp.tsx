import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  BookOpen,
  CheckCircle2,
  Dumbbell,
  FlaskConical,
  GitFork,
  HeartPulse,
  Home,
  Languages,
  Library,
  Map as MapIcon,
  Moon,
  Search,
  Sun,
  Target,
  User,
  Users,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';
import type { VaultFile } from '../types';
import type { KairosSectionId, KairosState } from './types';
import {
  computeGoalProgress,
  evaluateKairos,
  workDate,
} from './engine';
import { createEmptyState, loadKairosState, mergeWithEmptyState, saveKairosState } from './seed';
import { getDesktopBridge } from './desktopBridge';
import { createVaultFile } from '../lib/parser';
import {
  deleteFileFromLocalVault,
  loadStoredFiles,
  pickLocalVault,
  saveStoredFiles,
  supportsLocalDirectoryPicker,
  writeFileToLocalVault,
  type LocalVaultHandle,
} from '../lib/fileSystem';
import { RankBadge } from './components/SvgCharts';
import { HqSection } from './sections/HqSection';
import { PathLabSection } from './sections/PathLabSection';
import { KairosGraphSection } from './sections/KairosGraphSection';
import { GoalsSection, HabitsSection } from './sections/HabitsGoalsSection';
import { BodySection, HealthSection } from './sections/BodyHealthSection';
import { NutritionSection, TrainingSection } from './sections/TrainingNutritionSection';
import { FinanceSection } from './sections/FinanceSection';
import { JournalsSection, PeopleSection } from './sections/JournalsPeopleSection';
import {
  DictionariesSection,
  KnowledgeSection,
  type KnowledgeSubTab,
} from './sections/KnowledgeDictSection';
import { ProfileSection } from './sections/ProfileSection';

interface NavItemDef {
  id: KairosSectionId;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}

const NAV_GROUPS: Array<{ title: string; items: NavItemDef[] }> = [
  {
    title: 'Главное',
    items: [
      { id: 'hq', title: 'Штаб', subtitle: 'Персонаж, Real-time XP, атрибуты и план на сегодня', icon: <Home size={17} /> },
      { id: 'graph', title: 'Граф', subtitle: 'Единая карта связей: заметки, люди, рефлексии, цели и ресурсы', icon: <GitFork size={17} /> },
      { id: 'map', title: 'Карта пути', subtitle: 'Прогноз достижения 100 уровня и вехи рангов', icon: <MapIcon size={17} /> },
      { id: 'lab', title: 'Лаборатория', subtitle: 'Симулятор темпа и расчёт кратчайшего пути', icon: <FlaskConical size={17} /> },
    ],
  },
  {
    title: 'Развитие',
    items: [
      { id: 'goals', title: 'Цели', subtitle: 'Годовые цели, проекты, серии задач и KPI', icon: <Target size={17} /> },
      { id: 'habits', title: 'Привычки', subtitle: 'Ежедневные квесты с мгновенным XP', icon: <CheckCircle2 size={17} /> },
      { id: 'journals', title: 'Журналы', subtitle: 'Рефлексия периодов, WHO-5/SWLS и влияние людей', icon: <BookOpen size={17} /> },
    ],
  },
  {
    title: 'Жизнь и знания',
    items: [
      { id: 'body', title: 'Тело', subtitle: 'Стартовый и еженедельные замеры (включая конечности Л/П)', icon: <Activity size={17} /> },
      { id: 'health', title: 'Трекер здоровья', subtitle: 'Лекарства, БАДы, анализы, сон, пульс, давление и болезни', icon: <HeartPulse size={17} /> },
      { id: 'training', title: 'Тренировки', subtitle: 'Подходы, 46+ упражнений, 1ПМ по Эпли и рекорды', icon: <Dumbbell size={17} /> },
      { id: 'nutrition', title: 'Питание', subtitle: 'КБЖУ, вода, справочник продуктов и книга рецептов', icon: <Utensils size={17} /> },
      { id: 'finance', title: 'Финансы', subtitle: 'Счета, категории, операции, капитал и сбережения', icon: <Wallet size={17} /> },
      { id: 'people', title: 'Люди', subtitle: 'Досье контактов и история упоминаний в рефлексиях', icon: <Users size={17} /> },
      { id: 'knowledge', title: 'Знания', subtitle: 'Заметки Markdown (KaTeX/Mermaid), Доски Canvas, ресурсы и цитаты', icon: <Library size={17} /> },
      { id: 'dictionaries', title: 'Словари', subtitle: 'Слово дня и интервальное повторение SM-2', icon: <Languages size={17} /> },
    ],
  },
  {
    title: 'Система',
    items: [
      { id: 'profile', title: 'Профиль', subtitle: 'Настройки, горизонт 100 ур., темы, напоминания ПК и бэкап', icon: <User size={17} /> },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export const KairosApp: React.FC = () => {
  const desktop = getDesktopBridge();
  const [state, setState] = useState<KairosState>(() => loadKairosState());
  const [vaultFiles, setVaultFiles] = useState<VaultFile[]>(() => loadStoredFiles() ?? []);
  const [localVaultHandle, setLocalVaultHandle] = useState<LocalVaultHandle | null>(null);
  const [desktopDataDir, setDesktopDataDir] = useState<string>('');
  const [desktopLoaded, setDesktopLoaded] = useState(!desktop);

  const [section, setSection] = useState<KairosSectionId>('hq');
  const [knowledgeTab, setKnowledgeTab] = useState<KnowledgeSubTab>('notes');
  const [activeNotePath, setActiveNotePath] = useState<string | null>(
    () => (loadStoredFiles() ?? [])[0]?.path ?? null
  );
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const today = useMemo(() => workDate(new Date(), state.profile.endHour), [state.profile.endHour]);
  const evalRes = useMemo(() => evaluateKairos(state, today), [state, today]);

  const showToast = useCallback((msg: string) => setToast(msg), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Load state & vault files from local disk when running in Windows Desktop (.exe)
  useEffect(() => {
    if (!desktop) return;
    let cancelled = false;
    (async () => {
      try {
        const [dir, diskState, diskFiles] = await Promise.all([
          desktop.getDataDir(),
          desktop.loadState(),
          desktop.loadVaultFiles(),
        ]);
        if (cancelled) return;
        setDesktopDataDir(dir);
        if (diskState) setState(mergeWithEmptyState(diskState));
        setVaultFiles(diskFiles);
        setActiveNotePath(diskFiles[0]?.path ?? null);
      } finally {
        if (!cancelled) setDesktopLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [desktop]);

  // Persist Kairos state (disk in Desktop .exe, localStorage in browser)
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.profile.theme);
    if (!desktopLoaded) return;
    if (desktop) {
      desktop.saveState(state).catch(() => {});
    } else {
      saveKairosState(state);
    }
  }, [desktop, desktopLoaded, state]);

  useEffect(() => {
    if (!desktop && !localVaultHandle) saveStoredFiles(vaultFiles);
  }, [desktop, vaultFiles, localVaultHandle]);

  // Desktop PC Reminders Scheduler (checks every 30s)
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      const hhmm = now.toTimeString().slice(0, 5);
      const dayKey = now.toISOString().slice(0, 10);
      const weekday = now.getDay();

      setState((prev) => {
        let changed = false;
        const nextReminders = prev.reminders.map((r) => {
          if (!r.enabled || r.time !== hhmm || r.lastTriggeredDate === dayKey) return r;
          if (r.repeat === 'weekly' && r.weekday !== weekday) return r;
          changed = true;
          if (desktop) {
            desktop.notify('Kairos OS · Напоминание', r.title).catch(() => {});
          } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification('Kairos OS · Напоминание', { body: r.title });
          }
          setToast(`🔔 Напоминание: ${r.title}`);
          return {
            ...r,
            lastTriggeredDate: dayKey,
            enabled: r.repeat === 'once' ? false : r.enabled,
          };
        });
        return changed ? { ...prev, reminders: nextReminders } : prev;
      });
    };

    const id = setInterval(checkReminders, 30000);
    return () => clearInterval(id);
  }, []);

  // Global Quick Jump (Ctrl+K)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickOpen((v) => !v);
        setQuickQuery('');
      } else if (e.key === 'Escape' && quickOpen) {
        setQuickOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [quickOpen]);

  // Shared Vault File actions (disk in Desktop .exe, FileSystem API / localStorage in browser)
  const updateVaultContent = useCallback(
    (path: string, content: string) => {
      setVaultFiles((prev) =>
        prev.map((f) => (f.path === path ? { ...f, content, updatedAt: Date.now() } : f))
      );
      if (desktop) {
        desktop.saveVaultFile(path, content).catch(() => {});
      } else if (localVaultHandle) {
        writeFileToLocalVault(localVaultHandle, path, content).catch(() => {});
      }
    },
    [desktop, localVaultHandle]
  );

  const createNoteFile = useCallback(
    (title?: string) => {
      let base = (title ?? 'Новая заметка').trim().replace(/[\\/:*?"<>|]/g, '') || 'Новая заметка';
      let candidate = `${base}.md`;
      let n = 2;
      while (vaultFiles.some((f) => f.path.toLowerCase() === candidate.toLowerCase())) {
        candidate = `${base} ${n}.md`;
        n++;
      }
      const nf = createVaultFile(candidate, `# ${base}\n\n`);
      setVaultFiles((prev) => [nf, ...prev]);
      setActiveNotePath(nf.path);
      if (desktop) desktop.saveVaultFile(nf.path, nf.content).catch(() => {});
      else if (localVaultHandle) writeFileToLocalVault(localVaultHandle, nf.path, nf.content).catch(() => {});
      showToast(`Создана заметка «${nf.basename}»`);
    },
    [desktop, localVaultHandle, showToast, vaultFiles]
  );

  const createCanvasFile = useCallback(() => {
    const base = 'Новая доска';
    let candidate = `${base}.canvas`;
    let n = 2;
    while (vaultFiles.some((f) => f.path.toLowerCase() === candidate.toLowerCase())) {
      candidate = `${base} ${n}.canvas`;
      n++;
    }
    const initial = JSON.stringify(
      {
        nodes: [
          {
            id: `card-${Date.now()}`,
            type: 'text',
            x: -150,
            y: -80,
            width: 300,
            height: 150,
            color: '6',
            text: '### Новая доска Kairos OS\n\nДвойной клик по фону добавит карточку.',
          },
        ],
        edges: [],
      },
      null,
      2
    );
    const nf = createVaultFile(candidate, initial);
    setVaultFiles((prev) => [nf, ...prev]);
    setActiveNotePath(nf.path);
    if (desktop) desktop.saveVaultFile(nf.path, nf.content).catch(() => {});
    else if (localVaultHandle) writeFileToLocalVault(localVaultHandle, nf.path, nf.content).catch(() => {});
    showToast(`Создана доска «${nf.basename}»`);
  }, [desktop, localVaultHandle, showToast, vaultFiles]);

  const renameVaultFile = useCallback(
    (oldPath: string, newBaseName: string) => {
      const file = vaultFiles.find((f) => f.path === oldPath);
      if (!file) return;
      const clean = newBaseName.trim().replace(/[\\/:*?"<>|]/g, '');
      if (!clean || clean === file.basename) return;
      const ext = file.type === 'canvas' ? '.canvas' : '.md';
      const newPath = file.folder ? `${file.folder}/${clean}${ext}` : `${clean}${ext}`;
      if (vaultFiles.some((f) => f.path.toLowerCase() === newPath.toLowerCase())) return;
      const updated = createVaultFile(newPath, file.content);
      setVaultFiles((prev) => prev.map((f) => (f.path === oldPath ? updated : f)));
      if (activeNotePath === oldPath) setActiveNotePath(newPath);
      if (desktop) {
        desktop.saveVaultFile(newPath, file.content).then(() => desktop.deleteVaultFile(oldPath)).catch(() => {});
      } else if (localVaultHandle) {
        writeFileToLocalVault(localVaultHandle, newPath, file.content)
          .then(() => deleteFileFromLocalVault(localVaultHandle, oldPath))
          .catch(() => {});
      }
    },
    [activeNotePath, desktop, localVaultHandle, vaultFiles]
  );

  const deleteVaultFile = useCallback(
    (path: string) => {
      const file = vaultFiles.find((f) => f.path === path);
      if (!file || !window.confirm(`Удалить «${file.name}»?`)) return;
      setVaultFiles((prev) => prev.filter((f) => f.path !== path));
      if (activeNotePath === path) setActiveNotePath(null);
      if (desktop) desktop.deleteVaultFile(path).catch(() => {});
      else if (localVaultHandle) deleteFileFromLocalVault(localVaultHandle, path).catch(() => {});
    },
    [activeNotePath, desktop, localVaultHandle, vaultFiles]
  );

  const handleOpenLocalFolder = useCallback(async () => {
    if (desktop) {
      const chosen = await desktop.chooseDataDir();
      if (!chosen) return;
      setDesktopDataDir(chosen);
      const [diskState, diskFiles] = await Promise.all([
        desktop.loadState(),
        desktop.loadVaultFiles(),
      ]);
      if (diskState) setState(mergeWithEmptyState(diskState));
      setVaultFiles(diskFiles);
      setActiveNotePath(diskFiles[0]?.path ?? null);
      showToast(`Папка хранилища: ${chosen}`);
      return;
    }
    if (!supportsLocalDirectoryPicker()) {
      showToast('Используйте Chrome / Edge для подключения локальной папки .md');
      return;
    }
    try {
      const res = await pickLocalVault();
      if (!res) return;
      setLocalVaultHandle(res.handle);
      setVaultFiles(res.files);
      setActiveNotePath(res.files[0]?.path ?? null);
      showToast(`Подключена папка «${res.name}» (${res.files.length} файлов)`);
    } catch {
      // cancelled
    }
  }, [desktop, showToast]);

  // Real-time Habit & Task handlers
  const handleMarkHabit = (habitId: string, value: number) => {
    setState((prev) => ({
      ...prev,
      marks: {
        ...prev.marks,
        [today]: { ...(prev.marks[today] ?? {}), [habitId]: value },
      },
    }));
  };

  const handleToggleTask = (goalId: string, projectId: string, taskId: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const nextGoal = {
          ...g,
          projects: g.projects.map((p) =>
            p.id === projectId
              ? { ...p, tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)) }
              : p
          ),
        };
        const prog = computeGoalProgress(nextGoal);
        return {
          ...nextGoal,
          recordG: nextGoal.status === 'active' ? Math.max(nextGoal.recordG, prog) : nextGoal.recordG,
        };
      }),
    }));
  };

  const activeNav = ALL_NAV_ITEMS.find((i) => i.id === section) ?? ALL_NAV_ITEMS[0];
  const filteredNav = ALL_NAV_ITEMS.filter((i) =>
    (i.title + ' ' + i.subtitle).toLowerCase().includes(quickQuery.trim().toLowerCase())
  );

  return (
    <div className={`pg-root pg-shell pg-accent-${state.profile.accent}`}>
      {/* Left Navigation Sidebar */}
      <aside className="pg-nav">
        <div className="pg-brand">
          <div className="pg-brand-left">
            <div className="pg-brand-mark">
              <Zap size={19} />
            </div>
            <div>
              <div className="pg-brand-name">Kairos OS</div>
              <div className="pg-brand-sub">Studio · Ур. {evalRes.charLevel}</div>
            </div>
          </div>
          <button
            className="pg-btn pg-btn-ghost pg-btn-sm"
            style={{ width: 30, padding: 0 }}
            title="Переключить тему"
            onClick={() =>
              setState((s) => ({
                ...s,
                profile: { ...s.profile, theme: s.profile.theme === 'dark' ? 'light' : 'dark' },
              }))
            }
          >
            {state.profile.theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>

        {NAV_GROUPS.map((g) => (
          <div key={g.title} className="pg-nav-group">
            <div className="pg-nav-title">{g.title}</div>
            {g.items.map((item) => (
              <button
                key={item.id}
                className={`pg-nav-item ${section === item.id ? 'is-active' : ''}`}
                onClick={() => setSection(item.id)}
              >
                {item.icon}
                <span>{item.title}</span>
                {item.id === 'people' && <span className="pg-nav-badge">{state.people.length}</span>}
                {item.id === 'health' && (
                  <span className="pg-nav-badge">
                    {state.health.courses.filter((c) => c.active).length}
                  </span>
                )}
              </button>
            ))}
          </div>
        ))}
      </aside>

      {/* Main Content Area */}
      <main className="pg-main">
        <header className="pg-topbar">
          <div className="pg-topbar-left">
            <RankBadge level={evalRes.charLevel} />
            <span className="pg-chip pg-tone-info">
              Ур. {evalRes.charLevel} ({evalRes.totalXp.toLocaleString('ru-RU')} XP)
            </span>
            <span className="pg-hint" style={{ fontSize: 12 }}>
              Горизонт: {state.profile.targetYears} л. · {today}
            </span>
          </div>

          <div className="pg-topbar-right">
            <button className="pg-btn pg-btn-sm" onClick={() => setQuickOpen(true)}>
              <Search size={13} /> Быстрый переход (Ctrl+K)
            </button>
            <button
              className="pg-btn pg-btn-ghost pg-btn-sm"
              title="Напоминания ПК"
              onClick={() => setSection('profile')}
            >
              <Bell size={15} />
              <span>{state.reminders.filter((r) => r.enabled).length}</span>
            </button>
          </div>
        </header>

        <div className="pg-page">
          <header className="pg-page-head">
            <div>
              <div className="pg-page-title">{activeNav.title}</div>
              <p className="pg-page-sub">{activeNav.subtitle}</p>
            </div>
          </header>

          {section === 'hq' && (
            <HqSection
              state={state}
              today={today}
              onMarkHabit={handleMarkHabit}
              onToggleTask={handleToggleTask}
              onNavigate={setSection}
            />
          )}

          {section === 'graph' && (
            <KairosGraphSection
              state={state}
              vaultFiles={vaultFiles}
              onOpenNote={(path) => {
                setActiveNotePath(path);
                setKnowledgeTab('notes');
                setSection('knowledge');
              }}
              onOpenCanvas={(path) => {
                setActiveNotePath(path);
                setKnowledgeTab('canvas');
                setSection('knowledge');
              }}
              onOpenPerson={(pid) => {
                setSelectedPersonId(pid);
                setSection('people');
              }}
              onOpenJournal={() => setSection('journals')}
              onOpenGoals={() => setSection('goals')}
              onOpenResources={() => {
                setKnowledgeTab('resources');
                setSection('knowledge');
              }}
            />
          )}

          {(section === 'map' || section === 'lab') && (
            <PathLabSection
              mode={section}
              state={state}
              today={today}
              onUpdateTargetYears={(targetYears) =>
                setState((s) => ({ ...s, profile: { ...s.profile, targetYears } }))
              }
            />
          )}

          {section === 'habits' && (
            <HabitsSection
              state={state}
              today={today}
              onMarkHabit={handleMarkHabit}
              onAddHabit={(habit) => setState((s) => ({ ...s, habits: [...s.habits, habit] }))}
              onToggleArchiveHabit={(id) =>
                setState((s) => ({
                  ...s,
                  habits: s.habits.map((h) => (h.id === id ? { ...h, archived: !h.archived } : h)),
                }))
              }
            />
          )}

          {section === 'goals' && (
            <GoalsSection
              state={state}
              today={today}
              onUpdateGoals={(goals) => setState((s) => ({ ...s, goals }))}
            />
          )}

          {section === 'body' && (
            <BodySection
              state={state}
              today={today}
              onUpdateBody={(body) => setState((s) => ({ ...s, body }))}
            />
          )}

          {section === 'health' && (
            <HealthSection
              state={state}
              today={today}
              onUpdateHealth={(health) => setState((s) => ({ ...s, health }))}
            />
          )}

          {section === 'training' && (
            <TrainingSection
              state={state}
              today={today}
              onAddSets={(sets) =>
                setState((s) => ({ ...s, trainingSets: [...s.trainingSets, ...sets] }))
              }
              onDeleteSet={(id) =>
                setState((s) => ({ ...s, trainingSets: s.trainingSets.filter((x) => x.id !== id) }))
              }
              onAddExercise={(ex) =>
                setState((s) => ({ ...s, customExercises: [...s.customExercises, ex] }))
              }
            />
          )}

          {section === 'nutrition' && (
            <NutritionSection
              state={state}
              today={today}
              onAddMeal={(entry) => setState((s) => ({ ...s, mealLogs: [...s.mealLogs, entry] }))}
              onDeleteMeal={(id) =>
                setState((s) => ({ ...s, mealLogs: s.mealLogs.filter((x) => x.id !== id) }))
              }
              onAddWater={(entry) =>
                setState((s) => ({ ...s, waterLogs: [...s.waterLogs, entry] }))
              }
              onAddRecipe={(recipe) =>
                setState((s) => ({ ...s, recipes: [...s.recipes, recipe] }))
              }
              onDeleteRecipe={(id) =>
                setState((s) => ({ ...s, recipes: s.recipes.filter((x) => x.id !== id) }))
              }
              onAddCustomFood={(food) =>
                setState((s) => ({ ...s, customFoods: [...s.customFoods, food] }))
              }
            />
          )}

          {section === 'finance' && (
            <FinanceSection
              state={state}
              today={today}
              onAddOperation={(op) =>
                setState((s) => ({ ...s, operations: [...s.operations, op] }))
              }
              onDeleteOperation={(id) =>
                setState((s) => ({ ...s, operations: s.operations.filter((x) => x.id !== id) }))
              }
              onAddAccount={(acc) =>
                setState((s) => ({ ...s, accounts: [...s.accounts, acc] }))
              }
            />
          )}

          {section === 'journals' && (
            <JournalsSection
              state={state}
              today={today}
              onAddJournal={(entry) => {
                setState((s) => ({ ...s, journals: [entry, ...s.journals] }));
                showToast('Рефлексия сохранена');
              }}
              onDeleteJournal={(id) =>
                setState((s) => ({ ...s, journals: s.journals.filter((x) => x.id !== id) }))
              }
              onOpenPerson={(pid) => {
                setSelectedPersonId(pid);
                setSection('people');
              }}
            />
          )}

          {section === 'people' && (
            <PeopleSection
              state={state}
              today={today}
              selectedPersonId={selectedPersonId}
              onSelectPerson={setSelectedPersonId}
              onAddPerson={(person) =>
                setState((s) => ({ ...s, people: [...s.people, person] }))
              }
              onUpdatePerson={(person) =>
                setState((s) => ({
                  ...s,
                  people: s.people.map((x) => (x.id === person.id ? person : x)),
                }))
              }
              onDeletePerson={(id) =>
                setState((s) => ({ ...s, people: s.people.filter((x) => x.id !== id) }))
              }
            />
          )}

          {section === 'knowledge' && (
            <KnowledgeSection
              state={state}
              today={today}
              vaultFiles={vaultFiles}
              activeSubTab={knowledgeTab}
              onChangeSubTab={setKnowledgeTab}
              activeNotePath={activeNotePath}
              onSelectNotePath={setActiveNotePath}
              onUpdateFileContent={updateVaultContent}
              onCreateNote={createNoteFile}
              onCreateCanvas={createCanvasFile}
              onRenameFile={renameVaultFile}
              onDeleteFile={deleteVaultFile}
              onOpenLocalFolder={handleOpenLocalFolder}
              onOpenGraph={() => setSection('graph')}
              onAddResource={(r) =>
                setState((s) => ({ ...s, resources: [r, ...s.resources] }))
              }
              onUpdateResource={(r) =>
                setState((s) => ({
                  ...s,
                  resources: s.resources.map((x) => (x.id === r.id ? r : x)),
                }))
              }
              onDeleteResource={(id) =>
                setState((s) => ({ ...s, resources: s.resources.filter((x) => x.id !== id) }))
              }
              onAddQuote={(q) => setState((s) => ({ ...s, quotes: [q, ...s.quotes] }))}
              onDeleteQuote={(id) =>
                setState((s) => ({ ...s, quotes: s.quotes.filter((x) => x.id !== id) }))
              }
            />
          )}

          {section === 'dictionaries' && (
            <DictionariesSection
              state={state}
              today={today}
              onAddWord={(w) => setState((s) => ({ ...s, words: [...s.words, w] }))}
              onUpdateWord={(w) =>
                setState((s) => ({
                  ...s,
                  words: s.words.map((x) => (x.id === w.id ? w : x)),
                }))
              }
              onDeleteWord={(id) =>
                setState((s) => ({ ...s, words: s.words.filter((x) => x.id !== id) }))
              }
            />
          )}

          {section === 'profile' && (
            <ProfileSection
              state={state}
              today={today}
              dataDir={desktopDataDir}
              onChooseDataDir={handleOpenLocalFolder}
              onUpdateProfile={(patch) =>
                setState((s) => ({ ...s, profile: { ...s.profile, ...patch } }))
              }
              onUpdateReminders={(reminders) => setState((s) => ({ ...s, reminders }))}
              onImportState={(next) => setState(next)}
              onResetDemo={() => {
                setState(createEmptyState());
                setVaultFiles([]);
                setActiveNotePath(null);
                showToast('Все данные очищены');
              }}
              onNotify={showToast}
            />
          )}
        </div>
      </main>

      {/* Quick Navigation Modal (Ctrl+K) */}
      {quickOpen && (
        <div className="pg-modal-overlay" onClick={() => setQuickOpen(false)}>
          <div className="pg-modal" style={{ width: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="pg-modal-head">
              <input
                className="pg-input"
                autoFocus
                placeholder="Перейти к разделу Kairos OS…"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filteredNav[0]) {
                    setSection(filteredNav[0].id);
                    setQuickOpen(false);
                  }
                }}
              />
            </div>
            <div className="pg-modal-body pg-stack" style={{ gap: 6 }}>
              {filteredNav.map((item) => (
                <button
                  key={item.id}
                  className="pg-nav-item"
                  onClick={() => {
                    setSection(item.id);
                    setQuickOpen(false);
                  }}
                >
                  {item.icon}
                  <div>
                    <div style={{ fontWeight: 600 }}>{item.title}</div>
                    <div className="pg-hint" style={{ fontSize: 11.5 }}>{item.subtitle}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {toast && <div className="pg-toast-bar">{toast}</div>}
    </div>
  );
};
