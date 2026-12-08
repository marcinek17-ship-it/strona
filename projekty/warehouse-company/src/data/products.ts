import { Vector3 } from "@babylonjs/core";
import { assetFolder } from "../assetPaths";

export interface ProductAsset {
  file: string;
  /** Domyślnie folder modeli mebli — można nadpisać przy modelach z innego folderu */
  folder?: string;
  offset?: Vector3;
  scale?: number;
  rotationY?: number;
}

export interface ProductDefinition {
  name: string;
  price: number;
  shop: "wholesale" | "packing" | "equipment";
  boxSize: "S" | "M" | "L";
  volume: number;
  /** Przybliżona masa jednego produktu lub całego zestawu sprzedawanego pod tym wpisem. */
  weightKg: number;
  requiresAssembly?: boolean;
  assets: ProductAsset[];
  /** Zapasowy rozmiar (główny rozmiar i podgląd liczą się automatycznie z modelu .glb) */
  size: Vector3;
  /** Czy przedmiot można położyć na biurku, stole albo regale (np. komputer, lampka) */
  canPlaceOnSurface?: boolean;
  /** Czy na tym meblu można kłaść mniejsze przedmioty (np. biurko, stół, regał) */
  isSurface?: boolean;
  /** Opcjonalna ręczna wysokość blatu; jeśli brak, używana jest rzeczywista wysokość modelu */
  surfaceHeight?: number;
  /** Poziomy półek jako ułamek zmierzonej wysokości modelu */
  shelfHeightRatios?: number[];
  /** Produkty materiałowe przyjeżdżają już jako fizyczny przedmiot. */
  deliveryForm?: "loose-roll" | "box-stack" | "filler-bag";
  /** Premia bezpieczeństwa po włożeniu jednej porcji do kartonu. */
  packingSafetyBonus?: number;
}

export const SHOP_CONFIG = {
  wholesale: { name: "Hurtownia", deliveryFee: 25, freeDeliveryFrom: 300 },
  packing: { name: "Materiały pakowe", deliveryFee: 15, freeDeliveryFrom: 150 },
  equipment: { name: "Wyposażenie", deliveryFee: 40, freeDeliveryFrom: 500 },
} as const;

export type ShopId = keyof typeof SHOP_CONFIG;

/**
 * KATALOG PRODUKTÓW I MEBLI
 * Dodanie nowego wpisu poniżej automatycznie dodaje go do sklepu w telefonie,
 * koszyka, dostaw, rozpakowywania nożem i przestawiania mebli.
 */
