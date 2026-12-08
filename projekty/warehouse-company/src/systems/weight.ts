import { PRODUCTS, type BoxSize, type ProductId } from "../data/products";

const CARTON_KG: Record<BoxSize, number> = { S: 0.25, M: 0.45, L: 0.7 };

function productWeight(id: unknown) {
  return typeof id === "string" && id in PRODUCTS ? PRODUCTS[id as ProductId].weightKg : 0;
}

function count(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : fallback;
}

export function getCargoWeightKg(
  metadata: Record<string, unknown>,
  shippingOrder?: { productId: ProductId; quantity: number },
) {
  const boxSize = metadata.boxSize;
  const cartonKg = boxSize === "S" || boxSize === "M" || boxSize === "L" ? CARTON_KG[boxSize] : 0;
  if (metadata.boxStack === true) return cartonKg * count(metadata.remainingCount, 1);
  if (metadata.fillerPortion === true) return productWeight(metadata.fillerType) / 10;
  if (metadata.fillerBag === true) return 0.1 + productWeight(metadata.fillerType) * count(metadata.remainingCount, 10) / 10;
  if (metadata.rollType === "tape") return 0.2 * count(metadata.percent, 100) / 100;
  if (metadata.rollType === "white" || metadata.rollType === "black") return 0.7 * count(metadata.percent, 100) / 100;

  const packedKg = Array.isArray(metadata.packedItems)
    ? metadata.packedItems.reduce<number>((sum, id: unknown) => sum + productWeight(id), 0) : 0;
  const orderKg = shippingOrder ? productWeight(shippingOrder.productId) * count(shippingOrder.quantity) : 0;
  const looseKg = metadata.sealedPackage === true || metadata.shippingOrderId !== undefined
    ? 0 : productWeight(metadata.productId) * count(metadata.quantity, 1);
  const fillerKg = metadata.fillerType ? productWeight(metadata.fillerType) / 10 : 0;
  const wrapLayers = count(metadata.whiteWrapLayers) + count(metadata.blackWrapLayers);
  const wrapKg = 0.08 * (wrapLayers || count(metadata.wrapLayers));
  return cartonKg + packedKg + orderKg + looseKg + fillerKg + wrapKg;
}
