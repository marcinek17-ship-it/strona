import "./styles.css";
import {
  AbstractMesh,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  Matrix,
  Mesh,
  Ray,
  Scene,
  ShadowGenerator,
  Vector3,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { BOX_SIZE_CONFIG, PRODUCTS, type ProductDefinition, type ProductId } from "./data/products";
import { usedPackingPoints } from "./data/packing";
import {
  buildOffice,
  buildTestRoom,
  buildTestYard,
  createGateSwitches,
  createFirstPersonHands,
  createMaterials,
  createPhoneInHand,
  createPlacementMaterials,
  createPlayer,
  decorateRoomWithKenney,
  type DoorLeaf,
} from "./scene/world";
import { createDeliverySystem } from "./systems/delivery";
import { createEconomy } from "./systems/economy";
import { createFatigue } from "./systems/fatigue";
import { createFurnitureSystem } from "./systems/furniture";
import { createLedger } from "./systems/ledger";
import { createOrdersSystem, getLampMarketPrice } from "./systems/orders";
import { createPalletJackSystem } from "./systems/palletJack";
import { initializePhysics } from "./systems/physics";
import { clearWorldSave, didWorldSaveLoadFail, loadWorldSave, saveWorld as persistWorldSave } from "./systems/save";
import { createGameTimeSystem } from "./systems/time";
import { getCargoWeightKg } from "./systems/weight";
import type { InteractionData, MobileInput } from "./types";
import { getHudElements } from "./ui/dom";
import { createSettingsController } from "./ui/settings";

const hud = getHudElements();
const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
const initialWorldSave = loadWorldSave();
const autosaveBlocked = didWorldSaveLoadFail();
const SAVED_DOOR_NAMES = ["office-front-door", "office-hall-door"] as const;

const engine = new Engine(hud.canvas, true, { preserveDrawingBuffer: false, stencil: true });
engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.5));

const scene = new Scene(engine);
scene.clearColor = new Color4(0.025, 0.052, 0.07, 1);
scene.collisionsEnabled = true;
await initializePhysics(scene);

// Światła i cienie
const ambientLight = new HemisphericLight("ambient", new Vector3(0.15, 1, 0.2), scene);
ambientLight.intensity = 0.72;
ambientLight.groundColor = new Color3(0.16, 0.2, 0.22);

const sunLight = new DirectionalLight("sun", new Vector3(-0.45, -1, 0.35), scene);
sunLight.position = new Vector3(5, 9, -6);
sunLight.intensity = 1.05;

const shadows = new ShadowGenerator(1024, sunLight);
shadows.useBlurExponentialShadowMap = true;
shadows.blurKernel = 18;

// Świat, gracz i kamera
const materials = createMaterials(scene);
const placementMaterials = createPlacementMaterials(scene);
const { player, camera } = createPlayer(scene);
player.ellipsoid.set(0.33, 0.8, 0.33);
player.ellipsoidOffset.set(0, 0.03, 0);
scene.activeCamera = camera;
const phoneInHand = createPhoneInHand(scene, camera);
const firstPersonHands = createFirstPersonHands(scene, camera);

const room = buildTestRoom(scene, materials, shadows);
buildTestYard(scene, materials);
buildOffice(scene, materials, shadows);
const gateSwitches = createGateSwitches(scene, materials);

// Stan rozgrywki i sterowania
const keys = new Set<string>();
const mobileInput: MobileInput = { x: 0, y: 0 };
let activeInteraction: AbstractMesh | null = null;
let carriedPackage: Mesh | null = null;
let gateOpen = false;
let lookTouchId: number | null = null;
let lookLastX = 0;
let lookLastY = 0;
let verticalVelocity = 0;
let jumpRequested = false;
let selectedHotbarSlot = 0;
let phoneVisible = false;
let computerVisible = false;
let restVisible = false;
let ordersPanelVisible = false;
let toastTimeout: number | undefined;
let shippingCourierStatusRefresh = 0;
let editingOfferId: number | undefined;
let roomReady = false;
let restoringWorld = Boolean(initialWorldSave);
let isResettingWorld = false;
let shelfMoveBlockedUntil = 0;
let assemblyProgress = 0;
let heldLabels: Array<number | null> = initialWorldSave?.heldLabels ?? [null, null, null];

// Podsystemy
const settings = createSettingsController(hud, camera, () => {
  if (phoneVisible) selectHotbarSlot(2);
  keys.clear();
  jumpRequested = false;
});

const gameTime = createGameTimeSystem(scene, ambientLight, sunLight, hud);
const fatigue = createFatigue(initialWorldSave?.fatigueModel === "activity-v1" ? initialWorldSave.fatigue : 0);
function updateFatigueHud() {
  const label = `${Math.round(fatigue.getPercent())}%`;
  if (hud.hudFatigue.textContent !== label) hud.hudFatigue.textContent = label;
}
updateFatigueHud();
const furniture = createFurnitureSystem(scene, materials, placementMaterials, shadows, player, camera, hud, (productId) => {
  fatigue.handleLoad(PRODUCTS[productId].weightKg);
  updateFatigueHud();
});
const palletJack = createPalletJackSystem(player, camera);
const ledger = createLedger(initialWorldSave?.ledger, Math.floor((initialWorldSave?.totalGameMinutes ?? gameTime.getTotalMinutes()) / 1440) + 1, initialWorldSave?.money ?? 2500);
const economy = createEconomy(hud, initialWorldSave?.money, ledger.record);
const orders = createOrdersSystem();
orders.loadState(initialWorldSave?.orders);
const delivery = createDeliverySystem(scene, engine, materials, shadows, player, camera, hud, {
  createPackage: furniture.createPackage,
  clearKeys: () => keys.clear(),
  showInteractionHints: () => settings.getSettings().showInteractionHints,
  economy,
  onStateChange: saveWorldState,
  getShippingPackages: furniture.getShippingPackages,
  removeShippingPackages: furniture.removeShippingPackages,
  clearShippingPackageReferences: (packages) => {
    const collectedMeshes = new Set(packages);
    if (activeInteraction && collectedMeshes.has(activeInteraction as Mesh)) activeInteraction = null;
    if (carriedPackage && collectedMeshes.has(carriedPackage)) {
      carriedPackage.parent = null;
      carriedPackage = null;
    }
  },
  onShippingCollected: (courier, packages) => {
    const shipped = orders.markShipped(packages.map((parcel) => parcel.orderId));
    const payout = shipped.reduce((total, order) => total + order.payout, 0);
    const damagedCount = packages.filter((parcel) => Math.random() * 100 > parcel.safetyPercent).length;
    const damagePenalty = damagedCount * 25;
    const wrapBonus = packages.reduce((total, parcel) => total + orders.getStretchBonus(parcel.wrapType), 0);
    economy.add(payout + wrapBonus);
    if (damagePenalty > 0) economy.spend(damagePenalty);
    renderOrders();
    renderShippingCouriers();
    showComputerToast(`${courier} odebrał ${packages.length} ${packages.length === 1 ? "paczkę" : "paczki"}! Wypłata: +$${payout}${wrapBonus > 0 ? ` • stretch: +$${wrapBonus}` : ""}${damagedCount > 0 ? ` • uszkodzone: ${damagedCount} (-$${damagePenalty})` : " • wszystkie bezpieczne"}`);
  },
  onShippingVanArrived: (courier) => showComputerToast(`Kurier ${courier} podjechał pod strefę WYSYŁKA.`),
});

if (initialWorldSave) {
  gameTime.setTotalMinutes(initialWorldSave.totalGameMinutes);
  gateOpen = initialWorldSave.gateOpen;
  room.gateRoot.position.y = gateOpen ? 3.35 : 0;
  for (const panel of gateSwitches) panel.metadata.interaction.label = gateOpen ? "Zamknij bramę" : "Otwórz bramę";
  restoreSavedDoorStates();
  player.position.set(initialWorldSave.player.x, initialWorldSave.player.y, initialWorldSave.player.z);
  camera.rotation.y = initialWorldSave.player.cameraRotationY;
  if (initialWorldSave.delivery) delivery.loadState(initialWorldSave.delivery);
  void furniture
    .loadState(initialWorldSave)
    .then(() => ensureD7aStarterSet().catch((error) => console.warn("Nie udało się dodać zestawu testowego D7a.", error)))
    .catch((error) => console.warn("Nie udało się odtworzyć zapisu magazynu.", error))
    .finally(() => {
      restoringWorld = false;
      saveWorldState();
    });
} else {
  furniture.createPackage("practice-package", new Vector3(1.5, 0.27, 0.7), "lamp");
  void ensureD7aStarterSet()
    .then(saveWorldState)
    .catch((error) => console.warn("Nie udało się dodać zestawu testowego D7a.", error));
}

setupComputerInterface();
setupRestInterface();
renderOrders();
window.setInterval(() => {
  if (restoringWorld || isResettingWorld || autosaveBlocked) return;
  const arrived = orders.updateMarket(gameTime.getTotalMinutes(), getLampStock());
  if (computerVisible) renderActiveOffers();
  if (arrived.length === 0) return;
  renderOrders();
  showComputerToast(`Nowe zamówienie #${arrived[arrived.length - 1].id}: ${arrived[arrived.length - 1].quantity} × lampka`);
  saveWorldState();
}, 1000);

setupDesktopInput();
setupMobileInput();
setupInteractionButton();
setupHotbar();
setupWorldSaveReset();
window.setInterval(() => {
  if (isResettingWorld) return;
  saveWorldState();
}, 15000);
const saveOnPageExit = () => {
  if (isResettingWorld) return;
  saveWorldState();
};
window.addEventListener("beforeunload", saveOnPageExit);
window.addEventListener("pagehide", saveOnPageExit);
if (autosaveBlocked) {
  queueMicrotask(() => showComputerToast("BŁĄD ODCZYTU ZAPISU — automatyczny zapis jest wyłączony. Poprzedni magazyn nie zostanie nadpisany."));
}

