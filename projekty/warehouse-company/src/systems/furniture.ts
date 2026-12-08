import {
  AbstractMesh,
  AssetContainer,
  Color3,
  Mesh,
  MeshBuilder,
  PhysicsBody,
  PhysicsMotionType,
  Ray,
  Scene,
  SceneLoader,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  UniversalCamera,
  Vector3,
} from "@babylonjs/core";
import { BOX_SIZE_CONFIG, PRODUCTS, type BoxSize, type FillerProductId, type ProductDefinition, type ProductId } from "../data/products";
import { usedPackingPoints } from "../data/packing";
import { assetFolder } from "../assetPaths";
import { FLOOR_MESH_NAMES, type PlacementMaterials, type WorldMaterials } from "../scene/world";
import { createAnimatedCompoundPhysics, createCompoundDynamicPhysics, type PhysicsBoxPart } from "./physics";
import type { SavedBoxStack, SavedFillerBag, SavedFurniture, SavedOpenBox, SavedPackage, SavedSealedPackage, SavedShippingPackage, SavedStretchRoll } from "./save";
import type { FurniturePlacement, InteractionData } from "../types";
import type { HudElements } from "../ui/dom";

const INTERIOR_FLOOR_NAMES = new Set(["floor-collider", "office-floor"]);
const ROTATION_STEP = Math.PI / 4; // 45 stopni (2 kliknięcia = 90°)
const PALLET_PRODUCT_IDS = new Set<ProductId>(["pallet-small", "pallet-euro"]);
const FOLDED_BUNDLE_LIMIT: Record<BoxSize, number> = { S: 4, M: 3, L: 2 };
const PALLET_VISUAL_SCALE: Record<"pallet-small" | "pallet-euro", number> = {
  "pallet-small": 1.0,
  "pallet-euro": 0.85,
};
const PALLET_PHYSICS_MATERIAL = { friction: 0.7, restitution: 0 };
const PALLET_SAFE_FLOOR_Y = 0.125;

function getPalletPhysicsParts(width: number, height: number, depth: number): PhysicsBoxPart[] {
  // Widły mają zewnętrzną krawędź na X = ±0.295 m (środek ±0.24 m, szerokość 0.11 m).
  // Zostawiamy wyraźny luz w obu kanałach, żeby również mała paleta wchodziła bez klinowania.
  const deckHeight = Math.min(0.06, Math.max(0.045, height * 0.28));
  const runnerHeight = Math.min(0.065, height - deckHeight - 0.075);
  const outerRunnerWidth = Math.min(0.12, Math.max(0.07, width * 0.11));
  const centerRunnerWidth = Math.min(0.1, Math.max(0.065, width * 0.09));
  const outerRunnerX = Math.max((width - outerRunnerWidth) / 2, 0.34 + outerRunnerWidth / 2);
  return [
    // Full deck, held above three longitudinal runners. The two open channels are fork tunnels.
    { center: new Vector3(0, height - deckHeight / 2, 0), size: new Vector3(width, deckHeight, depth) },
    { center: new Vector3(-outerRunnerX, runnerHeight / 2, 0), size: new Vector3(outerRunnerWidth, runnerHeight, depth) },
    { center: new Vector3(0, runnerHeight / 2, 0), size: new Vector3(centerRunnerWidth, runnerHeight, depth) },
    { center: new Vector3(outerRunnerX, runnerHeight / 2, 0), size: new Vector3(outerRunnerWidth, runnerHeight, depth) },
  ];
}

function getPalletJackForkPhysicsParts(): PhysicsBoxPart[] {
  return [
    { center: new Vector3(-0.24, 0.0275, 0.55), size: new Vector3(0.11, 0.055, 1.45) },
    { center: new Vector3(0.24, 0.0275, 0.55), size: new Vector3(0.11, 0.055, 1.45) },
    { center: new Vector3(-0.24, 0.03, 1.31), size: new Vector3(0.08, 0.06, 0.06) },
    { center: new Vector3(0.24, 0.03, 1.31), size: new Vector3(0.08, 0.06, 0.06) },
    { center: new Vector3(-0.24, 0.03, -0.22), size: new Vector3(0.08, 0.06, 0.08) },
    { center: new Vector3(0.24, 0.03, -0.22), size: new Vector3(0.08, 0.06, 0.08) },
  ];
}

function getPalletJackBodyPhysicsParts(visualOffset: Vector3): PhysicsBoxPart[] {
  return [
    { center: visualOffset.add(new Vector3(0, 0.08, -0.31)), size: new Vector3(0.55, 0.16, 0.34) },
  ];
}

