import { Mesh, PhysicsBody, PhysicsMotionType, Quaternion, Ray, TransformNode, UniversalCamera, Vector3 } from "@babylonjs/core";
import { FLOOR_MESH_NAMES } from "../scene/world";

const LIFT_STEP = 0.035;
const MAX_LIFT_HEIGHT = 0.2;
const REST_FORK_HEIGHT = 0;
const MAX_DRIVE_SPEED = 1.9;
const TURN_SPEED = 1.45;
const DRIVER_HANDLE_DISTANCE = 1.18;

interface LockedPalletState {
  collider: Mesh;
  root: TransformNode;
  localOffset: Vector3;
  localYaw: number;
}

/** Steering and lift state for the physical, Havok-driven pallet jack. */
export function createPalletJackSystem(player: Mesh, camera: UniversalCamera) {
  let driving: Mesh | null = null;
  let liftTarget = REST_FORK_HEIGHT;
  let groundedRootY = 0;
  let pumpKick = 0;
  let drivingYaw = 0;
  let steerVisual = 0;
  let lockedPallet: LockedPalletState | null = null;

  function getRoot(jack: Mesh) {
    return jack.metadata?.furnitureRoot as TransformNode | undefined;
  }

  function getForks(jack: Mesh) {
    return getRoot(jack)?.metadata?.forkLift as TransformNode | undefined;
  }

  function getHandlePivot(root: TransformNode) {
    return root.metadata?.handlePivot as TransformNode | undefined;
  }

  function getNodeYaw(node: TransformNode) {
    if (node.rotationQuaternion) {
      return node.rotationQuaternion.toEulerAngles().y;
    }
    return node.rotation.y;
  }

  function setNodeYaw(node: TransformNode, yaw: number) {
    node.rotation.y = yaw;
    if (node.rotationQuaternion) {
      Quaternion.FromEulerAnglesToRef(0, yaw, 0, node.rotationQuaternion);
    }
  }

  function getGroundedRootY(position: Vector3, fallbackY: number) {
    const floorRay = new Ray(new Vector3(position.x, Math.max(position.y + 3, 3), position.z), Vector3.Down(), 6);
    const floor = camera.getScene().pickWithRay(floorRay, (mesh) => FLOOR_MESH_NAMES.has(mesh.name));
    if (!floor?.pickedMesh) return fallbackY;
    return FLOOR_MESH_NAMES.has(floor.pickedMesh.name) ? 0.12 : 0;
  }

  function getForward(yaw = drivingYaw) {
    return new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  }

  function placeDriverAtHandle(root: TransformNode) {
    const forward = getForward();
    player.position.x = root.position.x - forward.x * DRIVER_HANDLE_DISTANCE;
    player.position.z = root.position.z - forward.z * DRIVER_HANDLE_DISTANCE;
  }

  function findPalletOnForks(forks: TransformNode): LockedPalletState | null {
    forks.computeWorldMatrix(true);
    const inverseForkMatrix = forks.getWorldMatrix().clone();
    inverseForkMatrix.invert();

    let bestCandidate: { state: LockedPalletState; distSq: number } | null = null;

    for (const mesh of camera.getScene().meshes) {
      if (!(mesh instanceof Mesh) || mesh.isDisposed() || !mesh.isEnabled()) continue;
      const productId = mesh.metadata?.productId;
      if (productId !== "pallet-small" && productId !== "pallet-euro") continue;
      const palletRoot = mesh.metadata?.furnitureRoot as TransformNode | undefined;
      if (!palletRoot || palletRoot.isDisposed()) continue;

      palletRoot.computeWorldMatrix(true);
      const localPos = Vector3.TransformCoordinates(palletRoot.getAbsolutePosition(), inverseForkMatrix);

      // Sprawdź, czy paleta znajduje się bezpośrednio nad widłami
      if (Math.abs(localPos.x) < 0.22 && localPos.z > 0.05 && localPos.z < 1.25 && localPos.y > -0.15 && localPos.y < 0.35) {
        const dx = localPos.x;
        const dz = localPos.z - 0.55;
        const distSq = dx * dx + dz * dz;
        if (!bestCandidate || distSq < bestCandidate.distSq) {
          const palletYaw = getNodeYaw(palletRoot);
          bestCandidate = {
            distSq,
            state: {
              collider: mesh,
              root: palletRoot,
              localOffset: new Vector3(localPos.x, Math.max(0.02, localPos.y), localPos.z),
              localYaw: palletYaw - drivingYaw,
            },
          };
        }
      }
    }

    return bestCandidate?.state ?? null;
  }

  function lockPalletToForks(forks: TransformNode) {
    if (lockedPallet) return;
    const candidate = findPalletOnForks(forks);
    if (!candidate) return;

    const body = candidate.root.metadata?.physicsBody as PhysicsBody | undefined;
    if (body) {
      body.setLinearVelocity(Vector3.Zero());
      body.setAngularVelocity(Vector3.Zero());
      body.setMotionType(PhysicsMotionType.ANIMATED);
      body.disablePreStep = false;
    }
    candidate.root.metadata.onPalletJack = true;
    lockedPallet = candidate;
  }

  function unlockPallet() {
    if (!lockedPallet) return;
    const { root } = lockedPallet;
    if (!root.isDisposed()) {
      const body = root.metadata?.physicsBody as PhysicsBody | undefined;
      if (body) {
        body.setLinearVelocity(Vector3.Zero());
        body.setAngularVelocity(Vector3.Zero());
        body.setMotionType(PhysicsMotionType.DYNAMIC);
        body.disablePreStep = false;
      }
      delete root.metadata.onPalletJack;
    }
    lockedPallet = null;
  }

  function syncLockedPallet(forks: TransformNode) {
    if (!lockedPallet) return;
    if (lockedPallet.root.isDisposed() || lockedPallet.collider.isDisposed()) {
      lockedPallet = null;
      return;
    }
    forks.computeWorldMatrix(true);
    const worldPos = Vector3.TransformCoordinates(lockedPallet.localOffset, forks.getWorldMatrix());
    lockedPallet.root.position.copyFrom(worldPos);
    setNodeYaw(lockedPallet.root, drivingYaw + lockedPallet.localYaw);
    lockedPallet.root.computeWorldMatrix(true);
  }

  function begin(jack: Mesh) {
    if (driving || jack.metadata?.productId !== "pallet-jack") return false;
    driving = jack;
    driving.checkCollisions = false;
    const root = getRoot(driving);
    if (root) {
      groundedRootY = getGroundedRootY(root.position, root.position.y);
      root.position.y = groundedRootY;
      drivingYaw = getNodeYaw(root);
      setNodeYaw(root, drivingYaw);
      camera.rotation.y = drivingYaw;
      placeDriverAtHandle(root);
      liftTarget = getForks(driving)?.position.y ?? REST_FORK_HEIGHT;
    }
    return true;
  }

  function release() {
    if (!driving) return false;
    driving.checkCollisions = true;
    const root = getRoot(driving);
    if (root) {
      groundedRootY = getGroundedRootY(root.position, root.position.y);
      root.position.y = groundedRootY;
      setNodeYaw(root, drivingYaw);
      const handlePivot = getHandlePivot(root);
      if (handlePivot) handlePivot.rotation.y = 0;
    }
    steerVisual = 0;
    driving = null;
    return true;
  }

  function lift() {
    if (!driving) return "none" as const;
    const forks = getForks(driving);
    if (!forks) return "none" as const;

    // Existing loose boxes still use their old, separate mechanic; a pallet is never parented here.
    const looseLoad = forks.getChildMeshes(false).some((mesh) => mesh.metadata?.onPalletJack === true);
    if (looseLoad) return "loose-load" as const;

    lockPalletToForks(forks);

    const nextLift = Math.min(MAX_LIFT_HEIGHT, Math.max(liftTarget, forks.position.y) + LIFT_STEP);
    if (nextLift <= liftTarget + 0.0005 && forks.position.y >= MAX_LIFT_HEIGHT - 0.002) return "none" as const;
    liftTarget = nextLift;
    pumpKick = 0.14;
    return "lifted" as const;
  }

  function lower(): "none" | "lowered" {
    if (!driving) return "none";
    const forks = getForks(driving);
    if (!forks || (liftTarget <= REST_FORK_HEIGHT + 0.001 && forks.position.y <= REST_FORK_HEIGHT + 0.002)) {
      unlockPallet();
      return "none";
    }
    liftTarget = REST_FORK_HEIGHT;
    return "lowered";
  }

  /** Legacy movement still blocks walls and furniture; dynamic pallets are left to Havok. */
  function positionHitsObstacle(root: TransformNode, collider: Mesh, position: Vector3, yaw: number) {
    const previousPosition = root.position.clone();
    const previousYaw = getNodeYaw(root);
    root.position.copyFrom(position);
    setNodeYaw(root, yaw);
    root.computeWorldMatrix(true);
    collider.computeWorldMatrix(true);
    collider.refreshBoundingInfo(true);

    const hit = camera.getScene().meshes.some((mesh) => {
      if (mesh === collider || mesh === player || !mesh.isEnabled() || !mesh.checkCollisions || FLOOR_MESH_NAMES.has(mesh.name)) return false;
      if (mesh.metadata?.productId === "pallet-small" || mesh.metadata?.productId === "pallet-euro") return false;
      mesh.computeWorldMatrix(true);
      return collider.intersectsMesh(mesh, true);
    });
    root.position.copyFrom(previousPosition);
    setNodeYaw(root, previousYaw);
    return hit;
  }

  /** Unified W/S + A/D steering: keeps the player locked to the handle and rotates camera smoothly. */
  function drive(forwardInput: number, turnInput: number, delta: number) {
    if (!driving || driving.isDisposed()) return 0;
    const root = getRoot(driving);
    const forks = getForks(driving);
    if (!root) return 0;
    const beforeX = root.position.x;
    const beforeZ = root.position.z;

    const clampedTurn = Math.max(-1, Math.min(1, turnInput));
    const clampedForward = Math.max(-1, Math.min(1, forwardInput));
    steerVisual += (clampedTurn - steerVisual) * Math.min(1, delta * 10);

    // 1. Skręt (A/D) z kontrolą kolizji i obrotem kamery
    if (Math.abs(clampedTurn) > 0.02) {
      const yawDelta = clampedTurn * TURN_SPEED * delta;
      const candidateYaw = drivingYaw + yawDelta;
      if (!positionHitsObstacle(root, driving, root.position, candidateYaw)) {
        drivingYaw = candidateYaw;
        setNodeYaw(root, drivingYaw);
        camera.rotation.y += yawDelta;
      }
    }

    // 2. Jazda przód/tył (W/S) wzdłuż osi paleciaka
    if (Math.abs(clampedForward) > 0.05) {
      const forward = getForward();
      const step = clampedForward * MAX_DRIVE_SPEED * delta;
      const targetJack = root.position.add(forward.scale(step));
      targetJack.y = getGroundedRootY(targetJack, groundedRootY);
      if (!positionHitsObstacle(root, driving, targetJack, drivingYaw)) {
        root.position.copyFrom(targetJack);
      }
    }

    // 3. Gracz zawsze trzyma się rączki paleciaka, a zapięta paleta jedzie równo z widłami
    placeDriverAtHandle(root);
    if (forks) syncLockedPallet(forks);
    return Math.hypot(root.position.x - beforeX, root.position.z - beforeZ);
  }

  function getLoadMeshes() {
    const forks = driving ? getForks(driving) : undefined;
    const loose = forks?.getChildMeshes(false).filter((mesh): mesh is Mesh => mesh instanceof Mesh && mesh.metadata?.onPalletJack === true) ?? [];
    if (!lockedPallet || lockedPallet.root.isDisposed()) return loose;
    const palletId = lockedPallet.root.metadata?.instanceId;
    const cargo = typeof palletId === "string"
      ? lockedPallet.root.getChildMeshes(false).filter((mesh): mesh is Mesh => mesh instanceof Mesh && mesh.metadata?.palletId === palletId)
      : [];
    return [...loose, lockedPallet.collider, ...cargo];
  }

  function update(delta: number) {
    if (!driving || driving.isDisposed()) {
      driving = null;
      return;
    }
    const root = getRoot(driving);
    const forks = getForks(driving);
    if (!root || !forks) return;

    groundedRootY = getGroundedRootY(root.position, groundedRootY);
    root.position.y = groundedRootY;
    setNodeYaw(root, drivingYaw);
    root.computeWorldMatrix(true);

    forks.position.y += (liftTarget - forks.position.y) * Math.min(1, delta * 5);
    // Animated fork bodies keep pre-step sync enabled; update their world matrix before Havok consumes it.
    forks.computeWorldMatrix(true);

    if (lockedPallet) {
      syncLockedPallet(forks);
      if (liftTarget <= REST_FORK_HEIGHT + 0.001 && forks.position.y <= REST_FORK_HEIGHT + 0.015) {
        unlockPallet();
      }
    }

    const handlePivot = getHandlePivot(root);
    pumpKick += (0 - pumpKick) * Math.min(1, delta * 9);
    if (handlePivot) {
      handlePivot.rotation.x = -0.48 - pumpKick;
      handlePivot.rotation.y = steerVisual * 0.45;
    }
  }

  return {
    begin,
    release,
    isDriving: () => driving !== null,
    getDrivingJack: () => driving,
    getLoadMeshes,
    getForward,
    drive,
    lift,
    lower,
    update,
  };
}
