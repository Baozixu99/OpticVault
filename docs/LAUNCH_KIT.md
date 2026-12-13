# OpticVault 3.2.0 · 开源首发手册 / Launch kit

**发布前记录，2026-12-13。** 本地注册表收录 27 个组件。核对时[公开索引](https://baozixu99.github.io/OpticVault/r/index.json)返回 HTTP 200，仍为 23 个。MCP 子包 `opticvault-mcp` 1.0.0 已在本地打包测试，尚未正式发布到 npm。下文的新版演示链接须等网站与仓库同步后再分享。

**Release status at review.** The local catalog has 27 entries. The public site still served 23. The MCP server is available as a locally built archive. Verify the live gallery, source links and release assets before announcing them.

## 发出前逐项确认 / Release checklist

- [ ] **代码**　公开仓库默认分支包含 3.2.0，CI 与 Pages 通过。用未登录窗口打开[项目](https://github.com/Baozixu99/OpticVault)、[画廊](https://baozixu99.github.io/OpticVault/)和[双语接入说明](https://github.com/Baozixu99/OpticVault/blob/master/README.zh-CN.md)。检查 [QA 记录](QA.md)与发布版本一致。
- [ ] **站点**　使用与部署相同的 `VITE_BASE_PATH=/OpticVault/` 和 `PUBLIC_ORIGIN=https://baozixu99.github.io/OpticVault` 构建，执行 `npm run check:dist -- https://baozixu99.github.io/OpticVault/`。确认索引有 27 项，24、27 号深链直接打开对应实验舱，不能只检查 HTTP 状态码。
- [ ] **复用**　在已配置 shadcn 的干净项目安装一份组件，测试刷新、水合和卸载。调整参数，复制链接、嵌入 iframe，导出单文件，断网重开。分享 URL 不含本地 JSON，离线文件包含已应用的数据。对外展示只用可公开样例。
- [ ] **素材**　从实际运行画面挑选 [四宫格封面](screenshots/00-showreel-grid.webp) 或 [系统舱实拍](screenshots/11-systems-dark.webp)。执行 `npm run record:showreel -- --extended`，预览 `.qa-reports/opticvault-showreel.webm`、同名 MP4 与 `opticvault-showreel-extended.mp4`，只使用已生成并能正常播放的文件。视频作为平台附件，避免提交大型二进制文件。
- [ ] **归档**　运行 `npm run qa:mcp-package`。若计划提供下载，将受测的 `opticvault-mcp-1.0.0.tgz` 与 SHA-256 校验值放在同一份 [GitHub Release](https://github.com/Baozixu99/OpticVault/releases) 中，下载后重新验证。发布前保留本地路径示例。
- [ ] **措辞**　模拟 IPC 时延、DVFS 温度和机器人轨迹仅适用于模型。帧率要附设备、窗口、运行状态及采样方式。浏览器触控模拟与真实 iPhone 分开记录，避免宣称显存已瞬时归还、所有设备零崩溃或稳定 60 FPS。未测过的客户端和版本不写进兼容清单。
- [ ] **社区**　核对当日版规、账号资格、AI 辅助披露、推广及外链政策。以维护者自己的测试经历改写，按平台需要添加标签。逐个社区参与讨论，不批量投放相同文案。

## 中文社区

### 阮一峰《科技爱好者周刊》

[周刊仓库](https://github.com/ruanyf/weekly)接受 GitHub Issue 投稿。先在[已有 Issues](https://github.com/ruanyf/weekly/issues?q=OpticVault) 搜索项目名，再使用[新建 Issue](https://github.com/ruanyf/weekly/issues/new) 入口。下方为软件自荐稿。

**标题**　[软件自荐] OpticVault，把交互仿真导出为可离线打开的单个网页

> 你好，我是 OpticVault 的维护者。这个 MIT 开源项目收录了 27 个可独立使用的 React 交互仿真组件，涵盖流体、计算光学、具身智能与计算机系统。
>
> 可以试试[欧拉网格流体风洞](https://baozixu99.github.io/OpticVault/?capsule=navier-stokes-fluid)。拖动指针，观察彩墨随涡流混合。浅色模式用 Beer–Lambert 吸收呈现白底彩墨，切换深色可以看到发光流线。调好参数后可以导出一个 HTML 文件，断网打开仍能交互，适合课堂演示。开发者也可以直接取用该组件的 TSX 源码。
>
> [在线体验](https://baozixu99.github.io/OpticVault/) · [项目源码](https://github.com/Baozixu99/OpticVault)

### V2EX · 分享创造

在 [分享创造](https://www.v2ex.com/go/create) 核对发帖入口和当前节点要求。建议附一张双主题图，让读者直接点进实验。

**标题**　做了一个能把交互仿真装进单个 HTML 的开源组件库，想听听大家的离线使用体验

```text
大家好，我在维护 OpticVault。做课件时，录屏只能按原来的节奏播放，现场想试另一个条件就得重新跑项目。我给这套组件加了单文件导出。

试试这个共享内存环形队列模型：
https://baozixu99.github.io/OpticVault/?capsule=cross-domain-ipc-ring

打开「注入双端背景洪泛流量」，再按「触发紧急实时门铃」。内环会迅速填满，外环继续收发控制指令。这里的 P99 来自离散时钟仿真，不能用于判断真实芯片性能。

点「导出离线单文件 HTML」，下载完成后断网双击，画面仍能转动和交互。导出保留设置，重新打开会从初始状态开始。只想分享参数也可以复制短链接。

全库有 27 个组件，React + TypeScript，MIT。也可以把 21 号机械臂的红色障碍拖进候选轨迹，看看哪些轨迹会被截断。开发时用到了 OpenAI Codex。
https://github.com/Baozixu99/OpticVault

我最想知道的是，如果拿它做技术分享，你会带走可交互网页、TSX 还是一段 iframe？遇到问题也欢迎附上设备、浏览器和组件编号。
```

### 掘金 · 实现复盘

从[创作者中心](https://juejin.cn/creator/home)进入编辑器。建议选择前端分类，以 React、TypeScript、Canvas 为备选标签。发布选项和 AI 辅助标识以编辑器当前要求为准。

**标题**　27 个组件都写了 use client，为什么还有一个在 SSR 时崩溃？

**正文**

我在维护 OpticVault，一套可以从 shadcn 注册表直接安装的可视化组件。项目使用了 OpenAI Codex 辅助开发。给 27 份 TSX 做双主题服务端渲染时，54 个用例中有 52 个通过。失败的两个用例指向同一份文件，16 号 Voronoi 晶体破碎。

#### 异常发生在 React 渲染之前

晶体由多边形构成。为了避免每帧重建外轮廓，最初在模块顶层保存了一条路径。

```tsx
const outline = polygon(girdle)
```

问题藏在 `polygon` 里。它会调用 `new Path2D()`。服务端加载模块时就执行了这一行，Node 中没有这个浏览器对象。之前的运动学测试用一个记录顶点的替身验证几何，恰好绕开了这条运行环境差异。Next.js 首次加载时会用客户端组件参与[预渲染](https://nextjs.org/docs/app/getting-started/server-and-client-components)，客户端边界和浏览器对象的创建时机需要分别考虑。

#### 让画布拥有自己的绘制资源

保留模块顶层的纯几何计算，进入挂载阶段再创建路径。下面只摘出关键调用。

```tsx
useLayoutEffect(() => {
  const outline = polygon(girdle)
  const canvas = element.current!
  const ctx = canvas.getContext('2d')!
  // 将 outline 传给纹理绘制函数，在当前实例的动画循环中复用。
  // 卸载时取消动画并移除监听器。
}, [])
```

这样每个挂载实例创建一次轮廓，后续帧可以持续复用它。[完整组件](https://github.com/Baozixu99/OpticVault/blob/master/src/capsules/16-voronoi-crystal-shatter/VoronoiCrystalShatter.tsx)

#### 如何防止下次再漏掉

我把验证拆成两步。第一步读取真实注册表中交付的 TSX，用 esbuild 转成 Node 能加载的代码，在没有 `window`、`document` 和 `Path2D` 替身的环境里分别渲染浅色与深色。修复后 54 个用例全部通过。第二步让 Next.js 实际构建应用，用浏览器访问，单独检查水合和画布启动。

```sh
npm ci
npm run build:registry
npm run qa:ssr
npm run qa:next
```

这里的 54 次通过只覆盖服务端容器输出。像素是否正确、触控能否滚动、卸载后的资源是否释放，都需要在浏览器里另测。

例如，陈列墙按设备设置 2、3 或 6 个并发 WebGL 名额。多个画布争用时，优先保留正在交互的画布，其次看离视口中心的距离，距离相同时再用 LRU 规则决定。这个策略属于站点调度器。把 TSX 单独装进项目后，宿主仍需管理多个实例的生命周期。

欢迎对照[测试代码](https://github.com/Baozixu99/OpticVault/blob/master/scripts/check-ssr.mjs)和[在线示例](https://baozixu99.github.io/OpticVault/?capsule=voronoi-crystal-shatter)复现。

## English communities

### Hacker News · Show HN

[Show HN guidelines](https://news.ycombinator.com/showhn.html) favor a working project that readers can try immediately. [HN guidelines](https://news.ycombinator.com/newsguidelines.html) prohibit generated or AI-edited comments. Use the following **research notes only**. Write the submission and replies yourself. Check for prior submissions before using [the submission form](https://news.ycombinator.com/submit). Skip a routine version announcement.

- **Working title**　`Show HN: OpticVault – 27 interactive React simulations with offline HTML export`
- **URL**　[Open the English gallery](https://baozixu99.github.io/OpticVault/?lang=en).
- **Opening**　Describe the specific moment you wanted a portable, interactive simulation and how you used it. Include your personal contribution and how coding assistance fit into the process.
- **Try it**　[Fluid Wind Tunnel](https://baozixu99.github.io/OpticVault/?capsule=navier-stokes-fluid&lang=en) → drag through the jets → export a standalone HTML file → turn off networking → reopen from disk.
- **Implementation**　One source file per component. The exporter inlines a precompiled React runtime, the selected component, optional Three.js and the applied settings. Opening the file starts a fresh simulation.
- **Trade-off**　Compare file size and portability with the smaller URL that points back to the site. Invite discussion of one design choice you are still evaluating.

### Reddit · three separate discussion drafts

Review [Reddit’s spam policy](https://support.reddithelp.com/hc/en-us/articles/360043504051-Spam) and each community’s current rules. These drafts are working material for the maintainer. Adapt them to your own experience and include code where appropriate.

#### [r/reactjs](https://www.reddit.com/r/reactjs/)

The sidebar asks for source with demos and original contributions. Do not paste raw AI output. Include your own analysis of the test case and identify the AI service used. Check whether the current “Show /r/reactjs” flair fits.

**Title**　How a Canvas path slipped past my React component tests

> I maintain OpticVault, a collection of React simulations developed with help from OpenAI Codex. A geometry test passed because it supplied a stand-in for Path2D. Loading the same component in Node failed before React could render a single element.
>
> The culprit was a cached polygon outline at module scope. I kept the vertex math there and moved construction of the path into the canvas mount effect. The same outline can still serve every frame. The regression test now loads the exact TSX from the registry and renders both themes without DOM shims.
>
> [Component](https://github.com/Baozixu99/OpticVault/blob/master/src/capsules/16-voronoi-crystal-shatter/VoronoiCrystalShatter.tsx) · [Regression test](https://github.com/Baozixu99/OpticVault/blob/master/scripts/check-ssr.mjs) · [Live example](https://baozixu99.github.io/OpticVault/?capsule=voronoi-crystal-shatter&lang=en)
>
> Which browser APIs have you found hardest to keep out of module initialization?

#### [r/threejs](https://www.reddit.com/r/threejs/)

Check the [current community rules](https://www.reddit.com/r/threejs/about/rules) before attaching a demo. The public rules view did not expose detailed posting requirements during review.

**Title**　Rendering two independent ring buffers with Three.js instancing

> I built a small model of a four-core cluster sending messages to a real-time core. The two suspended rings have independent read and write pointers. Enable Dual Background Flood and trigger an RT doorbell to see the data slots fill while the control ring continues moving.
>
> The chip carriers share geometry. Instanced meshes handle repeated parts, and a simulation clock drives the pulses. The latency histogram uses simulated round trips. Frame time on your GPU is a separate measurement.
>
> This is part of OpticVault, a project I maintain with coding assistance from OpenAI Codex. [Interactive scene](https://baozixu99.github.io/OpticVault/?capsule=cross-domain-ipc-ring&lang=en) · [Source](https://github.com/Baozixu99/OpticVault/blob/master/src/capsules/24-cross-domain-ipc-ring/CrossDomainIpcRing.tsx)
>
> At this scale, would you prioritize a clearer view of the slot occupancy or a closer look at the interrupt path?

#### [r/creativecoding](https://www.reddit.com/r/creativecoding/)

The sidebar asks how the work was coded and excludes AI art. Disclose the coding assistance. If the moderators classify AI-assisted code as ineligible, skip this community. Use a capture of the running sketch and keep the focus on the process.

**Title**　A particle pelican that keeps pedaling after you scatter its feathers

> Two points travel around a crank half a turn apart. A two-bone inverse kinematics solver places the knees. Particles follow the moving silhouette with damped springs, so a pointer sweep pulls the feathers away while the legs keep following the pedals.
>
> Try turning on the skeleton and slowing the sketch to 0.2×. You can see which parts follow the linkage and which lag behind. The underlying shape stays readable even while the tail is catching up.
>
> I maintain this procedural Canvas sketch as part of OpticVault. Development included assistance from OpenAI Codex. [Running sketch](https://baozixu99.github.io/OpticVault/?capsule=ik-particle-cyclist&lang=en&speed=0.2) · [Source](https://github.com/Baozixu99/OpticVault/blob/master/src/capsules/02-ik-particle-cyclist/IKParticleCyclist.tsx)

## MCP 目录资料 / Directory submission fields

| 字段                | 建议填写                                                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Name                | OpticVault MCP                                                                                                                              |
| Short description   | Search 27 React simulations, inspect controls and presets, retrieve complete TSX, and generate a configured iframe from an offline catalog. |
| 中文简介            | 在本地检索 27 个 React 仿真组件，查询参数与预设、获取完整 TSX、生成嵌入代码。                                                               |
| Repository          | [Baozixu99/OpticVault](https://github.com/Baozixu99/OpticVault)                                                                             |
| Package directory   | [packages/opticvault-mcp](../packages/opticvault-mcp/README.md)                                                                             |
| Version / license   | Server 1.0.0 · gallery 3.2.0 · MIT                                                                                                          |
| Runtime / transport | Node.js 22+ · stdio · JSON-RPC 2.0 · no required credentials                                                                                |
| Tools               | `list_capsules`, `get_capsule_detail`, `get_capsule_source`, `get_embed_snippet`                                                            |
| Configuration       | Optional `OPTICVAULT_REGISTRY_URL` for a trusted catalog and `PUBLIC_ORIGIN` for generated links                                            |
| Categories          | Developer tools, React, WebGL, creative coding                                                                                              |
| Example prompt      | Find the IPC ring demo and give me a dark iframe with background flooding enabled.                                                          |

**本地归档接入。** 下载受测文件并替换为本机绝对路径。安装包自带数据，默认无网络请求。生成的在线链接与安装命令仍需连接相应站点。平台若只接受公开 npm 名称或远程端点，先暂缓提交。

```json
{
  "mcpServers": {
    "opticvault": {
      "command": "npx",
      "args": ["--offline", "--yes", "--package=/absolute/path/to/opticvault-mcp-1.0.0.tgz", "opticvault-mcp"]
    }
  }
}
```

- [MCP.so 提交页](https://mcp.so/submit)选择 MCP Server，填写项目仓库 URL 和名称。核对时页面显示付费提交选项。提交前请核对当日价格和收录条件。
- [Glama FAQ](https://glama.ai/mcp/faq)说明开源项目可从[服务器目录](https://glama.ai/mcp/servers)的 Add MCP Server 入口提交 GitHub 仓库、展示名和简述。核对构建目录与启动命令。源码模式需在仓库根目录安装依赖、构建注册表，再运行 `node scripts/mcp-server.mjs`。
- [Smithery CLI 文档](https://github.com/arcadeai-labs/smithery-cli#readme)列出 MCP 服务 URL 与 MCPB 两类发布输入，另需组织与服务标识。当前交付的是本地 stdio 归档，缺少已验证的 MCPB 或远程服务，先暂缓。GitHub Pages 托管的是静态文件，不能填作 MCP 服务端点。
