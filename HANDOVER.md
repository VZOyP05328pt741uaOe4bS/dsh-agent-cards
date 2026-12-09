# dsh-agent-cards 交接说明

_最后更新：2026-12-09 09:20_

## 1. 一句话状态

插件已发布到 npm（latest = **0.1.2**），已在本机 DSH 上**跑通并投入实际使用**（已建 2 个智能体、有会话绑定）；**GitHub 仓库内容还停在 0.1.0**，0.1.1 / 0.1.2 两次修复未同步上去；market 收录未提交（github fork 被账号风控挡住）。

## 2. 这个插件是干什么的

在 DSH 对话输入区的**权限按钮右侧**加一个「智能体」按钮：为每个会话挑选一份「名称 + 提示词」的身份卡，提示词以系统提示词段落注入到该会话。

范围刻意收窄：**只有名称和提示词两个字段**，不做工具绑定、不做多字段角色卡——这是用户明确选的方案。

## 3. 关键路径

| 用途 | 路径 |
|---|---|
| 源码仓库 | `E:\个人\AI\DSH\dsh-agent-cards` |
| 插件安装位置（宿主 profile） | `C:\Users\Administrator\.dsh\profiles\desktop`（pnpm workspace） |
| 启用清单 | 同上 `package.json` → `dsh.profile.bundles`（含 `dsh-agent-cards`） |
| 插件数据 | `C:\Users\Administrator\.dsh\dsh-agent-cards\`（`agents.json` / `selection.json`） |
| 宿主程序 | `D:\Programs\deepseek harmess\DeepSeek Harness.exe` |
| 安装日志 | `~\.dsh\profiles\desktop\.plugin-manager\logs\operation-*\pnpm.log` |
| 宿主 HTTP | `http://127.0.0.1:50687`（**注意：8326 是 OpenAI 兼容代理，不是宿主**） |

## 4. 版本与真实状态

| 版本 | 改了什么 | npm | GitHub | 本机安装 |
|---|---|---|---|---|
| 0.1.0 | 首版：host 路由 + store + 提示词注入 + 单文件客户端 | ✅ | ✅ | — |
| 0.1.1 | 补 `exports.inject=['slots']`、优先用 `ctx.inject` 的 scoped context、`window.__agentCardsDiag` 诊断、渲染错误边界 | ✅ | ❌ | — |
| 0.1.2 | `list` 座位的 `register` 参数由 `key` 改为 `id`（可用的关键修复） | ✅ | ❌ | ✅ 已装 |

- npm：https://www.npmjs.com/package/dsh-agent-cards
- GitHub：https://github.com/VZOyP05328pt741uaOe4bS/dsh-agent-cards（Public，topics 含 `dsh-plugin`，10 个顶层条目 / 16 个文件，`package.json` 版本仍是 0.1.0）
- 本地 git：`9a5f8a8`（0.1.2），工作区干净，tag `v0.1.0` / `v0.1.1` / `v0.1.2` 都在本地

## 5. 本机实测结论

- 0.1.2 装好并**完全重启 DSH** 后，按钮出现，功能可用。
- `~\.dsh\dsh-agent-cards\agents.json`：2 个智能体（`检验助手` 提示词 1552 字、`写作助手` 186 字），revision 3。
- `selection.json`：1 个会话绑定了 `写作助手`。
- 即 **UI → 存储 → 会话选择** 链路已打通。

**尚未验证**：卸载后数据/按钮是否零残留、与 `soul` 一类人设插件同时注入时的叠加表现（代码里只放了 overlap 提示文案）、多会话隔离的极端边界。

## 6. 踩过的坑（接手必读）

1. **`list` 座位的 `register` 必须传 `id`，传 `key` 会被宿主参数校验直接 throw**：
   `list slot "conversation.input.left" requires options.id`。这是 0.1.0/0.1.1 按钮不出现的真因。
2. **`ctx.slots` 在 `apply` 阶段可能是 cordis 的 pending proxy**：每个属性都返回函数，`typeof slots.inject === 'function'` 竟然为真，于是注册被静默吞掉。
   正解：`exports.inject = ['slots']` + 优先用 `ctx.inject(['slots'], sctx => …)` 给的 scoped context。
