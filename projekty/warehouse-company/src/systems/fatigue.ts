export function createFatigue(initialPercent: number | undefined) {
  let percent = typeof initialPercent === "number" && Number.isFinite(initialPercent)
    ? Math.max(0, Math.min(100, initialPercent)) : 0;

  function addTravel(distanceMetres: number, mode: "walk" | "sprint" | "pallet-jack", carriedKg = 0) {
    if (!Number.isFinite(distanceMetres) || distanceMetres <= 0) return;
    const basePerMetre = mode === "sprint" ? 0.055 : 0.015;
    const loadPerMetre = Math.max(0, carriedKg) * (mode === "pallet-jack" ? 0.0001 : 0.001);
    percent = Math.min(100, percent + distanceMetres * (basePerMetre + loadPerMetre));
  }

  function handleLoad(weightKg: number) {
    if (!Number.isFinite(weightKg)) return;
    percent = Math.min(100, percent + 0.1 + Math.max(0, weightKg) * 0.015);
  }

  function pumpJack(loadKg: number) {
    if (!Number.isFinite(loadKg)) return;
    percent = Math.min(100, percent + 0.02 + Math.max(0, loadKg) * 0.0005);
  }

  function rest(recovery = 80) {
    percent = Math.max(0, percent - recovery);
  }

  function movementFactor(sprinting: boolean) {
    return 1 - Math.max(0, percent - 20) / 80 * (sprinting ? 0.4 : 0.2);
  }

  return { addTravel, handleLoad, pumpJack, rest, movementFactor, getPercent: () => percent };
}
