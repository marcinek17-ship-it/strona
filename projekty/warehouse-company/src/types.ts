import { Mesh, TransformNode, Vector3 } from "@babylonjs/core";
import type { ProductId } from "./data/products";

export type InteractionKind = "gate" | "package" | "courier" | "shippingCourier" | "door" | "furniture" | "computer" | "packingTool" | "boxStack" | "stretchRoll" | "palletJack" | "rest";
export type DeliveryState = "idle" | "waiting" | "departing";

export interface InteractionData {
  kind: InteractionKind;
  label: string;
}

export interface MobileInput {
  x: number;
  y: number;
}

export interface PlayerSettings {
  mouseSensitivity: number;
  fovDegrees: number;
  showInteractionHints: boolean;
}

export interface DeliveryRequest {
  id: number;
  secondsRemaining: number;
  packageCount: number;
  items: Array<{ productId: ProductId; quantity: number }>;
}

export interface FurniturePlacement {
  root: TransformNode;
  collider: Mesh;
  productId: ProductId;
  originalPosition: Vector3;
  originalRotationY: number;
  valid: boolean;
}
