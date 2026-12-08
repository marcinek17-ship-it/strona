export type Courier = "FastBox" | "EcoPost";
export interface CustomerOrder { id: number; productId: "lamp"; quantity: number; courier: Courier; payout: number; status: "pending" | "packed" | "shipped"; labelPrinted?: boolean; }
export interface OfferState { enabled: boolean; listedQuantity: number; unitPrice: number; nextCustomerMinute?: number; }
export interface ActiveOffer { id: number; productId: "lamp"; quantity: number; unitPrice: number; }
export interface OrdersState { offer: OfferState; offers: ActiveOffer[]; nextOfferId: number; lastMarketMinute?: number; orders: CustomerOrder[]; trackedOrderId: number | null; nextOrderId: number; printedLabelQueue: number[]; }
export const LAMP_MARKET_PRICE = 120;
const DEFAULT_OFFER: OfferState = { enabled: false, listedQuantity: 0, unitPrice: LAMP_MARKET_PRICE };

export function getLampMarketPrice(minute: number) {
  return Math.max(80, Math.round(LAMP_MARKET_PRICE + 10 * Math.sin(minute / 320) + 5 * Math.sin(minute / 73)));
}
export function purchaseChance(unitPrice: number, marketPrice: number, stock: number) {
  if (stock <= 0) return 0;
  return Math.min(0.35, 0.025 * Math.pow(marketPrice / unitPrice, 2.4) * (stock >= 6 ? 1.15 : 1));
}