scene.onBeforeRenderObservable.add(() => {
  const delta = Math.min(engine.getDeltaTime() / 1000, 1 / 30);
  const settingsOpen = settings.isOpen();
  const uiLocked = settingsOpen || delivery.isDialogueOpen() || phoneVisible || computerVisible || restVisible;

  gameTime.update(delta, settingsOpen);
  if (ledger.advanceToDay(Math.floor(gameTime.getTotalMinutes() / 1440) + 1, economy.getMoney())) {
    if (computerVisible) renderDayBalances();
    saveWorldState();
  }
  updateMovement(delta, uiLocked);
  palletJack.update(delta);
  updateFirstPersonHands();
  updateGate(delta);
  delivery.update(delta, roomReady);
  if (computerVisible) {
    shippingCourierStatusRefresh += delta;
    if (shippingCourierStatusRefresh >= 0.2) {
      shippingCourierStatusRefresh = 0;
      renderShippingCouriers();
    }
  } else {
    shippingCourierStatusRefresh = 0;
  }
  furniture.updatePlacement(uiLocked);
  furniture.updatePackagePreview(carriedPackage);
  updateAssemblyProgress(delta);
  delivery.updateCourierBubble(settingsOpen);
  updateInteraction(uiLocked);
  updateWorldInteractionPrompt(uiLocked);
});

engine.runRenderLoop(() => scene.render());
queueMicrotask(() => {
  void finishLoadingRoom();
});

window.addEventListener("resize", () => engine.resize());
window.addEventListener("blur", () => keys.clear());

async function finishLoadingRoom() {
  const decorations = decorateRoomWithKenney(scene, shadows);
  void decorations.then(restoreSavedDoorStates, () => undefined);
  try {
    await Promise.race([
      Promise.all([decorations, delivery.loadModels()]),
      new Promise<never>((_, reject) => {
        window.setTimeout(() => reject(new Error("Przekroczono czas wczytywania modeli Kenney.")), 20000);
      }),
    ]);
  } catch (error) {
    console.warn("Hala została uruchomiona bez części dekoracji Kenney.", error);
    hud.loadingTitle.textContent = "Hala jest gotowa";
    hud.loadingDescription.textContent = "Część dekoracji nie została wczytana — mechanika nadal działa.";
    await new Promise<void>((resolve) => window.setTimeout(resolve, 1100));
    hud.deliveryStatus.classList.remove("hidden");
    hud.deliveryStatusText.textContent = "Błąd modeli Kenney — sprawdź konsolę F12";
  } finally {
    hud.loadingCard.classList.add("hidden");
    roomReady = true;
  }
}

async function ensureD7aStarterSet() {
  const starterIds = ["pallet-small", "pallet-euro", "pallet-jack"] as const;
  const missing = new Set<typeof starterIds[number]>(starterIds);
  for (const collider of furniture.getPlaceableColliders()) {
    const productId = collider.metadata?.productId as ProductId | undefined;
    if (productId === "pallet-small" || productId === "pallet-euro" || productId === "pallet-jack") missing.delete(productId);
  }
  const testPositions: Record<"pallet-small" | "pallet-euro" | "pallet-jack", Vector3> = {
    "pallet-small": new Vector3(2.15, 0.12, 0.55),
    "pallet-euro": new Vector3(3.45, 0.12, 0.55),
    "pallet-jack": new Vector3(4.7, 0.12, 0.55),
  };
  for (const productId of missing) {
    await furniture.spawnUnpackedProduct(productId, testPositions[productId]);
  }
}

function setupDesktopInput() {
  window.addEventListener("keydown", (event) => {
    if (event.code === "Escape") {
      if (delivery.isDialogueOpen()) delivery.closeCourierDialogue();
      else if (settings.isOpen()) settings.close();
      else if (restVisible) closeRestInterface();
      else if (computerVisible) closeComputer();
      else settings.open();
      return;
    }
    if (settings.isOpen() || restVisible) return;
    // Pola komputera muszą przyjmować cyfry bez przełączania hotbara i telefonu.
    if (computerVisible) return;

    if (event.code === "Tab" && !event.repeat && !computerVisible && !phoneVisible) {
      event.preventDefault();
      toggleOrdersPanel(); return;
    }
    if (/^Digit[1-5]$/.test(event.code)) {
      selectHotbarSlot(Number(event.code.slice(-1)));
      return;
    }

    keys.add(event.code);

    if (event.code === "KeyE" && !event.repeat) {
      if (delivery.isDialogueOpen()) {
        delivery.acceptSelfUnload();
        saveWorldState();
      } else if (palletJack.isDriving()) {
        palletJack.release();
        saveWorldState();
      } else if (furniture.isPlacing()) {
        if (tryPackPlacedLamp()) return;
        if (!furniture.placementRequiresAssembly()) confirmFurniturePlacement();
      } else if (!phoneVisible && !computerVisible) {
        // Zwykły ładunek odkładamy tym samym klawiszem, którym go podnosimy.
        // Interakcje z konkretnymi obiektami (paleta, karton, stojak) nadal
        // przechodzą do performInteraction().
        const interaction = activeInteraction?.metadata?.interaction as InteractionData | undefined;
        if (carriedPackage && !interaction) dropCarriedPackage();
        else performInteraction();
      }
      return;
    }

    if (event.code === "KeyR" && !event.repeat && !phoneVisible) {
      if (furniture.isPlacing()) {
        furniture.rotatePlacement();
      } else if (carriedPackage) {
        furniture.rotatePackagePreview();
        carriedPackage.rotation.y = 0.22 + furniture.getPackagePreviewState().rotationY;
      }
      return;
    }

    if (event.code === "KeyQ" && !event.repeat && !phoneVisible) {
      if (furniture.isPlacing()) {
        void furniture.cancelAssemblyPlacement().then((restoredToBox) => {
          if (restoredToBox) saveWorldState();
          else furniture.cancelPlacement();
        });
      } else if (palletJack.isDriving()) {
        palletJack.release();
        saveWorldState();
      }
      return;
    }

    if (event.code === "Space" && !event.repeat) {
      event.preventDefault();
      jumpRequested = true;
    }
  });

  window.addEventListener("keyup", (event) => keys.delete(event.code));

  hud.canvas.addEventListener("click", () => {
    if (
      !isCoarsePointer &&
      !settings.isOpen() &&
      !delivery.isDialogueOpen() &&
      !phoneVisible && !computerVisible && !restVisible &&
      document.pointerLockElement !== hud.canvas
    ) {
      void hud.canvas.requestPointerLock();
    }
  });

  document.addEventListener("pointerlockchange", () => {
    hud.pointerHint.classList.toggle("hidden", document.pointerLockElement === hud.canvas);
  });

  document.addEventListener("mousemove", (event) => {
    if (document.pointerLockElement !== hud.canvas) return;
    applyLookDelta(event.movementX, event.movementY, 0.0022);
  });

  document.addEventListener("mousedown", (event) => {
    if (
      (event.button === 0 || event.button === 2) &&
      document.pointerLockElement === hud.canvas &&
      !phoneVisible && !computerVisible && !restVisible &&
      !furniture.isPlacing()
    ) {
      if (event.button === 2) {
        event.preventDefault();
        if (palletJack.isDriving()) {
          const outcome = palletJack.lower();
          if (outcome === "lowered") saveWorldState();
          return;
        }
        if (tryPackHeldRollIntoBox()) return;
        if (tryCreateBoxStackFromHeldBox()) return;
        if ((activeInteraction?.metadata?.interaction as InteractionData | undefined)?.kind === "boxStack" && !carriedPackage) pickUpBoxStack();
        else if ((activeInteraction?.metadata?.interaction as InteractionData | undefined)?.kind === "packingTool" && !carriedPackage) takePackingRollFromHolder();
        else void tryTakeLastPackedItem();
      }
      else if (palletJack.isDriving()) {
        const outcome = palletJack.lift();
        if (outcome === "loose-load") showComputerToast("Najpierw zdejmij paczki z wideł");
        else if (outcome === "lifted") {
          fatigue.pumpJack(getPalletJackLoadKg());
          updateFatigueHud();
          saveWorldState();
        }
      }
      else if (selectedHotbarSlot === 1) unpackTargetedPackage();
      else if (selectedHotbarSlot >= 3) tryAttachLabelToPackage();
    }
  });
  hud.canvas.addEventListener("contextmenu", (event) => event.preventDefault());
}

function setupMobileInput() {
  let joystickPointerId: number | null = null;

  const updateJoystick = (event: PointerEvent) => {
    const bounds = hud.joystick.getBoundingClientRect();
    const centerX = bounds.left + bounds.width / 2;
    const centerY = bounds.top + bounds.height / 2;
    const maxDistance = bounds.width * 0.31;
    let dx = event.clientX - centerX;
    let dy = event.clientY - centerY;
    const distance = Math.hypot(dx, dy);
    if (distance > maxDistance) {
      dx = (dx / distance) * maxDistance;
      dy = (dy / distance) * maxDistance;
    }
    hud.joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    mobileInput.x = dx / maxDistance;
    mobileInput.y = dy / maxDistance;
  };

  const resetJoystick = () => {
    joystickPointerId = null;
    mobileInput.x = 0;
    mobileInput.y = 0;
    hud.joystickKnob.style.transform = "translate(-50%, -50%)";
  };

  hud.joystick.addEventListener("pointerdown", (event) => {
    joystickPointerId = event.pointerId;
    hud.joystick.setPointerCapture(event.pointerId);
    updateJoystick(event);
  });
  hud.joystick.addEventListener("pointermove", (event) => {
    if (event.pointerId === joystickPointerId) updateJoystick(event);
  });
  hud.joystick.addEventListener("pointerup", resetJoystick);
  hud.joystick.addEventListener("pointercancel", resetJoystick);

  hud.canvas.addEventListener("pointerdown", (event) => {
    if (restVisible || event.pointerType === "mouse" || event.clientX < window.innerWidth * 0.38) return;
    lookTouchId = event.pointerId;
    lookLastX = event.clientX;
    lookLastY = event.clientY;
    hud.canvas.setPointerCapture(event.pointerId);
  });
  hud.canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId !== lookTouchId) return;
    applyLookDelta(event.clientX - lookLastX, event.clientY - lookLastY, 0.0041);
    lookLastX = event.clientX;
    lookLastY = event.clientY;
  });
  const stopLook = (event: PointerEvent) => {
    if (event.pointerId === lookTouchId) lookTouchId = null;
  };
  hud.canvas.addEventListener("pointerup", stopLook);
  hud.canvas.addEventListener("pointercancel", stopLook);
}

function setupInteractionButton() {
  hud.interactionButton.addEventListener("click", (event) => {
    event.stopPropagation();
    if (furniture.isPlacing()) {
      if (tryPackPlacedLamp()) return;
      if (!furniture.placementRequiresAssembly()) confirmFurniturePlacement();
    } else if (carriedPackage && !activeInteraction) {
      dropCarriedPackage();
    } else {
      performInteraction();
    }
  });
}

