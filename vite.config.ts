import { defineConfig } from "vitest/config";

export default defineConfig({
  // 相对路径 base：GitHub Pages 部署在 /yier-bubu-game/ 子路径下也能加载资源；
  // Tauri 加载 dist/ 本地文件、vite dev / preview、单文件测试环境 HTML 同样不受影响。
  base: "./",
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
