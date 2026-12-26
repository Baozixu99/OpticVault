# OpticVault · 33 舱验收报告

## 四季大气与相变物理专区（Atmospheric & Seasonal Phase-Change Physics）

**33 个独立组件、99 组预设、66 张预烘焙图。** 桌面陈列墙共 4 列 × 16 行，64 格无空洞。其中 16 舱使用 GPU 调度，17 舱使用 Canvas 2D 或 SVG。第 14～16 行新增 12 格，右上方 2×2 的雪场与凝露、冰窗和雷暴共用前两行，秋叶和花筏平分末行。[几何断言](../scripts/browser.mjs)逐卡核对起点、宽度和高度。

[浅色光学实拍](seasons/light.webp) · [深空辉光实拍](seasons/dark.webp) · [专项脚本](../scripts/check-seasons.mjs)

### 六舱采样

Windows · Chromium 159.0.8154.6 · GeForce RTX 4060 · ANGLE D3D11。先执行 `npm run build`，再运行 `npm run qa:seasons`。脚本会在 `.qa-reports/` 生成 `seasons.json` 和两张陈列墙截图。下表斜线左右依次为浅色与深色。帧率取 800×500 独立嵌入页交互结束时组件最近一次上报值，受显示刷新率和负载影响。陈列墙对非焦点卡另有降频策略。

| 舱位 | FPS | 亮度 P95−P5 | 近白占比 | 浅色交互样本 |
| --- | ---: | ---: | ---: | --- |
| 28 凝露 | 182 / 182 | 136 / 120 | 4.94% / 0.08% | 吞并 80 → 93 次，滑动 50 滴 |
| 29 积雪 | 180 / 180 | 101 / 176 | 1.41% / 0.15% | 地面积雪 10.552 → 10.644 px，雪崩 1 → 21 次 |
| 30 冰窗 | 180 / 180 | 87 / 138 | 0.00% / 0.00% | 冰覆盖 44.673% → 41.092% → 42.735% |
| 31 雷暴 | 180 / 180 | 123 / 98 | 0.13% / 0.10% | 命中 (553, 366)，回击与消退亮度 169.5 / 164.8 |
| 32 秋叶 | 182 / 182 | 141 / 134 | 0.00% / 0.00% | 落地 7 → 9 次，卷起 145 片 |
| 33 花筏 | 182 / 182 | 137 / 185 | 0.07% / 0.07% | 触水 8 → 9 次，16 圈涟漪，7 个涡 |

每个主题将画布缩采至 192×112，按 Rec.709 权重计算亮度。12 组样本均满足亮度跨度 ≥ 38、三通道均高于 248 的像素占比 < 15%、平均最大与最小通道差 ≥ 13。闪电另测主回击与消退后的亮度差。冰窗覆盖率来自 64×64 采样，重新增长 1.2 个百分点即通过，未要求整窗完全冻结。

- **守恒与热源**　2,740 片雪花落入三层平台和地面。测试记录持续降雪输入、堆积、雪团二次落下、暖阳融雪与双击清空，体积收支残差绝对值 < 0.0001。该值按模拟单位计算。
- **渲染降级**　正常路径使用 RGBA16F 冰窗双缓冲。屏蔽浮点颜色缓冲扩展后，RGBA8 仍可融化并复冻。另行禁用 WebGL2 后，凝露与冰窗的 CPU 路径均产生动态画面并通过像素检测。
- **模型范围**　水滴以球冠近似折射，冰窗以六向枝晶纹理引导水汽、冰相与温度场，雷暴采用有限网格介质击穿，秋叶采用简化薄板升阻力，花筏使用势流、回水涡和邻域毛细力。这些模型用于实时视觉演示，不适合天气预报或材料参数标定。

### 全库回归