function setupWorldSaveReset() {
  const resetButton = document.querySelector<HTMLButtonElement>("#save-reset");
  if (resetButton) {
    resetButton.style.pointerEvents = "auto";
    resetButton.addEventListener("pointerdown", (event) => event.stopPropagation());
  }
  resetButton?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!window.confirm("Czy na pewno chcesz rozpocząć nową grę? Obecny zapis świata zostanie usunięty.")) return;
    isResettingWorld = true;
    clearWorldSave();
    if (document.pointerLockElement) void document.exitPointerLock();
    window.location.reload();
  });
  hud.selfUnloadButton.addEventListener("click", () => window.queueMicrotask(saveWorldState));
  hud.placementConfirmButton.addEventListener("click", () => {
    if (!furniture.placementRequiresAssembly()) saveWorldState();
  });
}

function saveWorldState() {
  if (isResettingWorld || restoringWorld || autosaveBlocked) return;
  const safePackagePositions = new Map<Mesh, Vector3>();
  if (carriedPackage) {
    const position = camera.globalPosition.add(camera.getForwardRay().direction.scale(1.35));
    safePackagePositions.set(carriedPackage, new Vector3(position.x, 0.27, position.z));
  }
  const savedFurniture = furniture.exportState(safePackagePositions);
  persistWorldSave({
    totalGameMinutes: gameTime.getTotalMinutes(),
    money: economy.getMoney(),
    gateOpen,
    player: {
      x: player.position.x,
      y: player.position.y,
      z: player.position.z,
      cameraRotationY: camera.rotation.y,
    },
    doors: getDoorStates(),
    delivery: delivery.exportState(),
    orders: orders.exportState(),
    ledger: ledger.exportState(),
    fatigue: fatigue.getPercent(),
    fatigueModel: "activity-v1",
    heldLabels,
    ...savedFurniture,
  });
}

function getDoorStates(): Record<string, boolean> {
  return Object.fromEntries(
    SAVED_DOOR_NAMES.map((name) => [name, scene.getMeshByName(name)?.metadata?.opened === true]),
  );
}

function setDoorOpen(doorName: string, opened: boolean) {
  const door = scene.getMeshByName(doorName) as Mesh | null;
  if (!door) return;
  door.metadata.opened = opened;
  door.isVisible = false;
  door.checkCollisions = !opened;
  const leaves = (door.metadata.leaves as DoorLeaf[] | undefined) ?? [];
  for (const leaf of leaves) {
    leaf.node.rotation.y = opened ? leaf.openRotation : leaf.closedRotation;
  }
  const interaction = door.metadata.interaction as InteractionData | undefined;
  if (interaction) interaction.label = opened ? "Zamknij drzwi" : "Otwórz drzwi";
}

function restoreSavedDoorStates() {
  for (const [doorName, opened] of Object.entries(initialWorldSave?.doors ?? {})) {
    setDoorOpen(doorName, opened);
  }
}

function setupHotbar() {
  for (const slot of hud.hotbarSlots) {
    slot.addEventListener("click", (event) => {
      event.stopPropagation();
      selectHotbarSlot(Number(slot.dataset.slot));
    });
  }
}

function selectHotbarSlot(slotNumber: number) {
  if (slotNumber < 1 || slotNumber > 5) return;
  if (slotNumber >= 3 && heldLabels[slotNumber - 3] === null) return;
  if (slotNumber === 2 && selectedHotbarSlot === 2) {
    phoneVisible = !phoneVisible;
  } else {
    selectedHotbarSlot = slotNumber;
    phoneVisible = slotNumber === 2;
  }

  if (phoneVisible && furniture.isPlacing()) {
    furniture.cancelPlacement();
  }

  phoneInHand.setEnabled(phoneVisible);
  hud.phoneInterface.classList.toggle("open", phoneVisible);
  hud.phoneInterface.setAttribute("aria-hidden", String(!phoneVisible));
  hud.crosshair.classList.toggle("phone-hidden", phoneVisible);
  hud.pointerHint.classList.toggle("phone-hidden", phoneVisible);

  if (phoneVisible) {
    keys.clear();
    if (document.pointerLockElement === hud.canvas) void document.exitPointerLock();
    delivery.focusDashboardControl();
  } else if (!isCoarsePointer && document.pointerLockElement !== hud.canvas) {
    void hud.canvas.requestPointerLock();
  }

  for (const slot of hud.hotbarSlots) {
    slot.classList.toggle(
      "selected",
      Number(slot.dataset.slot) === selectedHotbarSlot && (selectedHotbarSlot !== 2 || phoneVisible),
    );
  }
}

function setupComputerInterface() {
  hud.computerCloseButton.addEventListener("click", closeComputer);
  hud.computerOffersTab.addEventListener("click", () => setComputerTab("offers"));
  hud.computerActiveOffersTab.addEventListener("click", () => setComputerTab("active-offers"));
  hud.computerOrdersTab.addEventListener("click", () => setComputerTab("orders"));
  hud.computerShippingTab.addEventListener("click", () => setComputerTab("shipping"));
  hud.computerFinancesTab.addEventListener("click", () => { setComputerTab("finances"); renderDayBalances(); });
  hud.offerProductLamp.addEventListener("click", () => showOfferEditor());
  hud.offerBack.addEventListener("click", () => showOfferProducts());
  hud.offerSaveButton.addEventListener("click", () => {
    const id = orders.saveOffer(Number(hud.offerQuantity.value), Number(hud.offerPrice.value), getLampStock(), editingOfferId);
    hud.offerConfirmation.textContent = id === null ? "Sprawdź cenę, ilość i dostępne sztuki w magazynie." : "";
    if (id !== null) { showOfferProducts(); renderActiveOffers(); setComputerTab("active-offers"); saveWorldState(); }
  });
  hud.activeOffersList.addEventListener("click", (event) => {
    if (!(event.target instanceof HTMLButtonElement)) return;
    const id = Number(event.target.dataset.offerId);
    if (!Number.isInteger(id)) return;
    if (event.target.dataset.action === "edit-offer") {
      const offer = orders.getState().offers.find((item) => item.id === id);
      if (!offer) return;
      editingOfferId = id;
      hud.offerQuantity.value = String(offer.quantity);
      hud.offerPrice.value = String(offer.unitPrice);
      showOfferEditor(id);
      setComputerTab("offers");
    } else if (event.target.dataset.action === "remove-offer") {
      orders.removeOffer(id);
      renderActiveOffers(); saveWorldState();
    }
  });
  hud.ordersList.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>("[data-order-id]");
    if (!button) return;
    const orderId = Number(button.dataset.orderId);
    if (!furniture.hasPlacedPrinter()) {
      showComputerToast("Kup i postaw drukarkę etykiet (sklep w telefonie)");
      return;
    }
    if (orders.queuePrintedLabel(orderId)) {
      showComputerToast(`Etykieta dla zamówienia #${orderId} czeka w drukarce`);
      renderOrders();
      saveWorldState();
    }
  });
  hud.courierCards.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>("[data-shipping-courier]");
    if (!button) return;
    const courier = button.dataset.shippingCourier as "FastBox" | "EcoPost";
    const requestResult = delivery.requestShippingCourier(courier);
    if (requestResult === "requested") {
      showComputerToast(`${courier} jest w drodze do strefy WYSYŁKA.`);
      renderShippingCouriers();
    } else if (requestResult === "busy") {
      showComputerToast("Kurier jest już w drodze lub czeka na placu.");
    }
  });
  hud.ordersPanelToggle.addEventListener("click", toggleOrdersPanel);
  hud.ordersPanelClose.addEventListener("click", () => setOrdersPanelVisible(false));
}

