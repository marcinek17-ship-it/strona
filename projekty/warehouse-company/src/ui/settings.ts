import type { UniversalCamera } from "@babylonjs/core";
import type { PlayerSettings } from "../types";
import type { HudElements } from "./dom";

const STORAGE_KEY = "warehouse-company-player-settings";

const DEFAULT_SETTINGS: PlayerSettings = {
  mouseSensitivity: 1,
  fovDegrees: 78,
  showInteractionHints: true,
};

function clamp(value: number, minimum: number, maximum: number) {
  if (!Number.isFinite(value)) return minimum;
  return Math.max(minimum, Math.min(maximum, value));
}

export function loadPlayerSettings(): PlayerSettings {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(saved) as Partial<PlayerSettings>;
    return {
      mouseSensitivity: clamp(Number(parsed.mouseSensitivity ?? DEFAULT_SETTINGS.mouseSensitivity), 0.35, 2),
      fovDegrees: clamp(Number(parsed.fovDegrees ?? DEFAULT_SETTINGS.fovDegrees), 65, 100),
      showInteractionHints: parsed.showInteractionHints ?? DEFAULT_SETTINGS.showInteractionHints,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function createSettingsController(
  hud: HudElements,
  camera: UniversalCamera,
  onOpenRequest: () => void,
) {
  let settings = loadPlayerSettings();
  let open = false;

  const apply = () => {
    camera.fov = (settings.fovDegrees * Math.PI) / 180;
  };

  const updateLabels = () => {
    hud.sensitivityValue.textContent = `${settings.mouseSensitivity.toFixed(2)}×`;
    hud.fovValue.textContent = `${Math.round(settings.fovDegrees)}°`;
  };

  const saveAndApply = () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    apply();
    updateLabels();
  };

  const openPanel = () => {
    onOpenRequest();
    open = true;
    if (document.pointerLockElement === hud.canvas) void document.exitPointerLock();
    hud.settingsPanel.classList.add("open");
    hud.settingsPanel.setAttribute("aria-hidden", "false");
  };

  const closePanel = () => {
    open = false;
    hud.settingsPanel.classList.remove("open");
    hud.settingsPanel.setAttribute("aria-hidden", "true");
  };

  // Inicjalizacja wartości w formularzu
  apply();
  hud.sensitivityInput.value = String(settings.mouseSensitivity);
  hud.fovInput.value = String(settings.fovDegrees);
  hud.interactionHintsInput.checked = settings.showInteractionHints;
  updateLabels();

  hud.settingsOpenButton.addEventListener("click", (event) => {
    event.stopPropagation();
    openPanel();
  });
  hud.settingsCloseButton.addEventListener("click", closePanel);
  hud.settingsPanel.addEventListener("click", (event) => {
    if (event.target === hud.settingsPanel) closePanel();
  });

  hud.sensitivityInput.addEventListener("input", () => {
    settings.mouseSensitivity = Number(hud.sensitivityInput.value);
    saveAndApply();
  });
  hud.fovInput.addEventListener("input", () => {
    settings.fovDegrees = Number(hud.fovInput.value);
    saveAndApply();
  });
  hud.interactionHintsInput.addEventListener("change", () => {
    settings.showInteractionHints = hud.interactionHintsInput.checked;
    saveAndApply();
  });
  hud.settingsResetButton.addEventListener("click", () => {
    settings = { ...DEFAULT_SETTINGS };
    hud.sensitivityInput.value = String(DEFAULT_SETTINGS.mouseSensitivity);
    hud.fovInput.value = String(DEFAULT_SETTINGS.fovDegrees);
    hud.interactionHintsInput.checked = DEFAULT_SETTINGS.showInteractionHints;
    saveAndApply();
  });

  return {
    getSettings: () => settings,
    isOpen: () => open,
    open: openPanel,
    close: closePanel,
  };
}
