import { FILLER_PRODUCT_IDS, PRODUCT_IDS, type FillerProductId, type ProductId } from "../data/products";
import { isPackableProductId } from "../data/packing";
import type { OrdersState } from "./orders";
import type { LedgerState } from "./ledger";

export const WORLD_SAVE_KEY = "warehouse-company-world-save-v1";
export const WORLD_SAVE_BACKUP_KEY = `${WORLD_SAVE_KEY}_backup`;

// Ustawiane wyłącznie, gdy sam odczyt localStorage/JSON rzuci wyjątek. Dzięki
// temu main.ts może zablokować zapis w tej sesji zamiast nadpisać odzyskiwalny plik.
let worldSaveLoadFailed = false;

export function didWorldSaveLoadFail() {
  return worldSaveLoadFailed;
}

export interface SavedPosition {
  x: number;
  y: number;
  z: number;
}

/** Optional carrier data added in D7a. Missing data means an old free-standing item. */
export interface SavedCargoLocation {
  palletId?: string;
  palletSlot?: number;
  onPalletJack?: boolean;
  forkSlot?: number;
}

export interface SavedFurniture extends SavedPosition {
  productId: ProductId;
  rotationY: number;
  whiteRollPercent?: number;
  blackRollPercent?: number;
  toolSlots?: Array<{ type: "empty" | "tape" | "white" | "black"; percent: number }>;
  // Rolki, które nie mieszczą się na nowym dwupiętrowym stojaku po migracji starego stołu.
  unmountedToolSlots?: Array<{ type: "tape" | "white" | "black"; percent: number }>;
  instanceId?: string;
  onPalletJack?: boolean;
}

export interface SavedPackage extends SavedPosition, SavedCargoLocation {
  productId: ProductId;
  boxSize?: "S" | "M" | "L";
  quantity?: number;
  rotationY?: number;
}

export interface SavedOpenBox extends SavedPosition, SavedCargoLocation {
  boxSize: "S" | "M" | "L";
  productId?: ProductId;
  quantity?: number;
  rotationY?: number;
  packedItems?: string[];
  hasProtection?: boolean;
  fillerType?: FillerProductId;
}
export interface SavedStretchRoll extends SavedPosition { color?: "white" | "black"; type?: "tape" | "white" | "black"; percent?: number; rotationY?: number; }
export interface SavedBoxStack extends SavedPosition, SavedCargoLocation { boxSize: "S" | "M" | "L"; remainingCount: number; rotationY?: number; foldedBundle?: boolean; whiteWrapLayers?: number; blackWrapLayers?: number; wrapType?: "none" | "white" | "black"; }
export interface SavedFillerBag extends SavedPosition, SavedCargoLocation { fillerType: FillerProductId; remainingCount: number; rotationY?: number; }

export interface SavedShippingPackage extends SavedPosition, SavedCargoLocation { boxSize: "S" | "M" | "L"; rotationY?: number; shippingOrderId: number; shippingCourier: "FastBox" | "EcoPost"; hasProtection?: boolean; fillerType?: FillerProductId; wrapType?: "none" | "white" | "black"; wrapLayers?: number; stretchLayers?: number; whiteWrapLayers?: number; blackWrapLayers?: number; safetyPercent?: number; }
export interface SavedSealedPackage extends SavedPosition, SavedCargoLocation { boxSize: "S" | "M" | "L"; rotationY?: number; packedItems: string[]; hasProtection?: boolean; fillerType?: FillerProductId; wrapType?: "none" | "white" | "black"; wrapLayers?: number; stretchLayers?: number; whiteWrapLayers?: number; blackWrapLayers?: number; safetyPercent?: number; }

export interface SavedDeliveryRequest {
  id: number;
  secondsRemaining: number;
  packageCount: number;
  items: Array<{ productId: ProductId; quantity: number }>;
}

export interface SavedDeliveryState {
  deliveryState: "idle" | "waiting" | "departing";
  activeDelivery: SavedDeliveryRequest | null;
  deliveryQueue: SavedDeliveryRequest[];
  deliverySequence: number;
}

