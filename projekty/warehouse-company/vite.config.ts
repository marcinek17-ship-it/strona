import { defineConfig } from "vite";

export default defineConfig(({ command }) => ({
  // Wersja portalu korzysta ze ścieżek względnych. Dzięki temu zadziała także
  // na lokalnym podglądzie uruchomionym bezpośrednio z katalogu strony gry.
  base: command === "build" ? "./" : "/",
  build: {
    outDir: "../../games/warehouse-company/game",
    emptyOutDir: true,
  },
  optimizeDeps: {
    exclude: ["@babylonjs/havok"],
  },
  server: {
    port: 5173,
    strictPort: true,
  },
}));
