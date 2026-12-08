import {
  AssetContainer,
  Color3,
  DynamicTexture,
  MeshBuilder,
  Scene,
  SceneLoader,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  UniversalCamera,
  Vector3,
} from "@babylonjs/core";
import { createStaticBoxPhysics } from "../systems/physics";
import { assetFolder } from "../assetPaths";
import type { InteractionData } from "../types";

export const FLOOR_MESH_NAMES = new Set([
  "floor-collider",
  "office-floor",
  "test-yard",
  "grass-ground",
]);

export interface DoorLeaf {
  node: TransformNode;
  closedRotation: number;
  openRotation: number;
}

export function createMaterials(targetScene: Scene) {
  const floor = new StandardMaterial("floor-material", targetScene);
  floor.diffuseColor = new Color3(0.36, 0.41, 0.43);
  // Keep the concrete readable at night; without this, the unlit hall floor
  // looks like a missing black void next to the illuminated yard.
  floor.emissiveColor = new Color3(0.17, 0.19, 0.2);
  floor.specularColor = new Color3(0.08, 0.08, 0.08);

  const wall = new StandardMaterial("wall-material", targetScene);
  wall.diffuseColor = new Color3(0.66, 0.69, 0.66);
  wall.specularColor = new Color3(0.06, 0.07, 0.07);

  const metal = new StandardMaterial("metal-material", targetScene);
  metal.diffuseColor = new Color3(0.17, 0.25, 0.29);
  metal.specularColor = new Color3(0.35, 0.42, 0.44);

  const accent = new StandardMaterial("accent-material", targetScene);
  accent.diffuseColor = new Color3(0.95, 0.39, 0.16);
  accent.emissiveColor = new Color3(0.08, 0.015, 0.005);

  const crate = new StandardMaterial("crate-material", targetScene);
  crate.diffuseColor = new Color3(0.57, 0.38, 0.18);
  crate.specularColor = new Color3(0.03, 0.03, 0.03);

  const dark = new StandardMaterial("dark-material", targetScene);
  dark.diffuseColor = new Color3(0.06, 0.09, 0.1);

  const invisible = new StandardMaterial("invisible-collider", targetScene);
  invisible.alpha = 0;

  return { floor, wall, metal, accent, crate, dark, invisible };
}

export type WorldMaterials = ReturnType<typeof createMaterials>;

export function createPlacementMaterials(targetScene: Scene) {
  const valid = new StandardMaterial("placement-valid", targetScene);
  valid.diffuseColor = new Color3(0.12, 0.9, 0.5);
  valid.emissiveColor = new Color3(0.04, 0.35, 0.18);
  valid.alpha = 0.28;

  const invalid = new StandardMaterial("placement-invalid", targetScene);
  invalid.diffuseColor = new Color3(0.95, 0.16, 0.12);
  invalid.emissiveColor = new Color3(0.38, 0.03, 0.02);
  invalid.alpha = 0.34;

  return { valid, invalid };
}

export type PlacementMaterials = ReturnType<typeof createPlacementMaterials>;

export function createPlayer(targetScene: Scene) {
  const body = MeshBuilder.CreateBox("player-collider", { width: 0.72, height: 1.72, depth: 0.72 }, targetScene);
  body.position = new Vector3(0, 0.88, -1.8);
  body.isVisible = false;
  body.isPickable = false;
  body.ellipsoid = new Vector3(0.36, 0.84, 0.36);
  body.ellipsoidOffset = new Vector3(0, 0, 0);

  const view = new UniversalCamera("first-person-camera", new Vector3(0, 0.61, 0), targetScene);
  view.parent = body;
  view.minZ = 0.06;
  view.fov = 1.08;
  view.rotation = new Vector3(0, 0, 0);

  return { player: body, camera: view };
}