export interface WorldSave {
  money?: number;
  totalGameMinutes: number;
  gateOpen: boolean;
  player: SavedPosition & { cameraRotationY: number };
  furniture: SavedFurniture[];
  packages: SavedPackage[];
  openBoxes?: SavedOpenBox[];
  shippingPackages?: SavedShippingPackage[];
  sealedPackages?: SavedSealedPackage[];
  stretchRolls?: SavedStretchRoll[];
  boxStacks?: SavedBoxStack[];
  fillerBags?: SavedFillerBag[];
  orders?: OrdersState;
  ledger?: LedgerState;
  fatigue?: number;
  fatigueModel?: "activity-v1";
  heldLabels?: Array<number | null>;
  doors?: Record<string, boolean>;
  delivery?: SavedDeliveryState;
}

const PRODUCT_ID_SET = new Set<string>(PRODUCT_IDS);
const FILLER_PRODUCT_ID_SET = new Set<string>(FILLER_PRODUCT_IDS);

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isInteger(value: unknown): value is number {
  return isFiniteNumber(value) && Number.isInteger(value);
}

function readPosition(value: unknown): SavedPosition | null {
  if (!value || typeof value !== "object") return null;
  const position = value as Record<string, unknown>;
  if (!isFiniteNumber(position.x) || !isFiniteNumber(position.y) || !isFiniteNumber(position.z)) return null;
  return { x: position.x, y: position.y, z: position.z };
}

function readProductId(value: unknown): ProductId | null {
  return typeof value === "string" && PRODUCT_ID_SET.has(value) ? (value as ProductId) : null;
}

function readCargoLocation(record: Record<string, unknown> | null | undefined): SavedCargoLocation | null {
  if (!record) return {};
  const palletId = record.palletId;
  const palletSlot = record.palletSlot;
  const onPalletJack = record.onPalletJack;
  const forkSlot = record.forkSlot;
  if (palletId !== undefined && (typeof palletId !== "string" || palletId.length < 1 || palletId.length > 120)) return null;
  if (palletSlot !== undefined && (!isInteger(palletSlot) || palletSlot < 0 || palletSlot > 11)) return null;
  if (onPalletJack !== undefined && typeof onPalletJack !== "boolean") return null;
  if (forkSlot !== undefined && (!isInteger(forkSlot) || forkSlot < 0 || forkSlot > 1)) return null;
  if (palletId !== undefined && onPalletJack === true) return null;
  return { ...(typeof palletId === "string" ? { palletId } : {}), ...(isInteger(palletSlot) ? { palletSlot } : {}), ...(onPalletJack === true ? { onPalletJack: true } : {}), ...(isInteger(forkSlot) ? { forkSlot } : {}) };
}

function readFillerType(value: unknown): FillerProductId | null {
  return typeof value === "string" && FILLER_PRODUCT_ID_SET.has(value) ? value as FillerProductId : null;
}

function readStretchLayers(record: Record<string, unknown>) {
  if (record.stretchLayers !== undefined && (!isInteger(record.stretchLayers) || record.stretchLayers < 0 || record.stretchLayers > 3)) return null;
  if (isInteger(record.stretchLayers)) return record.stretchLayers;
  return Math.min(3, Math.max(0, Number(record.wrapLayers ?? 0)));
}

type SavedToolSlot = { type: "empty" | "tape" | "white" | "black"; percent: number };

function readToolSlots(value: unknown): SavedToolSlot[] | undefined {
  if (!Array.isArray(value) || (value.length !== 3 && value.length !== 5)) return undefined;
  if (!value.every((slot) => {
    const savedSlot = slot as Record<string, unknown>;
    return slot && typeof slot === "object" && ["empty", "tape", "white", "black"].includes(savedSlot.type as string) && isFiniteNumber(savedSlot.percent) && savedSlot.percent >= 0 && savedSlot.percent <= 100;
  })) return undefined;

  const slots = value as SavedToolSlot[];
  if (slots.length === 5) return slots.map((slot) => ({ ...slot }));

  // Stary stół miał trzy uniwersalne uchwyty. Nowy: 3 taśmy, potem 2 stretche.
  const migrated = Array.from({ length: 5 }, (): SavedToolSlot => ({ type: "empty", percent: 0 }));
  for (const oldSlot of slots) {
    const targetRange = oldSlot.type === "tape" ? [0, 1, 2] : [3, 4];
    const targetIndex = targetRange.find((index) => migrated[index].type === "empty");
    if (targetIndex !== undefined) migrated[targetIndex] = { ...oldSlot };
  }
  return migrated;
}

