import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// 이 PC에서만 열리도록 127.0.0.1에 띄운다. 화면만 있는 앱이라 서버 코드는 없다.
export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5174 },
  preview: { host: "127.0.0.1", port: 8788 },
});
