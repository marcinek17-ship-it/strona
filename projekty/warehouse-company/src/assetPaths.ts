/**
 * Folder publicznych modeli. Vite podmienia BASE_URL podczas produkcyjnego
 * buildu, więc gra działa zarówno samodzielnie, jak i z podfolderu portalu.
 */
export const ASSET_ROOT = `${import.meta.env.BASE_URL}assets/`;

export function assetFolder(folder: string) {
  return `${ASSET_ROOT}${folder}/`;
}