function readUnmountedLegacyTools(value: unknown): NonNullable<SavedFurniture["unmountedToolSlots"]> | undefined {
  const oldSlots = readToolSlots(value);
  if (!oldSlots || !Array.isArray(value) || value.length !== 3) return undefined;
  const migratedStretchCount = oldSlots.slice(3).filter((slot) => slot.type !== "empty").length;
  const legacyStretch = (value as SavedToolSlot[]).filter((slot) => slot.type === "white" || slot.type === "black");
  return legacyStretch.slice(migratedStretchCount).map((slot) => ({ type: slot.type as "white" | "black", percent: slot.percent }));
}

function readFurniture(value: unknown): SavedFurniture[] | null {
  if (!Array.isArray(value)) return null;
  const furniture: SavedFurniture[] = [];
  for (const item of value) {
    const position = readPosition(item);
    const record = item as Record<string, unknown> | null;
    const productId = readProductId(record?.productId);
    if (!position || !productId || !isFiniteNumber(record?.rotationY) || (record?.instanceId !== undefined && (typeof record.instanceId !== "string" || record.instanceId.length < 1 || record.instanceId.length > 120)) || (record?.onPalletJack !== undefined && typeof record.onPalletJack !== "boolean")) return null;
    if ((record.whiteRollPercent !== undefined && (!isFiniteNumber(record.whiteRollPercent) || record.whiteRollPercent < 0 || record.whiteRollPercent > 100)) || (record.blackRollPercent !== undefined && (!isFiniteNumber(record.blackRollPercent) || record.blackRollPercent < 0 || record.blackRollPercent > 100))) return null;
    const toolSlots = readToolSlots(record.toolSlots);
    const unmountedToolSlots = readUnmountedLegacyTools(record.toolSlots);
    furniture.push({ ...position, productId, rotationY: record.rotationY, ...(typeof record.instanceId === "string" ? { instanceId: record.instanceId } : {}), ...(record.onPalletJack === true ? { onPalletJack: true } : {}), ...(isFiniteNumber(record.whiteRollPercent) ? { whiteRollPercent: record.whiteRollPercent } : {}), ...(isFiniteNumber(record.blackRollPercent) ? { blackRollPercent: record.blackRollPercent } : {}), ...(toolSlots ? { toolSlots } : {}), ...(unmountedToolSlots?.length ? { unmountedToolSlots } : {}) });
  }
  return furniture;
}

function readPackages(value: unknown): SavedPackage[] | null {
  if (!Array.isArray(value)) return null;
  const packages: SavedPackage[] = [];
  for (const item of value) {
    const position = readPosition(item);
    const record = item as Record<string, unknown> | null;
    const productId = readProductId(record?.productId);
    if (!position || !productId) return null;
    if (record?.rotationY !== undefined && !isFiniteNumber(record.rotationY)) return null;
    if (record?.boxSize !== undefined && record.boxSize !== "S" && record.boxSize !== "M" && record.boxSize !== "L") return null;
    if (record?.quantity !== undefined && (!isInteger(record.quantity) || record.quantity < 1)) return null;
    const cargo = readCargoLocation(record);
    if (!cargo) return null;
    packages.push({ ...position, productId, ...(record?.boxSize ? { boxSize: record.boxSize as "S" | "M" | "L" } : {}), quantity: isInteger(record?.quantity) ? record.quantity : 1, ...(isFiniteNumber(record?.rotationY) ? { rotationY: record.rotationY } : {}), ...cargo });
  }
  return packages;
}

