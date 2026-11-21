import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    proxy: {
      "/api": loadEnv(mode, ".", "LARKFIELD_API_ORIGIN").LARKFIELD_API_ORIGIN ?? "http://127.0.0.1:3000",
    },
  },
}));