export function createPhoneInHand(targetScene: Scene, targetCamera: UniversalCamera) {
  const root = new TransformNode("phone-in-hand", targetScene);
  root.parent = targetCamera;
  root.position = new Vector3(0, -0.57, 0.94);
  root.rotation = new Vector3(0.04, 0, 0);
  root.scaling = new Vector3(0.94, 0.68, 0.94);

  const bodyMaterial = new StandardMaterial("phone-body-material", targetScene);
  bodyMaterial.diffuseColor = new Color3(0.025, 0.035, 0.04);
  bodyMaterial.specularColor = new Color3(0.42, 0.46, 0.48);

  const phoneBody = MeshBuilder.CreateBox("phone-body", { width: 0.34, height: 0.62, depth: 0.055 }, targetScene);
  phoneBody.parent = root;
  phoneBody.material = bodyMaterial;
  phoneBody.isPickable = false;

  const screenTexture = new DynamicTexture("phone-screen-texture", { width: 320, height: 560 }, targetScene, false);
  const context = screenTexture.getContext();
  context.fillStyle = "#071c27";
  context.fillRect(0, 0, 320, 560);
  context.fillStyle = "#5be0ad";
  context.font = "700 30px Arial";
  context.fillText("FIRMA", 24, 54);
  context.fillStyle = "#a8c0c8";
  context.font = "18px Arial";
  context.fillText("Telefon testowy", 24, 88);
  context.fillStyle = "#123845";
  context.fillRect(22, 130, 276, 104);
  context.fillRect(22, 256, 276, 104);
  context.fillStyle = "#e9fff7";
  context.font = "600 20px Arial";
  context.fillText("DOSTAWY", 46, 190);
  context.fillText("SPRZEDAŻ", 46, 316);
  screenTexture.update();

  const screenMaterial = new StandardMaterial("phone-screen-material", targetScene);
  screenMaterial.diffuseTexture = screenTexture;
  screenMaterial.emissiveTexture = screenTexture;
  screenMaterial.specularColor = Color3.Black();

  const screen = MeshBuilder.CreatePlane("phone-screen", { width: 0.3, height: 0.54 }, targetScene);
  screen.parent = root;
  screen.position.z = -0.029;
  screen.rotation.y = Math.PI;
  screen.material = screenMaterial;
  screen.isPickable = false;

  root.setEnabled(false);
  return root;
}

export type FirstPersonHandsMode = "hidden" | "carry" | "knife" | "phone" | "tape" | "label";

/** Lightweight view-model hands. They are parented to the camera, never collide, and stay below the crosshair. */
export function createFirstPersonHands(targetScene: Scene, targetCamera: UniversalCamera) {
  const root = new TransformNode("first-person-hands", targetScene);
  root.parent = targetCamera;

  const sleeve = new StandardMaterial("hands-sleeve-material", targetScene);
  sleeve.diffuseColor = new Color3(0.1, 0.24, 0.32);
  const glove = new StandardMaterial("hands-glove-material", targetScene);
  glove.diffuseColor = new Color3(0.2, 0.17, 0.11);
  const knifeHandle = new StandardMaterial("hands-knife-handle-material", targetScene);
  knifeHandle.diffuseColor = new Color3(0.9, 0.62, 0.06);
  const knifeBlade = new StandardMaterial("hands-knife-blade-material", targetScene);
  knifeBlade.diffuseColor = new Color3(0.62, 0.68, 0.7);
  const paper = new StandardMaterial("hands-label-material", targetScene);
  paper.diffuseColor = new Color3(0.94, 0.92, 0.78);

  const makeArm = (side: -1 | 1) => {
    const arm = new TransformNode(`first-person-${side < 0 ? "left" : "right"}-arm`, targetScene);
    arm.parent = root;
    const forearm = MeshBuilder.CreateBox(`${arm.name}-forearm`, { width: 0.16, height: 0.42, depth: 0.16 }, targetScene);
    forearm.parent = arm;
    forearm.position.y = -0.17;
    forearm.material = sleeve;
    forearm.isPickable = false;
    const hand = MeshBuilder.CreateBox(`${arm.name}-glove`, { width: 0.2, height: 0.16, depth: 0.19 }, targetScene);
    hand.parent = arm;
    hand.position.y = -0.4;
    hand.material = glove;
    hand.isPickable = false;
    return arm;
  };

  const left = makeArm(-1);
  const right = makeArm(1);
  const knife = new TransformNode("first-person-knife", targetScene);
  knife.parent = right;
  knife.position.set(0.02, -0.51, 0.05);
  knife.rotation.z = -0.28;
  const handle = MeshBuilder.CreateBox("first-person-knife-handle", { width: 0.07, height: 0.24, depth: 0.06 }, targetScene);
  handle.parent = knife; handle.material = knifeHandle; handle.isPickable = false;
  const blade = MeshBuilder.CreateBox("first-person-knife-blade", { width: 0.035, height: 0.28, depth: 0.025 }, targetScene);
  blade.parent = knife; blade.position.y = 0.25; blade.material = knifeBlade; blade.isPickable = false;
  const label = MeshBuilder.CreatePlane("first-person-label", { width: 0.24, height: 0.14 }, targetScene);
  label.parent = right; label.position.set(0.01, -0.52, 0.08); label.rotation.x = Math.PI / 2; label.material = paper; label.isPickable = false;

  const setPose = (arm: TransformNode, x: number, y: number, z: number, rotationZ: number) => {
    arm.position.set(x, y, z);
    arm.rotation.set(0.22, 0, rotationZ);
  };
  const setMode = (mode: FirstPersonHandsMode) => {
    left.setEnabled(mode === "carry");
    right.setEnabled(mode !== "hidden");
    knife.setEnabled(mode === "knife");
    label.setEnabled(mode === "label");
    if (mode === "carry") {
      setPose(left, -0.36, -0.5, 0.82, -0.2);
      setPose(right, 0.36, -0.5, 0.82, 0.2);
    } else {
      setPose(right, 0.34, -0.48, 0.78, 0.22);
    }
  };

  setMode("hidden");
  return { setMode };
}