function readOpenBoxes(value: unknown): SavedOpenBox[] | null {
  if (!Array.isArray(value)) return null;
  const openBoxes: SavedOpenBox[] = [];
  for (const item of value) {
    const position = readPosition(item);
    const record = item as Record<string, unknown> | null;
    const boxSize = record?.boxSize;
    const productId = record?.productId === undefined ? undefined : readProductId(record.productId);
    if (!position || (boxSize !== "S" && boxSize !== "M" && boxSize !== "L") || (record?.productId !== undefined && !productId)) return null;
    if (record?.rotationY !== undefined && !isFiniteNumber(record.rotationY)) return null;
    if (record?.quantity !== undefined && (!isInteger(record.quantity) || record.quantity < 0)) return null;
    if (record?.packedItems !== undefined && (!Array.isArray(record.packedItems) || record.packedItems.some((item) => !isPackableProductId(item)))) return null;
    if (record?.hasProtection !== undefined && typeof record.hasProtection !== "boolean") return null;
    const fillerType = record?.fillerType === undefined ? (record?.hasProtection === true ? "filler-bubble" : null) : readFillerType(record.fillerType);
    if (record?.fillerType !== undefined && !fillerType) return null;
    const cargo = readCargoLocation(record);
    if (!cargo) return null;
    openBoxes.push({ ...position, boxSize, ...(productId ? { productId } : {}), quantity: isInteger(record?.quantity) ? record.quantity : productId ? 1 : 0, ...(isFiniteNumber(record?.rotationY) ? { rotationY: record.rotationY } : {}), ...(Array.isArray(record?.packedItems) ? { packedItems: record.packedItems as string[] } : {}), ...(typeof record?.hasProtection === "boolean" ? { hasProtection: record.hasProtection } : {}), ...(fillerType ? { fillerType } : {}), ...cargo });
  }
  return openBoxes;
}

function readShippingPackages(value: unknown): SavedShippingPackage[] | null {
  if (!Array.isArray(value)) return null;
  const packages: SavedShippingPackage[] = [];
  for (const item of value) {
    const position = readPosition(item); const record = item as Record<string, unknown> | null;
    if (!position || !record || (record.boxSize !== "S" && record.boxSize !== "M" && record.boxSize !== "L") || !isInteger(record.shippingOrderId) || (record.shippingCourier !== "FastBox" && record.shippingCourier !== "EcoPost") || (record.rotationY !== undefined && !isFiniteNumber(record.rotationY))) return null;
    if (record.hasProtection !== undefined && typeof record.hasProtection !== "boolean") return null;
    if (record.wrapType !== undefined && record.wrapType !== "none" && record.wrapType !== "white" && record.wrapType !== "black") return null;
    if ([record.wrapLayers, record.whiteWrapLayers, record.blackWrapLayers].some((value) => value !== undefined && (!isInteger(value) || value < 0 || value > 3)) || (record.safetyPercent !== undefined && (!isFiniteNumber(record.safetyPercent) || record.safetyPercent < 0 || record.safetyPercent > 100))) return null;
    const stretchLayers = readStretchLayers(record); const fillerType = record.fillerType === undefined ? (record.hasProtection === true ? "filler-bubble" : null) : readFillerType(record.fillerType);
    if (stretchLayers === null || (record.fillerType !== undefined && !fillerType)) return null;
    const cargo = readCargoLocation(record);
    if (!cargo) return null;
    packages.push({ ...position, boxSize: record.boxSize, shippingOrderId: record.shippingOrderId, shippingCourier: record.shippingCourier, ...(isFiniteNumber(record.rotationY) ? { rotationY: record.rotationY } : {}), ...(typeof record.hasProtection === "boolean" ? { hasProtection: record.hasProtection } : {}), ...(fillerType ? { fillerType } : {}), wrapType: (record.wrapType as "none" | "white" | "black" | undefined) ?? "none", stretchLayers, ...(isInteger(record.wrapLayers) ? { wrapLayers: record.wrapLayers } : {}), ...(isInteger(record.whiteWrapLayers) ? { whiteWrapLayers: record.whiteWrapLayers } : {}), ...(isInteger(record.blackWrapLayers) ? { blackWrapLayers: record.blackWrapLayers } : {}), ...(isFiniteNumber(record.safetyPercent) ? { safetyPercent: record.safetyPercent } : {}), ...cargo });
  }
  return packages;
}

