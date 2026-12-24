#!/usr/bin/env node
/**
 * 生成单文件「测试环境 HTML」：把 dev 渠道构建产物（dist/）的 JS/CSS/favicon
 * 全部内联进一个 HTML，双击即玩，是新玩法唯一的测试入口（见 docs/RELEASE.md）。
 *
 * 用法：npm run test-html            # 先 build:exp 再生成到默认位置
 *       node scripts/make-test-html.mjs [输出路径]
 * 默认输出：~/workspace/proactivity/一二布布闯关游戏-测试环境.html
 * 参数用法：文件名后加 ?exp=portal,fan 开实验功能，?lab=1 直达沙盒关。
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out =
  process.argv[2] ??
  join(homedir(), "workspace/proactivity/一二布布闯关游戏-测试环境.html");

let html = readFileSync(join(root, "dist/index.html"), "utf8");

// Vite base 是相对路径 "./"（适配 GitHub Pages 子路径），
// 构建产物引用形如 ./assets/xxx.js、./favicon.svg；旧的 /assets 写法也兼容。
const distFile = (ref) => readFileSync(join(root, "dist", ref.replace(/^\.?\//, "")), "utf8");

// 内联 favicon
const favicon = readFileSync(join(root, "dist/favicon.svg"), "utf8");
html = html.replace(
  /href="\.?\/favicon\.svg"/,
  `href="data:image/svg+xml,${encodeURIComponent(favicon)}"`,
);

// 内联 JS / CSS
html = html.replace(
  /<script type="module" crossorigin src="(\.?\/assets\/[^"]+)"><\/script>/,
  (_, src) => `<script type="module">\n${distFile(src)}\n</script>`,
);
html = html.replace(
  /<link rel="stylesheet" crossorigin href="(\.?\/assets\/[^"]+)">/,
  (_, href) => `<style>\n${distFile(href)}\n</style>`,
);

html = html.replace(
  "<title>一二布布闯关游戏",
  "<title>【测试环境】一二布布闯关游戏",
);

// 只查 HTML 标签上残留的外部资源引用；JS 里动态 import 的 Tauri 插件 chunk
// 路径字符串不算（网页版不会执行那段 import，见 src/updater.ts）。
if (/(?:src|href)="\.?\/assets\//.test(html)) {
  console.error("仍有未内联的资源引用，生成失败");
  process.exit(1);
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`saved ${out} (${Math.round(html.length / 1024)}K)`);
