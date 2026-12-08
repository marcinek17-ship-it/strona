import type { HudElements } from "../ui/dom";

export const STARTING_MONEY = 2500;

export function createEconomy(hud: HudElements, initialMoney = STARTING_MONEY, onTransaction?: (kind: "income" | "expense", amount: number) => void) {
  let money = Math.max(0, Math.floor(initialMoney));

  function formatMoney(amount: number) {
    return `$${Math.max(0, Math.floor(amount)).toLocaleString("pl-PL").replace(/\u00a0/g, " ")}`;
  }

  function updateDisplays() {
    const formattedMoney = formatMoney(money);
    hud.hudMoney.textContent = formattedMoney;
    hud.phoneMoney.textContent = formattedMoney;
  }

  function getMoney() {
    return money;
  }

  function setMoney(amount: number) {
    money = Math.max(0, Math.floor(amount));
    updateDisplays();
  }

  function canAfford(amount: number) {
    return money >= Math.max(0, Math.floor(amount));
  }

  function spend(amount: number) {
    const safeAmount = Math.max(0, Math.floor(amount));
    if (!canAfford(safeAmount)) return false;
    setMoney(money - safeAmount);
    onTransaction?.("expense", safeAmount);
    return true;
  }

  function add(amount: number) {
    const safeAmount = Math.max(0, Math.floor(amount));
    setMoney(money + safeAmount);
    onTransaction?.("income", safeAmount);
  }

  updateDisplays();
  return { getMoney, setMoney, canAfford, spend, add, formatMoney };
}
