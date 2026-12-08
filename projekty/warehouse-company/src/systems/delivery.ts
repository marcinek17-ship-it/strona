import {
  Color3,
  DynamicTexture,
  Engine,
  Matrix,
  Mesh,
  MeshBuilder,
  Scene,
  SceneLoader,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  UniversalCamera,
  Vector3,
} from "@babylonjs/core";
import { PRODUCT_IDS, PRODUCTS, SHOP_CONFIG, splitIntoBoxes, type BoxSize, type ProductDefinition, type ProductId, type ShopId } from "../data/products";
import { assetFolder } from "../assetPaths";
import type { WorldMaterials } from "../scene/world";
import type { SavedDeliveryRequest, SavedDeliveryState } from "./save";
import type { DeliveryRequest, DeliveryState, InteractionData } from "../types";
import type { HudElements } from "../ui/dom";
import type { createEconomy } from "./economy";

export type ShippingCourier = "FastBox" | "EcoPost";
export interface CollectedShippingPackage {
  orderId: number;
  safetyPercent: number;
  wrapType: "none" | "white" | "black";
}

// Strefa leży na równym placu obok bramy, poza przejazdem paleciaka i busem.
const SHIPPING_ZONE = { minX: 3.1, maxX: 7.2, minZ: 6.0, maxZ: 7.8 };
const SHIPPING_COURIERS: Record<ShippingCourier, { fee: number; arrivalSeconds: number }> = {
  FastBox: { fee: 30, arrivalSeconds: 4 },
  EcoPost: { fee: 20, arrivalSeconds: 7 },
};
const SHIPPING_VAN_START_Z = 16;
const SHIPPING_VAN_STOP_Z = 7.05;
const SHIPPING_VAN_EXIT_Z = 18;

type ShippingVanPhase = "arriving" | "waiting" | "departing";
interface ShippingVanState {
  courier: ShippingCourier;
  phase: ShippingVanPhase;
  secondsRemaining: number;
}
export type ShippingCourierRequestResult = "requested" | "busy" | "no-packages" | "insufficient-funds";

interface DeliveryCallbacks {
  createPackage: (name: string, position: Vector3, productId: ProductId, boxSize?: BoxSize, quantity?: number) => Mesh;
  clearKeys: () => void;
  showInteractionHints: () => boolean;
  economy: ReturnType<typeof createEconomy>;
  onStateChange: () => void;
  getShippingPackages: () => Mesh[];
  removeShippingPackages: (packages: Mesh[]) => void;
  clearShippingPackageReferences: (packages: Mesh[]) => void;
  onShippingCollected: (courier: ShippingCourier, packages: CollectedShippingPackage[]) => void;
  onShippingVanArrived: (courier: ShippingCourier) => void;
}