export const PRODUCTS = {
  desk: {
    name: "Biurko",
    price: 320,
    shop: "equipment",
    assets: [{ file: "desk" }],
    size: new Vector3(1.8, 0.95, 1),
    isSurface: true,
    boxSize: "L",
    volume: 8,
    weightKg: 22,
    requiresAssembly: true,
  },
  computer: {
    name: "Komputer",
    price: 900,
    shop: "equipment",
    assets: [
      { file: "computerScreen", offset: new Vector3(0, 0, -0.14) },
      { file: "computerKeyboard", offset: new Vector3(0, 0, 0.22) },
      { file: "computerMouse", offset: new Vector3(-0.34, 0, 0.22) },
    ],
    size: new Vector3(0.95, 0.7, 0.6),
    canPlaceOnSurface: true,
    boxSize: "M",
    volume: 3,
    weightKg: 7,
  },
  chair: {
    name: "Krzesło biurowe",
    price: 180,
    shop: "equipment",
    assets: [{ file: "chairDesk" }],
    size: new Vector3(0.85, 1.1, 0.85),
    boxSize: "M",
    volume: 3,
    weightKg: 11,
  },
  "packing-table": {
    name: "Stół do pakowania",
    price: 350,
    shop: "equipment",
    assets: [{ file: "table" }],
    size: new Vector3(2.05, 0.82, 1.1),
    isSurface: true,
    boxSize: "L",
    volume: 8,
    weightKg: 19,
    requiresAssembly: true,
  },
  shelf: {
    name: "Regał na halę",
    price: 250,
    shop: "equipment",
    assets: [{ file: "bookcaseOpen" }],
    size: new Vector3(1, 2.15, 0.65),
    isSurface: true,
    shelfHeightRatios: [0.16, 0.42, 0.68, 0.93],
    boxSize: "L",
    volume: 8,
    weightKg: 17,
    requiresAssembly: true,
  },
  lamp: {
    name: "Lampka stołowa",
    price: 80,
    shop: "wholesale",
    assets: [{ file: "lampRoundTable", scale: 0.55 }],
    size: new Vector3(0.4, 0.78, 0.45),
    canPlaceOnSurface: true,
    boxSize: "S",
    volume: 1,
    weightKg: 1.4,
  },
  printer: {
    name: "Drukarka etykiet",
    price: 150,
    shop: "equipment",
    assets: [],
    size: new Vector3(0.48, 0.28, 0.38),
    canPlaceOnSurface: true,
    boxSize: "S",
    volume: 2,
    weightKg: 2.5,
  },
  "pallet-small": {
    name: "Mała paleta",
    price: 25,
    shop: "equipment",
    assets: [{ file: "pallet-small", folder: assetFolder("pallets") }],
    size: new Vector3(0.9, 0.16, 0.7),
    boxSize: "M",
    volume: 3,
    weightKg: 8,
  },
  "pallet-euro": {
    name: "Europaleta",
    price: 45,
    shop: "equipment",
    assets: [{ file: "pallet-euro", folder: assetFolder("pallets") }],
    size: new Vector3(1.2, 0.16, 0.8),
    boxSize: "L",
    volume: 5,
    weightKg: 15,
  },
  "pallet-jack": {
    name: "Paleciak ręczny",
    price: 280,
    shop: "equipment",
    assets: [],
    size: new Vector3(0.72, 1.15, 1.65),
    boxSize: "L",
    volume: 8,
    weightKg: 42,
  },
  "stretch-white-1": { name: "Biały stretch (1 szt.)", price: 14, shop: "packing", assets: [], size: new Vector3(0.16, 0.22, 0.16), boxSize: "S", volume: 1, weightKg: 0.7, deliveryForm: "loose-roll" },
  "stretch-white-6": { name: "Biały stretch (paczka 6 szt.)", price: 70, shop: "packing", assets: [], size: new Vector3(0.16, 0.22, 0.16), boxSize: "M", volume: 1, weightKg: 4.2 },
  "stretch-black-1": { name: "Czarny stretch (1 szt.)", price: 20, shop: "packing", assets: [], size: new Vector3(0.16, 0.22, 0.16), boxSize: "S", volume: 1, weightKg: 0.7, deliveryForm: "loose-roll" },
  "stretch-black-6": { name: "Czarny stretch (paczka 6 szt.)", price: 100, shop: "packing", assets: [], size: new Vector3(0.16, 0.22, 0.16), boxSize: "M", volume: 1, weightKg: 4.2 },
  "tape-1": { name: "Taśma pakowa (1 szt.)", price: 5, shop: "packing", assets: [], size: new Vector3(0.12, 0.08, 0.12), boxSize: "S", volume: 1, weightKg: 0.2, deliveryForm: "loose-roll" },
  "tape-6": { name: "Taśma pakowa (paczka 6 szt.)", price: 25, shop: "packing", assets: [], size: new Vector3(0.12, 0.08, 0.12), boxSize: "M", volume: 1, weightKg: 1.2 },
  "box-stack-s": { name: "Kartony S (stos 10 szt.)", price: 12, shop: "packing", assets: [], size: new Vector3(0.38, 0.14, 0.31), boxSize: "S", volume: 1, weightKg: 2.5, deliveryForm: "box-stack" },
  "box-stack-m": { name: "Kartony M (stos 10 szt.)", price: 20, shop: "packing", assets: [], size: new Vector3(0.54, 0.17, 0.45), boxSize: "M", volume: 1, weightKg: 4.5, deliveryForm: "box-stack" },
  "box-stack-l": { name: "Kartony L (stos 10 szt.)", price: 30, shop: "packing", assets: [], size: new Vector3(0.72, 0.20, 0.60), boxSize: "L", volume: 1, weightKg: 7, deliveryForm: "box-stack" },
  "filler-thin": { name: "Cienki styropian / papier (10 szt.)", price: 15, shop: "packing", assets: [], size: new Vector3(0.42, 0.34, 0.3), boxSize: "S", volume: 1, weightKg: 0.8, deliveryForm: "filler-bag", packingSafetyBonus: 15 },
  "filler-bubble": { name: "Folia bąbelkowa (10 szt.)", price: 30, shop: "packing", assets: [], size: new Vector3(0.42, 0.34, 0.3), boxSize: "S", volume: 1, weightKg: 1.2, deliveryForm: "filler-bag", packingSafetyBonus: 25 },
  "filler-thick": { name: "Gruby styropian (10 szt.)", price: 50, shop: "packing", assets: [], size: new Vector3(0.42, 0.34, 0.3), boxSize: "S", volume: 1, weightKg: 1.5, deliveryForm: "filler-bag", packingSafetyBonus: 35 },
} satisfies Record<string, ProductDefinition>;

export type ProductId = keyof typeof PRODUCTS;
export type FillerProductId = "filler-thin" | "filler-bubble" | "filler-thick";
export const FILLER_PRODUCT_IDS: readonly FillerProductId[] = ["filler-thin", "filler-bubble", "filler-thick"];

export const BOX_SIZE_CONFIG = {
  S: { scale: 0.5, capacity: 1 },
  M: { scale: 0.72, capacity: 5 },
  L: { scale: 0.96, capacity: 10 },
} as const;

export type BoxSize = keyof typeof BOX_SIZE_CONFIG;

export function splitIntoBoxes(totalVolume: number): Array<{ boxSize: BoxSize; capacity: number; count: number }> {
  const boxes: Array<{ boxSize: BoxSize; capacity: number; count: number }> = [];
  let remaining = Math.max(0, Math.floor(totalVolume));
  while (remaining > 10) {
    boxes.push({ boxSize: "L", capacity: BOX_SIZE_CONFIG.L.capacity, count: 10 });
    remaining -= 10;
  }
  if (remaining === 1) boxes.push({ boxSize: "S", capacity: BOX_SIZE_CONFIG.S.capacity, count: 1 });
  else if (remaining <= 5 && remaining > 0) boxes.push({ boxSize: "M", capacity: BOX_SIZE_CONFIG.M.capacity, count: remaining });
  else if (remaining <= 10 && remaining > 0) boxes.push({ boxSize: "L", capacity: BOX_SIZE_CONFIG.L.capacity, count: remaining });
  return boxes;
}

export const PRODUCT_IDS = Object.keys(PRODUCTS) as ProductId[];