function setComputerTab(tab: "offers" | "active-offers" | "orders" | "shipping" | "finances") {
  hud.computerOffers.classList.toggle("hidden", tab !== "offers"); hud.computerActiveOffers.classList.toggle("hidden", tab !== "active-offers"); hud.computerOrders.classList.toggle("hidden", tab !== "orders"); hud.computerShipping.classList.toggle("hidden", tab !== "shipping"); hud.computerFinances.classList.toggle("hidden", tab !== "finances");
}
function openComputer() {
  computerVisible = true; keys.clear(); if (document.pointerLockElement === hud.canvas) void document.exitPointerLock();
  showOfferProducts();
  setComputerTab("offers"); renderActiveOffers(); renderOrders(); renderShippingCouriers(); hud.computerInterface.classList.add("open"); hud.computerInterface.setAttribute("aria-hidden", "false");
}
function closeComputer() { computerVisible = false; hud.computerInterface.classList.remove("open"); hud.computerInterface.setAttribute("aria-hidden", "true"); if (!isCoarsePointer) void hud.canvas.requestPointerLock(); }
function setupRestInterface() {
  hud.restNapButton.addEventListener("click", () => finishRest(60, 20));
  hud.restSleepButton.addEventListener("click", () => finishRest(6 * 60, 80));
  hud.restCancelButton.addEventListener("click", closeRestInterface);
}
function openRestInterface() {
  restVisible = true;
  keys.clear();
  if (document.pointerLockElement === hud.canvas) void document.exitPointerLock();
  hud.restInterface.classList.add("open");
  hud.restInterface.setAttribute("aria-hidden", "false");
}
function closeRestInterface() {
  restVisible = false;
  hud.restInterface.classList.remove("open");
  hud.restInterface.setAttribute("aria-hidden", "true");
  if (!isCoarsePointer) void hud.canvas.requestPointerLock();
}
function finishRest(minutes: number, recovery: number) {
  if (!restVisible || !roomReady) return;
  const nextMinute = gameTime.getTotalMinutes() + minutes;
  gameTime.setTotalMinutes(nextMinute);
  fatigue.rest(recovery);
  updateFatigueHud();
  ledger.advanceToDay(Math.floor(nextMinute / 1440) + 1, economy.getMoney());
  const arrived = orders.updateMarket(nextMinute, getLampStock());
  delivery.update(minutes * 2, roomReady);
  renderOrders();
  closeRestInterface();
  showComputerToast(`${minutes / 60 === 1 ? "Drzemka" : "Sen"}: minęło ${minutes / 60} godz., zmęczenie ${Math.round(fatigue.getPercent())}%${arrived.length ? ` • nowych zamówień: ${arrived.length}` : ""}.`);
  saveWorldState();
}
function renderDayBalances() {
  const state = ledger.getState();
  const days = [state.current, ...state.completed.slice().reverse()];
  hud.dayBalances.replaceChildren(...days.map((day) => {
    const row = document.createElement("article"); row.className = "day-balance-row";
    const title = document.createElement("strong"); title.textContent = `Dzień ${day.day}${day === state.current ? " • trwa" : ""}`;
    const details = document.createElement("span");
    const net = day.income - day.expenses;
    details.textContent = `Wpływy: ${economy.formatMoney(day.income)} • Wydatki: ${economy.formatMoney(day.expenses)} • Wynik: ${net >= 0 ? "+" : "−"}${economy.formatMoney(Math.abs(net))} • Saldo: ${economy.formatMoney(day === state.current ? economy.getMoney() : day.closingBalance ?? day.openingBalance)}`;
    row.append(title, details); return row;
  }));
}
function getLampStock() {
  const stock = furniture.exportState();
  return stock.furniture.filter((item) => item.productId === "lamp").length
    + stock.packages.filter((item) => item.productId === "lamp").reduce((sum, item) => sum + (item.quantity ?? 1), 0)
    + stock.openBoxes.reduce((sum, item) => sum + (item.productId === "lamp" ? item.quantity ?? 0 : 0) + (item.packedItems?.filter((id) => id === "lamp").length ?? 0), 0)
    + stock.sealedPackages.reduce((sum, item) => sum + item.packedItems.filter((id) => id === "lamp").length, 0)
    + stock.shippingPackages.reduce((sum, item) => sum + (orders.getState().orders.find((order) => order.id === item.shippingOrderId)?.quantity ?? 0), 0);
}
function showOfferProducts() {
  editingOfferId = undefined;
  hud.offerEditor.classList.add("hidden");
  hud.offerProductLamp.classList.remove("hidden");
  hud.offerConfirmation.textContent = "";
}
function showOfferEditor(id?: number) {
  editingOfferId = id;
  if (id === undefined) {
    hud.offerQuantity.value = "1";
    hud.offerPrice.value = String(getLampMarketPrice(gameTime.getTotalMinutes()));
  }
  hud.offerProductLamp.classList.add("hidden");
  hud.offerEditor.classList.remove("hidden");
  renderActiveOffers();
}
function renderActiveOffers() {
  const available = Math.max(0, getLampStock() - orders.reservedQuantity() - orders.listedQuantity(editingOfferId));
  hud.offerStock.textContent = String(available);
  hud.offerMarketPrice.textContent = `$${getLampMarketPrice(gameTime.getTotalMinutes())}`;
  hud.offerQuantity.max = String(available);
  hud.offerSaveButton.disabled = available < 1;
  const offers = orders.getState().offers;
  if (offers.length === 0) {
    hud.activeOffersList.textContent = "Brak aktywnych ofert.";
    return;
  }
  hud.activeOffersList.replaceChildren(...offers.map((offer) => {
    const row = document.createElement("div"); row.className = "active-offer-row";
    const details = document.createElement("span");
    details.textContent = `#${offer.id} • Lampka • ${offer.quantity} szt. • $${offer.unitPrice}/szt.`;
    const edit = document.createElement("button"); edit.type = "button"; edit.dataset.action = "edit-offer"; edit.dataset.offerId = String(offer.id); edit.textContent = "Zmień";
    const remove = document.createElement("button"); remove.type = "button"; remove.dataset.action = "remove-offer"; remove.dataset.offerId = String(offer.id); remove.textContent = "Usuń";
    row.append(details, edit, remove);
    return row;
  }));
}
function renderOrders() {
  const state = orders.getState();
  const activeOrders = state.orders.filter((order) => order.status !== "shipped");
  const shippedCount = state.orders.length - activeOrders.length;
  hud.shippedOrdersCount.textContent = `Wysłane łącznie: ${shippedCount}`;
  hud.ordersList.replaceChildren(...activeOrders.map((order) => {
    const row = document.createElement("div"); row.className = "order-row";
    const text = document.createElement("span"); text.textContent = `#${order.id} • ${order.quantity}× Lampka • ${order.courier} • $${order.payout} • ${order.status === "pending" ? "Do spakowania" : order.status === "packed" ? "Spakowane" : "Wysłane"}`; row.append(text);
    if (order.status === "pending") { const button = document.createElement("button"); button.type = "button"; button.dataset.orderId = String(order.id); button.disabled = orders.isLabelPrinted(order.id); button.textContent = orders.isLabelPrinted(order.id) ? "Wydrukowano" : "Drukuj etykietę"; row.append(button); } return row;
  }));
  const tracked = state.orders.find((order) => order.id === state.trackedOrderId);
  hud.trackedOrder.classList.toggle("hidden", !tracked);
  hud.trackedOrder.textContent = tracked ? `ŚLEDZONE #${tracked.id} • ${tracked.courier} • ${tracked.status === "pending" ? "DO SPAKOWANIA" : "SPAKOWANE"}` : "";
  for (const [index, slot] of hud.pocketSlots.entries()) {
    const labelOrder = heldLabels[index] === null ? null : state.orders.find((order) => order.id === heldLabels[index]);
    slot.classList.toggle("has-label", Boolean(labelOrder));
    slot.querySelector("em")!.textContent = labelOrder ? `#${labelOrder.id} • ${labelOrder.courier}` : "";
  }
  hud.ordersPanelList.replaceChildren(...state.orders.map((order) => { const row = document.createElement("div"); row.className = "order-row"; row.textContent = `#${order.id} • ${order.courier} • ${order.status === "pending" ? "Do spakowania" : order.status === "packed" ? "Spakowane" : "Wysłane"}${tracked?.id === order.id ? " • ETYKIETA" : ""}`; return row; }));
}

function renderShippingCouriers() {
  const courierNames = ["FastBox", "EcoPost"] as const;
  hud.courierCards.replaceChildren(...courierNames.map((courier) => {
    const status = delivery.getShippingCourierStatus(courier);
    const card = document.createElement("article"); card.className = "courier-card";
    const name = document.createElement("h3"); name.textContent = courier;
    const details = document.createElement("p"); details.textContent = `Podjazd: $${status.fee} • przyjazd: ${status.arrivalSeconds} s`;
    const packages = document.createElement("p"); packages.className = "courier-card__ready"; packages.textContent = `W strefie WYSYŁKA: ${status.packageCount} ${status.packageCount === 1 ? "paczka" : "paczki"}`;
    const button = document.createElement("button"); button.type = "button"; button.dataset.shippingCourier = courier;
    if (status.vanPhase === "arriving" && status.secondsRemaining !== null) {
      button.disabled = true;
      button.textContent = `${courier} za ${Math.max(1, Math.ceil(status.secondsRemaining))} s`;
    } else if (status.vanPhase === "waiting") {
      button.disabled = true;
      button.textContent = "Kurier czeka przy bramie";
    } else if (status.vanPhase === "departing") {
      button.disabled = true;
      button.textContent = "Kurier odjeżdża";
    } else if (status.activeCourier !== null) {
      button.disabled = true;
      button.textContent = `${status.activeCourier} obsługiwany`;
    } else {
      const canAfford = economy.canAfford(status.fee);
      button.disabled = status.packageCount < 1 || !canAfford;
      button.textContent = canAfford ? "Wezwij kuriera" : "Za mało środków";
    }
    card.append(name, details, packages, button);
    return card;
  }));
}

function showComputerToast(message: string) { hud.computerToast.textContent = message; hud.computerToast.classList.add("visible"); if (toastTimeout) window.clearTimeout(toastTimeout); toastTimeout = window.setTimeout(() => hud.computerToast.classList.remove("visible"), 2600); }
function setOrdersPanelVisible(visible: boolean) { ordersPanelVisible = visible; hud.ordersPanel.classList.toggle("open", visible); hud.ordersPanel.setAttribute("aria-hidden", String(!visible)); }
function toggleOrdersPanel() { setOrdersPanelVisible(!ordersPanelVisible); }

function applyLookDelta(deltaX: number, deltaY: number, sensitivity: number) {
  const adjustedSensitivity = sensitivity * settings.getSettings().mouseSensitivity;
  camera.rotation.y += deltaX * adjustedSensitivity;
  camera.rotation.x = Math.max(-1.35, Math.min(1.35, camera.rotation.x + deltaY * adjustedSensitivity));
}

function updateMovement(delta: number, uiLocked: boolean) {
  if (uiLocked) return;

  const keyboardX =
    Number(keys.has("KeyD") || keys.has("ArrowRight")) - Number(keys.has("KeyA") || keys.has("ArrowLeft"));
  const keyboardY =
    Number(keys.has("KeyS") || keys.has("ArrowDown")) - Number(keys.has("KeyW") || keys.has("ArrowUp"));
  const inputX = Math.max(-1, Math.min(1, keyboardX + mobileInput.x));
  const inputY = Math.max(-1, Math.min(1, keyboardY + mobileInput.y));

  if (palletJack.isDriving()) {
    const distanceMetres = palletJack.drive(-inputY, inputX, delta);
    if (distanceMetres > 0) {
      fatigue.addTravel(distanceMetres, "pallet-jack", getPalletJackLoadKg());
      updateFatigueHud();
    }
    const grounded = isPlayerGrounded();
    if (grounded && !jumpRequested && verticalVelocity <= 0) {
      verticalVelocity = 0;
      return;
    }
    if (grounded && jumpRequested) verticalVelocity = 4.7;
    jumpRequested = false;
    verticalVelocity -= 12.8 * delta;
    if (verticalVelocity !== 0) player.moveWithCollisions(new Vector3(0, verticalVelocity * delta, 0));
    return;
  }

  const length = Math.hypot(inputX, inputY);

  if (length > 0.05) {
    const normalizedX = inputX / Math.max(1, length);
    const normalizedY = inputY / Math.max(1, length);
    const yaw = camera.rotation.y;
    const forward = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const sprinting = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const speed = sprinting ? 4.4 : 2.75;
    const beforeX = player.position.x;
    const beforeZ = player.position.z;
    const movement = forward.scale(-normalizedY).add(right.scale(normalizedX)).scale(speed * fatigue.movementFactor(sprinting) * delta);
    player.moveWithCollisions(movement);
    const placementId = furniture.getPlacement()?.productId;
    const carriedKg = carriedPackage ? getObjectWeightKg(carriedPackage) : placementId ? PRODUCTS[placementId].weightKg : 0;
    fatigue.addTravel(Math.hypot(player.position.x - beforeX, player.position.z - beforeZ), sprinting ? "sprint" : "walk", carriedKg);
    updateFatigueHud();
  }

  const grounded = isPlayerGrounded();
  if (grounded && !jumpRequested && verticalVelocity <= 0) {
    verticalVelocity = 0;
    return;
  }
  if (grounded && jumpRequested) verticalVelocity = 4.7;
  jumpRequested = false;
  verticalVelocity -= 12.8 * delta;
  if (verticalVelocity !== 0) player.moveWithCollisions(new Vector3(0, verticalVelocity * delta, 0));
}