export function buildTestRoom(targetScene: Scene, mats: WorldMaterials, shadowMap: ShadowGenerator) {
  const floor = MeshBuilder.CreateBox("floor-collider", { width: 12, height: 0.24, depth: 13 }, targetScene);
  floor.position.z = -2;
  floor.position.y = -0.12;
  floor.material = mats.floor;
  floor.checkCollisions = true;
  floor.receiveShadows = true;
  // The visual tile is at Y = 0; Havok's contact surface intentionally sits at Y = 0.12.
  const floorPhysics = MeshBuilder.CreateBox("floor-collider-physics", { width: 12, height: 0.24, depth: 13 }, targetScene);
  floorPhysics.position.set(0, 0, -2);
  floorPhysics.isVisible = false;
  floorPhysics.isPickable = false;
  createStaticBoxPhysics(floorPhysics);

  const ceiling = MeshBuilder.CreateBox("ceiling", { width: 12, height: 0.18, depth: 13 }, targetScene);
  ceiling.position.z = -2;
  ceiling.position.y = 3.75;
  ceiling.material = mats.dark;

  const createWall = (name: string, size: Vector3, position: Vector3) => {
    const wall = MeshBuilder.CreateBox(name, { width: size.x, height: size.y, depth: size.z }, targetScene);
    wall.position.copyFrom(position);
    wall.material = mats.wall;
    wall.checkCollisions = true;
    wall.receiveShadows = true;
    shadowMap.addShadowCaster(wall);
    createStaticBoxPhysics(wall);
    return wall;
  };

  // Ściany hali — po prawej stronie poszerzone przejście do biura (2.6 m szerokości, Z od -3.8 do -1.2)
  createWall("wall-left", new Vector3(0.25, 3.8, 13), new Vector3(-6, 1.9, -2));
  createWall("wall-right-back", new Vector3(0.25, 3.8, 4.7), new Vector3(6, 1.9, -6.15));
  createWall("wall-right-front", new Vector3(0.25, 3.8, 5.7), new Vector3(6, 1.9, 1.65));
  createWall("wall-right-door-top", new Vector3(0.25, 1.25, 2.6), new Vector3(6, 3.175, -2.5));
  createWall("wall-back", new Vector3(12, 3.8, 0.25), new Vector3(0, 1.9, -8.5));
  createWall("wall-front-left", new Vector3(4, 3.8, 0.25), new Vector3(-4, 1.9, 4.5));
  createWall("wall-front-right", new Vector3(4, 3.8, 0.25), new Vector3(4, 1.9, 4.5));
  createWall("wall-front-top", new Vector3(4, 0.65, 0.25), new Vector3(0, 3.475, 4.5));

  for (const x of [-4.7, 0, 4.7]) {
    const beam = MeshBuilder.CreateBox(`ceiling-beam-${x}`, { width: 0.16, height: 0.2, depth: 12.7 }, targetScene);
    beam.position = new Vector3(x, 3.55, -2);
    beam.material = mats.metal;
  }

  const gateRoot = new TransformNode("gate-root", targetScene);
  gateRoot.position = new Vector3(0, 0, 4.38);

  const gateCollider = MeshBuilder.CreateBox("gate-collider", { width: 3.85, height: 3.1, depth: 0.18 }, targetScene);
  gateCollider.position.y = 1.55;
  gateCollider.parent = gateRoot;
  gateCollider.material = mats.metal;
  gateCollider.checkCollisions = true;
  gateCollider.receiveShadows = true;
  shadowMap.addShadowCaster(gateCollider);

  for (let index = 0; index < 9; index += 1) {
    const slat = MeshBuilder.CreateBox(`gate-slat-${index}`, { width: 3.9, height: 0.035, depth: 0.215 }, targetScene);
    slat.position = new Vector3(0, 0.22 + index * 0.34, 0.01);
    slat.parent = gateRoot;
    slat.material = mats.accent;
    slat.isPickable = false;
  }

  return { gateRoot, gateCollider };
}