- TypeScript、原有物理测试和 [SSR](../scripts/check-ssr.mjs) 通过。33 个组件在无浏览器全局对象时完成 66 次服务端渲染。Next.js 14.2.35、15.5.29、16.5.1 每版均完成 33 次 shadcn 安装和 66 次预渲染与水合，共 198 例。
- [移动端模拟](../scripts/check-mobile.mjs) 验证 Chromium 与 WebKit 26.4。窄屏上下文峰值均为 2，分别释放 14/15 和 22/23 个上下文，各保留 1 个活动实例。这些检查不测量真机显存。
- [预算守卫](../scripts/check-guard.mjs) 遍历 33 舱，桌面峰值 6，违规 0 次。[恢复测试](../scripts/check-recovery.mjs) 完成 20 轮弹窗、100 次 GPU 恢复，无首帧空档。两种语言在 320、360、390、768、1024、1280 px 六档宽度均通过边界检查。
- [分发校验](../scripts/check-distribution.mjs) 比对 33 份独立源码和 75 个文件。MCP 本地归档 `opticvault-mcp-1.1.0.tgz` 的 4 个工具、33 份源码及离线、本地、HTTP、重试、缓存和异常输入测试通过。归档由 `npm run build:registry` 重新生成，npm 发布为单独操作。
- [全库交互测试](../scripts/qa.mjs) 检查 33 个实验舱的双主题画面、预设、控件、遥测及源码复制。1280 和 1440 px 桌面网格均为 64 格无缺口。4 秒滚动样本中 98.45% 帧间隔在 60 Hz 预算内，最长间隔 133.2 ms，快速滚动仍有偶发长帧。
- [系统与离线导出](../scripts/check-systems.mjs) 通过 8 组系统场景，以及 33 份实际下载的单文件 HTML。测试浏览器断网后按 `file://` 逐一加载，确认画布可绘制、帧率为正且主题匹配。[分享测试](../scripts/check-sharing.mjs) 覆盖 33 个无 HUD 嵌入页。滚动、空间交互、光学与渲染回退专项均通过。
- 设置 `VITE_BASE_PATH=/OpticVault/`，执行 `npm run build -- --outDir .qa-reports/seasons-pages`。本机预览通过 HTTP 逐字节核对 221 个文件（含保留的上一版 MCP 归档及校验文件），另测英文深色陈列墙和 6 个浅色嵌入页。该检查只覆盖本地构建。

---

## v3.2.0 历史基线（四季扩展前的 27 舱）

以下保留旧版配置和测量数据，当前版本的数量和验收结果以文首为准。

2026-12-13 · Windows · Node 24.12.0 · Chromium 159.0.8154.6 · GeForce RTX 4060 · ANGLE D3D11