function updateFirstPersonHands() {
  if (furniture.isPlacing()) {
    firstPersonHands.setMode("hidden");
  } else if (palletJack.isDriving()) {
    firstPersonHands.setMode("hidden");
  } else if (carriedPackage?.metadata?.rollType) {
    firstPersonHands.setMode("tape");
  } else if (carriedPackage) {
    firstPersonHands.setMode("hidden");
  } else if (phoneVisible) {
    firstPersonHands.setMode("phone");
  } else if (selectedHotbarSlot === 1) {
    firstPersonHands.setMode("knife");
  } else if (selectedHotbarSlot >= 3) {
    firstPersonHands.setMode("label");
  } else {
    firstPersonHands.setMode("hidden");
  }
}

function isPlayerGrounded() {
  const origin = player.position.add(new Vector3(0, 0.05, 0));
  const groundRay = new Ray(origin, Vector3.Down(), 0.98);
  const hit = scene.pickWithRay(groundRay, (mesh) => mesh !== player && mesh.checkCollisions && mesh.isEnabled());
  return Boolean(hit?.hit);
}

function getObjectWeightKg(object: Mesh) {
  const metadata = object.metadata as Record<string, unknown> | null;
  if (!metadata) return 0;
  const orderId = metadata.shippingOrderId;
  const order = typeof orderId === "number" ? orders.getState().orders.find((item) => item.id === orderId) : undefined;
  return getCargoWeightKg(metadata, order);
}

function getPalletJackLoadKg() {
  return palletJack.getLoadMeshes().reduce((total, item) => total + getObjectWeightKg(item), 0);
}

function chargeHandling(object: Mesh) {
  fatigue.handleLoad(getObjectWeightKg(object));
  updateFatigueHud();
}

function updateGate(delta: number) {
  const targetY = gateOpen ? 3.35 : 0;
  const current = room.gateRoot.position.y;
  room.gateRoot.position.y += (targetY - current) * Math.min(1, delta * 3.2);
}

function updateInteraction(uiLocked: boolean) {
  if (uiLocked) {
    activeInteraction = null;
    hud.interactionButton.disabled = true;
    hud.interactionLabel.textContent = phoneVisible ? "Telefon jest otwarty" : "Podejdź bliżej";
    hud.crosshair.classList.remove("active");
    return;
  }

  const activePlacement = furniture.getPlacement();
  if (activePlacement) {
    if (palletJack.isDriving()) {
    activeInteraction = null;
    hud.interactionButton.disabled = false;
    hud.interactionLabel.textContent = "[E] ODSTAW PALECIAK • W/S: JAZDA • A/D: SKRĘT • LPM: PODNIEŚ • PPM: OPUŚĆ";
    hud.crosshair.classList.remove("active");
    return;
  }

  activeInteraction = getInteractionTarget();
    if (activePlacement.productId === "lamp" && activeInteraction?.metadata?.openBox === true) {
      hud.interactionButton.disabled = false;
      hud.interactionLabel.textContent = "WŁÓŻ DO KARTONU: LAMPKA";
      hud.crosshair.classList.add("active");
      return;
    }
    activeInteraction = null;
    hud.interactionButton.disabled = !activePlacement.valid;
    hud.interactionLabel.textContent = activePlacement.valid ? "Postaw mebel" : "Kolizja";
    hud.crosshair.classList.toggle("active", activePlacement.valid);
    return;
  }

  activeInteraction = getInteractionTarget();

  const canDrop = Boolean(carriedPackage);
  const canCreateBoxStack = isHeldEmptyOpenBox() && furniture.getPackageDropPosition(carriedPackage ?? undefined) !== null;
  const data = activeInteraction?.metadata?.interaction as InteractionData | undefined;
  if (data?.kind === "package" && activeInteraction) {
    const productId = activeInteraction.metadata.productId as ProductId | undefined;
    const heldFillerType = carriedPackage?.metadata?.fillerPortion === true ? carriedPackage.metadata.fillerType as "filler-thin" | "filler-bubble" | "filler-thick" : undefined;
    if (activeInteraction.metadata.fillerBag === true) {
      const fillerType = activeInteraction.metadata.fillerType;
      data.label = heldFillerType === fillerType
        ? "[E] ODŁÓŻ WYPEŁNIACZ DO WORKA"
        : furniture.getFillerBagLabel(activeInteraction as Mesh);
    } else if (activeInteraction.metadata.openBox === true) {
      const boxSize = activeInteraction.metadata.boxSize as "S" | "M" | "L";
      const packedItems = (activeInteraction.metadata.packedItems as string[] | undefined) ?? [];
      const quantity = (activeInteraction.metadata.quantity as number | undefined) ?? (productId ? 1 : 0);
      if (carriedPackage?.metadata?.rollType) {
        data.label = carriedPackage.metadata.rollType === "tape" && packedItems.length > 0
          ? `${getOpenBoxText(boxSize, packedItems)} • [E] ZAKLEJ • [PPM] WŁÓŻ ROLKĘ`
          : `${getOpenBoxText(boxSize, packedItems)} • [E/PPM] WŁÓŻ ROLKĘ`;
      } else if (heldFillerType && packedItems.length > 0) {
        data.label = activeInteraction.metadata.fillerType ? `${getOpenBoxText(boxSize, packedItems)} • WYPEŁNIACZ JEST JUŻ W ŚRODKU` : `${getOpenBoxText(boxSize, packedItems)} • [E] WŁÓŻ WYPEŁNIACZ`;
      } else if (packedItems.length > 0) {
        data.label = `${getOpenBoxText(boxSize, packedItems)} • [PPM] WYJMIJ OSTATNIĄ SZTUKĘ`;
      } else {
      const requiresAssembly = productId && (PRODUCTS[productId] as ProductDefinition).requiresAssembly === true;
      data.label = productId
        ? `[E] ${requiresAssembly ? "WYJMIJ DO ZŁOŻENIA" : "WYJMIJ"}: ${PRODUCTS[productId].name.toUpperCase()} (pozostało: ${quantity})`
        : `PODNIEŚ: PUSTY KARTON (${boxSize})`;
      }
    } else if (activeInteraction.metadata.sealedPackage === true) {
      const heldType = carriedPackage?.metadata?.rollType as "tape" | "white" | "black" | undefined;
      const wrapText = [Number(activeInteraction.metadata.whiteWrapLayers ?? 0) > 0 ? `BIAŁY STRETCH ×${activeInteraction.metadata.whiteWrapLayers}` : "", Number(activeInteraction.metadata.blackWrapLayers ?? 0) > 0 ? `CZARNY STRETCH ×${activeInteraction.metadata.blackWrapLayers}` : ""].filter(Boolean).join(" • ");
      const labelOrder = selectedHotbarSlot >= 3 ? getSelectedHeldLabelOrder() : null;
      data.label = heldType === "white" || heldType === "black" ? `[E] OWIŃ PACZKĘ: ${heldType === "white" ? "BIAŁY" : "CZARNY"} STRETCH` : `ZAKLEJONA PACZKA${wrapText ? ` • ${wrapText}` : ""} • BEZPIECZEŃSTWO: ${activeInteraction.metadata.safetyPercent ?? 40}%${labelOrder ? ` • [LPM] NAKLEJ ETYKIETĘ #${labelOrder.id}` : " • WYBIERZ ETYKIETĘ [3–5]"}`;
    } else if (activeInteraction.metadata.shippingOrderId !== undefined) {
      const wrapText = [Number(activeInteraction.metadata.whiteWrapLayers ?? 0) > 0 ? `BIAŁY STRETCH ×${activeInteraction.metadata.whiteWrapLayers}` : "", Number(activeInteraction.metadata.blackWrapLayers ?? 0) > 0 ? `CZARNY STRETCH ×${activeInteraction.metadata.blackWrapLayers}` : ""].filter(Boolean).join(" • ");
      data.label = `PACZKA #${activeInteraction.metadata.shippingOrderId} • ${activeInteraction.metadata.shippingCourier}${wrapText ? ` • ${wrapText}` : ""} • BEZPIECZEŃSTWO: ${activeInteraction.metadata.safetyPercent ?? 40}%`;
    } else if (productId) {
      const quantity = (activeInteraction.metadata.quantity as number | undefined) ?? 1;
      const boxSize = activeInteraction.metadata.boxSize as "S" | "M" | "L" | undefined;
      const packageName = `${PRODUCTS[productId].name.toUpperCase()}${quantity > 1 ? ` ×${quantity}` : ""}${boxSize ? ` (${boxSize})` : ""}`;
      data.label = selectedHotbarSlot === 1
        ? `PODNIEŚ • [LPM] ROZPAKUJ: ${packageName}`
        : `Podnieś: ${packageName}`;
    }
  } else if (data?.kind === "boxStack" && activeInteraction) {
    const size = activeInteraction.metadata.boxSize as "S" | "M" | "L";
    const remaining = Number(activeInteraction.metadata.remainingCount ?? 0);
    if (activeInteraction.metadata.foldedBundle === true) {
      const max = ({ S: 4, M: 3, L: 2 } as const)[size];
      const wrapText = [Number(activeInteraction.metadata.whiteWrapLayers ?? 0) > 0 ? `BIAŁY ×${activeInteraction.metadata.whiteWrapLayers}` : "", Number(activeInteraction.metadata.blackWrapLayers ?? 0) > 0 ? `CZARNY ×${activeInteraction.metadata.blackWrapLayers}` : ""].filter(Boolean).join(" • ");
      data.label = isHeldEmptyOpenBox() ? `[E] ZŁÓŻ I DOŁÓŻ KARTON ${size} (${remaining}/${max})`
        : carriedPackage?.metadata?.rollType === "white" || carriedPackage?.metadata?.rollType === "black" ? `[E] OWIŃ ZŁOŻONE KARTONY ${size}`
        : `ZŁOŻONE KARTONY ${size} ×${remaining}/${max}${wrapText ? ` • ${wrapText}` : ""} • BEZPIECZEŃSTWO: ${activeInteraction.metadata.safetyPercent ?? 70}% • [E] PODNIEŚ`;
      hud.interactionButton.disabled = false;
      hud.interactionLabel.textContent = data.label;
      hud.crosshair.classList.add("active");
      return;
    }
    const heldEmptyBox = carriedPackage?.metadata?.openBox === true &&
      carriedPackage.metadata?.boxSize === size &&
      !carriedPackage.metadata?.productId &&
      Number(carriedPackage.metadata?.quantity ?? 0) === 0 &&
      ((carriedPackage.metadata?.packedItems as string[] | undefined) ?? []).length === 0;
    data.label = heldEmptyBox
      ? "[E] ODŁÓŻ KARTON NA STOS"
      : `[E] WEŹ KARTON ${size} (pozostało: ${remaining}) • [PPM] PRZENIEŚ STOS`;
  } else if (data?.kind === "stretchRoll" && activeInteraction) {
    const type = activeInteraction.metadata.rollType as "tape" | "white" | "black";
    data.label = `PODNIEŚ: ${type === "tape" ? "TAŚMA PAKOWA" : `${type === "white" ? "BIAŁY" : "CZARNY"} STRETCH`} (${activeInteraction.metadata.percent ?? 100}%)`;
  } else if (data?.kind === "packingTool" && activeInteraction) {
    const heldType = carriedPackage?.metadata?.rollType as "tape" | "white" | "black" | undefined;
    data.label = heldType && activeInteraction.metadata?.packingToolSlot !== undefined
      ? "[E] ZAŁÓŻ ROLKĘ"
      : furniture.getPackingToolLabel(activeInteraction as Mesh);
  } else if (data?.kind === "palletJack" && activeInteraction) {
    data.label = carriedPackage
      ? "[E] POŁÓŻ PACZKĘ NA WIDŁACH"
      : palletJack.isDriving() ? "[E] ODSTAW PALECIAK • W/S: JAZDA • A/D: SKRĘT • LPM: PODNIEŚ • PPM: OPUŚĆ" : "[E] CHWYĆ PALECIAK";
  } else if (data?.kind === "furniture" && activeInteraction) {
    const productId = activeInteraction.metadata.productId as ProductId;
    const isPallet = productId === "pallet-small" || productId === "pallet-euro";
    data.label = productId === "packing-table" && isHeldEmptyOpenBox() ? "[E] ZŁÓŻ PUSTY KARTON NA STOLE"
      : productId === "printer" ? orders.getState().printedLabelQueue.length > 0
      ? `[E] ODBIERZ ETYKIETĘ (w drukarce: ${orders.getState().printedLabelQueue.length})`
      : "DRUKARKA ETYKIET (brak wydruków)"
      : productId === "computer" ? "UŻYJ KOMPUTERA"
      : isPallet && furniture.isPalletOverturned(activeInteraction as Mesh) ? "[E] POSTAW PALETĘ"
      : isPallet && carriedPackage ? "[E] POŁÓŻ ŁADUNEK NA PALECIE"
      : isPallet && furniture.isPalletLoaded(activeInteraction as Mesh) ? "ZAŁADOWANA PALETA — UŻYJ PALECIAKA"
      : isPallet ? "[E] PRZESTAW PALETĘ • R: OBRÓĆ"
      : performance.now() < shelfMoveBlockedUntil
      ? "Najpierw zdejmij rzeczy z regału"
      : `PRZESTAW: ${PRODUCTS[productId].name}`;
  }
  hud.interactionButton.disabled = !data && !canDrop;
  hud.interactionLabel.textContent = data?.label ?? (canCreateBoxStack ? "[PPM] ZŁÓŻ W STOS (1 SZT.)" : canDrop ? "[E] Odłóż paczkę" : "Podejdź bliżej");
  hud.crosshair.classList.toggle("active", Boolean(data) || canCreateBoxStack);
}