function readSealedPackages(value: unknown): SavedSealedPackage[] | null {
  if (!Array.isArray(value)) return null;
  const packages: SavedSealedPackage[] = [];
  for (const item of value) {
    const position = readPosition(item); const record = item as Record<string, unknown> | null;
    if (!position || !record || (record.boxSize !== "S" && record.boxSize !== "M" && record.boxSize !== "L") || !Array.isArray(record.packedItems) || record.packedItems.some((packedItem) => !isPackableProductId(packedItem)) || record.packedItems.length < 1 || (record.rotationY !== undefined && !isFiniteNumber(record.rotationY))) return null;
    if (record.hasProtection !== undefined && typeof record.hasProtection !== "boolean") return null;
    if (record.wrapType !== undefined && record.wrapType !== "none" && record.wrapType !== "white" && record.wrapType !== "black") return null;
    if ([record.wrapLayers, record.whiteWrapLayers, record.blackWrapLayers].some((value) => value !== undefined && (!isInteger(value) || value < 0 || value > 3)) || (record.safetyPercent !== undefined && (!isFiniteNumber(record.safetyPercent) || record.safetyPercent < 0 || record.safetyPercent > 100))) return null;
    const stretchLayers = readStretchLayers(record); const fillerType = record.fillerType === undefined ? (record.hasProtection === true ? "filler-bubble" : null) : readFillerType(record.fillerType);
    if (stretchLayers === null || (record.fillerType !== undefined && !fillerType)) return null;
    const cargo = readCargoLocation(record);
    if (!cargo) return null;
    packages.push({ ...position, boxSize: record.boxSize, packedItems: record.packedItems as string[], ...(isFiniteNumber(record.rotationY) ? { rotationY: record.rotationY } : {}), ...(typeof record.hasProtection === "boolean" ? { hasProtection: record.hasProtection } : {}), ...(fillerType ? { fillerType } : {}), wrapType: (record.wrapType as "none" | "white" | "black" | undefined) ?? "none", stretchLayers, ...(isInteger(record.wrapLayers) ? { wrapLayers: record.wrapLayers } : {}), ...(isInteger(record.whiteWrapLayers) ? { whiteWrapLayers: record.whiteWrapLayers } : {}), ...(isInteger(record.blackWrapLayers) ? { blackWrapLayers: record.blackWrapLayers } : {}), ...(isFiniteNumber(record.safetyPercent) ? { safetyPercent: record.safetyPercent } : {}), ...cargo });
  }
  return packages;
}

function readStretchRolls(value: unknown): SavedStretchRoll[] | null {
  if (!Array.isArray(value)) return null;
  const rolls: SavedStretchRoll[] = [];
  for (const item of value) {
    const position = readPosition(item); const record = item as Record<string, unknown> | null;
    const type = record?.type ?? record?.color;
    if (!position || !record || (type !== "tape" && type !== "white" && type !== "black") || (record.rotationY !== undefined && !isFiniteNumber(record.rotationY)) || (record.percent !== undefined && (!isFiniteNumber(record.percent) || record.percent < 0 || record.percent > 100))) return null;
    rolls.push({ ...position, type, ...(type !== "tape" ? { color: type } : {}), percent: isFiniteNumber(record.percent) ? record.percent : 100, ...(isFiniteNumber(record.rotationY) ? { rotationY: record.rotationY } : {}) });
  }
  return rolls;
}

function readBoxStacks(value: unknown): SavedBoxStack[] | null {
  if (!Array.isArray(value)) return null;
  const stacks: SavedBoxStack[] = [];
  for (const item of value) {
    const position = readPosition(item); const record = item as Record<string, unknown> | null;
    if (!position || !record || (record.boxSize !== "S" && record.boxSize !== "M" && record.boxSize !== "L") || !isInteger(record.remainingCount) || record.remainingCount < 1 || record.remainingCount > 50 || (record.rotationY !== undefined && !isFiniteNumber(record.rotationY))) return null;
    if (record.foldedBundle !== undefined && typeof record.foldedBundle !== "boolean") return null;
    if ([record.whiteWrapLayers, record.blackWrapLayers].some((layers) => layers !== undefined && (!isInteger(layers) || layers < 0 || layers > 3))) return null;
    if (record.wrapType !== undefined && record.wrapType !== "none" && record.wrapType !== "white" && record.wrapType !== "black") return null;
    if (record.foldedBundle === true) {
      const limit = { S: 4, M: 3, L: 2 }[record.boxSize];
      if (record.remainingCount > limit || Number(record.whiteWrapLayers ?? 0) + Number(record.blackWrapLayers ?? 0) > 3) return null;
    }
    const cargo = readCargoLocation(record);
    if (!cargo) return null;
    stacks.push({ ...position, boxSize: record.boxSize, remainingCount: record.remainingCount, ...(isFiniteNumber(record.rotationY) ? { rotationY: record.rotationY } : {}), ...(record.foldedBundle === true ? { foldedBundle: true, whiteWrapLayers: isInteger(record.whiteWrapLayers) ? record.whiteWrapLayers : 0, blackWrapLayers: isInteger(record.blackWrapLayers) ? record.blackWrapLayers : 0, wrapType: record.wrapType as "none" | "white" | "black" | undefined } : {}), ...cargo });
  }
  return stacks;
}

