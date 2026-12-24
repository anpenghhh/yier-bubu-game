import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

describe("GitHub Pages 自动部署配置", () => {
  const pages = read(".github/workflows/pages.yml");

  it("push main 时构建 stable 并用官方 deploy-pages 部署，dev 不部署", () => {
    expect(pages).toContain("branches: [main]");
    expect(pages).not.toContain("branches: [main, dev]");
    expect(pages).toContain("VITE_CHANNEL: stable");
    expect(pages).toContain("actions/configure-pages@");
    expect(pages).toContain("actions/upload-pages-artifact@");
    expect(pages).toContain("actions/deploy-pages@");
    expect(pages).toContain("path: dist");
  });

  it("带 deploy-pages 需要的权限", () => {
    expect(pages).toContain("pages: write");
    expect(pages).toContain("id-token: write");
  });

  it("Vite base 是相对路径，Pages 子路径 / Tauri / 单文件版都能加载", () => {
    expect(read("vite.config.ts")).toContain('base: "./"');
    // 单文件生成脚本要认相对路径的资源引用
    expect(read("scripts/make-test-html.mjs")).toContain("\\.?\\/assets\\/");
  });

  it("RELEASE.md 写明 Pages 开启步骤与正式密钥替换流程", () => {
    const doc = read("docs/RELEASE.md");
    expect(doc).toContain("Settings → Pages");
    expect(doc).toContain("GitHub Actions");
    expect(doc).toContain("yier-bubu-game-private");
    expect(doc).toContain("TAURI_SIGNING_PRIVATE_KEY");
    expect(doc).toContain("plugins.updater.pubkey");
  });
});