export function buildTestYard(targetScene: Scene, mats: WorldMaterials) {
  // The apron overlaps the hall floor beneath the gate so the concrete reaches
  // every wall instead of exposing the dark grass at the doorway seam.
  const yard = MeshBuilder.CreateBox("test-yard", { width: 24, height: 0.24, depth: 13 }, targetScene);
  yard.position = new Vector3(0, -0.119, 8.0);
  yard.material = mats.floor;
  yard.checkCollisions = true;
  yard.receiveShadows = true;
  const yardPhysics = MeshBuilder.CreateBox("test-yard-physics", { width: 24, height: 0.24, depth: 13 }, targetScene);
  yardPhysics.position.set(0, 0, 8.0);
  yardPhysics.isVisible = false;
  yardPhysics.isPickable = false;
  createStaticBoxPhysics(yardPhysics);

  // Flat bridge over the hall/yard seam: it hides the visual crack while both
  // Havok floors stay at exactly the same contact height (no curb to catch forks).
  const gateThreshold = MeshBuilder.CreateBox("gate-threshold", { width: 4.1, height: 0.018, depth: 1.05 }, targetScene);
  gateThreshold.position.set(0, 0.009, 4.5);
  gateThreshold.material = mats.floor;
  gateThreshold.isPickable = false;
  gateThreshold.receiveShadows = true;

  const grassMaterial = new StandardMaterial("yard-grass", targetScene);
  grassMaterial.diffuseColor = new Color3(0.23, 0.38, 0.18);
  // 0–100 m test strip starts just beyond the concrete apron. World units are metres.
  const grass = MeshBuilder.CreateBox("grass-ground", { width: 80, height: 0.18, depth: 180 }, targetScene);
  grass.position = new Vector3(0, -0.23, 50);
  grass.material = grassMaterial;
  grass.checkCollisions = true;
  grass.receiveShadows = true;

  const distanceLineMaterial = new StandardMaterial("distance-test-line-material", targetScene);
  distanceLineMaterial.diffuseColor = new Color3(0.96, 0.8, 0.24);
  distanceLineMaterial.emissiveColor = new Color3(0.22, 0.15, 0.02);
  const distancePostMaterial = new StandardMaterial("distance-test-post-material", targetScene);
  distancePostMaterial.diffuseColor = new Color3(0.16, 0.24, 0.26);
  for (const metres of [0, 50, 100]) {
    const z = 18 + metres;
    const line = MeshBuilder.CreateBox(`distance-test-line-${metres}`, { width: 5.2, height: 0.012, depth: 0.12 }, targetScene);
    line.position.set(0, -0.128, z);
    line.material = distanceLineMaterial;
    line.isPickable = false;

    const post = MeshBuilder.CreateBox(`distance-test-post-${metres}`, { width: 0.1, height: 1.4, depth: 0.1 }, targetScene);
    post.position.set(3.1, 0.56, z);
    post.material = distancePostMaterial;
    post.isPickable = false;
    post.checkCollisions = false;

    const texture = new DynamicTexture(`distance-test-texture-${metres}`, { width: 256, height: 128 }, targetScene, false);
    texture.drawText(`${metres} m`, null, 88, "bold 68px Arial", "#ffffff", "#102b30", true);
    const signMaterial = new StandardMaterial(`distance-test-sign-material-${metres}`, targetScene);
    signMaterial.diffuseTexture = texture;
    signMaterial.emissiveColor = new Color3(0.35, 0.35, 0.35);
    signMaterial.backFaceCulling = false;
    const sign = MeshBuilder.CreatePlane(`distance-test-sign-${metres}`, { width: 1.55, height: 0.78 }, targetScene);
    sign.position.set(3.1, 1.28, z);
    sign.rotation.y = Math.PI;
    sign.material = signMaterial;
    sign.isPickable = false;
  }

  const markingMaterial = new StandardMaterial("yard-marking-material", targetScene);
  markingMaterial.diffuseColor = new Color3(0.92, 0.65, 0.17);
  markingMaterial.emissiveColor = new Color3(0.08, 0.045, 0.005);
  for (const x of [-2.5, 2.5]) {
    const line = MeshBuilder.CreateBox(`yard-marking-${x}`, { width: 0.08, height: 0.018, depth: 4.6 }, targetScene);
    line.position = new Vector3(x, 0.02, 10.2);
    line.material = markingMaterial;
  }
}