[中文使用指南](../README.zh-CN.md) · [English guide](../README.md) · [源代码仓库](https://github.com/Baozixu99/OpticVault) · [分发索引](../public/r/index.json) · [分享测试](../scripts/check-sharing.mjs)

**27 个独立引擎，13 行 × 4 列，52 格无空洞。** 测试基于本地生产构建。下表为 Chromium 的单次采样，时延、温度、功耗和命中率来自仿真模型，不代表真实芯片的性能或硬实时保证。

## 跨端验收

- [Node SSR](../scripts/check-ssr.mjs) 直接读取分发 JSON，验证首行客户端边界，再在没有 DOM 和 Path2D 的进程中加载 27 个组件。16 号的路径初始化已移入挂载阶段。明暗两种主题共 54 次 `renderToString` 全部通过，CI 在每次推送和拉取请求运行该检查。
- [框架集成](../scripts/check-next.mjs) 在三个隔离应用中使用 shadcn 添加全部组件。Next.js 14.2.35 配 React 18，15.5.29 和 16.5.1 配 React 19。每版完成 27 次安装、54 次预渲染与浏览器水合，共 162 例，未记录运行时错误或警告。执行 `npm run qa:next` 和 `node scripts/check-next.mjs 14` 可复验。
- [触控回归](../scripts/check-mobile.mjs) 覆盖 375、390、430 像素宽度、单列画廊、实验舱抽屉和嵌入页。在 Chromium 中向上滑动 02、07、15、17、21、24 的画布，页面均实际滚动。另用双指事件验证实验舱与嵌入页的缩放，对允许页面滚动的 iframe 检查 `touch=scroll`。
- [独立 MCP](../scripts/check-mcp-package.mjs) 以空缓存运行 npm exec，验证离线归档、HTTP 归档、内置目录、本地路径、文件 URL、HTTP 目录、兼容注册表、失败重试和缓存。初始化、工具发现、四个工具及 27 份组件源码比对均通过。归档内置快照，无需下载第三方运行时依赖。网站的 npx 选项同时设置归档地址和生成链接的站点根路径。
- [四宫格](../src/site/components/Showreel.tsx) 在桌面实时运行 03、02、22、24。WebGL 上限为 2 时，用纯 Canvas 2D 的 10 代替 24，单镜头仍可通过 `?showreel=1&shot=24` 观看。[录制脚本](../scripts/record-showreel.mjs) 用固定时钟推进引擎，输出每秒 30 帧的 1280×720 视频。短片 300 帧，长片 1,020 帧。短片记录到 4 次重规划和 7 次门铃应答，H.264 文件为 4,823,419 字节。两个 MP4 和一个 WebM 均通过完整解码。封面与[首发手册](LAUNCH_KIT.md)一同入库，视频独立交付。

### 移动端上下文

在 390×844、设备像素比 3 的触控视口滚至第 13 行再返回，进入并关闭 24 号实验舱。以下按 WebGL 上下文计数，退场时同时检查上下文已丢失、画布宽高均为 1。最后仍在显示的画布单独列出。

| Playwright 模拟 | 创建 | 退场并缩至 1×1 | 仍活跃 | 同时存活峰值 | 巡航 / 活动 DPR |
|---|---:|---:|---:|---:|---:|
| Chromium 159 | 16 | 15 | 1 | 2 | 1.00 / 1.50 |
| WebKit 26.4 | 22 | 21 | 1 | 2 | 1.00 / 1.50 |

四宫格在手机、平板、手机间切换时，两个浏览器均保持四个实时画面，上下文数依次为 2、3、2。另测触控视口在 800、730、1024、1100 像素宽度之间切换，配额依次为 3、2、3、2。报告 4 GB 内存时，900 像素宽也限制为 2。浏览器模拟只能观察上下文、尺寸和页面行为。尚未测量真机 iOS Safari 的物理显存和长时稳定性。

![四宫格实拍](screenshots/00-showreel-grid.webp)

## 第 12～13 行 · 系统微架构与实时内核

| 编号与实现 | 交互及测量 | 实验舱 FPS（浅 / 深） |
|---|---|---|
| [24 跨域 IPC](../src/capsules/24-cross-domain-ipc-ring/CrossDomainIpcRing.tsx) · Three.js | 启用双端洪泛，数据环占用从 8/24 升至 22/24，深色从 8/24 升至 20/24。两次实时阻塞为 0，模拟 P99 均为 5.75 µs。核对独立读写指针、紧急门铃应答、旋转、缩放及 40/16 槽 JSON 拓扑。 | 177 / 177 |
| [25 混合关键级调度](../src/capsules/25-mixed-criticality-scheduler/MixedCriticalityScheduler.tsx) · Canvas 2D | 在低关键级队列注入洪峰，FG-WRR 将高关键级权重从 8 提升到 19。最高响应 7 µs，截止期 8 µs，超期 0 次。 | 182 / 182 |
| [26 两阶段 MMU](../src/capsules/26-two-stage-mmu-walker/TwoStageMmuWalker.tsx) · Canvas 2D | 两级基数树、TLB 回填与四核 MESI。分别在左右半区注入 60 次以上访问，近期命中率均从 100% 降至 19%。同时验证缓存容量与主动失效。 | 182 / 182 |
| [27 SoC 热扩散](../src/capsules/27-soc-thermal-diffusion/SocThermalDiffusion.tsx) · WebGL2 | RGBA8 双 FBO 打包温度场，多步求解各向异性热传导。按住核心后触发 90°C 保护，频率从 3.2 降至 1 GHz。松手后结温降至 77.01 / 77.03°C，退出限频。 | 176 / 178 |

![第 12～13 行浅色实拍](screenshots/10-systems-light.webp)

![第 12～13 行深色实拍](screenshots/11-systems-dark.webp)

图中陈列墙采用 30 FPS 巡航预算。上表采集的是实验舱的活动模式。

## 调参、单文件与 MCP

- [系统专项](../scripts/check-systems.mjs)使用 Playwright 实际调节颜色、数字、开关、枚举和速度，验证地址栏、复制链接、重开、重置、真实 iframe、无效参数回退，以及关闭弹窗后保留无关查询项和片段。与预设完全匹配时复用 `preset`，其他差异用 `p` 编码，播放倍率走 `speed`。链接不携带本地 JSON。
- [分享专项](../scripts/check-sharing.mjs)实际加载 27 个无徽标嵌入页。22 号额外核对 720×480 iframe、视角和投障，13 号核对 GLSL 高亮、字节数与源码复制。首页与嵌入页均未提前加载代码高亮模块。
- 执行 `npm run build:registry` 后，在实验舱点击「导出离线单文件 HTML」。导出时需能读取站点脚本，Three.js 仅随使用它的引擎内联。导出保留当前主题、语言、控件、倍率和已应用的 JSON。脚本用独立的离线浏览器上下文通过 `file://` 打开全部 27 个下载件，逐项等待实际画布和非零帧率，校验特殊字符、配置、数据和运行时。外部请求为 0，文件大小 205,641～942,426 字节，960×600 下首个遥测窗口为 50～184 FPS，中位数 177。帧率受设备和浏览器刷新节奏影响。
- 另用 1280×720 禁网窗口复验每个引擎的浅色与深色默认导出，共 54 份，合计 21,469,999 字节。全部启动，未记录外部请求或控制台警告。
- [MCP 接入说明](../README.zh-CN.md#接入-mcp-server)提供可复制配置。在仓库完成 `npm ci`、`npm run build:registry` 后，用 Node 运行 [服务端](../scripts/mcp-server.mjs)，或执行 `npm run --silent mcp`。[协议专项](../scripts/check-mcp.mjs)从其他工作目录启动子进程，验证初始化、发现、`tools/list`、`tools/call`、错误恢复和自定义站点地址。四个工具 `list_capsules`、`get_capsule_detail`、`get_capsule_source`、`get_embed_snippet` 均通过，27 份源码逐字比对一致。
- 在 Pages 的 `/OpticVault/` 路径构建后运行 `npm run qa:systems`，原始测量写入 `.qa-reports/systems.json`。运行 `CAPTURE=1` 环境下的 `npm run qa` 和 `npm run qa:guard`，再执行 `npm run build:screenshots`。11 张实拍图共 1,734,950 字节，长图缩到 960 像素宽，其余保留原尺寸。另用 `npm run record:showreel` 生成四宫格封面，12 张图总计控制在 2 MB 以内。

## 调度与打包

- [注册表](../src/capsules/index.ts)首屏只同步读取元数据。React.lazy 载入运行组件，Suspense 显示磨砂骨架。独立的 Vite `?raw` 分包按需读取同一份 TSX。顶栏中英计数都取完整注册表的长度，筛选不会改变引擎总数。
- [调度器](../src/scheduler/ViewportScheduler.tsx)按[设备预算](../src/scheduler/useDeviceBudget.ts)分配 2、3 或 6 个 WebGL 名额。实验舱独占舞台，首页依次比较指针焦点、距视口中心的二维距离，等距时保留最近使用者。先通知离场，再激活入场。巡航目标 30 FPS，双上下文设备 DPR 上限 1，其余为 1.25。活动状态下移动端和平板上限 1.5，桌面上限 2。
- [休眠与恢复](../src/scheduler/useCapsuleLifecycle.ts)在卸载前捕获高清 WebP，异步结果按代次验收，避免过期快照覆盖新画面。GPU 资源随卸载释放，重入后从初态重建，首帧就绪再淡出旧图。已访问的 2D 舱保留画布与缓冲，休眠时停止积分和动画循环。
- 快速滚动时，新经过的舱优先显示由实际组件生成的本地 WebP，已挂载的非焦点 2D 舱保持最新一帧，仍在视口内的 GPU 舱继续渲染。滚动期间临时跳过墙内的背景模糊合成，保留半透明底色。指针可立即唤醒，快速滚动停止 135 ms 后恢复正常调度与磨砂效果。04 的 HTML 量表直接渲染，21 额外生成中英两套画面。
- [守卫专项](../scripts/check-guard.mjs)逐次记录上下文创建，并用弱引用核实旧上下文是否仍有效。14 个 GPU 舱同屏时同时存活峰值为 **6**，其余 8 个显示快照。逐一悬停、进入实验舱、关闭恢复和移动视口中心的过程中，累计创建 149 个上下文，未超额。逐行停留核实 27 个舱都实际运行。

### 两项回归修复

- **快速掠过休眠卡片**。同一帧移入再移出时，React 可能合并两次调度，画布会一直挂载。原实现会把其中一个活跃画布标为未就绪，导致快照遮住画面。现在只在画布实际卸载后清除就绪标记。复验同一批次的指针移入和移出，六个画布全部保持就绪。
- **暂停时切换语言**。21 和 23 的画布显式设置语言，避免字体选择滞后。21 号的暂停测试核对中英文标签及每条轨迹的绘制坐标，往返切换后连标签位置和宽度也逐项相同。静置期间的画布图像逐字节一致。跨语言重绘的抗锯齿会有轻微色差，因此重绘前后比对绘制指令。

## 第 6～11 行的 13 个引擎

| 编号与源码 | 实现与可复验操作 |
|---|---|
| [11 光电异构架构](../src/capsules/11-scroll-layer-exploder/ScrollLayerExploder.tsx) | 96 枚微透镜、光波导、分区交叉开关、八组 HBM 和 352 枚底座引脚。拖标尺、按键或 Ctrl / ⌘ 加滚轮调节五层间距，32 路脉冲与引线同步，JSON 可替换名称和指标。 |
| [12 三维鸟群](../src/capsules/12-spatial-boids-swarm/SpatialBoidsSwarm.tsx) | 1,344 只飞羽通过空间哈希查找相邻 27 个网格中的邻居。分离、对齐、凝聚和软边界共同控制回旋，指针斥力扰动队形，近远透视与尾迹显示速度。 |
| [13 水波焦散](../src/capsules/13-water-ripples-caustics/WaterRipplesCaustics.tsx) | 双 FBO 求解高度场，梯度法线决定斯涅尔折射，折射光线散度驱动水底焦散。雨滴和指针划动分别产生环形波和 V 形尾波。 |
| [14 图灵珊瑚](../src/capsules/14-reaction-diffusion-turing/ReactionDiffusionTuring.tsx) | Gray–Scott 每帧迭代 8～12 步，浓度梯度形成浮雕高光。用指针播种，切换珊瑚、分裂细胞与迷宫三组参数比较自组织过程。 |
| [15 相对论透镜](../src/capsules/15-relativistic-gravity-lens/RelativisticGravityLens.tsx) | 片元着色器数值积分史瓦西光线测地线，拖动调整倾角和半径。浅色可见星轨网格畸变，深色显示多普勒增亮、光子环与吸积盘次级像。 |
| [16 泰森碎裂](../src/capsules/16-voronoi-crystal-shatter/VoronoiCrystalShatter.tsx) | 按冲击点重建 Voronoi 拓扑。碎片各有质心、速度、角速度和切面光照，非线性弹簧驱动逆向复原。 |
| [17 风洞丝绸](../src/capsules/17-aerodynamic-verlet-cloth/AerodynamicVerletCloth.tsx) | 45×22 个 Verlet 质点，七轮结构与剪切约束，三维 Perlin 风场。924 个面元利用叉积法线计算各向异性光泽。抓取后松开可见回弹。 |
| [18 点云排版](../src/capsules/18-kinetic-pointcloud-morph/KineticPointcloudMorph.tsx) | 离屏栅格化采样，5,600 颗粒子经旋度场扰动后重组。默认依次切换 OPTIC、PHYSICS、EMBODIED、60 FPS，可注入文本并用指针推开字形。 |
| [19 薄膜干涉](../src/capsules/19-thin-film-iridescence/ThinFilmIridescence.tsx) | 对 650、535、455 nm 三个波长计算偏振干涉，叠加微棱镜法线和拉丝高光。拖动倾转，调节 150～800 nm 膜厚、折射率和周期。 |
| [20 声学地形](../src/capsules/20-fft-acoustic-terrain/FftAcousticTerrain.tsx) | 48 道频谱丝带各含 144 个采样点。默认由多频谐波驱动，用户可主动启用 4,096 点麦克风 FFT，拒绝权限或静音时回到合成信号。 |
| [21 机械臂可供性场](../src/capsules/21-embodied-vla-affordance/EmbodiedVlaAffordance.tsx) | 高斯等势线叠加 12 条随机候选轨迹，逐段解析求解首次穿越护栏的交点，截断并择优跟踪。障碍物和目标均可拖动，JSON 可更改护栏半径和分支数。 |
| [22 无人机空间规划](../src/capsules/22-uav-lidar-esdf-planner/UavLidarEsdfPlanner.tsx) | 加速度和重力驱动俯仰与横滚。默认每次扫描 96 个方位 × 11 个仰角，12,288 点环形缓冲、八叉树体素和 ESDF 切片显示环境。投柱后重新搜索三维路径，检查 B 样条及安全走廊，支持机载视角和 JSON 障碍。 |
| [23 六足地形步态](../src/capsules/23-procedural-hexapod-gait/ProceduralHexapodGait.tsx) | 交替三角步态、世界坐标锁足、抛物线摆动与六条三维双骨 IK 链。最小二乘拟合支撑平面，约束步幅和转角以避免支撑腿越界。可开关相位及力矩标记。 |

## 验收数据

### 构建与分发

- `npm run build:registry`、`npm run build`、严格 TypeScript 检查、`npm test` 和 Prettier 检查通过。27 个组件各有 3 组预设，共 81 组。两份 README 覆盖全部分类及源文件路径。
- 1 份索引、27 份组件 JSON、[llms.txt](../public/llms.txt)、[llms-full.txt](../public/llms-full.txt)、29 份预编译脚本、1 份离线脚本清单、MCP 目录、压缩包及 SHA-256 校验文件，共 **63** 份分发文件。Pages 生产包共 183 个文件，其中 `assets/` 含 60 个 JS 分包、3 份 CSS 和 54 张本地 WebP。
- [分发测试](../scripts/check-distribution.mjs)检查 TypeScript 语法树和动态导入。独立 TSX 只依赖 React 或 Three.js，无站点、调度器或其他舱的导入。27 份分发源码均通过独立严格编译，浏览器复制的真实源码与 JSON 完全一致。

### 浏览器与数值回归

| 检查 | 本次观测 |
|---|---|
| [全站交互](../scripts/qa.mjs) | 1280 与 1440 像素宽度下逐一比对每个框体坐标和跨度。27 舱均测试双主题、鼠标、预设、滑块、源码和安装路径。9 个数据舱均验证错误 JSON、非法结构和有效注入。 |
| [首次连续滚动](../scripts/check-scroll.mjs) | 1440×900 视口，首次从页顶到页底 3,685 像素再返回，每程 3.2 秒。下行 179.4 FPS，回程 179.7 FPS，P95 帧间隔均为 5.7 ms。 |
| 全页往返压力 | 4 秒两次全页往返，716 帧，平均 179 FPS，P95 帧间隔 5.6 ms。两种滚动测试均记录完整的页面 requestAnimationFrame 时间间隔。 |
| [恢复与布局](../scripts/check-recovery.mjs) | 20 轮开关实验舱，100 次 GPU 画面恢复，未发现快照与首帧间的空档。每 5 轮强制回收后，JS 堆使用量在 10.80～13.08 MiB 之间。320、360、390、768、1024、1280 像素六种宽度下核对中英铭牌。 |
| [兼容性](../scripts/check-fallbacks.mjs) 与 [波动光学](../scripts/check-optics.mjs) | 03、05 共六组兼容路径。13、14 强制切换 RG16F、RGBA16F 和打包 RGBA8，验证可见像素和运动。13、14、15、19 分别检查双主题、输入、暂停和人为触发上下文丢失后的重建。 |
| [运动学](../scripts/check-motion.mjs) | 验证鸟群空间哈希、294 块 Voronoi 碎片与 795 段共享边、丝绸约束及回弹、字形粒子的旋度场。 |
| [护栏与步态](../scripts/check-embodied.mjs) | 348 条轨迹中截断 241 条，保留 107 条。52,200 个六足姿态、2,265 次落足、193,149 次连续支撑足坐标比较，最大滑移为 0。浏览器 0.2 倍速下观察到两组交替相位和全支撑过渡，另做 990 次支撑足比较，滑移仍为 0。 |
| [空间仪器](../scripts/check-spatial.mjs) | 11 的标尺、快捷键和五层 JSON 通过。20 以本地振荡器构造音频流，覆盖实测 FFT、静音、拒绝、暂停与释放，未调用物理麦克风。22 的 1 次地面点击、2 次按钮投柱均被扫描检出，三次路径规划分别用时 0.8、0.7、0.8 ms，碰撞计数为 0。另测视角旋转、拉近及 JSON 门架。 |

测试未出现意外 WebGL 上下文丢失、页面异常、控制台报错或警告、失败 HTTP 响应或外部资源请求。主动释放与测试脚本主动模拟的丢失单独验收。这里未覆盖所有显卡、浏览器或长时间运行条件。

### 演示边界

21 使用程序化随机策略模拟候选动作。22 从虚拟场景的已知几何计算有向距离，新增障碍通常在首次 LiDAR 回波后加入地图，完全被遮挡时允许在 0.84 秒后使用用户注入的几何信息。23 的力矩读数按单位载荷估计。上述结果用于交互仿真，不能推断真实机器人性能或飞行安全。

## 浏览器实拍

以下两图使用 1440 像素宽的实际生产页面，聚焦 11 号以展开拆解标尺。画面里有七个 GPU 舱，22 号显示休眠快照及 0 FPS。可在[无人机实验舱实拍](screenshots/08-lidar.webp)中查看其运行状态。21 号画布内的截断计数逐帧更新，底栏探针每 500 ms 采样一次，两者可能短暂不同。

### 第 6～11 行 · Light Optical

![新增 13 舱浅色实拍](screenshots/05-wave-light.webp)

### 第 6～11 行 · Dark Glow

![新增 13 舱深色实拍](screenshots/06-wave-dark.webp)

[完整浅色墙](screenshots/01-light.webp) · [完整深色墙](screenshots/02-dark.webp) · [信号注入](screenshots/03-signal.webp) · [骑行 IK 慢放](screenshots/04-ik.webp) · [风洞抓取](screenshots/07-cloth.webp) · [无人机重规划](screenshots/08-lidar.webp) · [六足慢放](screenshots/09-gait.webp)

## 01～10 号舱的审计基线与回归

下表保留 v1.0 审计记录，按界面编号排列。v2.0 在此基础上避免了 02 暂停时的重复绘制，保留原粒子数量、求解器和交互。编号 05～08 的历史目录前缀与展示顺序不同。

| 展示舱 | 本次核查与升级 | 推荐复验 |
|---|---|---|
| [01 多模态轨道仪](../src/capsules/01-omni-modal-astrolabe/OmniModalAstrolabe.tsx) | 修复按下到松开之间节点移动造成的选中丢失。轨道星点随倾斜平面运动，推近后轨道渐隐，显示五组热点。 | 按住移动节点再松手，用 Ctrl 或 ⌘ 加滚轮切换视距，检查标签位置。 |
| [02 粒子骑行](../src/capsules/02-ik-particle-cyclist/IKParticleCyclist.tsx) | 核实余弦定理双骨解与 180° 曲柄相位。轮廓增至 6,338 颗粒子，骨架、羽梢和尾迹分别调节刚度，传动链按链轮公切线与齿比运行。 | 开启骨骼辅助线，在 0.2 倍速下检查脚踏锁定，移开指针观察分层回弹。 |
| [03 流体风洞](../src/capsules/03-navier-stokes-fluid/NavierStokesFluid.tsx) | 探测浮点、半浮点和线性过滤扩展，逐个验证帧缓冲。混合浮点失败时依次尝试 RGBA16F、打包 RGBA8、CPU 网格。保留 18 次压强迭代，浅色采用 Beer–Lambert 彩墨透射。 | 横向快速划过喷嘴，观察浅色染料叠色与暗色辉光。 |
| [04 玻璃数据舱](../src/capsules/04-liquid-glass-metrics/LiquidGlassMetrics.tsx) | 去掉由均值合成的公共波形。每个指标独立保留最多 52 个样本，末端弹簧跟随新读数，补齐高光扫描和窄屏徽章布局。 | 单独编辑某行历史数据，触发脉冲后比较各通道。 |
| [05 SDF 液态晶体](../src/capsules/06-raymarched-metaballs/RaymarchedMetaballs.tsx) | 浅色着色器分别追踪 RGB 出射光路与全反射，结合 Schlick 菲涅尔、高反差软箱及暗部反光板。无 WebGL2 时可用 CPU 光线步进。 | 牵引主液滴，比较融合区、轮廓和反射带，调节色散强度。 |
| [06 遥测地球](../src/capsules/07-orbital-telemetry-globe/OrbitalTelemetryGlobe.tsx) | 4,608 个球面点经内嵌多边形海陆掩码分层。默认 14 条分段二次贝塞尔飞线沿大圆平面生长，其中 8 条跨洋。节点有双脉冲环。 | 拖转检查大陆边界，点击城市广播，观察光带的生长和消退。 |
| [07 双世界转场](../src/capsules/08-spatial-clip-wipe/SpatialClipWipe.tsx) | 斜线可直接拖动。同帧几何驱动 CAD 尺寸、半径引线、角度弧读数与另一侧的粒子长尾，动态避让标注。 | 把分界线移到运动关节中央，检查轮廓是否对齐。 |
| [08 融合棱镜](../src/capsules/05-crystal-prism-injector/CrystalPrismInjector.tsx) | 8 核、192 个实例化事件和跨模态细丝。扫描卡从实际边界发射，逐帧锁定节点，命中触发球面冲击、方向环和局部回弹。近距晶面渐隐，标签避开扫描卡。 | 切换领域并手动发射，使用 Ctrl 或 ⌘ 加滚轮拉近。 |
| [09 旋度洋流](../src/capsules/09-curl-noise-ocean/CurlNoiseOcean.tsx) | 卡片顶栏新增一键矢量网格，箭头加描边。4,800 个粒子在指针涡旋附近自适应细分时间步，调参和改变像素比时保留流线。 | 切换顶栏网格，反转扰动极性，比较箭头与粒子轨迹。 |
| [10 机械臂与丝带](../src/capsules/10-fabrik-verlet-tentacle/FabrikVerletTentacle.tsx) | 关节补齐轴承刻度和转角扇区。六条丝带采用 120 Hz Verlet 积分、沿丝带变化的质量与阻尼，保留真实梢端轨迹。 | 快速横移后急停，观察关节停止后梢端的惯性超调。 |
