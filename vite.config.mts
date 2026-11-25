import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const { EVE_API_PORT = "3002" } = loadEnv(mode, process.cwd(), "EVE_API_PORT");
  const localServer = {
    host: "127.0.0.1",
    port: 3001,
    strictPort: true,
    proxy: {
      "/api/": { target: `http://127.0.0.1:${EVE_API_PORT}`, changeOrigin: false },
    },
  };

  return {
    plugins: [react()],
    resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
    server: localServer,
    preview: localServer,
    build: { outDir: "dist" },
  };
});