export function createOrdersSystem() {
  let state: OrdersState = { offer: { ...DEFAULT_OFFER }, offers: [], nextOfferId: 1, orders: [], trackedOrderId: null, nextOrderId: 101, printedLabelQueue: [] };
  function getState() { return state; }
  function reservedQuantity() { return state.orders.filter((order) => order.status !== "shipped").reduce((total, order) => total + order.quantity, 0); }
  function listedQuantity(exceptId?: number) { return state.offers.reduce((total, offer) => total + (offer.id === exceptId ? 0 : offer.quantity), 0); }
  function saveOffer(quantity: number, unitPrice: number, physicalStock: number, editingId?: number) {
    if (!Number.isInteger(quantity) || quantity < 1 || !Number.isInteger(unitPrice) || unitPrice < 1) return null;
    if (quantity + listedQuantity(editingId) + reservedQuantity() > physicalStock) return null;
    if (editingId !== undefined) {
      const existing = state.offers.find((offer) => offer.id === editingId);
      if (!existing) return null;
      existing.quantity = quantity; existing.unitPrice = unitPrice;
      return existing.id;
    }
    const id = state.nextOfferId++;
    state.offers.push({ id, productId: "lamp", quantity, unitPrice });
    return id;
  }
  function removeOffer(id: number) { state.offers = state.offers.filter((offer) => offer.id !== id); }
  function updateMarket(now: number, physicalStock: number) {
    const minute = Math.floor(now);
    if (state.lastMarketMinute === undefined) { state.lastMarketMinute = minute; return []; }
    if (minute <= state.lastMarketMinute) return [];
    const arrived: CustomerOrder[] = [];
    // Każda miniona minuta ma własne losowanie; najwyżej jeden klient na minutę.
    for (let tick = state.lastMarketMinute + 1; tick <= minute; tick++) {
      const free = Math.max(0, physicalStock - reservedQuantity());
      if (free <= 0 || state.offers.length === 0) continue;
      const marketPrice = getLampMarketPrice(tick);
      const candidates = state.offers.map((offer) => ({ offer, chance: purchaseChance(offer.unitPrice, marketPrice, Math.min(free, offer.quantity)) }));
      // Kilka ofert tego samego produktu dzieli ten sam popyt, nie tworzy nowych klientów.
      const combinedChance = Math.max(...candidates.map((candidate) => candidate.chance));
      if (Math.random() >= combinedChance) continue;
      let choice = Math.random() * candidates.reduce((sum, candidate) => sum + candidate.chance, 0);
      const selected = candidates.find((candidate) => (choice -= candidate.chance) <= 0) ?? candidates[candidates.length - 1];
      const offer = selected.offer;
      const quantity = Math.min(free, offer.quantity, 1 + Math.floor(Math.random() * Math.min(3, free, offer.quantity)));
      const order: CustomerOrder = { id: state.nextOrderId++, productId: "lamp", quantity, courier: Math.random() < .5 ? "FastBox" : "EcoPost", payout: quantity * offer.unitPrice, status: "pending" };
      state.orders.push(order); arrived.push(order);
      offer.quantity -= quantity;
      if (offer.quantity <= 0) removeOffer(offer.id);
    }
    state.lastMarketMinute = minute;
    return arrived;
  }
  function trackOrder(id: number | null) { state.trackedOrderId = id !== null && state.orders.some((order) => order.id === id) ? id : null; }
  function getPackableOrder() { return state.orders.find((order) => order.id === state.trackedOrderId && order.status === "pending") ?? null; }
  function queuePrintedLabel(id: number) {
    const order = state.orders.find((item) => item.id === id);
    if (!order || order.status !== "pending" || order.labelPrinted === true) return false;
    state.printedLabelQueue.push(id); order.labelPrinted = true; return true;
  }
  function takePrintedLabel() { return state.printedLabelQueue.shift() ?? null; }
  function isLabelPrinted(id: number) { return state.orders.some((order) => order.id === id && order.labelPrinted === true); }
  function markPacked(id: number) { const order = state.orders.find((item) => item.id === id); if (!order || order.status !== "pending") return false; order.status = "packed"; return true; }
  function markShipped(ids: number[]) {
    const idSet = new Set(ids);
    const shipped = state.orders.filter((order) => idSet.has(order.id) && order.status === "packed");
    for (const order of shipped) order.status = "shipped";
    if (state.trackedOrderId !== null && idSet.has(state.trackedOrderId)) state.trackedOrderId = null;
    return shipped;
  }
  function getStretchBonus(wrapType: "none" | "white" | "black") { return wrapType === "white" ? 8 : wrapType === "black" ? 12 : 0; }
  function exportState(): OrdersState { return JSON.parse(JSON.stringify(state)) as OrdersState; }
  function loadState(saved: Partial<OrdersState> | undefined) {
    if (!saved) return;
    const price = saved.offer?.unitPrice;
    state.offer = { ...DEFAULT_OFFER };
    state.offers = Array.isArray(saved.offers) ? saved.offers.filter((offer): offer is ActiveOffer => Number.isInteger(offer?.id) && offer.id > 0 && offer.productId === "lamp" && Number.isInteger(offer.quantity) && offer.quantity > 0 && Number.isInteger(offer.unitPrice) && offer.unitPrice > 0) : [];
    if (!Array.isArray(saved.offers) && saved.offer?.enabled === true && Number(saved.offer.listedQuantity) > 0) {
      state.offers.push({ id: 1, productId: "lamp", quantity: Math.floor(saved.offer.listedQuantity), unitPrice: typeof price === "number" && Number.isFinite(price) && price > 0 ? Math.floor(price) : LAMP_MARKET_PRICE });
    }
    state.nextOfferId = Math.max(1, Number.isInteger(saved.nextOfferId) ? saved.nextOfferId! : 1, ...state.offers.map((offer) => offer.id + 1));
    state.lastMarketMinute = Number.isFinite(saved.lastMarketMinute) ? Math.floor(saved.lastMarketMinute!) : undefined;
    state.orders = Array.isArray(saved.orders) ? saved.orders.filter((order): order is CustomerOrder => Number.isInteger(order?.id) && order.productId === "lamp" && Number.isInteger(order.quantity) && order.quantity >= 1 && order.quantity <= 8 && (order.courier === "FastBox" || order.courier === "EcoPost") && Number.isFinite(order.payout) && (order.status === "pending" || order.status === "packed" || order.status === "shipped")) : [];
    state.nextOrderId = Math.max(101, Math.floor(saved.nextOrderId ?? 101), ...state.orders.map((order) => order.id + 1));
    state.trackedOrderId = state.orders.some((order) => order.id === saved.trackedOrderId) ? saved.trackedOrderId! : null;
    state.printedLabelQueue = Array.isArray(saved.printedLabelQueue) ? saved.printedLabelQueue.filter((id): id is number => Number.isInteger(id) && state.orders.some((order) => order.id === id && order.status === "pending")) : [];
    for (const id of state.printedLabelQueue) { const order = state.orders.find((item) => item.id === id); if (order) order.labelPrinted = true; }
  }
  return { getState, reservedQuantity, listedQuantity, saveOffer, removeOffer, updateMarket, trackOrder, getPackableOrder, queuePrintedLabel, takePrintedLabel, isLabelPrinted, markPacked, markShipped, getStretchBonus, exportState, loadState };
}
