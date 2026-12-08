import { Color3, Color4, DirectionalLight, HemisphericLight, Scene } from "@babylonjs/core";
import type { HudElements } from "../ui/dom";

const REAL_SECONDS_PER_GAME_MINUTE = 2;

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function createGameTimeSystem(
  scene: Scene,
  ambientLight: HemisphericLight,
  sunLight: DirectionalLight,
  hud: HudElements,
) {
  let totalGameMinutes = 8 * 60; // Start: Dzień 1, 08:00
  let accumulator = 0;

  const updateClockText = () => {
    const day = Math.floor(totalGameMinutes / 1440) + 1;
    const minuteOfDay = totalGameMinutes % 1440;
    const hour = Math.floor(minuteOfDay / 60);
    const minute = minuteOfDay % 60;
    hud.gameDayLabel.textContent = `DZIEŃ ${day}`;
    hud.gameClockLabel.textContent = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  };

  const updateLighting = () => {
    const exactMinutes = totalGameMinutes + accumulator / REAL_SECONDS_PER_GAME_MINUTE;
    const hourFloat = (exactMinutes % 1440) / 60;

    // Płynny cykl: noc (21-5) -> świt (5-8) -> dzień (8-17) -> wieczór/zachód (17-21)
    const sunrise = smoothstep(5.0, 8.0, hourFloat);
    const sunset = 1 - smoothstep(17.5, 21.0, hourFloat);
    const daylight = Math.max(0, Math.min(1, sunrise * sunset));

    // Ciepła poświata wieczorna i poranna
    const dawnGlow = smoothstep(5.0, 6.5, hourFloat) * (1 - smoothstep(6.5, 8.5, hourFloat));
    const duskGlow = smoothstep(17.0, 19.0, hourFloat) * (1 - smoothstep(19.0, 21.2, hourFloat));
    const twilight = Math.max(dawnGlow, duskGlow);

    ambientLight.intensity = lerp(0.18, 0.74, daylight) + twilight * 0.08;
    sunLight.intensity = lerp(0.06, 1.05, daylight) + twilight * 0.14;

    // Lekkie ocieplenie barwy słońca wieczorem i rano
    sunLight.diffuse = new Color3(
      lerp(0.55, 1.0, daylight) + twilight * 0.25,
      lerp(0.62, 0.97, daylight) - twilight * 0.18,
      lerp(0.85, 0.92, daylight) - twilight * 0.42,
    );

    // Kolor nieba: granatowa noc -> pomarańczowo-ciepły wieczór -> jasny dzień
    const skyR = lerp(0.018, 0.38, daylight) + twilight * 0.34;
    const skyG = lerp(0.032, 0.58, daylight) + twilight * 0.14;
    const skyB = lerp(0.068, 0.72, daylight) - twilight * 0.1;
    scene.clearColor = new Color4(
      Math.max(0, Math.min(1, skyR)),
      Math.max(0, Math.min(1, skyG)),
      Math.max(0, Math.min(1, skyB)),
      1,
    );
  };

  // Ustaw stan początkowy od razu przy starcie
  updateClockText();
  updateLighting();

  return {
    update(delta: number, isPaused: boolean) {
      if (isPaused) return;
      accumulator += delta;
      if (accumulator >= REAL_SECONDS_PER_GAME_MINUTE) {
        const elapsedMinutes = Math.floor(accumulator / REAL_SECONDS_PER_GAME_MINUTE);
        accumulator -= elapsedMinutes * REAL_SECONDS_PER_GAME_MINUTE;
        totalGameMinutes += elapsedMinutes;
        updateClockText();
      }
      updateLighting();
    },
    getTotalMinutes() {
      return totalGameMinutes;
    },
    setTotalMinutes(minutes: number) {
      totalGameMinutes = Math.max(0, Math.floor(minutes));
      accumulator = 0;
      updateClockText();
      updateLighting();
    },
  };
}