function readFillerBags(value: unknown): SavedFillerBag[] | null {
  if (!Array.isArray(value)) return null;
  const bags: SavedFillerBag[] = [];
  for (const item of value) {
    const position = readPosition(item); const record = item as Record<string, unknown> | null;
    const fillerType = readFillerType(record?.fillerType);
    if (!position || !record || !fillerType || !isInteger(record.remainingCount) || record.remainingCount < 1 || record.remainingCount > 10 || (record.rotationY !== undefined && !isFiniteNumber(record.rotationY))) return null;
    const cargo = readCargoLocation(record);
    if (!cargo) return null;
    bags.push({ ...position, fillerType, remainingCount: record.remainingCount, ...(isFiniteNumber(record.rotationY) ? { rotationY: record.rotationY } : {}), ...cargo });
  }
  return bags;
}

function readDeliveryRequest(value: unknown): SavedDeliveryRequest | null {
  if (!value || typeof value !== "object") return null;
  const request = value as Record<string, unknown>;
  if (
    !isInteger(request.id) ||
    !isFiniteNumber(request.secondsRemaining) ||
    !isInteger(request.packageCount) ||
    !Array.isArray(request.items)
  ) {
    return null;
  }
  const items: SavedDeliveryRequest["items"] = [];
  for (const item of request.items) {
    if (!item || typeof item !== "object") return null;
    const savedItem = item as Record<string, unknown>;
    const productId = readProductId(savedItem.productId);
    if (!productId || !isInteger(savedItem.quantity) || savedItem.quantity < 1) return null;
    items.push({ productId, quantity: savedItem.quantity });
  }
  return {
    id: request.id,
    secondsRemaining: Math.max(0, request.secondsRemaining),
    packageCount: Math.max(0, request.packageCount),
    items,
  };
}

function readDoors(value: unknown): Record<string, boolean> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const doors: Record<string, boolean> = {};
  for (const [name, opened] of Object.entries(value)) {
    if (typeof opened !== "boolean") return null;
    doors[name] = opened;
  }
  return doors;
}

function readHeldLabels(value: unknown): Array<number | null> | null {
  if (!Array.isArray(value) || value.length !== 3) return null;
  return value.every((label) => label === null || isInteger(label)) ? value as Array<number | null> : null;
}

function readDeliveryState(value: unknown): SavedDeliveryState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as Record<string, unknown>;
  if (
    (state.deliveryState !== "idle" && state.deliveryState !== "waiting" && state.deliveryState !== "departing") ||
    !isInteger(state.deliverySequence) ||
    !Array.isArray(state.deliveryQueue)
  ) {
    return null;
  }
  const activeDelivery = state.activeDelivery === null ? null : readDeliveryRequest(state.activeDelivery);
  const deliveryQueue = state.deliveryQueue.map(readDeliveryRequest);
  if (activeDelivery === null && state.activeDelivery !== null) return null;
  if (deliveryQueue.some((request) => request === null)) return null;
  return {
    deliveryState: state.deliveryState,
    activeDelivery,
    deliveryQueue: deliveryQueue as SavedDeliveryRequest[],
    deliverySequence: Math.max(0, state.deliverySequence),
  };
}