export function createDeliverySystem(
  scene: Scene,
  engine: Engine,
  materials: WorldMaterials,
  shadows: ShadowGenerator,
  player: Mesh,
  camera: UniversalCamera,
  hud: HudElements,
  callbacks: DeliveryCallbacks,
) {
  let deliveryState: DeliveryState = "idle";
  let departureDelay = 0;
  let courierDialogueOpen = false;
  let deliverySequence = 0;
  let spawnedDeliveryPackageCount = 0;
  let activeDelivery: DeliveryRequest | null = null;
  const deliveryQueue: DeliveryRequest[] = [];
  let shippingVan: ShippingVanState | null = null;

  // Automatyczna inicjalizacja koszyka na podstawie `src/data/products.ts`
  const pendingOrder = Object.fromEntries(PRODUCT_IDS.map((id) => [id, 0])) as Record<ProductId, number>;
  const quantityOutputs = new Map<ProductId, HTMLOutputElement>();
  let activeShop: ShopId = "wholesale";

  const shippingZoneMaterial = new StandardMaterial("shipping-zone-material", scene);
  shippingZoneMaterial.diffuseColor = new Color3(0.96, 0.68, 0.08);
  shippingZoneMaterial.emissiveColor = new Color3(0.28, 0.17, 0.01);
  const zoneCenterX = (SHIPPING_ZONE.minX + SHIPPING_ZONE.maxX) / 2;
  const zoneCenterZ = (SHIPPING_ZONE.minZ + SHIPPING_ZONE.maxZ) / 2;
  const zoneWidth = SHIPPING_ZONE.maxX - SHIPPING_ZONE.minX;
  const zoneDepth = SHIPPING_ZONE.maxZ - SHIPPING_ZONE.minZ;
  for (const [x, z, width, depth] of [
    [zoneCenterX, SHIPPING_ZONE.minZ, zoneWidth, 0.09],
    [zoneCenterX, SHIPPING_ZONE.maxZ, zoneWidth, 0.09],
    [SHIPPING_ZONE.minX, zoneCenterZ, 0.09, zoneDepth],
    [SHIPPING_ZONE.maxX, zoneCenterZ, 0.09, zoneDepth],
  ]) {
    const border = MeshBuilder.CreateBox("shipping-zone-border", { width, height: 0.025, depth }, scene);
    border.position.set(x, 0.138, z);
    border.material = shippingZoneMaterial;
    border.isPickable = false;
  }
  for (let x = SHIPPING_ZONE.minX + 0.35; x < SHIPPING_ZONE.maxX; x += 0.7) {
    const stripe = MeshBuilder.CreateBox("shipping-zone-stripe", { width: 0.27, height: 0.012, depth: zoneDepth - 0.3 }, scene);
    stripe.position.set(x, 0.134, zoneCenterZ);
    stripe.material = shippingZoneMaterial;
    stripe.isPickable = false;
  }
  const shippingLabelTexture = new DynamicTexture("shipping-zone-label", { width: 512, height: 128 }, scene, false);
  shippingLabelTexture.hasAlpha = true;
  shippingLabelTexture.drawText("WYSYŁKA", null, 84, "bold 72px Arial", "#ffd85a", "transparent", true);
  const shippingLabelMaterial = new StandardMaterial("shipping-zone-label-material", scene);
  shippingLabelMaterial.diffuseTexture = shippingLabelTexture;
  shippingLabelMaterial.emissiveColor = new Color3(0.55, 0.38, 0.03);
  shippingLabelMaterial.useAlphaFromDiffuseTexture = true;
  const shippingLabel = MeshBuilder.CreatePlane("shipping-zone-label", { width: 2.35, height: 0.58 }, scene);
  shippingLabel.position.set(zoneCenterX, 0.155, SHIPPING_ZONE.minZ + 0.4);
  shippingLabel.rotation.x = Math.PI / 2;
  shippingLabel.material = shippingLabelMaterial;
  shippingLabel.isPickable = false;

  // Budowa aktorów (bus + kurier)
  const vanRoot = new TransformNode("delivery-van", scene);
  vanRoot.position = new Vector3(0.8, 0, 10.1);

  const vanBodyMaterial = new StandardMaterial("van-body-material", scene);
  vanBodyMaterial.diffuseColor = new Color3(0.91, 0.35, 0.13);
  const glassMaterial = new StandardMaterial("van-glass-material", scene);
  glassMaterial.diffuseColor = new Color3(0.05, 0.15, 0.19);
  glassMaterial.specularColor = new Color3(0.4, 0.55, 0.58);

  const vanVisuals: Mesh[] = [];
  const vanBody = MeshBuilder.CreateBox("van-body", { width: 2.2, height: 1.75, depth: 3.8 }, scene);
  vanVisuals.push(vanBody);
  vanBody.parent = vanRoot;
  vanBody.position.y = 1.05;
  vanBody.material = vanBodyMaterial;
  vanBody.checkCollisions = true;
  vanBody.receiveShadows = true;
  shadows.addShadowCaster(vanBody);

  const windshield = MeshBuilder.CreateBox("van-windshield", { width: 1.82, height: 0.58, depth: 0.035 }, scene);
  vanVisuals.push(windshield);
  windshield.parent = vanRoot;
  windshield.position = new Vector3(0, 1.4, -1.92);
  windshield.material = glassMaterial;
  windshield.isPickable = false;

  for (const x of [-1.08, 1.08]) {
    for (const z of [-1.25, 1.25]) {
      const wheel = MeshBuilder.CreateCylinder(
        `van-wheel-${x}-${z}`,
        { diameter: 0.55, height: 0.2, tessellation: 20 },
        scene,
      );
      vanVisuals.push(wheel);
      wheel.parent = vanRoot;
      wheel.position = new Vector3(x, 0.44, z);
      wheel.rotation.z = Math.PI / 2;
      wheel.material = materials.dark;
      wheel.isPickable = false;
    }
  }

  const courierRoot = new TransformNode("courier", scene);
  courierRoot.position = new Vector3(-1.15, 0, 7.55);
  const courierBody = MeshBuilder.CreateCapsule("courier-body", { height: 1.55, radius: 0.32 }, scene);
  courierBody.parent = courierRoot;
  courierBody.position.y = 0.78;
  courierBody.material = materials.accent;
  courierBody.metadata = { interaction: { kind: "courier", label: "Odbierz dostawę" } satisfies InteractionData };
  shadows.addShadowCaster(courierBody);

  const headMaterial = new StandardMaterial("courier-head-material", scene);
  headMaterial.diffuseColor = new Color3(0.58, 0.36, 0.23);
  const head = MeshBuilder.CreateSphere("courier-head", { diameter: 0.45, segments: 16 }, scene);
  head.parent = courierRoot;
  head.position.y = 1.68;
  head.material = headMaterial;
  head.isPickable = false;

  vanRoot.setEnabled(false);
  courierRoot.setEnabled(false);

  // Bus odbierający wysyłki zatrzymuje się na placu przed bramą, poza torem dostaw przychodzących.
  const shippingVanRoot = new TransformNode("shipping-courier-van", scene);
  shippingVanRoot.position.set(0, 0, SHIPPING_VAN_START_Z);
  const shippingVanFallback = MeshBuilder.CreateBox("shipping-courier-van-fallback", { width: 2.2, height: 1.75, depth: 3.8 }, scene);
  shippingVanFallback.parent = shippingVanRoot;
  shippingVanFallback.position.y = 1.05;
  shippingVanFallback.material = new StandardMaterial("shipping-courier-van-material", scene);
  (shippingVanFallback.material as StandardMaterial).diffuseColor = new Color3(0.16, 0.39, 0.8);
  shippingVanFallback.checkCollisions = true;
  shippingVanFallback.receiveShadows = true;
  shadows.addShadowCaster(shippingVanFallback);

  const shippingVanSignTexture = new DynamicTexture("shipping-courier-van-sign-texture", { width: 512, height: 128 }, scene, false);
  shippingVanSignTexture.hasAlpha = true;
  const shippingVanSignMaterial = new StandardMaterial("shipping-courier-van-sign-material", scene);
  shippingVanSignMaterial.diffuseTexture = shippingVanSignTexture;
  shippingVanSignMaterial.emissiveColor = new Color3(0.45, 0.65, 1);
  shippingVanSignMaterial.useAlphaFromDiffuseTexture = true;
  const shippingVanSign = MeshBuilder.CreatePlane("shipping-courier-van-sign", { width: 1.55, height: 0.39 }, scene);
  shippingVanSign.parent = shippingVanRoot;
  shippingVanSign.position.set(0, 1.54, 1.93);
  shippingVanSign.material = shippingVanSignMaterial;
  shippingVanSign.isPickable = false;

  const shippingVanInteraction = MeshBuilder.CreateBox("shipping-courier-van-rear", { width: 1.7, height: 1.3, depth: 0.24 }, scene);
  shippingVanInteraction.parent = shippingVanRoot;
  shippingVanInteraction.position.set(0, 0.9, -2.04);
  shippingVanInteraction.visibility = 0.001;
  shippingVanInteraction.metadata = { interaction: { kind: "shippingCourier", label: "[E] WYDAJ PACZKI KURIEROWI" } satisfies InteractionData };
  shippingVanRoot.setEnabled(false);

  // Automatyczne generowanie listy produktów w sklepie z `PRODUCTS`
  let firstPlusButton: HTMLButtonElement | null = null;

  function renderShopProducts() {
    hud.phoneProductsContainer.innerHTML = "";
    hud.phoneShopTabs.innerHTML = "";
    quantityOutputs.clear();
    firstPlusButton = null;

    for (const shopId of Object.keys(SHOP_CONFIG) as ShopId[]) {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.className = "phone-shop-tab";
      tab.textContent = SHOP_CONFIG[shopId].name;
      tab.classList.toggle("active", shopId === activeShop);
      tab.addEventListener("click", () => { activeShop = shopId; renderShopProducts(); });
      hud.phoneShopTabs.append(tab);
    }

    for (const productId of PRODUCT_IDS.filter((id) => PRODUCTS[id].shop === activeShop)) {
      const definition = PRODUCTS[productId];
      const row = document.createElement("div");
      row.className = "shop-product";
      row.dataset.product = productId;

      const label = document.createElement("div");
      const name = document.createElement("span");
      name.textContent = definition.name;
      const price = document.createElement("small");
      price.textContent = callbacks.economy.formatMoney(definition.price);
      label.append(name, price);

      const controls = document.createElement("div");

      const minusBtn = document.createElement("button");
      minusBtn.type = "button";
      minusBtn.dataset.change = "-1";
      minusBtn.textContent = "−";

      const output = document.createElement("output");
      output.textContent = "0";
      quantityOutputs.set(productId, output);

      const plusBtn = document.createElement("button");
      plusBtn.type = "button";
      plusBtn.dataset.change = "1";
      plusBtn.textContent = "+";
      if (!firstPlusButton) firstPlusButton = plusBtn;

      const handleChange = (change: number) => (event: MouseEvent) => {
        event.stopPropagation();
        pendingOrder[productId] = Math.max(0, Math.min(20, pendingOrder[productId] + change));
        updateCartInterface();
      };

      minusBtn.addEventListener("click", handleChange(-1));
      plusBtn.addEventListener("click", handleChange(1));

      controls.append(minusBtn, output, plusBtn);
      row.append(label, controls);
      hud.phoneProductsContainer.append(row);
    }
  }

  function updateCartInterface() {
    let itemCount = 0;
    let productsTotal = 0;
    for (const productId of PRODUCT_IDS) {
      const quantity = pendingOrder[productId];
      const output = quantityOutputs.get(productId);
      if (output) output.textContent = String(quantity);
      itemCount += quantity;
      productsTotal += quantity * PRODUCTS[productId].price;
    }
    let shippingCost = 0;
    hud.cartDeliveryBreakdown.innerHTML = "";
    for (const shopId of Object.keys(SHOP_CONFIG) as ShopId[]) {
      const config = SHOP_CONFIG[shopId];
      const shopProducts = PRODUCT_IDS.filter((id) => PRODUCTS[id].shop === shopId);
      const shopTotal = shopProducts.reduce((sum, id) => sum + pendingOrder[id] * PRODUCTS[id].price, 0);
      if (shopTotal === 0) continue;
      const free = shopTotal >= config.freeDeliveryFrom;
      const fee = free ? 0 : config.deliveryFee;
      shippingCost += fee;
      const row = document.createElement("div");
      const remaining = Math.max(0, config.freeDeliveryFrom - shopTotal);
      row.innerHTML = `<span>${config.name}: <b>${free ? "DARMOWA" : callbacks.economy.formatMoney(fee)}</b></span><small>${free ? "Próg darmowej dostawy osiągnięty" : `Brakuje ${callbacks.economy.formatMoney(remaining)} do darmowej dostawy`}</small>`;
      hud.cartDeliveryBreakdown.append(row);
    }
    const total = productsTotal + shippingCost;
    const canAfford = callbacks.economy.canAfford(total);
    hud.cartProductsTotal.textContent = callbacks.economy.formatMoney(productsTotal);
    hud.cartDeliveryTime.textContent = itemCount > 0 ? "~5 s / 1 kurs" : "—";
    hud.cartTotal.textContent = callbacks.economy.formatMoney(total);
    hud.orderCartButton.disabled = itemCount === 0 || !canAfford;
    hud.orderCartButton.textContent = itemCount === 0
      ? "ZAMÓW WYBRANE"
      : canAfford
        ? `ZAMÓW • ${callbacks.economy.formatMoney(total)}`
        : "ZA MAŁO ŚRODKÓW";
  }

  function updatePhoneDeliveryCount() {
    const total = deliveryQueue.length + (activeDelivery ? 1 : 0);
    hud.phoneDeliveryCount.textContent =
      total === 0 ? "Brak dostaw w drodze" : `Aktywne dostawy: ${total}`;
  }

  function updateDeliveryInterface() {
    updatePhoneDeliveryCount();
    if (deliveryState === "waiting" && activeDelivery) {
      hud.deliveryStatus.classList.remove("hidden");
      const suffix = deliveryQueue.length > 0 ? ` • kolejne: ${deliveryQueue.length}` : "";
      hud.deliveryStatusText.textContent = `Dostawca czeka • ${activeDelivery.packageCount} pacz.${suffix}`;
      return;
    }

    if (deliveryState === "departing") {
      hud.deliveryStatus.classList.remove("hidden");
      return;
    }

    if (deliveryQueue.length > 0) {
      const nearest = Math.min(...deliveryQueue.map((request) => request.secondsRemaining));
      const minutesRemaining = Math.max(1, Math.ceil(nearest));
      const suffix = deliveryQueue.length > 1 ? ` • zamówień: ${deliveryQueue.length}` : "";
      hud.deliveryStatus.classList.remove("hidden", "waiting");
      hud.deliveryStatusText.textContent = `Dostawa za ${minutesRemaining} min${suffix}`;
      return;
    }

    hud.deliveryStatus.classList.add("hidden");
  }

  function cloneRequest(request: DeliveryRequest): SavedDeliveryRequest {
    return {
      ...request,
      items: request.items.map((item) => ({ ...item })),
    };
  }

  function showWaitingDelivery() {
    vanRoot.position.z = 10.1;
    courierRoot.position.set(-1.15, 0, 7.55);
    vanRoot.setEnabled(true);
    courierRoot.setEnabled(true);
    hud.deliveryStatus.classList.add("waiting");
  }

  function orderDelivery() {
    const items = PRODUCT_IDS.filter((id) => pendingOrder[id] > 0).map((productId) => ({
      productId,
      quantity: pendingOrder[productId],
    }));
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    if (itemCount === 0) return;
    const packageCount = items.reduce((sum, item) => sum + (item.productId.endsWith("-6")
      ? item.quantity
      : (PRODUCTS[item.productId] as ProductDefinition).requiresAssembly === true
      ? item.quantity
      : splitIntoBoxes(item.quantity * PRODUCTS[item.productId].volume).length), 0);
    const productsTotal = items.reduce((sum, item) => sum + item.quantity * PRODUCTS[item.productId].price, 0);
    const shippingCost = (Object.keys(SHOP_CONFIG) as ShopId[]).reduce((sum, shopId) => {
      const shopTotal = items.filter((item) => PRODUCTS[item.productId].shop === shopId).reduce((shopSum, item) => shopSum + item.quantity * PRODUCTS[item.productId].price, 0);
      return sum + (shopTotal > 0 && shopTotal < SHOP_CONFIG[shopId].freeDeliveryFrom ? SHOP_CONFIG[shopId].deliveryFee : 0);
    }, 0);
    if (!callbacks.economy.spend(productsTotal + shippingCost)) {
      updateCartInterface();
      return;
    }

    const request: DeliveryRequest = {
      id: ++deliverySequence,
      secondsRemaining: 5,
      packageCount,
      items,
    };
    deliveryQueue.push(request);
    for (const productId of PRODUCT_IDS) pendingOrder[productId] = 0;
    updateCartInterface();
    hud.deliveryStatus.classList.remove("hidden");
    updateDeliveryInterface();
    callbacks.onStateChange();
  }

  function openCourierDialogue() {
    if (deliveryState !== "waiting") return;
    courierDialogueOpen = true;
    callbacks.clearKeys();
    if (document.pointerLockElement === hud.canvas) void document.exitPointerLock();
    hud.courierDialogue.classList.add("open");
    hud.courierDialogue.setAttribute("aria-hidden", "false");
    hud.courierBubble.classList.remove("visible");
    hud.selfUnloadButton.focus();
  }

  function closeCourierDialogue() {
    courierDialogueOpen = false;
    hud.courierDialogue.classList.remove("open");
    hud.courierDialogue.setAttribute("aria-hidden", "true");
  }

  function acceptSelfUnload() {
    if (!courierDialogueOpen || deliveryState !== "waiting" || !activeDelivery) return;
    closeCourierDialogue();

    let deliveryPackageIndex = 0;
    for (const item of activeDelivery.items) {
      const definition = PRODUCTS[item.productId] as ProductDefinition;
      const packages = item.productId.endsWith("-6")
        ? Array.from({ length: item.quantity }, () => ({ boxSize: "M" as const, count: 6 }))
        : definition.deliveryForm === "loose-roll" || definition.deliveryForm === "box-stack"
        ? Array.from({ length: item.quantity }, () => ({ boxSize: definition.boxSize, count: 1 }))
        : definition.requiresAssembly === true
        ? Array.from({ length: item.quantity }, () => ({ boxSize: "L" as const, count: 1 }))
        : splitIntoBoxes(item.quantity * definition.volume);
      for (const packageInfo of packages) {
        const placementIndex = spawnedDeliveryPackageCount++;
        const column = placementIndex % 5;
        const row = Math.floor(placementIndex / 5);
        callbacks.createPackage(
          `delivery-${activeDelivery.id}-package-${++deliveryPackageIndex}`,
          new Vector3(-1.55 + column * 0.78, 0.27, 6.15 + row * 0.72),
          item.productId,
          packageInfo.boxSize,
          definition.deliveryForm === "box-stack" ? 10 : packageInfo.count / definition.volume,
        );
      }
    }

    deliveryState = "departing";
    departureDelay = 1.1;
    hud.deliveryStatus.classList.remove("waiting");
    hud.deliveryStatusText.textContent = `Odebrano ${activeDelivery.packageCount} pacz. • Rozpakuj nożem`;
    activeDelivery = null;
    updatePhoneDeliveryCount();
    callbacks.onStateChange();
  }

  async function loadModels() {
    const models = [
      { path: assetFolder("kenney-car-kit"), file: "delivery.glb", parent: vanRoot, scale: 1.15 },
      { path: assetFolder("kenney-characters"), file: "courier-standing.glb", parent: courierRoot, scale: 0.48 },
    ];
    await Promise.all(
      models.map(async ({ path, file, parent, scale }) => {
        const container = await SceneLoader.LoadAssetContainerAsync(path, file, scene);
        const instance = container.instantiateModelsToScene((name) => `${file}-${name}`, false);
        const modelRoot = new TransformNode(`${file}-model`, scene);
        modelRoot.parent = parent;
        modelRoot.scaling.setAll(scale);
        for (const root of instance.rootNodes) {
          root.parent = modelRoot;
          for (const mesh of [root, ...root.getChildMeshes()]) {
            if (!(mesh instanceof Mesh)) continue;
            mesh.isPickable = false;
            mesh.receiveShadows = true;
            shadows.addShadowCaster(mesh);
          }
        }
        if (file === "delivery.glb") {
          vanBody.isVisible = false;
          for (const mesh of vanVisuals) if (mesh !== vanBody) mesh.setEnabled(false);
        } else {
          courierBody.visibility = 0.001;
          head.setEnabled(false);
        }
      }),
    );

    const container = await SceneLoader.LoadAssetContainerAsync(assetFolder("kenney-car-kit"), "delivery.glb", scene);
    const instance = container.instantiateModelsToScene((name) => `shipping-delivery.glb-${name}`, false);
    const modelRoot = new TransformNode("shipping-delivery.glb-model", scene);
    modelRoot.parent = shippingVanRoot;
    modelRoot.scaling.setAll(1.15);
    for (const root of instance.rootNodes) {
      root.parent = modelRoot;
      for (const mesh of [root, ...root.getChildMeshes()]) {
        if (!(mesh instanceof Mesh)) continue;
        mesh.isPickable = false;
        mesh.receiveShadows = true;
        shadows.addShadowCaster(mesh);
      }
    }
    shippingVanFallback.setEnabled(false);
  }

  function update(delta: number, roomReady: boolean) {
    if (!roomReady) return;

    for (const request of deliveryQueue) {
      request.secondsRemaining = Math.max(0, request.secondsRemaining - delta);
    }

    updateShippingVan(delta);

    if (deliveryState === "departing") {
      departureDelay -= delta;
      if (departureDelay > 0) return;
      courierRoot.setEnabled(false);
      vanRoot.position.z += 3.7 * delta;
      if (vanRoot.position.z > 18) {
        vanRoot.setEnabled(false);
        vanRoot.position.z = 10.1;
        courierRoot.position = new Vector3(-1.15, 0, 7.55);
        deliveryState = "idle";
        callbacks.onStateChange();
      }
    }

    if (deliveryState === "idle" && !activeDelivery) {
      const readyIndex = deliveryQueue.findIndex((request) => request.secondsRemaining <= 0);
      if (readyIndex >= 0) {
        activeDelivery = deliveryQueue.splice(readyIndex, 1)[0] ?? null;
        deliveryState = "waiting";
        showWaitingDelivery();
        callbacks.onStateChange();
      }
    }

    updateDeliveryInterface();
  }

  function updateCourierBubble(settingsOpen: boolean) {
    if (!callbacks.showInteractionHints() || deliveryState !== "waiting" || courierDialogueOpen || settingsOpen) {
      hud.courierBubble.classList.remove("visible");
      hud.courierBubble.setAttribute("aria-hidden", "true");
      return;
    }

    const distance = Vector3.Distance(player.position, courierRoot.position);
    if (distance > 3.6) {
      hud.courierBubble.classList.remove("visible");
      hud.courierBubble.setAttribute("aria-hidden", "true");
      return;
    }

    const worldPosition = courierRoot.position.add(new Vector3(0, 2.25, 0));
    const viewport = camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight());
    const screenPosition = Vector3.Project(worldPosition, Matrix.Identity(), scene.getTransformMatrix(), viewport);
    if (screenPosition.z < 0 || screenPosition.z > 1) {
      hud.courierBubble.classList.remove("visible");
      return;
    }

    hud.courierBubble.style.left = `${screenPosition.x}px`;
    hud.courierBubble.style.top = `${screenPosition.y}px`;
    hud.courierBubble.classList.add("visible");
    hud.courierBubble.setAttribute("aria-hidden", "false");
  }

  function isInShippingZone(parcel: Mesh) {
    const position = parcel.getAbsolutePosition();
    return position.x >= SHIPPING_ZONE.minX && position.x <= SHIPPING_ZONE.maxX && position.z >= SHIPPING_ZONE.minZ && position.z <= SHIPPING_ZONE.maxZ;
  }

  function getShippingPackagesInZone(courier?: ShippingCourier) {
    return callbacks.getShippingPackages().filter((parcel) =>
      isInShippingZone(parcel) && (courier === undefined || parcel.metadata.shippingCourier === courier),
    );
  }

  function collectShippingPackages(courier: ShippingCourier) {
    const toCollect = getShippingPackagesInZone(courier);
    if (toCollect.length > 0) {
      const collectedPackages = toCollect.map((parcel) => ({
        orderId: Number(parcel.metadata.shippingOrderId),
        safetyPercent: Number(parcel.metadata.safetyPercent ?? 40),
        wrapType: (parcel.metadata.wrapType as "none" | "white" | "black" | undefined) ?? "none",
      }));
      callbacks.clearShippingPackageReferences(toCollect);
      callbacks.removeShippingPackages(toCollect);
      callbacks.onShippingCollected(courier, collectedPackages);
    }
    if (shippingVan?.courier === courier) {
      shippingVan.phase = "departing";
      shippingVanInteraction.setEnabled(false);
    }
    callbacks.onStateChange();
  }

  function updateShippingVan(delta: number) {
    if (!shippingVan) return;

    if (shippingVan.phase === "arriving") {
      shippingVan.secondsRemaining = Math.max(0, shippingVan.secondsRemaining - delta);
      const progress = 1 - shippingVan.secondsRemaining / SHIPPING_COURIERS[shippingVan.courier].arrivalSeconds;
      shippingVanRoot.position.z = SHIPPING_VAN_START_Z + (SHIPPING_VAN_STOP_Z - SHIPPING_VAN_START_Z) * progress;
      if (shippingVan.secondsRemaining > 0) return;
      shippingVanRoot.position.z = SHIPPING_VAN_STOP_Z;
      shippingVan.phase = "waiting";
      shippingVanInteraction.setEnabled(true);
      callbacks.onShippingVanArrived(shippingVan.courier);
      callbacks.onStateChange();
      return;
    }

    if (shippingVan.phase === "departing") {
      shippingVanRoot.position.z += 4.8 * delta;
      if (shippingVanRoot.position.z <= SHIPPING_VAN_EXIT_Z) return;
      shippingVanRoot.setEnabled(false);
      shippingVanRoot.position.z = SHIPPING_VAN_START_Z;
      shippingVan = null;
      callbacks.onStateChange();
    }
  }

  function getShippingCourierStatus(courier: ShippingCourier) {
    return {
      packageCount: getShippingPackagesInZone(courier).length,
      secondsRemaining: shippingVan?.courier === courier && shippingVan.phase === "arriving" ? shippingVan.secondsRemaining : null,
      vanPhase: shippingVan?.courier === courier ? shippingVan.phase : null,
      activeCourier: shippingVan?.courier ?? null,
      ...SHIPPING_COURIERS[courier],
    };
  }

  function requestShippingCourier(courier: ShippingCourier) {
    const status = getShippingCourierStatus(courier);
    if (shippingVan) return "busy" satisfies ShippingCourierRequestResult;
    if (status.packageCount < 1) return "no-packages" satisfies ShippingCourierRequestResult;
    if (!callbacks.economy.spend(status.fee)) return "insufficient-funds" satisfies ShippingCourierRequestResult;
    shippingVan = { courier, phase: "arriving", secondsRemaining: status.arrivalSeconds };
    shippingVanRoot.position.z = SHIPPING_VAN_START_Z;
    shippingVanRoot.setEnabled(true);
    shippingVanInteraction.setEnabled(false);
    shippingVanSignTexture.getContext().clearRect(0, 0, 512, 128);
    shippingVanSignTexture.drawText(courier, null, 86, "bold 72px Arial", "#ffffff", "transparent", true);
    callbacks.onStateChange();
    return "requested" satisfies ShippingCourierRequestResult;
  }

  function handOverShippingPackages() {
    if (!shippingVan || shippingVan.phase !== "waiting") return false;
    collectShippingPackages(shippingVan.courier);
    return true;
  }

  function exportState(): SavedDeliveryState {
    return {
      deliveryState,
      activeDelivery: activeDelivery ? cloneRequest(activeDelivery) : null,
      deliveryQueue: deliveryQueue.map(cloneRequest),
      deliverySequence,
    };
  }

  function loadState(state: SavedDeliveryState) {
    deliveryQueue.splice(0, deliveryQueue.length, ...state.deliveryQueue.map(cloneRequest));
    deliverySequence = state.deliverySequence;
    courierDialogueOpen = false;
    closeCourierDialogue();
    departureDelay = 0;
    shippingVan = null;
    shippingVanRoot.setEnabled(false);
    shippingVanRoot.position.z = SHIPPING_VAN_START_Z;

    if (state.deliveryState === "waiting" && state.activeDelivery) {
      deliveryState = "waiting";
      activeDelivery = cloneRequest(state.activeDelivery);
      showWaitingDelivery();
    } else {
      deliveryState = "idle";
      activeDelivery = null;
      vanRoot.setEnabled(false);
      courierRoot.setEnabled(false);
      vanRoot.position.z = 10.1;
      courierRoot.position.set(-1.15, 0, 7.55);
    }
    updateDeliveryInterface();
  }

  renderShopProducts();
  updateCartInterface();

  function showShop() {
    hud.phoneDashboard.classList.add("hidden");
    hud.phoneShop.classList.remove("hidden");
    updateCartInterface();
    firstPlusButton?.focus();
  }

  function showDashboard() {
    hud.phoneShop.classList.add("hidden");
    hud.phoneDashboard.classList.remove("hidden");
    hud.phoneOpenShopButton.focus();
  }

  hud.selfUnloadButton.addEventListener("click", (event) => {
    event.stopPropagation();
    acceptSelfUnload();
  });
  hud.orderCartButton.addEventListener("click", (event) => {
    event.stopPropagation();
    orderDelivery();
  });
  hud.phoneOpenShopButton.addEventListener("click", (event) => {
    event.stopPropagation();
    showShop();
  });
  hud.phoneBackDashboardButton.addEventListener("click", (event) => {
    event.stopPropagation();
    showDashboard();
  });

  return {
    loadModels,
    update,
    updateCourierBubble,
    exportState,
    loadState,
    openCourierDialogue,
    closeCourierDialogue,
    acceptSelfUnload,
    getShippingCourierStatus,
    requestShippingCourier,
    handOverShippingPackages,
    isDialogueOpen: () => courierDialogueOpen,
    focusDashboardControl: () => {
      showDashboard();
    },
  };
}
