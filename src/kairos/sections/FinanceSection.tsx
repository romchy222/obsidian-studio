import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Plus, Trash2, Wallet } from 'lucide-react';
import type { FinanceAccount, FinanceOperation, KairosState } from '../types';
import { formatRub, uid } from '../engine';
import { BarChart } from '../components/SvgCharts';

interface FinanceProps {
  state: KairosState;
  today: string;
  onAddOperation: (op: FinanceOperation) => void;
  onDeleteOperation: (id: string) => void;
  onAddAccount: (acc: FinanceAccount) => void;
}

export const FinanceSection: React.FC<FinanceProps> = ({
  state,
  today,
  onAddOperation,
  onDeleteOperation,
  onAddAccount,
}) => {
  const [month, setMonth] = useState(today.slice(0, 7)); // YYYY-MM
  const [filterKind, setFilterKind] = useState<'all' | 'e' | 'i' | 't'>('all');
  const [showAccModal, setShowAccModal] = useState(false);
  const [newAcc, setNewAcc] = useState({ name: '', start: 0 });

  const [opForm, setOpForm] = useState({
    date: today,
    kind: 'e' as FinanceOperation['kind'],
    acc: state.accounts[0]?.id ?? '',
    acc2: state.accounts[1]?.id ?? '',
    cat: state.categories.find((c) => c.type === 'e')?.id ?? '',
    amt: 1000,
    note: '',
  });

  // Account balances
  const balances = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of state.accounts) map.set(a.id, a.start);
    for (const op of state.operations) {
      if (op.kind === 'i' || op.kind === 'p') {
        map.set(op.acc, (map.get(op.acc) ?? 0) + op.amt);
      } else if (op.kind === 'e' || op.kind === 'm') {
        map.set(op.acc, (map.get(op.acc) ?? 0) - op.amt);
      } else if (op.kind === 't') {
        map.set(op.acc, (map.get(op.acc) ?? 0) - op.amt);
        if (op.acc2) map.set(op.acc2, (map.get(op.acc2) ?? 0) + op.amt);
      }
    }
    return map;
  }, [state.accounts, state.operations]);

  const totalCapital = useMemo(
    () => Array.from(balances.values()).reduce((s, x) => s + x, 0),
    [balances]
  );

  const monthOps = useMemo(
    () => state.operations.filter((o) => o.date.startsWith(month)),
    [month, state.operations]
  );

  const monthIncome = monthOps.filter((o) => o.kind === 'i').reduce((s, o) => s + o.amt, 0);
  const monthExpense = monthOps.filter((o) => o.kind === 'e').reduce((s, o) => s + o.amt, 0);
  const savingsRate =
    monthIncome > 0 ? Math.round(((monthIncome - monthExpense) / monthIncome) * 100) : 0;

  // Expense structure by category
  const catBars = useMemo(() => {
    const sums = new Map<string, number>();
    for (const o of monthOps) {
      if (o.kind !== 'e') continue;
      const cat = state.categories.find((c) => c.id === o.cat)?.name ?? 'Прочее';
      sums.set(cat, (sums.get(cat) ?? 0) + o.amt);
    }
    return Array.from(sums.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([label, value]) => ({ label, value, color: '#8b5cf6' }));
  }, [monthOps, state.categories]);

  const submitOp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!opForm.acc || opForm.amt <= 0) return;
    if (opForm.kind === 't' && opForm.acc === opForm.acc2) {
      alert('Счёт-получатель должен отличаться от счёта-источника.');
      return;
    }
    onAddOperation({
      id: uid('op'),
      date: opForm.date,
      kind: opForm.kind,
      acc: opForm.acc,
      acc2: opForm.kind === 't' ? opForm.acc2 : undefined,
      cat: opForm.kind === 'e' || opForm.kind === 'i' ? opForm.cat : undefined,
      amt: Number(opForm.amt),
      note: opForm.note.trim(),
    });
    setOpForm((f) => ({ ...f, amt: 0, note: '' }));
  };

  const visibleOps = useMemo(
    () =>
      [...monthOps]
        .filter((o) => filterKind === 'all' || o.kind === filterKind)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [filterKind, monthOps]
  );

  const activeCats = state.categories.filter(
    (c) => !c.archived && (opForm.kind === 'i' ? c.type === 'i' : c.type === 'e')
  );

  return (
    <div className="pg-stack">
      <div className="pg-card">
        <div className="pg-between">
          <div className="pg-row">
            <span className="pg-field-label">Месяц:</span>
            <input
              type="month"
              className="pg-input"
              style={{ width: 160, height: 32 }}
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </div>
          <button className="pg-btn pg-btn-sm" onClick={() => setShowAccModal(true)}>
            <Plus size={14} /> Новый счёт
          </button>
        </div>
      </div>

      {/* 4 Stats */}
      <div className="pg-grid">
        <div className="pg-col-3">
          <div className="pg-stat pg-tone-info">
            <div className="pg-stat-label"><Wallet size={14} /> Капитал</div>
            <div className="pg-stat-value">{formatRub(totalCapital)}</div>
            <div className="pg-stat-hint">по {state.accounts.filter((a) => !a.archived).length} счетам</div>
          </div>
        </div>
        <div className="pg-col-3">
          <div className="pg-stat pg-tone-ok">
            <div className="pg-stat-label">Доходы ({month})</div>
            <div className="pg-stat-value">{formatRub(monthIncome)}</div>
            <div className="pg-stat-hint">без переводов</div>
          </div>
        </div>
        <div className="pg-col-3">
          <div className="pg-stat pg-tone-bad">
            <div className="pg-stat-label">Расходы ({month})</div>
            <div className="pg-stat-value">{formatRub(monthExpense)}</div>
            <div className="pg-stat-hint">операций: {monthOps.filter((o) => o.kind === 'e').length}</div>
          </div>
        </div>
        <div className="pg-col-3">
          <div className={`pg-stat ${savingsRate >= 20 ? 'pg-tone-ok' : 'pg-tone-warn'}`}>
            <div className="pg-stat-label">Норма сбережений</div>
            <div className="pg-stat-value">{savingsRate}%</div>
            <div className="pg-stat-hint">(доход − расход) / доход</div>
          </div>
        </div>
      </div>

      {/* Accounts + Add Operation */}
      <div className="pg-grid">
        <div className="pg-col-5">
          <form className="pg-card pg-stack" onSubmit={submitOp}>
            <div className="pg-card-name">Добавить операцию</div>
            <div className="pg-seg">
              {([['e', 'Расход'], ['i', 'Доход'], ['t', 'Перевод']] as const).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  className={`pg-seg-btn ${opForm.kind === k ? 'is-active' : ''}`}
                  onClick={() => {
                    const firstCat = state.categories.find((c) => c.type === (k === 'i' ? 'i' : 'e'))?.id ?? '';
                    setOpForm({ ...opForm, kind: k, cat: firstCat });
                  }}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="pg-form-grid">
              <div className="pg-field">
                <label className="pg-field-label">Дата</label>
                <input type="date" className="pg-input" value={opForm.date} onChange={(e) => setOpForm({ ...opForm, date: e.target.value })} />
              </div>
              <div className="pg-field">
                <label className="pg-field-label">Сумма (₽)</label>
                <input type="number" step="0.01" min={0.01} required className="pg-input" value={opForm.amt || ''} onChange={(e) => setOpForm({ ...opForm, amt: Number(e.target.value) })} />
              </div>
              <div className="pg-field">
                <label className="pg-field-label">{opForm.kind === 't' ? 'Со счёта' : 'Счёт'}</label>
                <select className="pg-select" value={opForm.acc} onChange={(e) => setOpForm({ ...opForm, acc: e.target.value })}>
                  {state.accounts.filter((a) => !a.archived).map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              {opForm.kind === 't' ? (
                <div className="pg-field">
                  <label className="pg-field-label">На счёт</label>
                  <select className="pg-select" value={opForm.acc2} onChange={(e) => setOpForm({ ...opForm, acc2: e.target.value })}>
                    {state.accounts.filter((a) => !a.archived).map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="pg-field">
                  <label className="pg-field-label">Категория</label>
                  <select className="pg-select" value={opForm.cat} onChange={(e) => setOpForm({ ...opForm, cat: e.target.value })}>
                    {activeCats.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <input className="pg-input pg-span-2" placeholder="Примечание (необяз.)" value={opForm.note} onChange={(e) => setOpForm({ ...opForm, note: e.target.value })} />
            </div>
            <button type="submit" className="pg-btn pg-btn-primary">Записать операцию</button>
          </form>
        </div>

        <div className="pg-col-7">
          <div className="pg-stack">
            <div className="pg-card">
              <div className="pg-card-head"><div className="pg-card-name">Счета</div></div>
              <div className="pg-grid">
                {state.accounts.filter((a) => !a.archived).map((a) => (
                  <div key={a.id} className="pg-col-4">
                    <div className="pg-list-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
                      <span className="pg-hint">{a.name}</span>
                      <strong style={{ fontSize: 16 }}>{formatRub(balances.get(a.id) ?? 0)}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pg-card">
              <div className="pg-card-head"><div className="pg-card-name">Структура расходов ({month})</div></div>
              <BarChart items={catBars} height={175} unit=" ₽" />
            </div>
          </div>
        </div>
      </div>

      {/* History */}
      <div className="pg-card">
        <div className="pg-card-head">
          <div className="pg-card-name">История операций ({visibleOps.length})</div>
          <div className="pg-seg">
            {([['all', 'Все'], ['e', 'Расходы'], ['i', 'Доходы'], ['t', 'Переводы']] as const).map(([k, lbl]) => (
              <button key={k} className={`pg-seg-btn ${filterKind === k ? 'is-active' : ''}`} onClick={() => setFilterKind(k)}>
                {lbl}
              </button>
            ))}
          </div>
        </div>
        <table className="pg-table">
          <thead>
            <tr><th>Дата</th><th>Вид</th><th>Счёт</th><th>Категория / Комментарий</th><th>Сумма</th><th /></tr>
          </thead>
          <tbody>
            {visibleOps.map((o) => {
              const accName = state.accounts.find((a) => a.id === o.acc)?.name ?? o.acc;
              const acc2Name = o.acc2 ? state.accounts.find((a) => a.id === o.acc2)?.name : '';
              const catName = state.categories.find((c) => c.id === o.cat)?.name ?? '';
              return (
                <tr key={o.id}>
                  <td>{o.date}</td>
                  <td>
                    {o.kind === 'i' ? <span className="pg-chip pg-tone-ok">Доход</span> :
                     o.kind === 'e' ? <span className="pg-chip pg-tone-bad">Расход</span> :
                     <span className="pg-chip pg-tone-info"><ArrowLeftRight size={11} /> Перевод</span>}
                  </td>
                  <td>{accName}{acc2Name ? ` → ${acc2Name}` : ''}</td>
                  <td><strong>{catName}</strong> {o.note && <span className="pg-muted">· {o.note}</span>}</td>
                  <td style={{ fontWeight: 600, color: o.kind === 'i' ? 'var(--pg-ok)' : o.kind === 'e' ? 'var(--pg-bad)' : 'var(--pg-info)' }}>
                    {o.kind === 'e' ? '−' : o.kind === 'i' ? '+' : ''}{formatRub(o.amt)}
                  </td>
                  <td>
                    <button className="pg-btn pg-btn-ghost pg-btn-sm" onClick={() => onDeleteOperation(o.id)}>
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showAccModal && (
        <div className="pg-modal-overlay" onClick={() => setShowAccModal(false)}>
          <form
            className="pg-modal"
            style={{ width: 420 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (!newAcc.name.trim()) return;
              onAddAccount({ id: uid('acc'), name: newAcc.name.trim(), start: Number(newAcc.start) || 0, opened: today, archived: false });
              setNewAcc({ name: '', start: 0 });
              setShowAccModal(false);
            }}
          >
            <div className="pg-modal-head"><div className="pg-modal-title">Новый счёт</div></div>
            <div className="pg-modal-body pg-stack">
              <div className="pg-field">
                <label className="pg-field-label">Название</label>
                <input className="pg-input" autoFocus required placeholder="Напр. Брокерский счёт" value={newAcc.name} onChange={(e) => setNewAcc({ ...newAcc, name: e.target.value })} />
              </div>
              <div className="pg-field">
                <label className="pg-field-label">Стартовый остаток (₽)</label>
                <input type="number" className="pg-input" value={newAcc.start} onChange={(e) => setNewAcc({ ...newAcc, start: Number(e.target.value) })} />
              </div>
            </div>
            <div className="pg-modal-foot">
              <button type="button" className="pg-btn" onClick={() => setShowAccModal(false)}>Отмена</button>
              <button type="submit" className="pg-btn pg-btn-primary">Создать</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