function updateWorldInteractionPrompt(uiLocked: boolean) {
  if (!settings.getSettings().showInteractionHints || uiLocked || furniture.isPlacing()) {
    hideWorldInteractionPrompt();
    return;
  }

  if (carriedPackage) {
    const data = activeInteraction?.metadata?.interaction as InteractionData | undefined;
    const target = activeInteraction;
    if (
      target &&
      data &&
      (data.kind === "boxStack" ||
        data.kind === "packingTool" ||
        data.kind === "palletJack" ||
        (data.kind === "furniture" && target.metadata?.productId === "packing-table" && isHeldEmptyOpenBox()) ||
        (data.kind === "package" && (carriedPackage.metadata?.rollType || carriedPackage.metadata?.fillerPortion === true)))
    ) {
      const center = target.getBoundingInfo().boundingSphere.centerWorld.add(new Vector3(0, 0.45, 0));
      showWorldInteractionPrompt(center, "E", data.label.toUpperCase());
      return;
    }
    const canDrop = furniture.getPackageDropPosition(carriedPackage) !== null;
    const canCreateBoxStack = isHeldEmptyOpenBox() && canDrop;
    showWorldInteractionPrompt(
      carriedPackage.getAbsolutePosition().add(new Vector3(0, 0.42, 0)),
      canCreateBoxStack ? "PPM" : "E",
      canCreateBoxStack ? "ZŁÓŻ W STOS (1 SZT.) • E: ODŁÓŻ" : canDrop ? "ODŁÓŻ PACZKĘ (E • R: OBRÓĆ)" : "ODŁÓŻ PACZKĘ",
    );
    return;
  }

  const data = activeInteraction?.metadata?.interaction as InteractionData | undefined;
  if (!activeInteraction || !data || data.kind === "courier") {
    hideWorldInteractionPrompt();
    return;
  }

  const center = activeInteraction.getBoundingInfo().boundingSphere.centerWorld.add(new Vector3(0, 0.55, 0));
  showWorldInteractionPrompt(center, "E", data.label.toUpperCase());
}

function getInteractionTarget() {
  const ray = new Ray(camera.globalPosition, camera.getForwardRay().direction, 3.6);
  const hits = (scene.multiPickWithRay(ray, (mesh) => mesh.isPickable && mesh.isEnabled()) ?? [])
    .filter((hit) => hit.hit && hit.pickedMesh)
    .sort((first, second) => first.distance - second.distance);
  const interactionTargets = hits
    .map((hit) => resolveInteractionMesh(hit.pickedMesh!))
    .filter((mesh): mesh is Mesh => mesh !== null);
  const preferredTarget = interactionTargets.find((mesh) => {
    const data = mesh.metadata?.interaction as InteractionData | undefined;
    if (data?.kind === "package" || data?.kind === "boxStack" || data?.kind === "stretchRoll") return true;
    const productId = mesh.metadata?.productId as ProductId | undefined;
    const definition: ProductDefinition | undefined = productId === undefined ? undefined : PRODUCTS[productId];
    return data?.kind === "furniture" && definition?.canPlaceOnSurface === true;
  });
  return preferredTarget ?? interactionTargets[0] ?? null;
}

function resolveInteractionMesh(mesh: AbstractMesh) {
  let node: AbstractMesh | null = mesh;
  while (node) {
    const collider = node.metadata?.furnitureCollider as Mesh | undefined;
    if (collider) return collider;
    if (node.metadata?.interaction) return node as Mesh;
    node = node.parent as AbstractMesh | null;
  }
  return null;
}

function showWorldInteractionPrompt(worldPosition: Vector3, key: string, label: string) {
  const viewport = camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight());
  const screenPosition = Vector3.Project(worldPosition, Matrix.Identity(), scene.getTransformMatrix(), viewport);
  if (screenPosition.z < 0 || screenPosition.z > 1) {
    hideWorldInteractionPrompt();
    return;
  }
  hud.worldInteractionKey.textContent = key;
  hud.worldInteractionLabel.textContent = label;
  hud.worldInteractionPrompt.style.left = `${screenPosition.x}px`;
  hud.worldInteractionPrompt.style.top = `${screenPosition.y}px`;
  hud.worldInteractionPrompt.classList.add("visible");
  hud.worldInteractionPrompt.setAttribute("aria-hidden", "false");
}

function hideWorldInteractionPrompt() {
  hud.worldInteractionPrompt.classList.remove("visible");
  hud.worldInteractionPrompt.setAttribute("aria-hidden", "true");
}