3. **提示词段**：`complete: true` 语义是「整个系统提示词」，多个生效会让 **prompt 组装失败、每轮消息都发不出去**；`name` 重复会 throw；`interpolate` 必须 false（用户提示词里的 `{{` 会被当变量）。本插件永不使用 `complete`。
4. **座位**：`conversation.input.permission` 是 `single` 已被权限按钮独占 → 用 `conversation.input.left`（`list` / `scope:'session'`），宿主渲染顺序是 `[+][permission][plan][left]`，所以按钮正好在权限按钮右边。新对话页用 `conversation.hero.options`。
5. **npm 首次发布新包名**会出现 `0.0.0-stage` 占位，`npm publish` 立即回成功但 registry 只有占位；真实版本 40–190 秒后才出现（0.1.2 花了约 2 分钟）。**不要因此改版本号重发**。
6. **插件更新走 pnpm**：若 `dist-tags` 还没切到新版本，管理器会装回旧版并显示「更新失败」。必要时在安装框显式写 `dsh-agent-cards@0.1.2`，或关掉 DSH 手动 `pnpm add`。
7. **装完必须完全退出 DSH 再启动**（含托盘），渲染进程的模块清单是启动时组装的，`Ctrl+R` 不一定够。
8. **本机 git 未配 `user.name/email`**：annotated tag 会失败，用轻量 tag，或 `git -c user.name=… -c user.email=… commit`。

## 7. 代码结构

```
lib/index.js          host 入口：注入 webServer + systemPrompt，注册 agent-cards:persona 段
lib/host/paths.js     只允许写 ~/.dsh/dsh-agent-cards/
lib/host/store.js     agents.json / selection.json 原子写 + revision 乐观锁 + 名称去重
lib/host/routes.js    前缀 /api/dsh-agent-cards，GET/PUT agents、selection、i18n
lib/client.js         单文件浏览器端（~790 行）：require('react')、dac- 前缀样式、座位注册
cordis.patch.yml      dsh.bundle 声明（一个包只能有一个 bundle）
locale/zh.json en.json
test/run.mjs（26 项）+ test/client.test.mjs（7 项）= 33 项全过
```

## 8. 待办

1. **把 0.1.1 / 0.1.2 同步到 GitHub**（`git push` 在国内易卡死，改走 Contents API 更新 `package.json`、`lib/client.js`、`test/client.test.mjs` 三个文件即可）。
2. **market 收录**：向 `awesome-dsh-plugin` 提 PR，但 fork 被账号级风控拦住（`You cannot fork this repository at this time`），等 GitHub 申诉结果或换账号。
3. 卸载残留测试 + 与 `soul` 类插件叠加测试。
4. README 补 0.1.2 的 `id` 语义说明。

## 9. 快速验证命令

```powershell
# npm 上的版本
curl -s https://registry.npmjs.org/dsh-agent-cards | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s)['dist-tags'].latest))"

# 本机装的版本
cd "$env:USERPROFILE\.dsh\profiles\desktop"
node -e "console.log(require('./node_modules/dsh-agent-cards/package.json').version)"

# 宿主 HTTP 是否活着
curl -s http://127.0.0.1:50687/api/dsh-agent-cards/agents

# 浏览器控制台诊断（若按钮再次消失）
__agentCardsDiag
```

## 10. 发布流程备忘

```powershell
cd E:\个人\AI\DSH\dsh-agent-cards
# 改完先跑测试，33 项必须全过
npm test
# 升版本（package.json + lib/client.js 里的 BUILD 常量都要改）
npm publish --access public
# 发布后不要立刻判失败，等 2 分钟再查 registry
```

npm 账号 `lan2026`，需带 Bypass-2FA 的 granular token（`Read and write (publish and stage)` + All Packages）。本机 npm 用 `D:\Programs\nodejs\npm.cmd`（11.20.0），PATH 里那个只有 10.9.9。