export function buildOffice(targetScene: Scene, mats: WorldMaterials, shadowMap: ShadowGenerator) {
  const make = (
    name: string,
    width: number,
    height: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    material = mats.wall,
    collision = true,
    physics = false,
  ) => {
    const mesh = MeshBuilder.CreateBox(name, { width, height, depth }, targetScene);
    mesh.position = new Vector3(x, y, z);
    mesh.material = material;
    mesh.checkCollisions = collision;
    mesh.receiveShadows = true;
    shadowMap.addShadowCaster(mesh);
    if (physics) createStaticBoxPhysics(mesh);
    return mesh;
  };

  // Powiększone biuro: 6.0 m × 8.0 m (X: 6..12, Z: -6.5..1.5), wysokość 3.2 m
  const officeFloor = make("office-floor", 6.0, 0.24, 8.0, 9.0, -0.12, -2.5, mats.floor);
  // Match the hall's physical tile height without moving the legacy collision mesh.
  const officeFloorPhysics = MeshBuilder.CreateBox("office-floor-physics", { width: 6.0, height: 0.24, depth: 8.0 }, targetScene);
  officeFloorPhysics.position.set(9.0, 0, -2.5);
  officeFloorPhysics.isVisible = false;
  officeFloorPhysics.isPickable = false;
  createStaticBoxPhysics(officeFloorPhysics);
  officeFloor.checkCollisions = true;
  make("office-back", 6.0, 3.2, 0.22, 9.0, 1.6, -6.5, mats.wall, true, true);
  make("office-side", 0.22, 3.2, 8.0, 12.0, 1.6, -2.5, mats.wall, true, true);
  make("office-front-left", 2.25, 3.2, 0.22, 7.125, 1.6, 1.5, mats.wall, true, true);
  make("office-front-right", 2.25, 3.2, 0.22, 10.875, 1.6, 1.5, mats.wall, true, true);
  make("office-front-top", 1.5, 0.9, 0.22, 9.0, 2.75, 1.5, mats.wall, true, true).isVisible = false;
  make("office-roof", 6.2, 0.18, 8.2, 9.0, 3.3, -2.5, mats.dark, false);

  // Testowe miejsce odpoczynku w biurze.
  const restInteraction: InteractionData = { kind: "rest", label: "[E] Wybierz odpoczynek w biurze" };
  const restFrame = make("office-rest-frame", 1.15, 0.32, 2.15, 10.75, 0.29, -4.85, mats.dark, true, true);
  const restMattress = make("office-rest-mattress", 1.08, 0.17, 2.02, 10.75, 0.53, -4.85, mats.metal, true, true);
  restFrame.metadata = { interaction: restInteraction };
  restMattress.metadata = { interaction: restInteraction };
  make("office-rest-pillow", 0.8, 0.12, 0.42, 10.75, 0.68, -5.51, mats.wall, false).isPickable = false;

  // Drzwi wejściowe z zewnątrz oraz szerokie dwuskrzydłowe drzwi między magazynem a biurem
  const frontDoor = make("office-front-door", 1.45, 2.25, 0.13, 9.0, 1.125, 1.5, mats.metal);
  const hallDoor = make("office-hall-door", 0.13, 2.48, 2.45, 6, 1.24, -2.5, mats.metal);

  for (const door of [frontDoor, hallDoor]) {
    const sharedInteraction: InteractionData = { kind: "door", label: "Otwórz drzwi" };
    door.metadata = { door, leaves: [] as DoorLeaf[], interaction: sharedInteraction };
    for (const side of [-1, 1]) {
      const handle = MeshBuilder.CreateBox(
        `${door.name}-handle-${side}`,
        { width: 0.34, height: 0.34, depth: 0.34 },
        targetScene,
      );
      handle.position = door.position.add(
        door === hallDoor
          ? new Vector3(side * 0.24, -0.05, 0.15)
          : new Vector3(0.4, -0.05, side * 0.24),
      );
      handle.visibility = 0.001;
      handle.material = mats.accent;
      handle.metadata = { door, interaction: sharedInteraction };
    }
  }

  return [frontDoor, hallDoor];
}