function performInteraction() {
  const data = activeInteraction?.metadata?.interaction as InteractionData | undefined;
  if (!data || !activeInteraction) return;

  if (data.kind === "gate") {
    gateOpen = !gateOpen;
    const label = gateOpen ? "Zamknij bramę" : "Otwórz bramę";
    for (const panel of gateSwitches) panel.metadata.interaction.label = label;
    saveWorldState();
    return;
  }

  if (data.kind === "door") {
    const door = activeInteraction.metadata.door as Mesh;
    const opened = door.metadata.opened !== true;
    setDoorOpen(door.name, opened);
    saveWorldState();
    return;
  }

  if (data.kind === "rest") {
    if (carriedPackage) { showComputerToast("Najpierw odłóż trzymany przedmiot."); return; }
    if (!roomReady) return;
    openRestInterface();
    return;
  }

  if (data.kind === "courier") {
    delivery.openCourierDialogue();
    return;
  }

  if (data.kind === "shippingCourier") {
    delivery.handOverShippingPackages();
    return;
  }

  if (data.kind === "palletJack") {
    const jack = activeInteraction as Mesh;
    if (carriedPackage) {
      const outcome = furniture.tryPlaceOnForks(carriedPackage, jack);
      if (outcome === "loaded") {
        chargeHandling(carriedPackage);
        carriedPackage = null;
        saveWorldState();
      } else {
        showComputerToast("Na samych widłach zmieścisz max 2 paczki — użyj palety");
      }
      return;
    }
    if (palletJack.begin(jack)) activeInteraction = null;
    return;
  }

  if (data.kind === "furniture" && furniture.uprightPallet(activeInteraction as Mesh)) {
    saveWorldState();
    return;
  }

  if (data.kind === "furniture" && carriedPackage && (activeInteraction.metadata?.productId === "pallet-small" || activeInteraction.metadata?.productId === "pallet-euro")) {
    dropCarriedPackage();
    return;
  }

  if (isHeldEmptyOpenBox() && (activeInteraction.metadata?.productId === "packing-table" || activeInteraction.metadata?.foldedBundle === true)) {
    const box = carriedPackage!;
    const weightKg = getObjectWeightKg(box);
    const result = furniture.foldEmptyBoxOnPackingTable(box, activeInteraction as Mesh);
    if (result === "folded") { fatigue.handleLoad(weightKg); updateFatigueHud(); carriedPackage = null; saveWorldState(); }
    else if (result === "full") showComputerToast("Ten pakiet ma już maksymalną liczbę kartonów.");
    else if (result === "different-size") showComputerToast("Na tym stole leży pakiet kartonów innego rozmiaru.");
    else if (result === "wrapped") showComputerToast("Owijałeś już ten pakiet — zacznij nowy na wolnym stole.");
    return;
  }

  if (data.kind === "packingTool") {
    const tool = activeInteraction as Mesh;
    const heldType = carriedPackage?.metadata?.rollType as "tape" | "white" | "black" | undefined;
    const heldRoll = carriedPackage;
    const installResult = heldType && heldRoll ? furniture.installPackingRoll(tool, heldType, Number(heldRoll.metadata.percent ?? 100)) : null;
    if (installResult === "installed") {
      const installedRoll = heldRoll;
      if (installedRoll) chargeHandling(installedRoll);
      installedRoll?.dispose(false, false);
      carriedPackage = null;
      saveWorldState();
      return;
    }
    if (installResult === "stretch-only") {
      showComputerToast("Ten stojak jest na folię stretch");
      return;
    }
    if (installResult === "tape-only") {
      showComputerToast("Ten uchwyt jest na taśmy pakowe");
      return;
    }
    const outcome = furniture.usePackingTool(tool);
    if (outcome.result === "limit") {
      showComputerToast("Maksymalnie 3 warstwy stretcha na paczkę");
      return;
    }
    if (outcome.result !== "none") saveWorldState();
    return;
  }

  if ((data.kind === "furniture" || data.kind === "computer") && activeInteraction.metadata.productId === "computer") {
    openComputer();
    return;
  }

  if (data.kind === "furniture" && activeInteraction.metadata.productId === "printer") {
    const freeSlot = heldLabels.findIndex((label) => label === null);
    if (freeSlot === -1) {
      showComputerToast("Sloty 3–5 są pełne (max 3 etykiety)");
      return;
    }
    const labelOrderId = orders.takePrintedLabel();
    if (labelOrderId === null) return;
    heldLabels[freeSlot] = labelOrderId;
    renderOrders();
    saveWorldState();
    return;
  }

  if (data.kind === "boxStack" && carriedPackage?.metadata?.openBox === true) {
    if (furniture.returnEmptyBoxToStack(carriedPackage, activeInteraction as Mesh)) {
      chargeHandling(carriedPackage);
      carriedPackage = null;
      saveWorldState();
    }
    return;
  }

  if (data.kind === "boxStack" && !carriedPackage) {
    if (activeInteraction.metadata.foldedBundle === true) { holdPhysicalObject(activeInteraction as Mesh); return; }
    const stack = activeInteraction as Mesh;
    activeInteraction = null;
    void furniture.takeBoxFromStack(stack).then((taken) => { if (taken instanceof Mesh) holdPhysicalObject(taken); if (taken) saveWorldState(); });
    return;
  }

  if (data.kind === "stretchRoll" && !carriedPackage) {
    chargeHandling(activeInteraction as Mesh);
    carriedPackage = activeInteraction as Mesh;
    carriedPackage.checkCollisions = false;
    carriedPackage.isPickable = false;
    carriedPackage.parent = camera;
    carriedPackage.position = new Vector3(0.42, -0.42, 1.12);
    carriedPackage.rotation = new Vector3(0.12, 0.22, 0);
    furniture.resetPackagePreview();
    return;
  }

  if ((data.kind === "package" || activeInteraction.metadata.foldedBundle === true) && carriedPackage?.metadata?.rollType) {
    if (activeInteraction.metadata.openBox === true && (carriedPackage.metadata.rollType !== "tape" || !((activeInteraction.metadata.packedItems as string[] | undefined)?.length))) {
      tryPackHeldRollIntoBox();
      return;
    }
    const roll = carriedPackage;
    const outcome = furniture.useHeldRoll(roll, activeInteraction as Mesh);
    if (outcome === "limit") {
      showComputerToast("Maksymalnie 3 warstwy stretcha na paczkę");
      return;
    }
    if (outcome) {
      if (roll.isDisposed()) carriedPackage = null;
      saveWorldState();
    }
    return;
  }

  if (data.kind === "package" && carriedPackage?.metadata?.fillerPortion === true) {
    const target = activeInteraction as Mesh;
    if (target.metadata.fillerBag === true) {
      if (furniture.returnFillerPortion(carriedPackage, target)) {
        chargeHandling(carriedPackage);
        carriedPackage = null;
        saveWorldState();
      }
      return;
    }
    if (target.metadata.openBox === true) {
      if (furniture.addFillerToBox(carriedPackage, target)) {
        chargeHandling(carriedPackage);
        carriedPackage = null;
        saveWorldState();
      }
      return;
    }
  }

  if (data.kind === "package" && !carriedPackage) {
    if (activeInteraction.metadata.fillerBag === true) {
      const portion = furniture.takeFillerPortion(activeInteraction as Mesh);
      if (portion) {
        holdPhysicalObject(portion);
        saveWorldState();
      }
      return;
    }
    if (activeInteraction.metadata.sealedPackage === true && tryAttachLabelToPackage()) return;
    if (activeInteraction.metadata.openBox === true && activeInteraction.metadata.productId) {
      const box = activeInteraction as Mesh;
      activeInteraction = null;
      void furniture.takeOpenBoxItem(box).then((taken) => {
        if (taken instanceof Mesh) holdPhysicalObject(taken);
        if (taken) saveWorldState();
      }).catch((error) => console.warn("Nie udało się wyjąć produktu z kartonu.", error));
      return;
    }
    holdPhysicalObject(activeInteraction as Mesh);
    return;
  }

  if (data.kind === "furniture") {
    startFurniturePlacement();
  }
}

function startFurniturePlacement() {
  const data = activeInteraction?.metadata?.interaction as InteractionData | undefined;
  if (data?.kind !== "furniture" || !activeInteraction || carriedPackage) return;
  const shelfHeights = activeInteraction.metadata?.shelfHeights as number[] | undefined;
  if ((activeInteraction.metadata?.productId === "pallet-small" || activeInteraction.metadata?.productId === "pallet-euro") && furniture.isPalletLoaded(activeInteraction as Mesh)) {
    showComputerToast("Załadowaną paletę przewieziesz tylko paleciakiem");
    return;
  }
  if (shelfHeights?.length && furniture.hasItemsOnShelf(activeInteraction as Mesh)) {
    shelfMoveBlockedUntil = performance.now() + 1600;
    hud.interactionLabel.textContent = "Najpierw zdejmij rzeczy z regału";
    return;
  }
  furniture.startPlacement(activeInteraction as Mesh);
  activeInteraction = null;
}

function confirmFurniturePlacement() {
  const placement = furniture.getPlacement();
  if (!placement || !furniture.confirmPlacement()) return;
  fatigue.handleLoad(PRODUCTS[placement.productId].weightKg);
  updateFatigueHud();
  saveWorldState();
}

function unpackTargetedPackage() {
  const data = activeInteraction?.metadata?.interaction as InteractionData | undefined;
  if (data?.kind !== "package" || !activeInteraction || carriedPackage) return;
  const parcel = activeInteraction as Mesh;
  if (parcel.metadata.openBox === true) return;
  if (parcel.metadata.sealedPackage === true || parcel.metadata.shippingOrderId !== undefined) {
    activeInteraction = null;
    parcel.setEnabled(false);
    parcel.checkCollisions = false;
    void furniture.reopenSealedCarton(parcel).then((box) => {
      if (box) saveWorldState();
      else { parcel.setEnabled(true); parcel.checkCollisions = true; }
    }).catch((error) => {
      parcel.setEnabled(true);
      parcel.checkCollisions = true;
      console.warn("Nie udało się ponownie otworzyć paczki.", error);
    });
    return;
  }
  const productId = parcel.metadata.productId as ProductId;
  activeInteraction = null;
  parcel.setEnabled(false);
  parcel.checkCollisions = false;
  void furniture
    .unpackPackage(parcel)
    .then(() => {
      saveWorldState();
    })
    .catch((error) => {
      parcel.setEnabled(true);
      parcel.checkCollisions = true;
      console.warn(`Nie udało się rozpakować produktu ${productId}.`, error);
    });
}

function pickUpBoxStack() {
  if (!activeInteraction || activeInteraction.metadata?.boxStack !== true || carriedPackage) return;
  chargeHandling(activeInteraction as Mesh);
  carriedPackage = activeInteraction as Mesh;
  furniture.clearCargoLocation(carriedPackage);
  activeInteraction = null;
  carriedPackage.checkCollisions = false;
  carriedPackage.isPickable = false;
  carriedPackage.parent = camera;
  carriedPackage.position = new Vector3(0.42, -0.42, 1.12);
  carriedPackage.rotation = new Vector3(0.12, 0.22, 0);
  furniture.resetPackagePreview();
}

function takePackingRollFromHolder() {
  if (!activeInteraction || carriedPackage) return;
  const roll = furniture.removePackingRoll(activeInteraction as Mesh);
  if (!roll) return;
  holdPhysicalObject(roll);
  saveWorldState();
}

function holdPhysicalObject(object: Mesh) {
  chargeHandling(object);
  carriedPackage = object;
  furniture.clearCargoLocation(object);
  object.checkCollisions = false;
  object.isPickable = false;
  object.parent = camera;
  object.position = new Vector3(0.42, -0.42, 1.12);
  object.rotation = new Vector3(0.12, 0.22, 0);
  furniture.resetPackagePreview();
}

