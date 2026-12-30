# 研发与发版流程

原则：**正式版（main / 已发布的软件）保持稳定，新功能先在研发环境验证，没问题再更新软件。**

## 分支

| 分支 | 用途 |
| --- | --- |
| `main` | 正式版。只接收验证通过的合并，不直接开发 |
| `dev` | 研发分支。所有新功能、新玩法先在这里做 |

## 日常开发（dev 分支）

```bash
git checkout dev
npm run dev          # 开发服务器，自动是 dev 渠道（左下角有测试环境角标）
npm test             # 单元测试
npm run preview:exp  # 构建测试版并本地预览
npm run test-html    # 生成单文件测试环境 HTML（唯一测试入口，双击即玩）
```

### 新玩法怎么进测试环境

1. 在 `src/features.ts` 的 `FEATURES` 里登记一个开关（id、名字、说明，状态 `planned`），默认关闭。
2. 实现机关时用开关控制是否生效；先摆进测试沙盒关（`src/lab-level.ts`）验证手感和规则。
3. 测试入口只有一个：单文件「一二布布闯关游戏-测试环境.html」（dev 渠道，左下角有测试环境角标，
   显示版本号和已开启的实验功能）。游戏内不设测试页面，开关靠 URL 参数：
   文件名后加 `?exp=portal,fan` 开启实验功能，加 `?lab=1` 直达沙盒关，两者可组合 `?lab=1&exp=portal`。
   本地开发服务器同理：`http://localhost:5173/?lab=1&exp=portal`。
4. 状态推进：`planned`（待开发）→ `testing`（测试环境验证中）→ `ready`（可发版）。
5. 正式版保护：stable 渠道且不带 `?dev=1` 时，所有实验功能强制关闭、测试角标不显示，
   就算 URL 写了 `?exp=` 也不生效。

### 验证通过的标准（合并 main 前）

- [ ] `npm test` 全过，`npm run build` 成功
- [ ] 测试环境 HTML 里沙盒关 + 受影响的正式关卡真人试玩无问题
- [ ] 新功能在正式关卡里摆好（或确认只留在测试环境）
- [ ] 存档兼容：老存档打开新版不丢进度

## 发版

1. `dev` 合并到 `main`（合并前 Juy 确认）。
2. 改版本号，四处保持一致：
   - `package.json` 的 `version`
   - `src/version.ts` 的 `APP_VERSION`
   - `src-tauri/tauri.conf.json` 的 `version`
   - `src-tauri/Cargo.toml` 的 `version`
3. 打 tag 并推送（推送需 Juy 批准）：

   ```bash
   git tag v0.3.0
   git push origin main v0.3.0
   ```

4. GitHub Actions 的 `release.yml` 自动在 macOS 上打包 `.app` / `.dmg`，
   并创建 Release 草稿；检查产物无误后在 GitHub 上正式发布。
5. CI（`ci.yml`）在每次 push / PR 时自动跑测试 + 构建。

## 自动更新（Tauri updater）— 已接入

已安装的桌面版 App 启动时静默检查更新，有新版弹窗下载、验签、安装并重启；
主菜单也有「检查更新」按钮和「更新日志」弹窗。网页版点检查更新只提示当前版本
并链去 GitHub Releases，不会报错。更新清单是 GitHub Releases 上的 `latest.json`
（`src-tauri/tauri.conf.json` 的 `plugins.updater.endpoints`），更新包必须用签名
私钥签名，App 用 `tauri.conf.json` 里的公钥验签，验不过不会安装。

### 签名密钥：开发密钥与正式密钥

- **开发密钥（当前仓库里公钥对应的那把）**：接入自动更新时在 Muse 的工作区
  生成，无密码。公钥已填入 `src-tauri/tauri.conf.json` 的 `plugins.updater.pubkey`
  （公钥是公开的，进仓库没问题）；**私钥只存在仓库外的
  `~/workspace/yier-bubu-game-private/yier-bubu-dev.key`**（同目录还有 `.pub` 公钥
  文件），没有提交进仓库，`.gitignore` 也已拦截 `*.key` 等密钥文件防误提交。
  这把开发私钥不在 Juy 的 Mac 上，只适合验证流程，不要拿它发正式版。
- **正式发版前，Juy 在自己 Mac 上生成正式密钥**（私钥绝不提交仓库、不要发到聊天里）：

  ```bash
  npx @tauri-apps/cli@^2 signer generate -w ~/.tauri/yier-bubu.key
  ```

  1. 把生成的公钥内容替换 `src-tauri/tauri.conf.json` 的 `plugins.updater.pubkey`。
  2. 私钥文件 `~/.tauri/yier-bubu.key` 自己保管好并备份（丢了就无法再给已安装的
     老版本推送更新，只能让玩家手动重装）。
  3. 把私钥内容和密码填到 GitHub 仓库 Settings > Secrets and variables > Actions：
     `TAURI_SIGNING_PRIVATE_KEY`（私钥文件内容）、
     `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`（生成时设的密码，没设留空）。
     `release.yml` 已经引用这两个 Secrets，打 tag 时 tauri-action 会签名并生成
     `latest.json` 一起上传到 Release。
- 注意：第一个带 updater 的版本仍需手动安装一次，之后才能自动更新；
  Release 草稿发布前 `latest.json` 还不是「最新」，检查不到更新属正常，
  正式 Publish 后才生效。另外 App 未做 Apple 签名/公证，更新后首次打开
  可能仍要右键 → 打开。

## 网页版部署（GitHub Pages）— 已上线

正式版网页已上线：https://anpenghhh.github.io/yier-bubu-game/
（Settings → Pages → Source 为 Deploy from a branch，分支 `gh-pages` / root；
关站：同页 "Your site is live at" 右侧 ··· → Unpublish site。）

当前部署方式：把 `main` 的 stable 构建内联成单文件 `index.html`，
推送到 `gh-pages` 分支。`.github/workflows/pages.yml` 的自动部署还没推上
GitHub（Muse 的 GitHub App 没有 workflows 权限），等 workflow 文件从
Juy 的 Mac 推上去、Pages Source 改成 GitHub Actions 后，才是合并 main
自动上线。

## 其他待办

- **图标入仓**：`src-tauri/icons/` 的 PNG/ICNS 目前不在仓库（此前推送方式不支持二进制），
  CI 打包前必须补上：在 Mac 上 clone 后 `npm run tauri:icon` 生成，再正常 git push，
  或用 GitHub 网页上传 `icons/` 文件夹。
- **GitHub Actions 权限**：仓库 Settings > Actions > General，
  Workflow permissions 选 "Read and write permissions"（发 Release 需要）。