function createInstanceId(productId: ProductId) {
  return `${productId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export interface PackagePreviewState {
  rotationY: number;
}

function refreshHierarchyBounds(root: TransformNode) {
  root.computeWorldMatrix(true);
  for (const node of root.getChildTransformNodes(false)) {
    node.computeWorldMatrix(true);
  }
  for (const mesh of root.getChildMeshes(false)) {
    mesh.computeWorldMatrix(true);
  }
  return root.getHierarchyBoundingVectors(true);
}

function setFurnitureVisualVisibility(root: TransformNode, collider: Mesh, visibility: number) {
  for (const mesh of root.getChildMeshes(false)) {
    if (mesh === collider) continue;
    mesh.visibility = visibility;
  }
}

export function createFurnitureSystem(
  scene: Scene,
  materials: WorldMaterials,
  placementMaterials: PlacementMaterials,
  shadows: ShadowGenerator,
  player: Mesh,
  camera: UniversalCamera,
  hud: HudElements,
  onPlacementStarted?: (productId: ProductId) => void,
) {
  let packageAssetPromise: Promise<AssetContainer> | null = null;
  let openBoxAssetPromise: Promise<AssetContainer> | null = null;
  const furnitureAssetPromises = new Map<string, Promise<AssetContainer>>();
  const placeableColliders: Mesh[] = [];
  const activePackages = new Set<Mesh>();
  const activeOpenBoxes = new Set<Mesh>();
  const activeFurniture = new Set<TransformNode>();
  const activeStretchRolls = new Set<Mesh>();
  const activeBoxStacks = new Set<Mesh>();
  const activeFillerBags = new Set<Mesh>();
  let placement: FurniturePlacement | null = null;
  let placementRequiresAssembly = false;
  let assemblySourceBox: Mesh | null = null;
  let packageRotationY = 0;
  let packageGhost: Mesh | null = null;
  let packageGhostSource: Mesh | null = null;
  let packageGhostSupport: Vector3 | null = null;
  let resolvedDropRotationY = 0;

  function isPalletCollider(collider: Mesh | null | undefined) {
    return Boolean(collider && PALLET_PRODUCT_IDS.has(collider.metadata?.productId as ProductId));
  }

  function getPalletCapacity(collider: Mesh) {
    return collider.metadata?.productId === "pallet-euro" ? 6 : 4;
  }

  function getCargoSaveData(item: { metadata?: Record<string, unknown>; palletId?: string; palletSlot?: number; onPalletJack?: boolean; forkSlot?: number }) {
    const data = item.metadata ?? item;
    const palletId = data.palletId as string | undefined;
    const palletSlot = data.palletSlot as number | undefined;
    const onPalletJack = data.onPalletJack === true;
    const forkSlot = data.forkSlot as number | undefined;
    return {
      ...(palletId ? { palletId } : {}),
      ...(Number.isInteger(palletSlot) ? { palletSlot } : {}),
      ...(onPalletJack ? { onPalletJack: true } : {}),
      ...(Number.isInteger(forkSlot) ? { forkSlot } : {}),
    };
  }

  function clearCargoLocation(item: Mesh) {
    delete item.metadata.palletId;
    delete item.metadata.palletSlot;
    delete item.metadata.onPalletJack;
    delete item.metadata.forkSlot;
  }

  function attachCargoToPallet(item: Mesh, palletCollider: Mesh, slot: number) {
    const palletRoot = palletCollider.metadata?.furnitureRoot as TransformNode | undefined;
    const palletId = palletRoot?.metadata?.instanceId as string | undefined;
    if (!palletRoot || !palletId) return false;
    const perLayer = getPalletCapacity(palletCollider);
    const layer = Math.floor(slot / perLayer);
    const column = slot % perLayer;
    const columns = perLayer === 6 ? 3 : 2;
    const row = Math.floor(column / columns);
    const palletBounds = palletCollider.getBoundingInfo().boundingBox;
    const palletWidth = palletBounds.extendSize.x * 2 * palletCollider.scaling.x;
    const palletDepth = palletBounds.extendSize.z * 2 * palletCollider.scaling.z;
    const x = (column % columns - (columns - 1) / 2) * (palletWidth / (columns + 0.5));
    const z = (row - 0.5) * (palletDepth / 2.6);
    const palletTopY = palletCollider.position.y + palletBounds.maximum.y * palletCollider.scaling.y;
    item.computeWorldMatrix(true);
    const itemHalfHeight = item.getBoundingInfo().boundingBox.extendSizeWorld.y;
    item.parent = palletRoot;
    item.position.set(x, palletTopY + itemHalfHeight + layer * (itemHalfHeight * 2 + 0.02), z);
    item.rotation = Vector3.Zero();
    item.checkCollisions = false;
    item.isPickable = true;
    item.metadata.palletId = palletId;
    item.metadata.palletSlot = slot;
    delete item.metadata.onPalletJack;
    delete item.metadata.forkSlot;
    return true;
  }

  function isPalletLoaded(collider: Mesh) {
    const palletRoot = collider.metadata?.furnitureRoot as TransformNode | undefined;
    return Boolean(palletRoot && [...palletRoot.getChildMeshes(false)].some((item) => item.metadata?.palletId === palletRoot.metadata?.instanceId));
  }

  function getPalletColliders() {
    return placeableColliders.filter((collider) => !collider.isDisposed() && isPalletCollider(collider));
  }

  function isPalletOverturned(collider: Mesh) {
    if (!isPalletCollider(collider)) return false;
    const root = collider.metadata?.furnitureRoot as TransformNode | undefined;
    if (!root) return false;
    root.computeWorldMatrix(true);
    const up = Vector3.TransformNormal(Vector3.Up(), root.getWorldMatrix()).normalize();
    return Vector3.Dot(up, Vector3.Up()) < Math.cos((35 * Math.PI) / 180);
  }

  function uprightPallet(collider: Mesh) {
    if (!isPalletOverturned(collider)) return false;
    const root = collider.metadata?.furnitureRoot as TransformNode | undefined;
    if (!root) return false;
    const yaw = root.absoluteRotationQuaternion?.toEulerAngles().y ?? root.rotation.y;
    root.rotationQuaternion = null;
    root.rotation.set(0, yaw, 0);
    root.position.y = PALLET_SAFE_FLOOR_Y;
    root.computeWorldMatrix(true);
    const body = root.metadata?.physicsBody as PhysicsBody | undefined;
    body?.setLinearVelocity(Vector3.Zero());
    body?.setAngularVelocity(Vector3.Zero());
    return true;
  }

  function setPalletPlacementPhysics(root: TransformNode, isBeingPlaced: boolean) {
    const body = root.metadata?.physicsBody as PhysicsBody | undefined;
    if (!body) return;

    // While the player uses the existing placement preview, the pallet must not
    // be pulled back by its dynamic body. It becomes kinematic only for that
    // short edit, then immediately returns to normal Havok gravity.
    body.setLinearVelocity(Vector3.Zero());
    body.setAngularVelocity(Vector3.Zero());
    body.setMotionType(isBeingPlaced ? PhysicsMotionType.ANIMATED : PhysicsMotionType.DYNAMIC);
    body.disablePreStep = false;
  }

  function getPalletJackForkLift(collider: Mesh) {
    const root = collider.metadata?.furnitureRoot as TransformNode | undefined;
    return root?.metadata?.forkLift as TransformNode | undefined;
  }

  function tryPlaceOnForks(item: Mesh, jackCollider: Mesh) {
    if (item.metadata?.boxStack === true || item.metadata?.fillerBag === true || item.metadata?.fillerPortion === true || item.metadata?.stretchRoll === true) return "blocked" as const;
    const forks = getPalletJackForkLift(jackCollider);
    if (!forks) return "blocked" as const;
    const current = forks.getChildMeshes(false).filter((child) => child.metadata?.onPalletJack === true);
    const isLarge = item.metadata?.boxSize === "L";
    if (current.length >= 2 || (isLarge && current.length > 0) || current.some((child) => child.metadata?.boxSize === "L")) return "full" as const;
    const slot = current.length;
    item.parent = forks;
    item.position.set(slot === 0 ? -0.15 : 0.15, 0.2, 0.38);
    item.rotation = Vector3.Zero();
    item.checkCollisions = false;
    item.isPickable = true;
    clearCargoLocation(item);
    item.metadata.onPalletJack = true;
    item.metadata.forkSlot = slot;
    return "loaded" as const;
  }

  function restorePalletCargo() {
    const palletById = new Map<string, Mesh>();
    for (const collider of getPalletColliders()) {
      const id = (collider.metadata?.furnitureRoot as TransformNode | undefined)?.metadata?.instanceId as string | undefined;
      if (id) palletById.set(id, collider);
    }
    for (const item of [...activePackages, ...activeOpenBoxes, ...activeBoxStacks, ...activeFillerBags]) {
      const pallet = palletById.get(item.metadata?.palletId as string);
      const slot = item.metadata?.palletSlot;
      if (pallet && Number.isInteger(slot)) {
        attachCargoToPallet(item, pallet, slot as number);
      } else if (pallet) {
        const palletRoot = pallet.metadata?.furnitureRoot as TransformNode | undefined;
        if (!palletRoot) continue;
        item.setParent(palletRoot);
        item.checkCollisions = false;
        item.isPickable = true;
      }
    }
    const jack = placeableColliders.find((collider) => collider.metadata?.productId === "pallet-jack");
    const forks = jack ? getPalletJackForkLift(jack) : undefined;
    if (forks) {
      for (const item of [...activePackages, ...activeOpenBoxes]) {
        if (item.metadata?.onPalletJack !== true) continue;
        const slot = Number(item.metadata?.forkSlot ?? 0);
        item.parent = forks;
        item.position.set(slot === 0 ? -0.15 : 0.15, 0.2, 0.38);
        item.rotation = Vector3.Zero();
        item.checkCollisions = false;
        item.isPickable = true;
      }
    }
  }

  function tryPlaceOnPallet(item: Mesh, palletCollider: Mesh) {
    if (!isPalletCollider(palletCollider) || item.metadata?.fillerPortion === true || item.metadata?.stretchRoll === true) return "unsupported" as const;
    const palletRoot = palletCollider.metadata?.furnitureRoot as TransformNode | undefined;
    const palletId = palletRoot?.metadata?.instanceId;
    if (!palletRoot || !palletId) return "unsupported" as const;
    const occupied = new Set<number>();
    for (const child of palletRoot.getChildMeshes(false)) {
      if (child.metadata?.palletId === palletId && Number.isInteger(child.metadata?.palletSlot)) occupied.add(child.metadata.palletSlot as number);
    }
    const capacity = getPalletCapacity(palletCollider) * 2;
    const slot = Array.from({ length: capacity }, (_, index) => index).find((index) => !occupied.has(index));
    if (slot === undefined) return "full" as const;
    return attachCargoToPallet(item, palletCollider, slot) ? "loaded" as const : "unsupported" as const;
  }

  async function decoratePackageWithKenney(parcel: Mesh, band: Mesh, boxScale: number) {
    try {
      packageAssetPromise ??= SceneLoader.LoadAssetContainerAsync(
        assetFolder("kenney-car-kit"),
        "box.glb",
        scene,
      );
      const container = await packageAssetPromise;
      const instance = container.instantiateModelsToScene((nodeName) => `${parcel.name}-${nodeName}`, false);
      const visualRoot = new TransformNode(`${parcel.name}-kenney-box`, scene);
      visualRoot.parent = parcel;
      visualRoot.position.y = -0.26;
      visualRoot.scaling = new Vector3(1.049 * boxScale, 0.727 * boxScale, 0.867 * boxScale);
      for (const root of instance.rootNodes) {
        root.parent = visualRoot;
        for (const mesh of [root, ...root.getChildMeshes()]) {
          if (!(mesh instanceof Mesh)) continue;
          mesh.isPickable = false;
          mesh.receiveShadows = true;
          shadows.addShadowCaster(mesh);
        }
      }
      parcel.visibility = 0.001;
      band.setEnabled(false);
    } catch (error) {
      console.warn(`Nie udało się wczytać modelu paczki ${parcel.name}.`, error);
    }
  }

  function createPackage(name: string, position: Vector3, productId: ProductId, boxSize: BoxSize = PRODUCTS[productId].boxSize, quantity = 1) {
    const definition: ProductDefinition = PRODUCTS[productId];
    if (definition.deliveryForm === "loose-roll") return createConsumableRoll(name, position, productId.startsWith("tape") ? "tape" : productId.includes("black") ? "black" : "white");
    if (definition.deliveryForm === "box-stack") return createBoxStack(name, position, boxSize, quantity);
    if (definition.deliveryForm === "filler-bag") return createFillerBag(name, position, productId as FillerProductId);
    const boxScale = BOX_SIZE_CONFIG[boxSize].scale;
    const parcel = MeshBuilder.CreateBox(name, { width: 0.75 * boxScale, height: 0.52 * boxScale, depth: 0.62 * boxScale }, scene);
    parcel.position.copyFrom(position);
    parcel.material = materials.crate;
    parcel.checkCollisions = true;
    parcel.receiveShadows = true;
    parcel.metadata = {
      productId,
      boxSize,
      quantity,
      interaction: { kind: "package", label: `Podnieś: ${PRODUCTS[productId].name}` } satisfies InteractionData,
    };
    shadows.addShadowCaster(parcel);
    activePackages.add(parcel);
    parcel.onDisposeObservable.add(() => activePackages.delete(parcel));

    const band = MeshBuilder.CreateBox(`${name}-band`, { width: 0.12, height: 0.535, depth: 0.635 }, scene);
    band.parent = parcel;
    band.material = materials.dark;
    band.isPickable = false;

    void decoratePackageWithKenney(parcel, band, boxScale);
    return parcel;
  }

  type PackingTool = "tape" | "white" | "black";
  type PackingToolSlot = { type: "empty" | PackingTool; percent: number };
  type PackingHolder = "tape" | "stretch";
  const TAPE_SLOT_COUNT = 3;
  const STRETCH_SLOT_COUNT = 2;
  const BOX_STACK_MAX_COUNT = 50;
  const FILLER_BAG_MAX_COUNT = 10;

  function createConsumableRoll(name: string, position: Vector3, type: PackingTool, percent = 100) {
    const isTape = type === "tape";
    const roll = MeshBuilder.CreateCylinder(name, { height: isTape ? 0.08 : 0.48, diameter: isTape ? 0.14 : 0.12, tessellation: 24 }, scene);
    roll.position.copyFrom(position);
    const film = new StandardMaterial(`${name}-film`, scene);
    film.diffuseColor = type === "tape" ? new Color3(0.68, 0.47, 0.2) : type === "white" ? new Color3(0.92, 0.94, 0.93) : new Color3(0.025, 0.03, 0.035);
    film.specularColor = new Color3(0.5, 0.5, 0.5);
    roll.material = film;
    roll.checkCollisions = true;
    roll.receiveShadows = true;
    roll.metadata = { stretchRoll: true, rollType: type, color: type, percent, interaction: { kind: "stretchRoll", label: "" } satisfies InteractionData };
    const core = MeshBuilder.CreateCylinder(`${name}-core`, { height: isTape ? 0.1 : 0.54, diameter: 0.05, tessellation: 16 }, scene);
    core.parent = roll;
    const coreMaterial = new StandardMaterial(`${name}-core-material`, scene);
    coreMaterial.diffuseColor = new Color3(0.38, 0.21, 0.1);
    core.material = coreMaterial;
    core.isPickable = false;
    shadows.addShadowCaster(roll);
    activeStretchRolls.add(roll);
    roll.onDisposeObservable.add(() => activeStretchRolls.delete(roll));
    return roll;
  }

  function createBoxStack(name: string, position: Vector3, boxSize: BoxSize, remainingCount = 10) {
    const size = PRODUCTS[`box-stack-${boxSize.toLowerCase()}` as ProductId].size;
    const stack = MeshBuilder.CreateBox(name, { width: size.x, height: size.y, depth: size.z }, scene);
    stack.position.copyFrom(position);
    const cardboard = new StandardMaterial(`${name}-cardboard`, scene);
    cardboard.diffuseColor = new Color3(0.55, 0.32, 0.14);
    stack.material = cardboard;
    stack.checkCollisions = true;
    stack.receiveShadows = true;
    const layers: Mesh[] = [];
    for (let layer = 0; layer < 25; layer++) {
      const seam = MeshBuilder.CreateBox(`${name}-layer-${layer}`, { width: size.x * 1.01, height: 0.008, depth: size.z * 1.01 }, scene);
      seam.parent = stack; seam.position.y = -size.y / 2 + (layer + 1) * size.y / 26; seam.material = materials.dark; seam.isPickable = false; layers.push(seam);
    }
    for (const x of [-size.x * 0.28, size.x * 0.28]) {
      const strap = MeshBuilder.CreateBox(`${name}-strap-${x}`, { width: 0.025, height: size.y * 1.05, depth: size.z * 1.04 }, scene);
      strap.parent = stack; strap.position.x = x; strap.material = materials.dark; strap.isPickable = false;
    }
    const normalizedCount = Math.max(1, Math.min(BOX_STACK_MAX_COUNT, remainingCount));
    stack.metadata = { boxStack: true, boxSize, remainingCount: normalizedCount, layers, interaction: { kind: "boxStack", label: "" } satisfies InteractionData };
    updateBoxStackAppearance(stack);
    shadows.addShadowCaster(stack);
    activeBoxStacks.add(stack);
    stack.onDisposeObservable.add(() => activeBoxStacks.delete(stack));
    return stack;
  }

  function updateBoxStackAppearance(stack: Mesh) {
    const remaining = Math.max(0, Math.min(BOX_STACK_MAX_COUNT, Number(stack.metadata?.remainingCount ?? 0)));
    stack.scaling.y = 0.2 + remaining * 0.08;
    const visibleLayers = Math.max(1, Math.ceil(remaining / 2));
    for (const [index, layer] of ((stack.metadata?.layers as Mesh[] | undefined) ?? []).entries()) layer.setEnabled(index < visibleLayers);
  }

  function createFillerBag(name: string, position: Vector3, fillerType: FillerProductId, remainingCount = FILLER_BAG_MAX_COUNT) {
    const bag = MeshBuilder.CreateBox(name, { width: 0.42, height: 0.34, depth: 0.3 }, scene);
    bag.position.copyFrom(position);
    const material = new StandardMaterial(`${name}-material`, scene);
    material.diffuseColor = fillerType === "filler-thin" ? new Color3(0.76, 0.62, 0.36) : fillerType === "filler-bubble" ? new Color3(0.24, 0.65, 0.86) : new Color3(0.92, 0.92, 0.86);
    material.specularColor = fillerType === "filler-bubble" ? new Color3(0.75, 0.9, 1) : Color3.Black();
    bag.material = material;
    bag.checkCollisions = true;
    bag.receiveShadows = true;
    const markerMaterial = new StandardMaterial(`${name}-marker-material`, scene);
    markerMaterial.diffuseColor = fillerType === "filler-thick" ? new Color3(0.5, 0.5, 0.48) : new Color3(0.12, 0.16, 0.2);
    if (fillerType === "filler-bubble") {
      for (const x of [-0.12, 0, 0.12]) for (const z of [-0.08, 0.08]) {
        const bubble = MeshBuilder.CreateSphere(`${name}-bubble-${x}-${z}`, { diameter: 0.07, segments: 8 }, scene);
        bubble.parent = bag; bubble.position.set(x, 0.18, z); bubble.material = markerMaterial; bubble.isPickable = false;
      }
    } else {
      const stripe = MeshBuilder.CreateBox(`${name}-marker`, { width: 0.34, height: 0.035, depth: fillerType === "filler-thin" ? 0.08 : 0.18 }, scene);
      stripe.parent = bag; stripe.position.y = 0.19; stripe.material = markerMaterial; stripe.isPickable = false;
    }
    bag.metadata = { fillerBag: true, fillerType, remainingCount: Math.max(1, Math.min(FILLER_BAG_MAX_COUNT, remainingCount)), interaction: { kind: "package", label: "" } satisfies InteractionData };
    shadows.addShadowCaster(bag);
    activeFillerBags.add(bag);
    bag.onDisposeObservable.add(() => activeFillerBags.delete(bag));
    return bag;
  }

  function getFillerBagLabel(bag: Mesh) {
    const fillerType = bag.metadata?.fillerType as FillerProductId;
    return `[E] WEŹ WYPEŁNIACZ: ${PRODUCTS[fillerType].name.toUpperCase()} (pozostało: ${bag.metadata?.remainingCount ?? 0})`;
  }

  function takeFillerPortion(bag: Mesh) {
    const fillerType = bag.metadata?.fillerType as FillerProductId | undefined;
    const remaining = Number(bag.metadata?.remainingCount ?? 0);
    if (!activeFillerBags.has(bag) || !fillerType || remaining < 1) return null;
    bag.metadata.remainingCount = remaining - 1;
    const portion = MeshBuilder.CreateBox(`filler-portion-${fillerType}-${Date.now()}`, { width: 0.18, height: 0.12, depth: 0.13 }, scene);
    const material = new StandardMaterial(`${portion.name}-material`, scene);
    material.diffuseColor = fillerType === "filler-thin" ? new Color3(0.76, 0.62, 0.36) : fillerType === "filler-bubble" ? new Color3(0.24, 0.65, 0.86) : new Color3(0.92, 0.92, 0.86);
    portion.material = material;
    portion.metadata = { fillerPortion: true, fillerType, interaction: { kind: "package", label: "" } satisfies InteractionData };
    if (remaining <= 1) bag.dispose(false, false);
    return portion;
  }

  function returnFillerPortion(portion: Mesh, bag: Mesh) {
    const fillerType = portion.metadata?.fillerType as FillerProductId | undefined;
    if (portion.metadata?.fillerPortion !== true || !activeFillerBags.has(bag) || bag.metadata?.fillerType !== fillerType) return false;
    const remaining = Number(bag.metadata?.remainingCount ?? 0);
    if (remaining >= FILLER_BAG_MAX_COUNT) return false;
    bag.metadata.remainingCount = remaining + 1;
    portion.dispose(false, false);
    return true;
  }

  function refreshOpenBoxFillerVisual(box: Mesh) {
    for (const child of [...box.getChildTransformNodes(false)]) if (child.name.endsWith("-filler-visual")) child.dispose(false);
    const fillerType = box.metadata?.fillerType as FillerProductId | undefined;
    if (!fillerType) return;
    const visual = new TransformNode(`${box.name}-filler-visual`, scene);
    visual.parent = box;
    const material = new StandardMaterial(`${visual.name}-material`, scene);
    material.diffuseColor = fillerType === "filler-thin" ? new Color3(0.78, 0.66, 0.43) : fillerType === "filler-bubble" ? new Color3(0.38, 0.75, 0.92) : new Color3(0.93, 0.93, 0.88);
    if (fillerType === "filler-bubble") {
      for (const x of [-0.18, 0, 0.18]) for (const z of [-0.13, 0.13]) {
        const bubble = MeshBuilder.CreateSphere(`${visual.name}-${x}-${z}`, { diameter: 0.095, segments: 8 }, scene);
        bubble.parent = visual; bubble.position.set(x, -0.04, z); bubble.material = material; bubble.isPickable = false;
      }
    } else {
      const fill = MeshBuilder.CreateBox(`${visual.name}-fill`, { width: fillerType === "filler-thin" ? 0.48 : 0.54, height: fillerType === "filler-thin" ? 0.06 : 0.13, depth: 0.4 }, scene);
      fill.parent = visual; fill.position.y = -0.05; fill.material = material; fill.isPickable = false;
    }
  }

  function addFillerToBox(portion: Mesh, box: Mesh) {
    const fillerType = portion.metadata?.fillerType as FillerProductId | undefined;
    const packedItems = (box.metadata?.packedItems as string[] | undefined) ?? [];
    if (portion.metadata?.fillerPortion !== true || !fillerType || box.metadata?.openBox !== true || packedItems.length < 1 || box.metadata?.fillerType) return false;
    box.metadata.fillerType = fillerType;
    box.metadata.hasProtection = true;
    refreshOpenBoxFillerVisual(box);
    box.metadata.interaction.label = getOpenBoxLabel(box.metadata.boxSize as BoxSize, box.metadata.productId as ProductId | undefined, Number(box.metadata.quantity ?? 0), packedItems);
    portion.dispose(false, false);
    return true;
  }

  type WrapType = "none" | "white" | "black";

  function updatePackageSafety(parcel: Mesh) {
    const whiteLayers = Math.min(3, Math.max(0, Number(parcel.metadata.whiteWrapLayers ?? 0)));
    const blackLayers = Math.min(3 - whiteLayers, Math.max(0, Number(parcel.metadata.blackWrapLayers ?? 0)));
    const stretchLayers = whiteLayers + blackLayers;
    const fillerType = parcel.metadata.fillerType as FillerProductId | undefined;
    const fillerBonus = fillerType ? PRODUCTS[fillerType].packingSafetyBonus ?? 0 : parcel.metadata.hasProtection === true ? 25 : 0;
    parcel.metadata.whiteWrapLayers = whiteLayers;
    parcel.metadata.blackWrapLayers = blackLayers;
    parcel.metadata.stretchLayers = stretchLayers;
    parcel.metadata.wrapLayers = stretchLayers;
    parcel.metadata.safetyPercent = Math.min(100, (parcel.metadata.foldedBundle === true ? 70 : 40) + (parcel.metadata.foldedBundle === true ? 0 : fillerBonus) + whiteLayers * 10 + blackLayers * 15);
  }

  function packageWrapText(parcel: Mesh) {
    const whiteLayers = Number(parcel.metadata.whiteWrapLayers ?? 0);
    const blackLayers = Number(parcel.metadata.blackWrapLayers ?? 0);
    return [whiteLayers > 0 ? `BIAŁY STRETCH ×${whiteLayers}` : "", blackLayers > 0 ? `CZARNY STRETCH ×${blackLayers}` : ""].filter(Boolean).join(" • ");
  }

  function shippingPackageLabel(orderId: number, courier: string, parcel?: Mesh) {
    const wrapText = parcel ? packageWrapText(parcel) : "";
    const safety = parcel ? Number(parcel.metadata.safetyPercent ?? 40) : 40;
    return `PACZKA #${orderId} • ${courier}${wrapText ? ` • ${wrapText}` : ""} • BEZPIECZEŃSTWO: ${safety}%`;
  }

  function setPackageWrap(parcel: Mesh, wrapType: WrapType) {
    for (const child of [...parcel.getChildMeshes(false)]) {
      if (child.name.includes("stretch-wrap") || child.name.includes("stretch-label")) child.dispose(false, false);
    }
    parcel.metadata.wrapType = wrapType;
    if (wrapType === "none") return;

    const wrapMaterial = new StandardMaterial(`${parcel.name}-stretch-material`, scene);
    wrapMaterial.diffuseColor = wrapType === "white" ? new Color3(0.92, 0.94, 0.93) : new Color3(0.035, 0.045, 0.05);
    wrapMaterial.specularColor = new Color3(0.65, 0.65, 0.65);
    wrapMaterial.alpha = wrapType === "white" ? 0.96 : 1;
    const localExtents = parcel.getBoundingInfo().boundingBox.extendSize;
    const wrap = MeshBuilder.CreateBox(`${parcel.name}-stretch-wrap`, {
      width: localExtents.x * 2 + 0.004,
      height: localExtents.y * 2 + 0.004,
      depth: localExtents.z * 2 + 0.004,
    }, scene);
    wrap.parent = parcel;
    wrap.material = wrapMaterial;
    wrap.isPickable = false;
  }

  function addShippingLabel(parcel: Mesh) {
    const labelMaterial = new StandardMaterial(`${parcel.name}-shipping-label-material`, scene);
    labelMaterial.diffuseColor = new Color3(0.96, 0.96, 0.9);
    const label = MeshBuilder.CreateBox(`${parcel.name}-shipping-label`, { width: 0.22, height: 0.008, depth: 0.14 }, scene);
    label.parent = parcel;
    label.position.y = 0.269;
    label.material = labelMaterial;
    label.isPickable = false;
  }

  function createShippingPackage(name: string, position: Vector3, boxSize: "S" | "M" | "L", orderId: number, courier: string, hasProtection = false, wrapType: WrapType = "none", whiteWrapLayers = 0, blackWrapLayers = 0) {
    const parcel = createPackage(name, position, "lamp");
    const boxScale = BOX_SIZE_CONFIG[boxSize].scale / BOX_SIZE_CONFIG.S.scale;
    parcel.scaling.setAll(boxScale);
    parcel.metadata = { shippingOrderId: orderId, shippingCourier: courier, boxSize, hasProtection, wrapType, whiteWrapLayers, blackWrapLayers, interaction: { kind: "package", label: "" } satisfies InteractionData };
    updatePackageSafety(parcel);
    parcel.metadata.interaction.label = shippingPackageLabel(orderId, courier, parcel);
    setPackageWrap(parcel, wrapType);
    addShippingLabel(parcel);
    return parcel;
  }

  function getOpenBoxLabel(boxSize: "S" | "M" | "L", productId?: ProductId, quantity = 0, packedItems: string[] = []) {
    if (packedItems.length > 0) return `KARTON ${boxSize} • ${usedPackingPoints(packedItems)}/${BOX_SIZE_CONFIG[boxSize].capacity} PKT • ${packedItems.length} SZT.`;
    if (!productId) return `Podnieś: pusty karton (${boxSize})`;
    if (quantity > 0) return `Wyjmij: ${PRODUCTS[productId].name} (pozostało: ${quantity})`;
    return (PRODUCTS[productId] as ProductDefinition).requiresAssembly
      ? `Wyjmij do złożenia: ${PRODUCTS[productId].name}`
      : `Wyjmij: ${PRODUCTS[productId].name}`;
  }

  function createPackingStation(root: TransformNode, table: Mesh, width: number, height: number, depth: number) {
    table.metadata.toolSlots ??= Array.from({ length: TAPE_SLOT_COUNT + STRETCH_SLOT_COUNT }, (): PackingToolSlot => ({ type: "empty", percent: 0 }));
    const metal = new StandardMaterial(`${root.name}-station-metal`, scene);
    metal.diffuseColor = new Color3(0.16, 0.19, 0.22);
    const createHook = (slotIndex: number, holder: PackingHolder, position: Vector3, width: number) => {
      const hook = MeshBuilder.CreateBox(`${root.name}-${holder}-hook-${slotIndex}`, { width, height: 0.04, depth: 0.05 }, scene);
      hook.parent = root; hook.position.copyFrom(position); hook.material = metal;
      hook.metadata = { packingToolSlot: slotIndex, packingHolder: holder, packingTable: table, interaction: { kind: "packingTool", label: "" } satisfies InteractionData };
    };

    // Lewy przedni uchwyt: trzy rolki taśmy obok siebie.
    const tapeX = -width / 2 + 0.15;
    const tapeZ = -depth / 2 + 0.17;
    const tapePost = MeshBuilder.CreateBox(`${root.name}-tape-post`, { width: 0.04, height: 0.3, depth: 0.04 }, scene);
    tapePost.parent = root; tapePost.position.set(tapeX, height + 0.15, tapeZ); tapePost.material = metal; tapePost.isPickable = false;
    for (let index = 0; index < TAPE_SLOT_COUNT; index += 1) {
      createHook(index, "tape", new Vector3(tapeX, height + 0.29, tapeZ + (index - 1) * 0.13), 0.18);
    }

    // Prawy tył: dwa ramiona i dwie wyraźnie rozdzielone poprzeczki dla stretchu.
    const rackCenterX = width / 2 - 0.24;
    const rackZ = depth / 2 - 0.12;
    for (const side of [-1, 1]) {
      const arm = MeshBuilder.CreateBox(`${root.name}-stretch-rack-arm-${side}`, { width: 0.04, height: 0.62, depth: 0.05 }, scene);
      arm.parent = root; arm.position.set(rackCenterX + side * 0.19, height + 0.31, rackZ); arm.material = metal; arm.isPickable = false;
    }
    for (let level = 0; level < STRETCH_SLOT_COUNT; level += 1) {
      createHook(TAPE_SLOT_COUNT + level, "stretch", new Vector3(rackCenterX, height + 0.19 + level * 0.28, rackZ), 0.42);
    }
  }

  function getToolSlot(toolMesh: Mesh) {
    const table = toolMesh.metadata?.packingTable as Mesh | undefined;
    const index = Number(toolMesh.metadata?.packingToolSlot);
    const holder = toolMesh.metadata?.packingHolder as PackingHolder | undefined;
    const slots = table?.metadata?.toolSlots as PackingToolSlot[] | undefined;
    return table && holder && Number.isInteger(index) && slots?.[index] ? { table, index, holder, slots, slot: slots[index] } : null;
  }

  function refreshMountedTool(toolMesh: Mesh) {
    for (const child of [...toolMesh.getChildMeshes(false)]) if (child.name.includes("mounted-roll")) child.dispose(false, false);
    const slot = getToolSlot(toolMesh);
    if (!slot || slot.slot.type === "empty") return;
    const isTape = slot.slot.type === "tape";
    const mounted = MeshBuilder.CreateCylinder(`${toolMesh.name}-mounted-roll`, { height: isTape ? 0.08 : 0.48, diameter: isTape ? 0.14 : 0.12, tessellation: 20 }, scene);
    mounted.parent = toolMesh;
    mounted.rotation.z = Math.PI / 2;
    const material = new StandardMaterial(`${mounted.name}-material`, scene);
    material.diffuseColor = slot.slot.type === "tape" ? new Color3(0.68, 0.47, 0.2) : slot.slot.type === "white" ? new Color3(0.92, 0.94, 0.93) : new Color3(0.025, 0.03, 0.035);
    mounted.material = material;
    mounted.isPickable = false;
  }

  function refreshPackingTableTools(table: Mesh) {
    const root = table.metadata?.furnitureRoot as TransformNode | undefined;
    for (const mesh of root?.getChildMeshes(false) ?? []) if (mesh instanceof Mesh && mesh.metadata?.packingToolSlot !== undefined) refreshMountedTool(mesh);
  }

  function getPackingToolLabel(toolMesh: Mesh) {
    const slot = getToolSlot(toolMesh);
    if (!slot) return "";
    if (slot.slot.type === "empty") return slot.holder === "stretch" ? "PUSTY STOJAK — ZAŁÓŻ STRETCH" : "PUSTY UCHWYT TAŚMY — ZAŁÓŻ ROLKĘ";
    const name = slot.slot.type === "tape" ? "TAŚMA" : `${slot.slot.type === "white" ? "BIAŁY" : "CZARNY"} STRETCH`;
    return slot.slot.percent <= 0 ? "PUSTY UCHWYT" : `[E] ${name} (${slot.slot.percent}%) • [PPM] ZDEJMIJ`;
  }

  function usePackingTool(toolMesh: Mesh) {
    const slotData = getToolSlot(toolMesh);
    if (!slotData) return { result: "none" as const };
    const { table } = slotData;
    if (slotData.holder === "tape") {
      const box = [...activeOpenBoxes].find((item) => !item.isDisposed() && (item.metadata.packedItems as string[] | undefined)?.length && isPackageOnSpecificTable(item, table));
      if (!box) return { result: "none" as const };
      const cost = ({ S: 5, M: 10, L: 15 } as const)[box.metadata.boxSize as BoxSize];
      const tapeIndex = slotData.slots.findIndex((candidate, index) => index < TAPE_SLOT_COUNT && candidate.type === "tape" && candidate.percent >= cost);
      if (tapeIndex < 0) return { result: "none" as const };
      const slot = slotData.slots[tapeIndex] as { type: "tape"; percent: number };
      const used = useRollOnTarget(slot, box);
      if (used && slot.percent <= 0) { slotData.slots[tapeIndex] = { type: "empty", percent: 0 }; refreshPackingTableTools(table); }
      return used ? { result: "sealed" as const } : { result: "none" as const };
    }
    if (slotData.slot.type === "empty") return { result: "none" as const };
    const slot = slotData.slot as { type: "white" | "black"; percent: number };
    const parcel = [...activePackages].find((item) => !item.isDisposed() && item.metadata.sealedPackage === true && isPackageOnSpecificTable(item, table));
    if (!parcel) return { result: "none" as const };
    if (Number(parcel.metadata.stretchLayers ?? parcel.metadata.wrapLayers ?? 0) >= 3) return { result: "limit" as const };
    const used = useRollOnTarget(slot, parcel);
    if (used && slot.percent <= 0) { slotData.slots[slotData.index] = { type: "empty", percent: 0 }; refreshMountedTool(toolMesh); }
    return used ? { result: "wrapped" as const } : { result: "empty" as const };
  }

  function installPackingRoll(toolMesh: Mesh, type: PackingTool, percent: number) {
    const slot = getToolSlot(toolMesh);
    if (!slot || slot.slot.type !== "empty") return "unavailable" as const;
    if (slot.holder === "stretch" && type === "tape") return "stretch-only" as const;
    if (slot.holder === "tape" && type !== "tape") return "tape-only" as const;
    slot.slots[slot.index] = { type, percent };
    refreshMountedTool(toolMesh);
    return "installed" as const;
  }

  function removePackingRoll(toolMesh: Mesh) {
    const slot = getToolSlot(toolMesh);
    if (!slot || slot.slot.type === "empty") return null;
    const roll = createConsumableRoll(`removed-tool-${Date.now()}`, toolMesh.getAbsolutePosition(), slot.slot.type, slot.slot.percent);
    slot.slots[slot.index] = { type: "empty", percent: 0 };
    refreshMountedTool(toolMesh);
    return roll;
  }

  function useRollOnTarget(roll: { type: PackingTool; percent: number }, target: Mesh) {
    const boxSize = target.metadata?.boxSize as BoxSize;
    const cost = ({ S: 5, M: 10, L: 15 } as const)[boxSize];
    if (roll.percent < cost) return false;
    if (roll.type === "tape") {
      if (target.metadata?.openBox !== true || !((target.metadata.packedItems as string[] | undefined)?.length) || !sealCarton(target, false)) return false;
    } else {
      if ((target.metadata?.sealedPackage !== true && target.metadata?.foldedBundle !== true) || target.metadata?.shippingOrderId !== undefined || Number(target.metadata.stretchLayers ?? target.metadata.wrapLayers ?? 0) >= 3) return false;
      target.metadata[roll.type === "white" ? "whiteWrapLayers" : "blackWrapLayers"] = Number(target.metadata[roll.type === "white" ? "whiteWrapLayers" : "blackWrapLayers"] ?? 0) + 1;
      target.metadata.wrapType = roll.type;
      updatePackageSafety(target); setPackageWrap(target, roll.type);
      target.metadata.interaction.label = `${target.metadata.foldedBundle === true ? "ZŁOŻONE KARTONY" : "ZAKLEJONA PACZKA"} • ${packageWrapText(target)} • BEZPIECZEŃSTWO: ${target.metadata.safetyPercent}%`;
    }
    roll.percent -= cost;
    return true;
  }

  function useHeldRoll(rollMesh: Mesh, target: Mesh) {
    const type = rollMesh.metadata?.rollType as PackingTool | undefined;
    if (!type) return false;
    if ((type === "white" || type === "black") && (target.metadata?.sealedPackage === true || target.metadata?.foldedBundle === true) && Number(target.metadata.stretchLayers ?? target.metadata.wrapLayers ?? 0) >= 3) return "limit" as const;
    const roll = { type, percent: Number(rollMesh.metadata.percent ?? 100) };
    if (!useRollOnTarget(roll, target)) return false;
    rollMesh.metadata.percent = roll.percent;
    if (roll.percent <= 0) rollMesh.dispose(false, false);
    return true;
  }

  async function addOpenBoxContents(box: Mesh, productId: ProductId) {
    const definition: ProductDefinition = PRODUCTS[productId];
    const contents = new TransformNode(`${box.name}-contents`, scene);
    contents.parent = box;
    const boxVisual = box.getChildTransformNodes(false).find((node) => node.name.endsWith("-visual")) as TransformNode | undefined;
    const boxBounds = boxVisual ? refreshHierarchyBounds(boxVisual) : box.getHierarchyBoundingVectors(true);
    for (const asset of definition.assets) {
      const folder = asset.folder ?? assetFolder("kenney-furniture-kit");
      const cacheKey = `${folder}${asset.file}`;
      let pending = furnitureAssetPromises.get(cacheKey);
      if (!pending) {
        pending = SceneLoader.LoadAssetContainerAsync(folder, `${asset.file}.glb`, scene);
        furnitureAssetPromises.set(cacheKey, pending);
      }
      const container = await pending;
      const instance = container.instantiateModelsToScene((nodeName) => `${contents.name}-${asset.file}-${nodeName}`, false);
      for (const root of instance.rootNodes) {
        root.parent = contents;
        for (const mesh of [root, ...root.getChildMeshes()]) {
          if (!(mesh instanceof Mesh)) continue;
          mesh.isPickable = false;
          mesh.receiveShadows = true;
          shadows.addShadowCaster(mesh);
        }
      }
    }
    let itemBounds = refreshHierarchyBounds(contents);
    const boxWidth = boxBounds.max.x - boxBounds.min.x;
    const boxDepth = boxBounds.max.z - boxBounds.min.z;
    const itemWidth = itemBounds.max.x - itemBounds.min.x;
    const itemDepth = itemBounds.max.z - itemBounds.min.z;
    if (boxWidth > 0 && boxDepth > 0 && itemWidth > 0 && itemDepth > 0) {
      contents.scaling.setAll(Math.min((boxWidth * 0.6) / itemWidth, (boxDepth * 0.6) / itemDepth));
      itemBounds = refreshHierarchyBounds(contents);
      contents.position.x += (boxBounds.min.x + boxBounds.max.x - itemBounds.min.x - itemBounds.max.x) / 2;
      contents.position.z += (boxBounds.min.z + boxBounds.max.z - itemBounds.min.z - itemBounds.max.z) / 2;
      const innerBottom = boxBounds.min.y + (boxBounds.max.y - boxBounds.min.y) * 0.12;
      contents.position.y += innerBottom - itemBounds.min.y;
    }
  }

  async function createOpenBox(
    name: string,
    position: Vector3,
    boxSize: "S" | "M" | "L",
    productId?: ProductId,
    quantity = productId ? 1 : 0,
  ) {
    const boxScale = BOX_SIZE_CONFIG[boxSize].scale;
    const box = MeshBuilder.CreateBox(name, { width: 0.75 * boxScale, height: 0.52 * boxScale, depth: 0.62 * boxScale }, scene);
    box.position.copyFrom(position);
    box.visibility = 0.001;
    box.checkCollisions = true;
    box.receiveShadows = true;
    box.metadata = {
      openBox: true,
      boxSize,
      ...(productId ? { productId } : {}),
      quantity,
      packedItems: [],
      hasProtection: false,
      interaction: { kind: "package", label: getOpenBoxLabel(boxSize, productId, quantity) } satisfies InteractionData,
    };
    shadows.addShadowCaster(box);
    activeOpenBoxes.add(box);
    box.onDisposeObservable.add(() => activeOpenBoxes.delete(box));
    try {
      openBoxAssetPromise ??= SceneLoader.LoadAssetContainerAsync(
        assetFolder("kenney-furniture-kit"),
        "cardboardBoxOpen.glb",
        scene,
      );
      const container = await openBoxAssetPromise;
      const instance = container.instantiateModelsToScene((nodeName) => `${box.name}-${nodeName}`, false);
      const visualRoot = new TransformNode(`${box.name}-visual`, scene);
      visualRoot.parent = box;
      visualRoot.scaling.setAll(2.4 * boxScale);
      for (const root of instance.rootNodes) {
        root.parent = visualRoot;
        for (const mesh of [root, ...root.getChildMeshes()]) {
          if (!(mesh instanceof Mesh)) continue;
          mesh.isPickable = false;
          mesh.receiveShadows = true;
          shadows.addShadowCaster(mesh);
        }
      }
      const bounds = refreshHierarchyBounds(visualRoot);
      if (Number.isFinite(bounds.min.y) && Number.isFinite(bounds.min.x) && Number.isFinite(bounds.max.x)) {
        const boxPos = box.getAbsolutePosition();
        const centerX = (bounds.min.x + bounds.max.x) / 2;
        const centerZ = (bounds.min.z + bounds.max.z) / 2;
        visualRoot.position.set(
          boxPos.x - centerX,
          boxPos.y - bounds.min.y - 0.26 * boxScale,
          boxPos.z - centerZ,
        );
      }
      if (productId) await addOpenBoxContents(box, productId);
    } catch (error) {
      console.warn(`Nie udało się wczytać otwartego kartonu ${box.name}.`, error);
    }
    return box;
  }

  async function unpackPackage(parcel: Mesh) {
    const productId = parcel.metadata.productId as ProductId;
    const position = parcel.getAbsolutePosition().clone();
    const rotationY = parcel.rotation.y;
    const definition: ProductDefinition = PRODUCTS[productId];
    const boxSize = (parcel.metadata.boxSize as BoxSize | undefined) ?? definition.boxSize;
    const quantity = (parcel.metadata.quantity as number | undefined) ?? 1;
    const box = await createOpenBox(
      `open-box-${productId}-${Date.now()}`,
      position,
      boxSize,
      productId,
      quantity,
    );
    box.rotation.y = rotationY;
    parcel.dispose(false, false);
  }

  async function reopenSealedCarton(parcel: Mesh) {
    if (parcel.metadata?.sealedPackage !== true && parcel.metadata?.shippingOrderId === undefined) return null;
    const packedItems = [...((parcel.metadata.packedItems as string[] | undefined) ?? [])];
    const boxSize = parcel.metadata.boxSize as BoxSize | undefined;
    if (!boxSize || packedItems.length < 1) return null;
    const box = await createOpenBox(`reopened-box-${Date.now()}`, parcel.getAbsolutePosition().clone(), boxSize);
    box.rotation.y = parcel.rotation.y;
    box.metadata.packedItems = packedItems;
    const fillerType = parcel.metadata.fillerType as FillerProductId | undefined;
    if (fillerType) box.metadata.fillerType = fillerType;
    else if (parcel.metadata.hasProtection === true) box.metadata.fillerType = "filler-bubble";
    box.metadata.hasProtection = Boolean(box.metadata.fillerType);
    refreshOpenBoxFillerVisual(box);
    box.metadata.interaction.label = getOpenBoxLabel(boxSize, undefined, 0, packedItems);
    parcel.dispose(false, false);
    return box;
  }

  async function takeOpenBoxItem(box: Mesh) {
    const productId = box.metadata.productId as ProductId | undefined;
    if (!productId) return false;
    const position = box.getAbsolutePosition().clone();
    for (const child of [...box.getChildTransformNodes(false)]) {
      if (child.name.endsWith("-contents")) child.dispose(false);
    }
    const remaining = Math.max(0, ((box.metadata.quantity as number | undefined) ?? 1) - 1);
    box.metadata.quantity = remaining;
    if (remaining === 0) delete box.metadata.productId;
    box.metadata.interaction.label = getOpenBoxLabel(box.metadata.boxSize as "S" | "M" | "L", box.metadata.productId as ProductId | undefined, remaining);
    if (productId.startsWith("stretch-") || productId.startsWith("tape-")) {
      const roll = createConsumableRoll(`roll-${Date.now()}`, position, productId.startsWith("tape-") ? "tape" : productId.includes("black") ? "black" : "white");
      roll.position.y += 0.16;
      return roll;
    }
    await beginInitialPlacement(productId, position, box);
    return true;
  }

  async function takeBoxFromStack(stack: Mesh) {
    const boxSize = stack.metadata?.boxSize as BoxSize | undefined;
    const remaining = Number(stack.metadata?.remainingCount ?? 0);
    if (!boxSize || remaining < 1 || stack.metadata?.foldedBundle === true) return false;
    stack.metadata.remainingCount = remaining - 1;
    updateBoxStackAppearance(stack);
    const position = stack.getAbsolutePosition().clone();
    position.y += 0.32;
    const box = await createOpenBox(`empty-box-${boxSize}-${Date.now()}`, position, boxSize);
    if (remaining <= 1) stack.dispose(false, false);
    return box;
  }

  function returnEmptyBoxToStack(box: Mesh, stack: Mesh) {
    const boxSize = box.metadata?.boxSize as BoxSize | undefined;
    const stackSize = stack.metadata?.boxSize as BoxSize | undefined;
    const packedItems = (box.metadata?.packedItems as string[] | undefined) ?? [];
    if (box.metadata?.openBox !== true || stack.metadata?.foldedBundle === true || boxSize !== stackSize || packedItems.length > 0 || box.metadata?.productId || box.metadata?.fillerType || Number(box.metadata?.quantity ?? 0) > 0) return false;
    const remaining = Number(stack.metadata?.remainingCount ?? 0);
    if (remaining >= BOX_STACK_MAX_COUNT) return false;
    stack.metadata.remainingCount = remaining + 1;
    updateBoxStackAppearance(stack);
    box.dispose(false, false);
    return true;
  }

  function createBoxStackFromEmptyBox(box: Mesh, supportPosition: Vector3, rotationY = 0) {
    const boxSize = box.metadata?.boxSize as BoxSize | undefined;
    const packedItems = (box.metadata?.packedItems as string[] | undefined) ?? [];
    if (box.metadata?.openBox !== true || !boxSize || packedItems.length > 0 || box.metadata?.productId || box.metadata?.fillerType || Number(box.metadata?.quantity ?? 0) > 0) return null;
    const stack = createBoxStack(`box-stack-${boxSize}-${Date.now()}`, supportPosition, boxSize, 1);
    stack.rotation.y = rotationY;
    placePackageOnSupport(stack, supportPosition);
    box.dispose(false, false);
    return stack;
  }

  function foldEmptyBoxOnPackingTable(box: Mesh, target: Mesh): "folded" | "full" | "different-size" | "wrapped" | false {
    const size = box.metadata?.boxSize as BoxSize | undefined;
    if (box.metadata?.openBox !== true || !size || box.metadata?.productId || box.metadata?.fillerType || Number(box.metadata?.quantity ?? 0) > 0 || ((box.metadata?.packedItems as string[] | undefined)?.length ?? 0) > 0) return false;
    const table = target.metadata?.productId === "packing-table" ? target
      : target.metadata?.foldedBundle === true ? placeableColliders.find((collider) => collider.metadata?.productId === "packing-table" && isPackageOnSpecificTable(target, collider)) : undefined;
    if (!table) return false;
    const bundle = target.metadata?.foldedBundle === true ? target
      : [...activeBoxStacks].find((stack) => stack.metadata?.foldedBundle === true && isPackageOnSpecificTable(stack, table));
    if (bundle) {
      if (bundle.metadata.boxSize !== size) return "different-size";
      if (Number(bundle.metadata.stretchLayers ?? 0) > 0) return "wrapped";
      if (Number(bundle.metadata.remainingCount ?? 0) >= FOLDED_BUNDLE_LIMIT[size]) return "full";
      bundle.metadata.remainingCount = Number(bundle.metadata.remainingCount) + 1;
      updateBoxStackAppearance(bundle);
      const support = getPackingTableSlot(table);
      placePackageOnSupport(bundle, new Vector3(bundle.getAbsolutePosition().x, computeSupportY(table, support), bundle.getAbsolutePosition().z));
    } else {
      const slot = getPackingTableSlot(table);
      const supportY = computeSupportY(table, slot);
      const newBundle = createBoxStack(`folded-cartons-${size}-${Date.now()}`, new Vector3(slot.x, supportY + 0.1, slot.z), size, 1);
      newBundle.rotation.y = (table.metadata?.furnitureRoot as TransformNode | undefined)?.rotation.y ?? 0;
      newBundle.metadata.foldedBundle = true;
      newBundle.metadata.whiteWrapLayers = 0;
      newBundle.metadata.blackWrapLayers = 0;
      updatePackageSafety(newBundle);
      placePackageOnSupport(newBundle, new Vector3(slot.x, supportY, slot.z));
    }
    box.dispose(false, false);
    return "folded";
  }

  async function spawnUnpackedProduct(productId: ProductId, position: Vector3, useExactPosition = false) {
    const definition: ProductDefinition = PRODUCTS[productId];
    const productRoot = new TransformNode(`unpacked-${productId}-${Date.now()}`, scene);
    productRoot.metadata = {};
    const visualWrapper = new TransformNode(`${productRoot.name}-visual`, scene);
    visualWrapper.parent = productRoot;
    let palletFallbackCreated = false;
    const createPalletFallback = () => {
      if (palletFallbackCreated || !PALLET_PRODUCT_IDS.has(productId)) return;
      palletFallbackCreated = true;
      const wood = new StandardMaterial(`${productRoot.name}-fallback-wood`, scene);
      wood.diffuseColor = new Color3(0.47, 0.25, 0.09);
      const width = definition.size.x;
      const depth = definition.size.z;
      for (const z of [-depth * 0.34, 0, depth * 0.34]) {
        const board = MeshBuilder.CreateBox(`${productRoot.name}-fallback-board-${z}`, { width, height: 0.05, depth: 0.12 }, scene);
        board.parent = visualWrapper;
        board.position.set(0, 0.13, z);
        board.material = wood;
        board.isPickable = false;
        board.receiveShadows = true;
        shadows.addShadowCaster(board);
      }
      for (const x of [-width * 0.32, width * 0.32]) {
        const runner = MeshBuilder.CreateBox(`${productRoot.name}-fallback-runner-${x}`, { width: 0.12, height: 0.1, depth }, scene);
        runner.parent = visualWrapper;
        runner.position.set(x, 0.05, 0);
        runner.material = wood;
        runner.isPickable = false;
        runner.receiveShadows = true;
        shadows.addShadowCaster(runner);
      }
    };

    try {
      if (productId === "printer") {
        const bodyMaterial = new StandardMaterial(`${productRoot.name}-body-material`, scene);
        bodyMaterial.diffuseColor = new Color3(0.16, 0.19, 0.21);
        bodyMaterial.specularColor = new Color3(0.22, 0.25, 0.27);
        const slotMaterial = new StandardMaterial(`${productRoot.name}-slot-material`, scene);
        slotMaterial.diffuseColor = new Color3(0.018, 0.025, 0.028);
        const ledMaterial = new StandardMaterial(`${productRoot.name}-led-material`, scene);
        ledMaterial.diffuseColor = new Color3(0.08, 0.8, 0.38);
        ledMaterial.emissiveColor = new Color3(0.04, 0.45, 0.17);
        const body = MeshBuilder.CreateBox(`${productRoot.name}-printer-body`, { width: 0.48, height: 0.22, depth: 0.38 }, scene);
        body.parent = visualWrapper;
        body.position.y = 0.11;
        body.material = bodyMaterial;
        const outputSlot = MeshBuilder.CreateBox(`${productRoot.name}-printer-output`, { width: 0.3, height: 0.025, depth: 0.012 }, scene);
        outputSlot.parent = visualWrapper;
        outputSlot.position.set(0, 0.1, -0.196);
        outputSlot.material = slotMaterial;
        const led = MeshBuilder.CreateSphere(`${productRoot.name}-printer-led`, { diameter: 0.035 }, scene);
        led.parent = visualWrapper;
        led.position.set(0.16, 0.14, -0.196);
        led.material = ledMaterial;
        for (const mesh of [body, outputSlot, led]) {
          mesh.isPickable = false;
          mesh.receiveShadows = true;
          shadows.addShadowCaster(mesh);
        }
      }
      if (productId === "pallet-jack") {
        const yellow = new StandardMaterial(`${productRoot.name}-yellow`, scene);
        yellow.diffuseColor = new Color3(0.96, 0.52, 0.025);
        yellow.specularColor = new Color3(0.2, 0.12, 0.015);
        const black = new StandardMaterial(`${productRoot.name}-black`, scene);
        black.diffuseColor = new Color3(0.035, 0.045, 0.05);
        const metal = new StandardMaterial(`${productRoot.name}-metal`, scene);
        metal.diffuseColor = new Color3(0.48, 0.52, 0.54);
        metal.specularColor = new Color3(0.72, 0.75, 0.76);
        const forkLift = new TransformNode(`${productRoot.name}-fork-lift`, scene);
        forkLift.parent = visualWrapper;
        for (const x of [-0.24, 0.24]) {
          const fork = MeshBuilder.CreateBox(`${productRoot.name}-fork-${x}`, { width: 0.11, height: 0.055, depth: 1.45 }, scene);
          fork.parent = forkLift; fork.position.set(x, 0.0275, 0.55); fork.material = yellow;
          const forkTip = MeshBuilder.CreateBox(`${productRoot.name}-fork-tip-${x}`, { width: 0.07, height: 0.036, depth: 0.17 }, scene);
          forkTip.parent = forkLift; forkTip.position.set(x, 0.018, 1.33); forkTip.material = yellow;
          // Low stops remain beneath the pallet deck at rest, but catch its
          // underside after lifting so it cannot slide off either fork end.
          const frontStop = MeshBuilder.CreateBox(`${productRoot.name}-fork-stop-front-${x}`, { width: 0.075, height: 0.06, depth: 0.06 }, scene);
          frontStop.parent = forkLift; frontStop.position.set(x, 0.03, 1.31); frontStop.material = yellow;
          const backStop = MeshBuilder.CreateBox(`${productRoot.name}-fork-stop-back-${x}`, { width: 0.075, height: 0.06, depth: 0.08 }, scene);
          backStop.parent = forkLift; backStop.position.set(x, 0.03, -0.22); backStop.material = yellow;
          const wheel = MeshBuilder.CreateCylinder(`${productRoot.name}-wheel-front-${x}`, { height: 0.065, diameter: 0.08, tessellation: 16 }, scene);
          wheel.parent = forkLift; wheel.position.set(x, 0.035, 1.2); wheel.rotation.z = Math.PI / 2; wheel.material = black;
        }
        const bridge = MeshBuilder.CreateBox(`${productRoot.name}-fork-bridge`, { width: 0.56, height: 0.065, depth: 0.13 }, scene);
        bridge.parent = visualWrapper; bridge.position.set(0, 0.055, -0.08); bridge.material = yellow;
        const body = MeshBuilder.CreateBox(`${productRoot.name}-body`, { width: 0.43, height: 0.16, depth: 0.31 }, scene);
        body.parent = visualWrapper; body.position.set(0, 0.08, -0.31); body.material = yellow;
        const pumpColumn = MeshBuilder.CreateBox(`${productRoot.name}-pump-column`, { width: 0.15, height: 0.3, depth: 0.13 }, scene);
        pumpColumn.parent = visualWrapper; pumpColumn.position.set(0, 0.27, -0.31); pumpColumn.material = yellow;
        const cylinder = MeshBuilder.CreateCylinder(`${productRoot.name}-cylinder`, { height: 0.12, diameter: 0.052, tessellation: 16 }, scene);
        cylinder.parent = visualWrapper; cylinder.position.set(0, 0.47, -0.31); cylinder.material = metal;
        for (const x of [-0.16, 0.16]) {
          const rearWheel = MeshBuilder.CreateCylinder(`${productRoot.name}-wheel-rear-${x}`, { height: 0.075, diameter: 0.09, tessellation: 16 }, scene);
          rearWheel.parent = visualWrapper; rearWheel.position.set(x, 0.045, -0.32); rearWheel.rotation.z = Math.PI / 2; rearWheel.material = black;
        }
        const handlePivot = new TransformNode(`${productRoot.name}-handle-pivot`, scene);
        handlePivot.parent = visualWrapper;
        handlePivot.position.set(0, 0.16, -0.34);
        handlePivot.rotation.x = -0.48;
        const handleStem = MeshBuilder.CreateCylinder(`${productRoot.name}-handle-stem`, { height: 0.72, diameter: 0.045, tessellation: 12 }, scene);
        handleStem.parent = handlePivot; handleStem.position.set(0, 0.36, 0); handleStem.material = black;
        const handle = MeshBuilder.CreateBox(`${productRoot.name}-handle`, { width: 0.34, height: 0.05, depth: 0.055 }, scene);
        handle.parent = handlePivot; handle.position.set(0, 0.72, 0); handle.material = black;
        for (const x of [-0.1, 0.1]) {
          const handleArm = MeshBuilder.CreateCylinder(`${productRoot.name}-handle-arm-${x}`, { height: 0.2, diameter: 0.04, tessellation: 12 }, scene);
          handleArm.parent = handlePivot; handleArm.position.set(x, 0.63, 0); handleArm.rotation.z = x < 0 ? 0.62 : -0.62; handleArm.material = black;
        }
        for (const mesh of [bridge, body, pumpColumn, cylinder, handleStem, handle, ...visualWrapper.getChildMeshes(false)]) {
          mesh.isPickable = false; mesh.receiveShadows = true; shadows.addShadowCaster(mesh);
        }
        productRoot.metadata.forkLift = forkLift;
        productRoot.metadata.handlePivot = handlePivot;
      }
      for (const asset of definition.assets) {
        try {
          const folder = asset.folder ?? assetFolder("kenney-furniture-kit");
          const cacheKey = `${folder}${asset.file}`;
          let pending = furnitureAssetPromises.get(cacheKey);
          if (!pending) {
            pending = SceneLoader.LoadAssetContainerAsync(folder, `${asset.file}.glb`, scene);
            furnitureAssetPromises.set(cacheKey, pending);
          }
          const container = await pending;
          const instance = container.instantiateModelsToScene(
            (nodeName) => `${productRoot.name}-${asset.file}-${nodeName}`,
            false,
          );

          const assetRoot = new TransformNode(`${productRoot.name}-${asset.file}`, scene);
          assetRoot.parent = visualWrapper;

          const meshCenterNode = new TransformNode(`${productRoot.name}-${asset.file}-centered`, scene);
          meshCenterNode.parent = assetRoot;
          meshCenterNode.scaling.setAll((asset.scale ?? 1) * 2.4);

          for (const root of instance.rootNodes) {
            root.parent = meshCenterNode;
            for (const mesh of [root, ...root.getChildMeshes()]) {
              if (!(mesh instanceof Mesh)) continue;
              mesh.isPickable = false;
              mesh.receiveShadows = true;
              shadows.addShadowCaster(mesh);
            }
          }

          const partBounds = refreshHierarchyBounds(meshCenterNode);
          if (Number.isFinite(partBounds.min.x) && Number.isFinite(partBounds.max.x)) {
            const partCenterX = (partBounds.min.x + partBounds.max.x) / 2;
            const partCenterZ = (partBounds.min.z + partBounds.max.z) / 2;
            meshCenterNode.position.set(-partCenterX, -partBounds.min.y, -partCenterZ);
          }

          assetRoot.position = asset.offset?.clone() ?? Vector3.Zero();
          assetRoot.rotation.y = asset.rotationY ?? 0;
        } catch (error) {
          if (!PALLET_PRODUCT_IDS.has(productId)) throw error;
          console.warn(`Nie udało się wczytać modelu ${asset.file}; używam prostego modelu palety.`, error);
          createPalletFallback();
        }
      }

      if (productId === "pallet-small" || productId === "pallet-euro") {
        visualWrapper.scaling.setAll(PALLET_VISUAL_SCALE[productId]);
      }
      const totalBounds = refreshHierarchyBounds(visualWrapper);
      let measuredWidth = definition.size.x;
      let measuredHeight = definition.size.y;
      let measuredDepth = definition.size.z;

      if (
        Number.isFinite(totalBounds.min.x) &&
        Number.isFinite(totalBounds.max.x) &&
        totalBounds.max.x > totalBounds.min.x
      ) {
        const totalCenterX = (totalBounds.min.x + totalBounds.max.x) / 2;
        const totalCenterZ = (totalBounds.min.z + totalBounds.max.z) / 2;
        const visualScale = visualWrapper.scaling.x;
        visualWrapper.position.set(-totalCenterX / visualScale, -totalBounds.min.y / visualScale, -totalCenterZ / visualScale);

        measuredWidth = Math.max(0.24, totalBounds.max.x - totalBounds.min.x);
        measuredHeight = Math.max(0.2, totalBounds.max.y - totalBounds.min.y);
        measuredDepth = Math.max(0.24, totalBounds.max.z - totalBounds.min.z);
      }
      if (productId === "pallet-jack") {
        measuredWidth = 0.62;
        measuredHeight = 0.22;
        measuredDepth = 1.58;
      }

      const initialY = PALLET_PRODUCT_IDS.has(productId)
        ? Math.max(position.y, PALLET_SAFE_FLOOR_Y)
        : useExactPosition ? position.y : 0.12;
      productRoot.position = new Vector3(position.x, initialY, position.z);
      productRoot.metadata.instanceId = createInstanceId(productId);

      const collider = MeshBuilder.CreateBox(
        `${productRoot.name}-collider`,
        { width: measuredWidth, height: measuredHeight, depth: measuredDepth },
        scene,
      );
      collider.parent = productRoot;
      collider.position.y = measuredHeight / 2;
      collider.visibility = 0.001;
      collider.material = placementMaterials.valid;
      collider.checkCollisions = true;
      const interaction = { kind: productId === "pallet-jack" ? "palletJack" : "furniture", label: productId === "pallet-jack" ? "[E] CHWYĆ PALECIAK" : `Przestaw: ${definition.name}` } satisfies InteractionData;
      collider.metadata = {
        productId,
        furnitureRoot: productRoot,
        isSurface: definition.isSurface === true,
        surfaceHeight: definition.surfaceHeight ?? measuredHeight,
        shelfHeights: definition.shelfHeightRatios?.map((ratio) => ratio * measuredHeight),
        colliderWidth: measuredWidth,
        colliderDepth: measuredDepth,
        interaction,
      };
      if (productId === "pallet-small" || productId === "pallet-euro") {
        const body = createCompoundDynamicPhysics(
          productRoot,
          getPalletPhysicsParts(measuredWidth, measuredHeight, measuredDepth),
          productId === "pallet-small" ? 15 : 25,
          PALLET_PHYSICS_MATERIAL,
        );
        body.setLinearDamping(0.6);
        body.setAngularDamping(0.85);
        productRoot.metadata.physicsBody = body;
      }
      if (productId === "pallet-jack") {
        const forkLift = productRoot.metadata.forkLift as TransformNode;
        productRoot.metadata.physicsBodies = [
          createAnimatedCompoundPhysics(productRoot, getPalletJackBodyPhysicsParts(visualWrapper.position)),
          createAnimatedCompoundPhysics(forkLift, getPalletJackForkPhysicsParts()),
        ];
      }
      if (definition.canPlaceOnSurface === true || PALLET_PRODUCT_IDS.has(productId)) {
        for (const mesh of visualWrapper.getChildMeshes(false)) {
          mesh.isPickable = true;
          mesh.metadata = { productId, furnitureRoot: productRoot, furnitureCollider: collider, interaction };
        }
      }
      placeableColliders.push(collider);
      activeFurniture.add(productRoot);
      if (productId === "packing-table") createPackingStation(productRoot, collider, measuredWidth, measuredHeight, measuredDepth);
      return productRoot;
    } catch (error) {
      productRoot.dispose(false);
      throw error;
    }
  }

  function updatePlacementBar() {
    if (!placement) {
      hud.placementBar.classList.remove("visible", "invalid");
      hud.placementBar.setAttribute("aria-hidden", "true");
      return;
    }
    const name = PRODUCTS[placement.productId].name.toUpperCase();
    hud.placementBar.classList.add("visible");
    hud.placementBar.classList.toggle("invalid", !placement.valid);
    hud.placementBar.setAttribute("aria-hidden", "false");
    hud.placementStatus.textContent = placement.valid
      ? placementRequiresAssembly
        ? `${name} — PRZYTRZYMAJ E, ABY ZŁOŻYĆ`
        : `${name} — MOŻNA POSTAWIĆ`
      : `${name} — KOLIZJA / BRAK MIEJSCA`;
    hud.placementConfirmButton.disabled = !placement.valid || placementRequiresAssembly;
  }

  function startPlacement(collider: Mesh) {
    if (placement) return;
    const root = collider.metadata?.furnitureRoot as TransformNode | undefined;
    const productId = collider.metadata?.productId as ProductId | undefined;
    if (!root || !productId) return;
    placementRequiresAssembly = false;

    placement = {
      root,
      collider,
      productId,
      originalPosition: root.position.clone(),
      originalRotationY: root.rotation.y,
      valid: false,
    };
    onPlacementStarted?.(productId);

    if (isPalletCollider(collider)) setPalletPlacementPhysics(root, true);
    collider.checkCollisions = false;
    collider.isPickable = false;
    collider.visibility = 1;
    collider.material = placementMaterials.valid;
    setFurnitureVisualVisibility(root, collider, 0.6);
    updatePlacementBar();
  }

  async function beginInitialPlacement(productId: ProductId, position: Vector3, sourceBox?: Mesh) {
    const root = await spawnUnpackedProduct(productId, position);
    const collider = placeableColliders.find((item) => item.metadata?.furnitureRoot === root);
    if (!collider) throw new Error(`Brak kolidera produktu ${productId}.`);
    startPlacement(collider);
    placementRequiresAssembly = (PRODUCTS[productId] as ProductDefinition).requiresAssembly === true;
    assemblySourceBox = placementRequiresAssembly ? sourceBox ?? null : null;
  }

  function finishPlacement(restoreOriginal: boolean) {
    if (!placement) return;
    const { root, collider, originalPosition, originalRotationY } = placement;
    if (restoreOriginal) {
      root.position.copyFrom(originalPosition);
      root.rotation.y = originalRotationY;
    }
    if (isPalletCollider(collider)) setPalletPlacementPhysics(root, false);
    collider.visibility = 0.001;
    collider.checkCollisions = true;
    collider.isPickable = true;
    collider.material = placementMaterials.valid;
    setFurnitureVisualVisibility(root, collider, 1);
    placement = null;
    placementRequiresAssembly = false;
    assemblySourceBox = null;
    updatePlacementBar();
  }

  function confirmPlacement() {
    if (!placement || !placement.valid) return false;
    finishPlacement(false);
    return true;
  }

  function cancelPlacement() {
    if (!placement) return;
    finishPlacement(true);
  }

  function isOpenBoxOnPackingTable(box: Mesh) {
    if (box.metadata?.openBox !== true) return false;
    return isPackageOnPackingTable(box);
  }

  function isPackageOnPackingTable(box: Mesh) {
    const boxPosition = box.getAbsolutePosition();
    return placeableColliders.some((collider) => {
      if (collider.metadata?.productId !== "packing-table") return false;
      const bounds = collider.getBoundingInfo().boundingBox;
      return boxPosition.x >= bounds.minimumWorld.x && boxPosition.x <= bounds.maximumWorld.x &&
        boxPosition.z >= bounds.minimumWorld.z && boxPosition.z <= bounds.maximumWorld.z &&
        boxPosition.y >= bounds.minimumWorld.y && boxPosition.y <= bounds.maximumWorld.y + 0.5;
    });
  }

  function isPackageOnSpecificTable(box: Mesh, table: Mesh) {
    const position = box.getAbsolutePosition();
    const bounds = table.getBoundingInfo().boundingBox;
    return position.x >= bounds.minimumWorld.x && position.x <= bounds.maximumWorld.x && position.z >= bounds.minimumWorld.z && position.z <= bounds.maximumWorld.z && position.y >= bounds.minimumWorld.y && position.y <= bounds.maximumWorld.y + 0.5;
  }

  function packPlacedLampIntoBox(box: Mesh): "packed" | "full" | false {
    if (!placement || placement.productId !== "lamp" || box.metadata?.openBox !== true) return false;
    const packedItems = (box.metadata.packedItems as string[] | undefined) ?? [];
    const boxSize = box.metadata.boxSize as BoxSize;
    if (usedPackingPoints(packedItems) + PRODUCTS.lamp.volume > BOX_SIZE_CONFIG[boxSize].capacity) return "full";
    const { root, collider } = placement;
    const colliderIndex = placeableColliders.indexOf(collider);
    if (colliderIndex >= 0) placeableColliders.splice(colliderIndex, 1);
    activeFurniture.delete(root);
    placement = null; placementRequiresAssembly = false; assemblySourceBox = null;
    collider.dispose(false, false); root.dispose(false);
    packedItems.push("lamp"); box.metadata.packedItems = packedItems;
    box.metadata.hasProtection = Boolean(box.metadata.fillerType);
    box.metadata.interaction.label = getOpenBoxLabel(boxSize, undefined, 0, packedItems);
    updatePlacementBar();
    return "packed";
  }

  async function takeLastPackedItem(box: Mesh) {
    const packedItems = (box.metadata.packedItems as string[] | undefined) ?? [];
    if (placement || packedItems.length === 0) return false;
    const productId = packedItems.pop() as ProductId;
    box.metadata.packedItems = packedItems;
    box.metadata.hasProtection = Boolean(box.metadata.fillerType);
    box.metadata.interaction.label = getOpenBoxLabel(box.metadata.boxSize as BoxSize, box.metadata.productId as ProductId | undefined, (box.metadata.quantity as number | undefined) ?? 0, packedItems);
    if (productId === "tape-1" || productId === "stretch-white-1" || productId === "stretch-black-1") {
      const type = productId === "tape-1" ? "tape" : productId === "stretch-white-1" ? "white" : "black";
      const position = box.getAbsolutePosition().add(new Vector3(0.55, 0.1, 0));
      createConsumableRoll(`unpacked-${type}-${Date.now()}`, position, type);
      return true;
    }
    await beginInitialPlacement(productId, box.getAbsolutePosition());
    return true;
  }

  function packHeldRollIntoBox(roll: Mesh, box: Mesh): "packed" | "full" | "used" | false {
    if (box.metadata?.openBox !== true || !roll.metadata?.rollType) return false;
    if (Number(roll.metadata.percent ?? 100) < 99.5) return "used";
    const type = roll.metadata.rollType as "tape" | "white" | "black";
    const productId = type === "tape" ? "tape-1" : type === "white" ? "stretch-white-1" : "stretch-black-1";
    const packedItems = (box.metadata.packedItems as string[] | undefined) ?? [];
    const size = box.metadata.boxSize as BoxSize;
    if (usedPackingPoints(packedItems) + PRODUCTS[productId].volume > BOX_SIZE_CONFIG[size].capacity) return "full";
    packedItems.push(productId);
    box.metadata.packedItems = packedItems;
    box.metadata.interaction.label = getOpenBoxLabel(size, box.metadata.productId as ProductId | undefined, Number(box.metadata.quantity ?? 0), packedItems);
    roll.dispose(false, false);
    return "packed";
  }

  function sealCarton(box: Mesh, requireTable = true) {
    const packedItems = (box.metadata.packedItems as string[] | undefined) ?? [];
    if ((requireTable && !isOpenBoxOnPackingTable(box)) || packedItems.length < 1) return null;
    const parcel = createPackage(`sealed-package-${Date.now()}`, box.getAbsolutePosition(), "lamp");
    const boxSize = box.metadata.boxSize as BoxSize;
    parcel.scaling.setAll(BOX_SIZE_CONFIG[boxSize].scale / BOX_SIZE_CONFIG.S.scale);
    parcel.metadata = {
      sealedPackage: true,
      boxSize,
      packedItems: [...packedItems],
      hasProtection: box.metadata.hasProtection === true,
      ...(box.metadata.fillerType ? { fillerType: box.metadata.fillerType as FillerProductId } : {}),
      wrapType: "none" as WrapType, whiteWrapLayers: 0, blackWrapLayers: 0, wrapLayers: 0, safetyPercent: 40,
      interaction: { kind: "package", label: "" } satisfies InteractionData,
    };
    updatePackageSafety(parcel);
    parcel.metadata.interaction.label = `ZAKLEJONA PACZKA • BEZPIECZEŃSTWO: ${parcel.metadata.safetyPercent}%`;
    parcel.rotation.y = box.rotation.y;
    box.dispose(false, false);
    return parcel;
  }

  function attachShippingLabel(parcel: Mesh, orderId: number, courier: string) {
    const packedItems = (parcel.metadata.packedItems as string[] | undefined) ?? [];
    if (!activePackages.has(parcel) || parcel.metadata?.sealedPackage !== true) return false;
    const wrapType = (parcel.metadata.wrapType as WrapType | undefined) ?? "none";
    parcel.metadata = {
      shippingOrderId: orderId,
      shippingCourier: courier,
      boxSize: parcel.metadata.boxSize,
      packedItems,
      hasProtection: parcel.metadata.hasProtection === true,
      ...(parcel.metadata.fillerType ? { fillerType: parcel.metadata.fillerType as FillerProductId } : {}),
      wrapType,
      whiteWrapLayers: parcel.metadata.whiteWrapLayers ?? 0,
      blackWrapLayers: parcel.metadata.blackWrapLayers ?? 0,
      stretchLayers: parcel.metadata.stretchLayers ?? parcel.metadata.wrapLayers ?? 0,
      wrapLayers: parcel.metadata.wrapLayers ?? 0,
      safetyPercent: parcel.metadata.safetyPercent ?? 40,
      interaction: { kind: "package", label: "" } satisfies InteractionData,
    };
    parcel.metadata.interaction.label = shippingPackageLabel(orderId, courier, parcel);
    addShippingLabel(parcel);
    return true;
  }

  async function cancelAssemblyPlacement() {
    if (!placement || !placementRequiresAssembly || !assemblySourceBox) return false;
    const { root, collider, productId } = placement;
    const sourceBox = assemblySourceBox;
    placement = null;
    placementRequiresAssembly = false;
    assemblySourceBox = null;
    const colliderIndex = placeableColliders.indexOf(collider);
    if (colliderIndex >= 0) placeableColliders.splice(colliderIndex, 1);
    activeFurniture.delete(root);
    collider.dispose(false, false);
    root.dispose(false);
    sourceBox.metadata.productId = productId;
    sourceBox.metadata.interaction.label = getOpenBoxLabel(sourceBox.metadata.boxSize as "S" | "M" | "L", productId);
    await addOpenBoxContents(sourceBox, productId);
    updatePlacementBar();
    return true;
  }

  function rotatePlacement() {
    if (!placement) return;
    placement.root.rotation.y = (placement.root.rotation.y + ROTATION_STEP) % (Math.PI * 2);
  }

  function resetPackagePreview() {
    packageRotationY = 0;
  }

  function rotatePackagePreview() {
    packageRotationY = (packageRotationY + ROTATION_STEP) % (Math.PI * 2);
  }

  function getPackagePreviewState(): PackagePreviewState {
    return { rotationY: packageRotationY };
  }

  function isValidPlacementTarget(mesh: AbstractMesh, canPlaceOnSurface: boolean, activeCollider: Mesh) {
    if (!mesh.isEnabled() || mesh === activeCollider || mesh === player) return false;
    if (FLOOR_MESH_NAMES.has(mesh.name)) return true;
    if (canPlaceOnSurface && mesh.metadata?.isSurface === true) return true;
    return false;
  }

  function computeSupportY(targetMesh: AbstractMesh, pickedPoint: Vector3) {
    const surfaceRoot = targetMesh.metadata?.furnitureRoot as TransformNode | undefined;
    const baseY = surfaceRoot ? surfaceRoot.position.y : targetMesh.getBoundingInfo().boundingBox.minimumWorld.y;
    const shelfHeights = targetMesh.metadata?.shelfHeights as number[] | undefined;
    if (shelfHeights?.length) {
      const pickedHeight = pickedPoint.y - baseY;
      const closestShelfHeight = shelfHeights.reduce((closest, shelfHeight) =>
        Math.abs(shelfHeight - pickedHeight) < Math.abs(closest - pickedHeight) ? shelfHeight : closest,
      );
      return baseY + closestShelfHeight + 0.004;
    }
    return baseY + Number(targetMesh.metadata?.surfaceHeight ?? 0.9) + 0.004;
  }

  function getShelfPlacementPoint(targetMesh: AbstractMesh, pickedPoint: Vector3, placedHalfWidth: number) {
    const shelfHeights = targetMesh.metadata?.shelfHeights as number[] | undefined;
    const shelfRoot = targetMesh.metadata?.furnitureRoot as TransformNode | undefined;
    if (!shelfHeights?.length || !shelfRoot) return pickedPoint;

    shelfRoot.computeWorldMatrix(true);
    const worldMatrix = shelfRoot.getWorldMatrix();
    const inverseWorldMatrix = worldMatrix.clone();
    inverseWorldMatrix.invert();
    const localPosition = Vector3.TransformCoordinates(pickedPoint, inverseWorldMatrix);
    const halfWidth = Number(targetMesh.metadata?.colliderWidth ?? 0) / 2;
    const margin = placedHalfWidth + 0.08;
    const maxLocalX = Math.max(0, halfWidth - margin);
    localPosition.x = Math.max(-maxLocalX, Math.min(maxLocalX, localPosition.x));
    localPosition.z = 0;
    return Vector3.TransformCoordinates(localPosition, worldMatrix);
  }

  function getPackageDropPosition(parcel?: Mesh) {
    const ray = new Ray(camera.globalPosition, camera.getForwardRay().direction, 2.7);
    const pick = scene.pickWithRay(ray, (mesh) =>
      mesh !== parcel && mesh.isEnabled() && (
        FLOOR_MESH_NAMES.has(mesh.name) || mesh.metadata?.isSurface === true || isPalletCollider(mesh as Mesh) ||
        mesh.metadata?.openBox === true || mesh.metadata?.sealedPackage === true ||
        mesh.metadata?.shippingOrderId !== undefined || mesh.metadata?.boxStack === true
      ),
    );
    if (!pick?.hit || !pick.pickedPoint || !pick.pickedMesh) return null;
    const halfWidth = parcel?.getBoundingInfo().boundingBox.extendSize.x ?? 0.75 / 2;
    const desiredPosition = getShelfPlacementPoint(pick.pickedMesh, pick.pickedPoint, halfWidth);
    const targetY = pick.pickedMesh.metadata?.isSurface === true
      ? computeSupportY(pick.pickedMesh, pick.pickedPoint)
      : INTERIOR_FLOOR_NAMES.has(pick.pickedMesh.name) ? 0.12 : pick.pickedPoint.y + 0.004;
    const packingTable = pick.pickedMesh.metadata?.productId === "packing-table" ? pick.pickedMesh as Mesh : null;
    if ((parcel?.metadata?.openBox === true || parcel?.metadata?.sealedPackage === true) && packingTable) {
      const slot = getPackingTableSlot(packingTable);
      const tableRoot = packingTable.metadata?.furnitureRoot as TransformNode | undefined;
      resolvedDropRotationY = tableRoot?.rotation.y ?? packageRotationY;
      return new Vector3(slot.x, targetY, slot.z);
    }
    resolvedDropRotationY = packageRotationY;
    return new Vector3(desiredPosition.x, targetY, desiredPosition.z);
  }

  function updatePackagePreview(parcel: Mesh | null) {
    const supportsPreview = parcel && parcel.metadata?.rollType === undefined && parcel.metadata?.stretchRoll !== true && parcel.metadata?.fillerPortion !== true;
    if (!supportsPreview) {
      packageGhost?.setEnabled(false);
      packageGhostSupport = null;
      return;
    }
    if (!packageGhost || packageGhost.isDisposed() || packageGhostSource !== parcel) {
      packageGhost?.dispose();
      const bounds = parcel.getBoundingInfo().boundingBox;
      const w = Math.max(0.12, bounds.extendSize.x * 2 * Math.abs(parcel.scaling.x));
      const h = Math.max(0.08, bounds.extendSize.y * 2 * Math.abs(parcel.scaling.y));
      const d = Math.max(0.12, bounds.extendSize.z * 2 * Math.abs(parcel.scaling.z));
      packageGhost = MeshBuilder.CreateBox("package-placement-ghost", { width: w, height: h, depth: d }, scene);
      packageGhost.isPickable = false;
      packageGhost.checkCollisions = false;
      if (parcel.metadata?.openBox === true) {
        const flapThick = 0.015;
        const sideFlapW = d * 0.42;
        const frontFlapD = w * 0.36;
        const flaps = [
          { name: "left", w: sideFlapW, d: d * 0.96, x: -w / 2 - sideFlapW * 0.35, z: 0, rx: 0, rz: 0.72 },
          { name: "right", w: sideFlapW, d: d * 0.96, x: w / 2 + sideFlapW * 0.35, z: 0, rx: 0, rz: -0.72 },
          { name: "front", w: w * 0.96, d: frontFlapD, x: 0, z: d / 2 + frontFlapD * 0.35, rx: 0.72, rz: 0 },
          { name: "back", w: w * 0.96, d: frontFlapD, x: 0, z: -d / 2 - frontFlapD * 0.35, rx: -0.72, rz: 0 },
        ];
        for (const f of flaps) {
          const flap = MeshBuilder.CreateBox(`package-ghost-flap-${f.name}`, { width: f.w, height: flapThick, depth: f.d }, scene);
          flap.parent = packageGhost;
          flap.position.set(f.x, h / 2 + sideFlapW * 0.28, f.z);
          flap.rotation.set(f.rx, 0, f.rz);
          flap.isPickable = false;
          flap.checkCollisions = false;
        }
      }
      packageGhostSource = parcel;
    }
    const applyGhostMaterial = (mat: StandardMaterial, vis: number) => {
      packageGhost!.material = mat;
      packageGhost!.visibility = vis;
      for (const child of packageGhost!.getChildMeshes(false)) {
        child.material = mat;
        child.visibility = vis;
      }
    };
    const support = getPackageDropPosition(parcel);
    if (!support) {
      packageGhostSupport = null;
      const forward = camera.getForwardRay().direction;
      packageGhost.setEnabled(true);
      packageGhost.position.copyFrom(camera.globalPosition.add(forward.scale(1.35)));
      packageGhost.rotation.set(0, packageRotationY, 0);
      applyGhostMaterial(placementMaterials.invalid, 0.38);
      return;
    }
    packageGhost.setEnabled(true);
    packageGhostSupport = support.clone();
    const halfHeight = packageGhost.getBoundingInfo().boundingBox.extendSize.y;
    packageGhost.position.set(support.x, support.y + halfHeight, support.z);
    packageGhost.rotation.set(0, resolvedDropRotationY, 0);
    applyGhostMaterial(placementMaterials.valid, 0.48);
  }

  function getActivePackageGhostPlacement() {
    if (!packageGhost || !packageGhostSupport || !packageGhost.isEnabled() || packageGhost.material !== placementMaterials.valid) return null;
    return { supportPosition: packageGhostSupport.clone(), rotationY: packageGhost.rotation.y };
  }

  function attachDroppedCargoToPallet(parcel: Mesh) {
    const parcelPosition = parcel.getAbsolutePosition().clone();
    const ray = new Ray(parcelPosition.add(new Vector3(0, 0.04, 0)), Vector3.Down(), 2);
    const pick = scene.pickWithRay(ray, (mesh) => mesh !== parcel && mesh.isEnabled() && (isPalletCollider(mesh as Mesh) || typeof mesh.metadata?.palletId === "string"));
    const palletId = isPalletCollider(pick?.pickedMesh as Mesh)
      ? ((pick?.pickedMesh as Mesh).metadata?.furnitureRoot as TransformNode | undefined)?.metadata?.instanceId
      : pick?.pickedMesh?.metadata?.palletId as string | undefined;
    const palletCollider = getPalletColliders().find((candidate) => (candidate.metadata?.furnitureRoot as TransformNode | undefined)?.metadata?.instanceId === palletId);
    const palletRoot = palletCollider?.metadata?.furnitureRoot as TransformNode | undefined;
    if (!palletCollider || !palletRoot || !palletId) return false;
    parcel.setParent(palletRoot);
    parcel.checkCollisions = false;
    parcel.metadata.palletId = palletId;
    delete parcel.metadata.palletSlot;
    return true;
  }

  function placePackageOnSupport(parcel: Mesh, supportPosition: Vector3) {
    parcel.position.set(supportPosition.x, parcel.position.y, supportPosition.z);
    parcel.computeWorldMatrix(true);
    for (const child of parcel.getChildTransformNodes(false)) child.computeWorldMatrix(true);
    for (const child of parcel.getChildMeshes(false)) child.computeWorldMatrix(true);
    const minY = parcel.getHierarchyBoundingVectors(true).min.y;
    const bottomOffset = parcel.position.y - minY;
    parcel.position.y = supportPosition.y + bottomOffset;
    parcel.computeWorldMatrix(true);
  }

  function alignPackageToSurfaceBelow(parcel: Mesh) {
    const position = parcel.getAbsolutePosition();
    const ray = new Ray(new Vector3(position.x, Math.max(position.y + 2, 4), position.z), Vector3.Down(), 8);
    const pick = scene.pickWithRay(ray, (mesh) => mesh !== parcel && mesh.isEnabled() && (FLOOR_MESH_NAMES.has(mesh.name) || mesh.metadata?.isSurface === true));
    if (!pick?.hit || !pick.pickedPoint || !pick.pickedMesh) return;
    const surfaceY = pick.pickedMesh.metadata?.isSurface === true
      ? computeSupportY(pick.pickedMesh, pick.pickedPoint)
      : pick.pickedPoint.y;
    placePackageOnSupport(parcel, new Vector3(position.x, surfaceY, position.z));
  }

  function getPackingTableSlot(tableCollider: Mesh) {
    const tableRoot = tableCollider.metadata?.furnitureRoot as TransformNode | undefined;
    const depth = Number(tableCollider.metadata?.colliderDepth ?? 1.1);
    const local = new Vector3(0, 0, -depth * 0.24);
    return tableRoot ? Vector3.TransformCoordinates(local, tableRoot.getWorldMatrix()) : tableCollider.getAbsolutePosition().add(local);
  }

  function hasItemsOnShelf(shelfCollider: Mesh) {
    const shelfHeights = shelfCollider.metadata?.shelfHeights as number[] | undefined;
    const shelfRoot = shelfCollider.metadata?.furnitureRoot as TransformNode | undefined;
    if (!shelfHeights?.length || !shelfRoot) return false;

    shelfRoot.computeWorldMatrix(true);
    const inverseWorldMatrix = shelfRoot.getWorldMatrix().clone();
    inverseWorldMatrix.invert();
    const halfWidth = Number(shelfCollider.metadata?.colliderWidth ?? 0) / 2;
    const halfDepth = Number(shelfCollider.metadata?.colliderDepth ?? 0) / 2;
    const isOnShelf = (worldPosition: Vector3, verticalOffset: number) => {
      const localPosition = Vector3.TransformCoordinates(worldPosition, inverseWorldMatrix);
      const matchesShelfHeight = shelfHeights.some((height) => Math.abs(localPosition.y - height - verticalOffset) < 0.12);
      return matchesShelfHeight && Math.abs(localPosition.x) < halfWidth && Math.abs(localPosition.z) < halfDepth;
    };

    for (const parcel of activePackages) {
      if (!parcel.isDisposed() && parcel.parent === null && isOnShelf(parcel.getAbsolutePosition(), 0.26)) return true;
    }
    for (const root of activeFurniture) {
      if (root !== shelfRoot && !root.isDisposed() && isOnShelf(root.getAbsolutePosition(), 0)) return true;
    }
    return false;
  }

  function hasObstacleCollision(activeCollider: Mesh, supportMesh: AbstractMesh | null) {
    activeCollider.parent?.computeWorldMatrix(true);
    activeCollider.computeWorldMatrix(true);
    activeCollider.refreshBoundingInfo(true);

    player.computeWorldMatrix(true);
    if (activeCollider.intersectsMesh(player, true)) return true;

    for (const mesh of scene.meshes) {
      if (
        mesh === activeCollider ||
        mesh === player ||
        mesh === supportMesh ||
        !mesh.isEnabled() ||
        !mesh.checkCollisions
      ) {
        continue;
      }
      if (FLOOR_MESH_NAMES.has(mesh.name)) continue;

      mesh.computeWorldMatrix(true);
      if (activeCollider.intersectsMesh(mesh, true)) {
        return true;
      }
    }
    return false;
  }

  function updatePlacement(isBlocked: boolean) {
    if (!placement || isBlocked) return;

    const definition: ProductDefinition = PRODUCTS[placement.productId];
    const canPlaceOnSurface = definition.canPlaceOnSurface === true;
    const forward = camera.getForwardRay().direction;

    const directRay = new Ray(camera.globalPosition, forward, 4.5);
    let pick = scene.pickWithRay(directRay, (mesh) =>
      isValidPlacementTarget(mesh, canPlaceOnSurface, placement!.collider),
    );

    if (!pick?.hit) {
      const flatForward = new Vector3(forward.x, 0, forward.z);
      if (flatForward.lengthSquared() > 0.001) {
        flatForward.normalize();
      }
      const probeOrigin = new Vector3(
        camera.globalPosition.x + flatForward.x * 2.2,
        camera.globalPosition.y + 0.6,
        camera.globalPosition.z + flatForward.z * 2.2,
      );
      const downRay = new Ray(probeOrigin, Vector3.Down(), 4.5);
      pick = scene.pickWithRay(downRay, (mesh) =>
        isValidPlacementTarget(mesh, canPlaceOnSurface, placement!.collider),
      );
    }

    if (pick?.hit && pick.pickedPoint && pick.pickedMesh) {
      const targetMesh = pick.pickedMesh;
      let targetY: number;
      let supportMesh: AbstractMesh | null = null;

      if (targetMesh.metadata?.isSurface === true && canPlaceOnSurface) {
        targetY = computeSupportY(targetMesh, pick.pickedPoint);
        supportMesh = targetMesh;
      } else {
        targetY = INTERIOR_FLOOR_NAMES.has(targetMesh.name) ? 0.12 : pick.pickedPoint.y + 0.004;
      }

      const placedHalfWidth = placement.collider.getBoundingInfo().boundingBox.extendSize.x;
      const desiredPosition = getShelfPlacementPoint(targetMesh, pick.pickedPoint, placedHalfWidth);
      placement.root.position.set(desiredPosition.x, targetY, desiredPosition.z);
      const collides = hasObstacleCollision(placement.collider, supportMesh);
      // Regał nie koryguje pozycji w stronę gracza: kolizja oznacza po prostu brak miejsca na półce.
      placement.valid = !collides;
    } else {
      const fallback = camera.globalPosition.add(forward.scale(2.4));
      placement.root.position.set(fallback.x, 0.12, fallback.z);
      placement.valid = false;
    }

    placement.collider.material = placement.valid ? placementMaterials.valid : placementMaterials.invalid;
    setFurnitureVisualVisibility(placement.root, placement.collider, placement.valid ? 0.65 : 0.35);
    updatePlacementBar();
  }

  function exportState(packagePositions = new Map<Mesh, Vector3>()) {
    const getWorldRotationY = (mesh: Mesh) => {
      mesh.computeWorldMatrix(true);
      return mesh.parent ? mesh.absoluteRotationQuaternion.toEulerAngles().y : mesh.rotation.y;
    };
    const furniture: SavedFurniture[] = [];
    for (const root of activeFurniture) {
      if (root.isDisposed()) continue;
      const collider = placeableColliders.find((item) => item.metadata?.furnitureRoot === root);
      const productId = collider?.metadata?.productId as ProductId | undefined;
      const position = placement?.root === root ? placement.originalPosition : root.position;
      const rotationY = placement?.root === root ? placement.originalRotationY : root.rotation.y;
      if (productId) furniture.push({ productId, x: position.x, y: position.y, z: position.z, rotationY, ...(typeof root.metadata?.instanceId === "string" ? { instanceId: root.metadata.instanceId } : {}), ...(root.metadata?.onPalletJack === true ? { onPalletJack: true } : {}), ...(productId === "packing-table" && collider ? { toolSlots: (collider.metadata.toolSlots as Array<{ type: "empty" | "tape" | "white" | "black"; percent: number }>).map((slot) => ({ ...slot })) } : {}) });
    }

    const packages: SavedPackage[] = [];
    for (const parcel of activePackages) {
      if (parcel.isDisposed()) continue;
      if (parcel.metadata?.shippingOrderId || parcel.metadata?.sealedPackage === true) continue;
      const productId = parcel.metadata?.productId as ProductId | undefined;
      const position = packagePositions.get(parcel) ?? parcel.getAbsolutePosition();
      if (productId) packages.push({ productId, x: position.x, y: position.y, z: position.z, boxSize: parcel.metadata.boxSize as BoxSize | undefined, quantity: (parcel.metadata.quantity as number | undefined) ?? 1, rotationY: getWorldRotationY(parcel), ...getCargoSaveData(parcel) });
    }
    const openBoxes: SavedOpenBox[] = [];
    for (const box of activeOpenBoxes) {
      if (box.isDisposed()) continue;
      const position = box.getAbsolutePosition();
      const boxSize = box.metadata.boxSize as "S" | "M" | "L";
      const productId = box.metadata.productId as ProductId | undefined;
      openBoxes.push({ x: position.x, y: position.y, z: position.z, boxSize, ...(productId ? { productId } : {}), quantity: (box.metadata.quantity as number | undefined) ?? 0, rotationY: getWorldRotationY(box), packedItems: (box.metadata.packedItems as string[] | undefined) ?? [], hasProtection: box.metadata.hasProtection === true, ...(box.metadata.fillerType ? { fillerType: box.metadata.fillerType as FillerProductId } : {}), ...getCargoSaveData(box) });
    }
    const shippingPackages: SavedShippingPackage[] = [];
    for (const parcel of activePackages) {
      if (parcel.isDisposed() || !parcel.metadata?.shippingOrderId) continue;
      const position = packagePositions.get(parcel) ?? parcel.getAbsolutePosition();
      shippingPackages.push({ x: position.x, y: position.y, z: position.z, boxSize: parcel.metadata.boxSize as "S" | "M" | "L", rotationY: getWorldRotationY(parcel), shippingOrderId: parcel.metadata.shippingOrderId as number, shippingCourier: parcel.metadata.shippingCourier as "FastBox" | "EcoPost", hasProtection: parcel.metadata.hasProtection === true, ...(parcel.metadata.fillerType ? { fillerType: parcel.metadata.fillerType as FillerProductId } : {}), wrapType: (parcel.metadata.wrapType as WrapType | undefined) ?? "none", wrapLayers: Number(parcel.metadata.wrapLayers ?? 0), stretchLayers: Number(parcel.metadata.stretchLayers ?? parcel.metadata.wrapLayers ?? 0), whiteWrapLayers: Number(parcel.metadata.whiteWrapLayers ?? 0), blackWrapLayers: Number(parcel.metadata.blackWrapLayers ?? 0), safetyPercent: Number(parcel.metadata.safetyPercent ?? 40), ...getCargoSaveData(parcel) });
    }
    const sealedPackages: SavedSealedPackage[] = [];
    for (const parcel of activePackages) {
      if (parcel.isDisposed() || parcel.metadata?.sealedPackage !== true) continue;
      const position = packagePositions.get(parcel) ?? parcel.getAbsolutePosition();
      sealedPackages.push({ x: position.x, y: position.y, z: position.z, boxSize: parcel.metadata.boxSize as BoxSize, rotationY: getWorldRotationY(parcel), packedItems: (parcel.metadata.packedItems as string[] | undefined) ?? [], hasProtection: parcel.metadata.hasProtection === true, ...(parcel.metadata.fillerType ? { fillerType: parcel.metadata.fillerType as FillerProductId } : {}), wrapType: (parcel.metadata.wrapType as WrapType | undefined) ?? "none", wrapLayers: Number(parcel.metadata.wrapLayers ?? 0), stretchLayers: Number(parcel.metadata.stretchLayers ?? parcel.metadata.wrapLayers ?? 0), whiteWrapLayers: Number(parcel.metadata.whiteWrapLayers ?? 0), blackWrapLayers: Number(parcel.metadata.blackWrapLayers ?? 0), safetyPercent: Number(parcel.metadata.safetyPercent ?? 40), ...getCargoSaveData(parcel) });
    }
    const stretchRolls: SavedStretchRoll[] = [];
    for (const roll of activeStretchRolls) {
      if (roll.isDisposed() || (roll.parent !== null && !packagePositions.has(roll))) continue;
      const position = packagePositions.get(roll) ?? roll.getAbsolutePosition();
      stretchRolls.push({ x: position.x, y: position.y, z: position.z, type: roll.metadata.rollType as PackingTool, percent: Number(roll.metadata.percent ?? 100), rotationY: packagePositions.has(roll) ? 0 : roll.rotation.y });
    }
    const boxStacks: SavedBoxStack[] = [];
    for (const stack of activeBoxStacks) {
      if (stack.isDisposed()) continue;
      const position = packagePositions.get(stack) ?? stack.getAbsolutePosition();
      boxStacks.push({ x: position.x, y: position.y, z: position.z, boxSize: stack.metadata.boxSize as BoxSize, remainingCount: Number(stack.metadata.remainingCount ?? 0), rotationY: getWorldRotationY(stack), ...(stack.metadata.foldedBundle === true ? { foldedBundle: true, whiteWrapLayers: Number(stack.metadata.whiteWrapLayers ?? 0), blackWrapLayers: Number(stack.metadata.blackWrapLayers ?? 0), wrapType: (stack.metadata.wrapType as WrapType | undefined) ?? "none" } : {}), ...getCargoSaveData(stack) });
    }
    const fillerBags: SavedFillerBag[] = [];
    for (const bag of activeFillerBags) {
      if (bag.isDisposed()) continue;
      const position = bag.getAbsolutePosition();
      fillerBags.push({ x: position.x, y: position.y, z: position.z, fillerType: bag.metadata.fillerType as FillerProductId, remainingCount: Number(bag.metadata.remainingCount ?? 0), rotationY: getWorldRotationY(bag), ...getCargoSaveData(bag) });
    }
    return { furniture, packages, openBoxes, shippingPackages, sealedPackages, stretchRolls, boxStacks, fillerBags };
  }

  async function loadState(state: { furniture: SavedFurniture[]; packages: SavedPackage[]; openBoxes?: SavedOpenBox[]; shippingPackages?: SavedShippingPackage[]; sealedPackages?: SavedSealedPackage[]; stretchRolls?: SavedStretchRoll[]; boxStacks?: SavedBoxStack[]; fillerBags?: SavedFillerBag[] }) {
    for (const parcel of activePackages) parcel.dispose(false, false);
    activePackages.clear();
    for (const box of activeOpenBoxes) box.dispose(false, false);
    activeOpenBoxes.clear();
    for (const root of activeFurniture) root.dispose(false);
    activeFurniture.clear();
    for (const roll of activeStretchRolls) roll.dispose(false, false);
    activeStretchRolls.clear();
    for (const stack of activeBoxStacks) stack.dispose(false, false);
    activeBoxStacks.clear();
    for (const bag of activeFillerBags) bag.dispose(false, false);
    activeFillerBags.clear();
    placeableColliders.length = 0;

    for (const savedPackage of state.packages) {
      const parcel = createPackage(
        `saved-package-${savedPackage.productId}-${Date.now()}`,
        new Vector3(savedPackage.x, savedPackage.y, savedPackage.z),
        savedPackage.productId,
        savedPackage.boxSize,
        savedPackage.quantity ?? 1,
      );
      parcel.rotation.y = savedPackage.rotationY ?? 0;
      Object.assign(parcel.metadata, getCargoSaveData(savedPackage));
    }
    await Promise.all((state.openBoxes ?? []).map(async (savedBox) => {
      const box = await createOpenBox(
        `saved-open-box-${savedBox.boxSize}-${Date.now()}`,
        new Vector3(savedBox.x, savedBox.y, savedBox.z),
        savedBox.boxSize,
        savedBox.productId,
        savedBox.quantity ?? (savedBox.productId ? 1 : 0),
      );
      box.rotation.y = savedBox.rotationY ?? 0;
      box.metadata.packedItems = savedBox.packedItems ?? [];
      box.metadata.hasProtection = savedBox.hasProtection === true;
      Object.assign(box.metadata, getCargoSaveData(savedBox));
      if (savedBox.fillerType) box.metadata.fillerType = savedBox.fillerType;
      refreshOpenBoxFillerVisual(box);
      box.metadata.interaction.label = getOpenBoxLabel(savedBox.boxSize, savedBox.productId, savedBox.quantity ?? (savedBox.productId ? 1 : 0), savedBox.packedItems ?? []);
    }));
    for (const savedPackage of state.shippingPackages ?? []) {
      const parcel = createShippingPackage(`saved-shipping-${savedPackage.shippingOrderId}`, new Vector3(savedPackage.x, savedPackage.y, savedPackage.z), savedPackage.boxSize, savedPackage.shippingOrderId, savedPackage.shippingCourier, savedPackage.hasProtection === true, savedPackage.wrapType ?? "none", savedPackage.whiteWrapLayers ?? (savedPackage.wrapType === "white" ? savedPackage.wrapLayers ?? 1 : 0), savedPackage.blackWrapLayers ?? (savedPackage.wrapType === "black" ? savedPackage.wrapLayers ?? 1 : 0));
      parcel.rotation.y = savedPackage.rotationY ?? 0;
      Object.assign(parcel.metadata, getCargoSaveData(savedPackage));
      if (savedPackage.fillerType) parcel.metadata.fillerType = savedPackage.fillerType;
      parcel.metadata.stretchLayers = savedPackage.stretchLayers ?? savedPackage.wrapLayers ?? 0;
      updatePackageSafety(parcel);
      parcel.metadata.interaction.label = shippingPackageLabel(savedPackage.shippingOrderId, savedPackage.shippingCourier, parcel);
    }
    for (const savedPackage of state.sealedPackages ?? []) {
      const parcel = createPackage(`saved-sealed-${Date.now()}`, new Vector3(savedPackage.x, savedPackage.y, savedPackage.z), "lamp");
      parcel.scaling.setAll(BOX_SIZE_CONFIG[savedPackage.boxSize].scale / BOX_SIZE_CONFIG.S.scale);
      parcel.rotation.y = savedPackage.rotationY ?? 0;
      parcel.metadata = { sealedPackage: true, boxSize: savedPackage.boxSize, packedItems: savedPackage.packedItems, hasProtection: savedPackage.hasProtection === true, ...(savedPackage.fillerType ? { fillerType: savedPackage.fillerType } : {}), wrapType: savedPackage.wrapType ?? "none", stretchLayers: savedPackage.stretchLayers ?? savedPackage.wrapLayers ?? 0, whiteWrapLayers: savedPackage.whiteWrapLayers ?? (savedPackage.wrapType === "white" ? savedPackage.wrapLayers ?? 1 : 0), blackWrapLayers: savedPackage.blackWrapLayers ?? (savedPackage.wrapType === "black" ? savedPackage.wrapLayers ?? 1 : 0), interaction: { kind: "package", label: "" } satisfies InteractionData };
      Object.assign(parcel.metadata, getCargoSaveData(savedPackage));
      updatePackageSafety(parcel);
      parcel.metadata.interaction.label = `ZAKLEJONA PACZKA${packageWrapText(parcel) ? ` • ${packageWrapText(parcel)}` : ""} • BEZPIECZEŃSTWO: ${parcel.metadata.safetyPercent}%`;
      setPackageWrap(parcel, savedPackage.wrapType ?? "none");
    }
    await Promise.all(
      state.furniture.map(async (savedFurniture) => {
        const root = await spawnUnpackedProduct(
          savedFurniture.productId,
          new Vector3(savedFurniture.x, savedFurniture.y, savedFurniture.z),
          true,
        );
        root.rotation.y = savedFurniture.rotationY;
        if (savedFurniture.instanceId) root.metadata.instanceId = savedFurniture.instanceId;
        if (savedFurniture.onPalletJack) root.metadata.onPalletJack = true;
        if (savedFurniture.productId === "packing-table") {
          const collider = placeableColliders.find((item) => item.metadata?.furnitureRoot === root);
          if (collider) {
            collider.metadata.toolSlots = savedFurniture.toolSlots?.map((slot) => ({ ...slot })) ?? [
              { type: "empty", percent: 0 },
              { type: "empty", percent: 0 },
              { type: "empty", percent: 0 },
              { type: "white", percent: savedFurniture.whiteRollPercent ?? 100 },
              { type: "black", percent: savedFurniture.blackRollPercent ?? 100 },
            ];
            refreshPackingTableTools(collider);
            for (const [index, savedRoll] of (savedFurniture.unmountedToolSlots ?? []).entries()) {
              root.computeWorldMatrix(true);
              const loosePosition = Vector3.TransformCoordinates(new Vector3(-0.3 + index * 0.16, 0.16, -0.48), root.getWorldMatrix());
              createConsumableRoll(`migrated-table-roll-${Date.now()}-${index}`, loosePosition, savedRoll.type, savedRoll.percent);
            }
          }
        }
      }),
    );
    for (const parcel of activePackages) {
      if (!parcel.metadata?.palletId && parcel.metadata?.onPalletJack !== true) alignPackageToSurfaceBelow(parcel);
    }
    for (const box of activeOpenBoxes) {
      if (!box.metadata?.palletId && box.metadata?.onPalletJack !== true) alignPackageToSurfaceBelow(box);
    }
    for (const savedRoll of state.stretchRolls ?? []) {
      const roll = createConsumableRoll(`saved-roll-${Date.now()}`, new Vector3(savedRoll.x, savedRoll.y, savedRoll.z), savedRoll.type ?? savedRoll.color ?? "white", savedRoll.percent ?? 100);
      roll.rotation.y = savedRoll.rotationY ?? 0;
    }
    for (const savedStack of state.boxStacks ?? []) {
      const stack = createBoxStack(`saved-stack-${Date.now()}`, new Vector3(savedStack.x, savedStack.y, savedStack.z), savedStack.boxSize, savedStack.remainingCount);
      stack.rotation.y = savedStack.rotationY ?? 0;
      Object.assign(stack.metadata, getCargoSaveData(savedStack));
      if (savedStack.foldedBundle) {
        stack.metadata.foldedBundle = true;
        stack.metadata.whiteWrapLayers = savedStack.whiteWrapLayers ?? 0;
        stack.metadata.blackWrapLayers = savedStack.blackWrapLayers ?? 0;
        updatePackageSafety(stack);
        setPackageWrap(stack, savedStack.wrapType ?? "none");
      }
    }
    for (const savedBag of state.fillerBags ?? []) {
      const bag = createFillerBag(`saved-filler-${savedBag.fillerType}-${Date.now()}`, new Vector3(savedBag.x, savedBag.y, savedBag.z), savedBag.fillerType, savedBag.remainingCount);
      bag.rotation.y = savedBag.rotationY ?? 0;
      Object.assign(bag.metadata, getCargoSaveData(savedBag));
    }
    restorePalletCargo();
  }

  hud.placementConfirmButton.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!placementRequiresAssembly) confirmPlacement();
  });
  hud.placementRotateButton.addEventListener("click", (event) => {
    event.stopPropagation();
    rotatePlacement();
  });
  hud.placementCancelButton.addEventListener("click", (event) => {
    event.stopPropagation();
    cancelPlacement();
  });

  return {
    createPackage,
    spawnUnpackedProduct,
    unpackPackage,
    reopenSealedCarton,
    takeOpenBoxItem,
    isOpenBoxOnPackingTable,
    packPlacedLampIntoBox,
    packHeldRollIntoBox,
    takeLastPackedItem,
    addFillerToBox,
    sealCarton,
    attachShippingLabel,
    getPackingToolLabel,
    usePackingTool,
    installPackingRoll,
    removePackingRoll,
    useHeldRoll,
    getFillerBagLabel,
    takeFillerPortion,
    returnFillerPortion,
    takeBoxFromStack,
    returnEmptyBoxToStack,
    createBoxStackFromEmptyBox,
    foldEmptyBoxOnPackingTable,
    tryPlaceOnPallet,
    tryPlaceOnForks,
    isPalletLoaded,
    isPalletOverturned,
    uprightPallet,
    getPalletColliders,
    clearCargoLocation,
    startPlacement,
    updatePlacement,
    rotatePlacement,
    resetPackagePreview,
    rotatePackagePreview,
    getPackagePreviewState,
    getActivePackageGhostPlacement,
    getPackageDropPosition,
    updatePackagePreview,
    attachDroppedCargoToPallet,
    placePackageOnSupport,
    hasItemsOnShelf,
    confirmPlacement,
    cancelPlacement,
    cancelAssemblyPlacement,
    getShippingPackages: () => [...activePackages].filter((parcel) => !parcel.isDisposed() && Boolean(parcel.metadata?.shippingOrderId)),
    removeShippingPackages: (packages: Mesh[]) => {
      const toDispose = packages.filter((parcel) => activePackages.has(parcel) && !parcel.isDisposed());
      for (const parcel of toDispose) activePackages.delete(parcel);
      for (const parcel of toDispose) parcel.dispose(false, false);
    },
    exportState,
    loadState,
    getPlacement: () => placement,
    placementRequiresAssembly: () => placementRequiresAssembly,
    isPlacing: () => placement !== null,
    hasPlacedPrinter: () => placeableColliders.some((collider) => !collider.isDisposed() && collider.metadata?.productId === "printer"),
    getPlaceableColliders: () => placeableColliders,
  };
}

