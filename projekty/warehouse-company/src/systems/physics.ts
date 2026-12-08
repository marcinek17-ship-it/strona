import HavokPhysics from "@babylonjs/havok";
import {
  HavokPlugin,
  PhysicsAggregate,
  PhysicsBody,
  PhysicsMotionType,
  PhysicsPrestepType,
  PhysicsShapeBox,
  PhysicsShapeContainer,
  PhysicsShapeType,
  Quaternion,
  Scene,
  TransformNode,
  Vector3,
} from "@babylonjs/core";

export interface PhysicsBoxPart {
  center: Vector3;
  size: Vector3;
}

const PALLET_MATERIAL = { friction: 0.85, restitution: 0.02 };
type PhysicsMaterialOptions = { friction: number; restitution: number };

/** Initializes the single Havok V2 world used by the warehouse. */
export async function initializePhysics(scene: Scene) {
  const havokInstance = await HavokPhysics();
  const plugin = new HavokPlugin(true, havokInstance);
  scene.enablePhysics(new Vector3(0, -9.81, 0), plugin);
  return plugin;
}

export function createStaticBoxPhysics(node: TransformNode) {
  return new PhysicsAggregate(node, PhysicsShapeType.BOX, { mass: 0, ...PALLET_MATERIAL }, node.getScene());
}

/** Builds a compound dynamic body. Empty regions between parts remain genuine Havok tunnels. */
export function createCompoundDynamicPhysics(
  node: TransformNode,
  parts: readonly PhysicsBoxPart[],
  mass: number,
  material: PhysicsMaterialOptions = PALLET_MATERIAL,
) {
  const scene = node.getScene();
  const shape = new PhysicsShapeContainer(scene);
  for (const part of parts) {
    // PhysicsShapeBox expects the full size in each axis, just like MeshBuilder.CreateBox.
    const child = new PhysicsShapeBox(Vector3.Zero(), Quaternion.Identity(), part.size, scene);
    child.material = material;
    shape.addChild(child, part.center);
  }

  shape.material = material;
  const body = new PhysicsBody(node, PhysicsMotionType.DYNAMIC, false, scene);
  body.shape = shape;
  body.setMassProperties({ mass });
  return body;
}

/**
 * Builds one kinematic body from several boxes. ACTION converts each transform
 * update into a Havok target velocity, so a moving fork pushes instead of
 * teleporting through a dynamic pallet.
 */
export function createAnimatedCompoundPhysics(node: TransformNode, parts: readonly PhysicsBoxPart[]) {
  const scene = node.getScene();
  const shape = new PhysicsShapeContainer(scene);
  for (const part of parts) {
    const child = new PhysicsShapeBox(Vector3.Zero(), Quaternion.Identity(), part.size, scene);
    child.material = PALLET_MATERIAL;
    shape.addChild(child, part.center);
  }

  shape.material = PALLET_MATERIAL;
  const body = new PhysicsBody(node, PhysicsMotionType.ANIMATED, false, scene);
  body.shape = shape;
  body.setPrestepType(PhysicsPrestepType.ACTION);
  // The gameplay transform drives this kinematic body. Havok must not write its
  // simulated transform back into the parented visual hierarchy afterwards.
  body.disableSync = true;
  return body;
}