export function createGateSwitches(targetScene: Scene, mats: WorldMaterials) {
  return [4.26, 4.74].map((z, index) => {
    const panel = MeshBuilder.CreateBox(`gate-switch-${index}`, { width: 0.42, height: 0.66, depth: 0.14 }, targetScene);
    panel.position = new Vector3(2.35, 1.25, z);
    panel.material = mats.dark;
    panel.metadata = { interaction: { kind: "gate", label: "Otwórz bramę" } satisfies InteractionData };

    const button = MeshBuilder.CreateCylinder(
      `gate-switch-button-${index}`,
      { diameter: 0.18, height: 0.07, tessellation: 24 },
      targetScene,
    );
    button.parent = panel;
    button.rotation.x = Math.PI / 2;
    button.position = new Vector3(0, 0.09, index === 0 ? -0.09 : 0.09);
    button.material = mats.accent;
    button.isPickable = false;
    return panel;
  });
}

class KenneyAssetLibrary {
  private readonly containers = new Map<string, Promise<AssetContainer>>();

  constructor(
    private readonly targetScene: Scene,
    private readonly shadowMap: ShadowGenerator,
  ) {}

  async place(fileName: string, position: Vector3, rotation: Vector3, scale: number) {
    let pending = this.containers.get(fileName);
    if (!pending) {
      pending = SceneLoader.LoadAssetContainerAsync(
        assetFolder("kenney-building-kit"),
        `${fileName}.glb`,
        this.targetScene,
      );
      this.containers.set(fileName, pending);
    }
    const container = await pending;

    const instance = container.instantiateModelsToScene((name) => `${fileName}-${name}`, false);
    const root = instance.rootNodes[0] as TransformNode | undefined;
    if (!root) throw new Error(`Model ${fileName}.glb nie zawiera korzenia sceny.`);
    root.position.copyFrom(position);
    root.rotation = rotation.clone();
    root.scaling = new Vector3(scale, scale, scale);

    for (const mesh of root.getChildMeshes()) {
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      this.shadowMap.addShadowCaster(mesh);
    }
    return root;
  }
}