function dropCarriedPackage() {
  if (!carriedPackage) return;
  const ghostPlacement = furniture.getActivePackageGhostPlacement();
  const fallbackSupport = ghostPlacement ? null : furniture.getPackageDropPosition(carriedPackage);
  if (!ghostPlacement && !fallbackSupport) return;
  const packageToDrop = carriedPackage;
  chargeHandling(packageToDrop);
  packageToDrop.parent = null;
  packageToDrop.rotation = Vector3.Zero();
  if (ghostPlacement) {
    packageToDrop.rotation.y = ghostPlacement.rotationY;
    // Zielony podgląd ma uproszczony kształt. Rzeczywisty model ustawiamy
    // ponownie według jego własnych granic, aby nie wchodził w paletę.
    furniture.placePackageOnSupport(packageToDrop, ghostPlacement.supportPosition);
  } else if (fallbackSupport) {
    packageToDrop.rotation.y = furniture.getPackagePreviewState().rotationY;
    furniture.placePackageOnSupport(packageToDrop, fallbackSupport);
  }
  packageToDrop.computeWorldMatrix(true);
  packageToDrop.checkCollisions = true;
  packageToDrop.isPickable = true;
  const productId = packageToDrop.metadata.productId as ProductId | undefined;
  const boxSize = packageToDrop.metadata.boxSize as "S" | "M" | "L" | undefined;
  const restoredMetadata = packageToDrop.metadata.boxStack === true
    ? { boxStack: true, boxSize, remainingCount: packageToDrop.metadata.remainingCount ?? 1, ...(packageToDrop.metadata.foldedBundle === true ? { foldedBundle: true, whiteWrapLayers: packageToDrop.metadata.whiteWrapLayers ?? 0, blackWrapLayers: packageToDrop.metadata.blackWrapLayers ?? 0, stretchLayers: packageToDrop.metadata.stretchLayers ?? 0, wrapType: packageToDrop.metadata.wrapType ?? "none", safetyPercent: packageToDrop.metadata.safetyPercent ?? 70 } : {}), layers: packageToDrop.metadata.layers, interaction: { kind: "boxStack", label: "" } satisfies InteractionData }
    : packageToDrop.metadata.stretchRoll === true
      ? { stretchRoll: true, rollType: packageToDrop.metadata.rollType, color: packageToDrop.metadata.color, percent: packageToDrop.metadata.percent ?? 100, interaction: { kind: "stretchRoll", label: "" } satisfies InteractionData }
      : packageToDrop.metadata.fillerPortion === true
        ? { fillerPortion: true, fillerType: packageToDrop.metadata.fillerType, interaction: { kind: "package", label: "" } satisfies InteractionData }
    : packageToDrop.metadata.openBox === true
    ? { openBox: true, boxSize, ...(productId ? { productId } : {}), quantity: packageToDrop.metadata.quantity ?? (productId ? 1 : 0), packedItems: packageToDrop.metadata.packedItems ?? [], hasProtection: packageToDrop.metadata.hasProtection === true, ...(packageToDrop.metadata.fillerType ? { fillerType: packageToDrop.metadata.fillerType } : {}), interaction: { kind: "package", label: productId ? `Wyjmij: ${PRODUCTS[productId].name}` : `Podnieś: pusty karton (${boxSize})` } satisfies InteractionData }
    : packageToDrop.metadata.sealedPackage === true
      ? { sealedPackage: true, boxSize, packedItems: packageToDrop.metadata.packedItems ?? [], hasProtection: packageToDrop.metadata.hasProtection === true, ...(packageToDrop.metadata.fillerType ? { fillerType: packageToDrop.metadata.fillerType } : {}), wrapType: packageToDrop.metadata.wrapType ?? "none", stretchLayers: packageToDrop.metadata.stretchLayers ?? packageToDrop.metadata.wrapLayers ?? 0, wrapLayers: packageToDrop.metadata.wrapLayers ?? 0, whiteWrapLayers: packageToDrop.metadata.whiteWrapLayers ?? 0, blackWrapLayers: packageToDrop.metadata.blackWrapLayers ?? 0, safetyPercent: packageToDrop.metadata.safetyPercent ?? 40, interaction: { kind: "package", label: "ZAKLEJONA PACZKA" } satisfies InteractionData }
    : packageToDrop.metadata.shippingOrderId
      ? { shippingOrderId: packageToDrop.metadata.shippingOrderId, shippingCourier: packageToDrop.metadata.shippingCourier, boxSize, hasProtection: packageToDrop.metadata.hasProtection === true, ...(packageToDrop.metadata.fillerType ? { fillerType: packageToDrop.metadata.fillerType } : {}), wrapType: packageToDrop.metadata.wrapType ?? "none", stretchLayers: packageToDrop.metadata.stretchLayers ?? packageToDrop.metadata.wrapLayers ?? 0, wrapLayers: packageToDrop.metadata.wrapLayers ?? 0, whiteWrapLayers: packageToDrop.metadata.whiteWrapLayers ?? 0, blackWrapLayers: packageToDrop.metadata.blackWrapLayers ?? 0, safetyPercent: packageToDrop.metadata.safetyPercent ?? 40, interaction: { kind: "package", label: `PACZKA #${packageToDrop.metadata.shippingOrderId} • ${packageToDrop.metadata.shippingCourier}` } satisfies InteractionData }
      : { productId, boxSize, quantity: packageToDrop.metadata.quantity ?? 1, interaction: { kind: "package", label: `Podnieś: ${PRODUCTS[productId as ProductId].name}` } satisfies InteractionData };
  packageToDrop.metadata = restoredMetadata;
  furniture.attachDroppedCargoToPallet(packageToDrop);
  carriedPackage = null;
  saveWorldState();
}

function isHeldEmptyOpenBox() {
  return carriedPackage?.metadata?.openBox === true &&
    !carriedPackage.metadata?.productId &&
    !carriedPackage.metadata?.fillerType &&
    Number(carriedPackage.metadata?.quantity ?? 0) === 0 &&
    ((carriedPackage.metadata?.packedItems as string[] | undefined) ?? []).length === 0;
}

function tryCreateBoxStackFromHeldBox() {
  if (!carriedPackage || !isHeldEmptyOpenBox()) return false;
  const dropPosition = furniture.getPackageDropPosition(carriedPackage);
  if (!dropPosition) return false;
  const box = carriedPackage;
  const createdStack = furniture.createBoxStackFromEmptyBox(box, dropPosition, furniture.getPackagePreviewState().rotationY);
  if (!createdStack) return false;
  chargeHandling(box);
  carriedPackage = null;
  activeInteraction = null;
  saveWorldState();
  return true;
}

function tryPackPlacedLamp() {
  if (!activeInteraction || activeInteraction.metadata?.openBox !== true) return false;
  const packed = furniture.packPlacedLampIntoBox(activeInteraction as Mesh);
  if (packed === "packed") { saveWorldState(); return true; }
  if (packed === "full") {
    hud.interactionLabel.textContent = "Karton jest pełny — użyj większego (M lub L)";
    return true;
  }
  return false;
}

function getOpenBoxText(boxSize: "S" | "M" | "L", packedItems: string[]) {
  return `KARTON ${boxSize} • ${usedPackingPoints(packedItems)}/${BOX_SIZE_CONFIG[boxSize].capacity} PKT • ${packedItems.length} SZT.`;
}

function tryPackHeldRollIntoBox() {
  if (!carriedPackage?.metadata?.rollType || activeInteraction?.metadata?.openBox !== true) return false;
  const roll = carriedPackage;
  const weightKg = getObjectWeightKg(roll);
  const result = furniture.packHeldRollIntoBox(roll, activeInteraction as Mesh);
  if (result === "used") showComputerToast("Do sprzedaży zapakujesz tylko pełną rolkę.");
  else if (result === "full") showComputerToast("Za mało miejsca w kartonie — użyj większego.");
  else if (result === "packed") {
    fatigue.handleLoad(weightKg);
    updateFatigueHud();
    carriedPackage = null;
    saveWorldState();
  }
  return result !== false;
}

async function tryTakeLastPackedItem() {
  if (!activeInteraction || activeInteraction.metadata?.openBox !== true || carriedPackage) return;
  const box = activeInteraction as Mesh;
  if (!((box.metadata.packedItems as string[] | undefined)?.length)) return;
  activeInteraction = null;
  if (await furniture.takeLastPackedItem(box)) saveWorldState();
}

function tryAttachLabelToPackage() {
  if (selectedHotbarSlot < 3 || !activeInteraction || activeInteraction.metadata?.sealedPackage !== true) return false;
  const parcel = activeInteraction as Mesh;
  const labelSlotIndex = selectedHotbarSlot - 3;
  const labelOrderId = heldLabels[labelSlotIndex];
  const order = labelOrderId === null ? null : orders.getState().orders.find((item) => item.id === labelOrderId && item.status === "pending") ?? null;
  const packedItems = (parcel.metadata.packedItems as string[] | undefined) ?? [];
  if (!order) {
    showComputerToast("Wybrany slot nie zawiera aktywnej etykiety");
    return true;
  }
  if (packedItems.length !== order.quantity || !packedItems.every((item) => item === order.productId)) {
    showComputerToast(`Etykieta #${order.id} nie pasuje: paczka musi zawierać ${order.quantity} × ${PRODUCTS[order.productId].name}`);
    return true;
  }
  if (!furniture.attachShippingLabel(parcel, order.id, order.courier) || !orders.markPacked(order.id)) {
    showComputerToast("Nie udało się nakleić etykiety na paczkę");
    return true;
  }
  heldLabels[labelSlotIndex] = null;
  selectedHotbarSlot = 0;
  for (const slot of hud.hotbarSlots) slot.classList.remove("selected");
  renderOrders();
  saveWorldState();
  return true;
}

function getSelectedHeldLabelOrder() {
  if (selectedHotbarSlot < 3) return null;
  const labelOrderId = heldLabels[selectedHotbarSlot - 3];
  return labelOrderId === null ? null : orders.getState().orders.find((order) => order.id === labelOrderId && order.status === "pending") ?? null;
}

function updateAssemblyProgress(delta: number) {
  const placement = furniture.getPlacement();
  if (!placement || !furniture.placementRequiresAssembly()) {
    assemblyProgress = 0;
    hud.assemblyProgress.classList.remove("visible");
    hud.assemblyProgress.setAttribute("aria-hidden", "true");
    return;
  }
  assemblyProgress = keys.has("KeyE") && placement.valid ? Math.min(2, assemblyProgress + delta) : 0;
  const name = PRODUCTS[placement.productId].name.toUpperCase();
  hud.assemblyStatus.textContent = `SKŁADANIE: ${name}...`;
  hud.assemblyProgressFill.style.width = `${(assemblyProgress / 2) * 100}%`;
  hud.assemblyProgress.classList.add("visible");
  hud.assemblyProgress.setAttribute("aria-hidden", "false");
  if (assemblyProgress >= 2) {
    assemblyProgress = 0;
    confirmFurniturePlacement();
  }
}