export function loadWorldSave(): WorldSave | null {
  try {
    const rawSave = window.localStorage.getItem(WORLD_SAVE_KEY);
    if (!rawSave) return null;
    const parsed = JSON.parse(rawSave) as Record<string, unknown>;
    const playerPosition = readPosition(parsed.player);
    const player = parsed.player as Record<string, unknown> | null;
    const furniture = readFurniture(parsed.furniture);
    const packages = readPackages(parsed.packages);
    const openBoxes = parsed.openBoxes === undefined ? undefined : readOpenBoxes(parsed.openBoxes);
    const shippingPackages = parsed.shippingPackages === undefined ? undefined : readShippingPackages(parsed.shippingPackages);
    const sealedPackages = parsed.sealedPackages === undefined ? undefined : readSealedPackages(parsed.sealedPackages);
    const stretchRolls = parsed.stretchRolls === undefined ? undefined : readStretchRolls(parsed.stretchRolls);
    const boxStacks = parsed.boxStacks === undefined ? undefined : readBoxStacks(parsed.boxStacks);
    const fillerBags = parsed.fillerBags === undefined ? undefined : readFillerBags(parsed.fillerBags);
    const doors = parsed.doors === undefined ? undefined : readDoors(parsed.doors);
    const delivery = parsed.delivery === undefined ? undefined : readDeliveryState(parsed.delivery);
    const heldLabels = parsed.heldLabels === undefined ? undefined : readHeldLabels(parsed.heldLabels);
    if (
      !isFiniteNumber(parsed.totalGameMinutes) ||
      typeof parsed.gateOpen !== "boolean" ||
      !playerPosition ||
      !isFiniteNumber(player?.cameraRotationY) ||
      !furniture ||
      !packages ||
      (parsed.openBoxes !== undefined && !openBoxes) ||
      (parsed.shippingPackages !== undefined && !shippingPackages) ||
      (parsed.sealedPackages !== undefined && !sealedPackages) ||
      (parsed.stretchRolls !== undefined && !stretchRolls) ||
      (parsed.boxStacks !== undefined && !boxStacks) ||
      (parsed.fillerBags !== undefined && !fillerBags) ||
      (parsed.doors !== undefined && !doors) ||
      (parsed.delivery !== undefined && !delivery)
      || (parsed.heldLabels !== undefined && !heldLabels)
    ) {
      return null;
    }
    return {
      money: isFiniteNumber(parsed.money) ? Math.max(0, Math.floor(parsed.money)) : 2500,
      totalGameMinutes: Math.max(0, Math.floor(parsed.totalGameMinutes)),
      gateOpen: parsed.gateOpen,
      player: { ...playerPosition, cameraRotationY: player.cameraRotationY },
      furniture,
      packages,
      ...(openBoxes ? { openBoxes } : {}),
      ...(shippingPackages ? { shippingPackages } : {}),
      ...(sealedPackages ? { sealedPackages } : {}),
      ...(stretchRolls ? { stretchRolls } : {}),
      ...(boxStacks ? { boxStacks } : {}),
      ...(fillerBags ? { fillerBags } : {}),
      ...(parsed.orders && typeof parsed.orders === "object" ? { orders: parsed.orders as OrdersState } : {}),
      ...(parsed.ledger && typeof parsed.ledger === "object" ? { ledger: parsed.ledger as LedgerState } : {}),
      ...(isFiniteNumber(parsed.fatigue) ? { fatigue: Math.max(0, Math.min(100, parsed.fatigue)) } : {}),
      ...(parsed.fatigueModel === "activity-v1" ? { fatigueModel: parsed.fatigueModel } : {}),
      ...(doors ? { doors } : {}),
      ...(delivery ? { delivery } : {}),
      ...(heldLabels ? { heldLabels } : {}),
    };
  } catch (error) {
    worldSaveLoadFailed = true;
    console.warn("Nie udało się odczytać zapisu magazynu; automatyczny zapis zostanie zablokowany.", error);
    return null;
  }
}

export function saveWorld(state: WorldSave) {
  try {
    const serialized = JSON.stringify(state);
    const previousSave = window.localStorage.getItem(WORLD_SAVE_KEY);
    // Nie zapisuj nowej wersji, jeśli nie udało się wcześniej zabezpieczyć starej.
    if (previousSave !== null) window.localStorage.setItem(WORLD_SAVE_BACKUP_KEY, previousSave);
    window.localStorage.setItem(WORLD_SAVE_KEY, serialized);
  } catch (error) {
    console.warn("Nie udało się zapisać stanu magazynu.", error);
  }
}

export function clearWorldSave() {
  try {
    window.localStorage.removeItem(WORLD_SAVE_KEY);
  } catch (error) {
    console.warn("Nie udało się wyczyścić zapisu magazynu.", error);
  }
}
