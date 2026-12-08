export interface DayBalance {
  day: number;
  openingBalance: number;
  income: number;
  expenses: number;
  closingBalance?: number;
}

export interface LedgerState {
  current: DayBalance;
  completed: DayBalance[];
}

function validDay(value: unknown): value is DayBalance {
  if (!value || typeof value !== "object") return false;
  const day = value as Partial<DayBalance>;
  return Number.isInteger(day.day) && day.day! >= 1
    && [day.openingBalance, day.income, day.expenses].every((amount) => typeof amount === "number" && Number.isFinite(amount) && amount >= 0)
    && (day.closingBalance === undefined || (Number.isFinite(day.closingBalance) && day.closingBalance >= 0));
}

export function createLedger(saved: LedgerState | undefined, day: number, balance: number) {
  const fallback: LedgerState = {
    current: { day, openingBalance: balance, income: 0, expenses: 0 },
    completed: [],
  };
  const state = saved && validDay(saved.current) && Array.isArray(saved.completed) && saved.completed.every(validDay)
    ? { current: { ...saved.current }, completed: saved.completed.slice(-30).map((entry) => ({ ...entry })) }
    : fallback;

  function advanceToDay(nextDay: number, closingBalance: number) {
    let changed = false;
    while (state.current.day < nextDay) {
      state.completed.push({ ...state.current, closingBalance });
      if (state.completed.length > 30) state.completed.shift();
      state.current = { day: state.current.day + 1, openingBalance: closingBalance, income: 0, expenses: 0 };
      changed = true;
    }
    return changed;
  }
  function record(kind: "income" | "expense", amount: number) {
    if (!Number.isFinite(amount) || amount <= 0) return;
    if (kind === "income") state.current.income += amount;
    else state.current.expenses += amount;
  }
  function getState(): LedgerState { return state; }
  function exportState(): LedgerState { return JSON.parse(JSON.stringify(state)) as LedgerState; }
  return { advanceToDay, record, getState, exportState };
}