export async function decorateRoomWithKenney(targetScene: Scene, shadowMap: ShadowGenerator) {
  const library = new KenneyAssetLibrary(targetScene, shadowMap);
  const wallPieces: Array<[string, string, number, number, number, number, number, number]> = [
    ["wall-left", "wall", -6, -2, 0, 13, 3.8, 2],
    ["wall-right-back", "wall", 6, -6.15, 0, 4.7, 3.8, 2],
    ["wall-right-front", "wall", 6, 1.65, 0, 5.7, 3.8, 2],
    ["wall-back", "wall-window-wide-square-detailed", 0, -8.5, Math.PI / 2, 12, 3.8, 4],
    ["wall-front-left", "wall", -4, 4.5, Math.PI / 2, 4, 3.8, 2],
    ["wall-front-right", "wall", 4, 4.5, Math.PI / 2, 4, 3.8, 2],
    ["office-back", "wall", 9.0, -6.5, Math.PI / 2, 6.0, 3.2, 2],
    ["office-side", "wall-window-wide-square-detailed", 12.0, -2.5, 0, 8.0, 3.2, 4],
    ["office-front-left", "wall-window-wide-square-detailed", 7.125, 1.5, Math.PI / 2, 2.25, 3.2, 4],
    ["office-front-right", "wall-window-wide-square-detailed", 10.875, 1.5, Math.PI / 2, 2.25, 3.2, 4],
  ];

  const jobs: Array<Promise<unknown>> = [];
  for (const [name, model, x, z, rotation, width, height, sourceWidth] of wallPieces) {
    jobs.push(
      library.place(model, new Vector3(x, 0, z), new Vector3(0, rotation, 0), 1).then((root) => {
        root.scaling = new Vector3(1, height / 2.4, width / sourceWidth);
        const collider = targetScene.getMeshByName(name);
        if (collider) collider.isVisible = false;
      }),
    );
  }

  // Podłoga hali (12m × 13m)
  for (let x = -5; x <= 5; x += 2) {
    for (let z = -7.5; z <= 3.5; z += 2) {
      jobs.push(library.place("floor", new Vector3(x, 0, z), Vector3.Zero(), 1));
    }
    // Brakujący 1-metrowy pas bezpośrednio przy bramie (Z: 3.5 .. 4.5)
    jobs.push(
      library.place("floor", new Vector3(x, 0, 4.0), Vector3.Zero(), 1).then((root) => {
        root.scaling = new Vector3(1, 1, 0.5);
      }),
    );
  }

  // Podłoga powiększonego biura (6m × 8m — idealna siatka 2m × 2m)
  for (const x of [7, 9, 11]) {
    for (const z of [-5.5, -3.5, -1.5, 0.5]) {
      jobs.push(library.place("floor", new Vector3(x, 0, z), Vector3.Zero(), 1));
    }
  }

  // Futryny drzwi i bramy
  jobs.push(library.place("wall-doorway-square", new Vector3(9.0, 0, 1.5), new Vector3(0, Math.PI / 2, 0), 1.2));
  jobs.push(
    library.place("wall-doorway-wide-square", new Vector3(6, 0, -2.5), Vector3.Zero(), 1).then((root) => {
      root.scaling = new Vector3(1, 1.15, 1.04);
    }),
  );
  jobs.push(library.place("wall-doorway-wide-square", new Vector3(0, 0, 4.38), new Vector3(0, Math.PI / 2, 0), 1.55));

  // Drzwi wejściowe biura (jednoskrzydłowe)
  jobs.push(
    library.place("door-rotate-square-a", new Vector3(8.28, 0, 1.5), new Vector3(0, Math.PI / 2, 0), 1).then((root) => {
      root.scaling = new Vector3(1, 1.06, 1.6);
      const collider = targetScene.getMeshByName("office-front-door");
      if (collider) {
        (collider.metadata.leaves as DoorLeaf[]).push({
          node: root,
          closedRotation: Math.PI / 2,
          openRotation: Math.PI,
        });
        collider.isVisible = false;
      }
    }),
  );

  // Szerokie dwuskrzydłowe drzwi między magazynem a biurem
  const hallDoorLeaves: Array<{ pos: Vector3; closed: number; open: number }> = [
    { pos: new Vector3(6, 0, -3.72), closed: 0, open: Math.PI / 2 },
    { pos: new Vector3(6, 0, -1.28), closed: Math.PI, open: Math.PI / 2 },
  ];
  for (const leaf of hallDoorLeaves) {
    jobs.push(
      library.place("door-rotate-square-a", leaf.pos, new Vector3(0, leaf.closed, 0), 1).then((root) => {
        root.scaling = new Vector3(1, 1.16, 1.36);
        const collider = targetScene.getMeshByName("office-hall-door");
        if (collider) {
          (collider.metadata.leaves as DoorLeaf[]).push({
            node: root,
            closedRotation: leaf.closed,
            openRotation: leaf.open,
          });
          collider.isVisible = false;
        }
      }),
    );
  }

  await Promise.all(jobs);
}

