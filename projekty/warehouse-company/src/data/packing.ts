import { PRODUCTS, type ProductId } from "./products";

export const PACKABLE_PRODUCT_IDS = ["lamp", "tape-1", "stretch-white-1", "stretch-black-1"] as const;
export type PackableProductId = typeof PACKABLE_PRODUCT_IDS[number];

export function isPackableProductId(value: unknown): value is PackableProductId {
  return typeof value === "string" && PACKABLE_PRODUCT_IDS.some((id) => id === value);
}

export function packingPoints(productId: PackableProductId) {
  return PRODUCTS[productId as ProductId].volume;
}

export function usedPackingPoints(items: readonly string[]) {
  return items.reduce((sum, item) => sum + (isPackableProductId(item) ? packingPoints(item) : 0), 0);
}
