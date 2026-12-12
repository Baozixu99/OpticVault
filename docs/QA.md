# OpticVault v2.0 交付报告

2026-12-12 · Windows · Node 24.12.0 · Chromium 159.0.8154.6 · GeForce RTX 4060 · ANGLE D3D11

[中文使用指南](../README.zh-CN.md) · [English guide](../README.md) · [源代码仓库](https://github.com/Baozixu99/OpticVault) · [分发索引](../public/r/index.json) · [分享测试](../scripts/check-sharing.mjs)

**23 个独立引擎，11 行 × 4 列，44 格无空洞。** 本报告基于本地生产构建。先在 21 号拖动红色障碍观察候选路径的截断，再到 22 号投柱并切换至机载视角，最后用 23 号的 0.2 倍速核对支撑足与地形的相对位置。

## 正式发行版复验 · 2026-12-13

- [分享与嵌入测试](../scripts/check-sharing.mjs)覆盖 23 个无微标的单舱页面。22 号额外测试分享链接回放、主题和预设、Escape 关闭、URL 清理、720×480 iframe、全屏投障及窄屏布局。测试复制出的 HTML 时，浏览器真实加载生产页。
- 检查独立源码与分发文本逐字一致。13 号检查双主题下的 GLSL 关键字、类型、注释、数值、行号和 UTF-8 字节数。首屏和嵌入页均未请求 CodeView 分包。
- 生产资源使用 `/OpticVault/`，安装命令、社交图及手册以 `https://baozixu99.github.io/OpticVault` 为公开地址。CI 在构建前使用 `--registry-only`，构建后严格检查 `dist/`。
- 截图使用质量 86 的 WebP。四张全景图缩至 1,200 像素宽，五张实验舱截图保留原分辨率。运行 `npm run qa`、`npm run qa:guard`、`npm run qa:scroll` 可在本地 `.qa-reports/` 重建测试记录。
- 从干净目录执行 `npm ci` 后分别构建相对路径与 Pages 子路径版本。每个版本的 128 个文件均经 HTTP 逐字节核对，23 个单文件组件独立编译通过。20 轮实验舱开关恢复了 100 个 GPU 画面，未观察到首帧空档。
- 本次全页滚动的帧率低于 12 月 12 日记录。用同一浏览器和同一滚动脚本连续测试，先前发布包下行与回程分别为 56.2、56.1 FPS，本次为 56.0、55.9 FPS，两者 P95 帧间隔均为 18.1 ms。空白页另测为 53.4 FPS。页面帧率取决于运行环境。

下方性能读数记录 2026-12-12 的 v2.0 基线，不能视为其他设备或后续运行的保证。

## 调度与打包

- [注册表](../src/capsules/index.ts)首屏只同步读取元数据。React.lazy 载入运行组件，Suspense 显示磨砂骨架。独立的 Vite `?raw` 分包按需读取同一份 TSX。顶栏中英计数都取完整注册表的长度，筛选不会改变引擎总数。
- [调度器](../src/scheduler/ViewportScheduler.tsx)统一分配六个 WebGL 名额。实验舱独占舞台，首页依次比较指针焦点、距视口中心的二维距离，等距时保留最近使用者。先通知离场，再激活入场。巡航目标 30 FPS、DPR 上限 1.25，悬停和实验舱跟随刷新率、DPR 上限 2。
- [休眠与恢复](../src/scheduler/useCapsuleLifecycle.ts)在卸载前捕获高清 WebP，异步结果按代次验收，避免过期快照覆盖新画面。GPU 资源随卸载释放，重入后从初态重建，首帧就绪再淡出旧图。已访问的 2D 舱保留画布与缓冲，休眠时停止积分和动画循环。
- 快速滚动时，新经过的舱优先显示由实际组件生成的本地 WebP，已挂载的非焦点 2D 舱保持最新一帧，仍在视口内的 GPU 舱继续渲染。滚动期间临时跳过墙内的背景模糊合成，保留半透明底色。指针可立即唤醒，快速滚动停止 135 ms 后恢复正常调度与磨砂效果。04 的 HTML 量表直接渲染，21 额外生成中英两套画面。
- [守卫专项](../scripts/check-guard.mjs)逐次记录上下文创建，并用弱引用核实旧上下文是否仍有效。12 个 GPU 舱同屏时同时存活峰值为 **6**，其余 6 个显示快照。逐一悬停、进入实验舱、关闭恢复和移动视口中心的过程中，累计创建 123 个上下文，未超额。逐行停留核实 23 个舱都实际运行。

### 两项回归修复

- **快速掠过休眠卡片**。同一帧移入再移出时，React 可能合并两次调度，画布会一直挂载。原实现会把其中一个活跃画布标为未就绪，导致快照遮住画面。现在只在画布实际卸载后清除就绪标记。复验同一批次的指针移入和移出，六个画布全部保持就绪。
- **暂停时切换语言**。21 和 23 的画布显式设置语言，避免字体选择滞后。21 号的暂停测试核对中英文标签及每条轨迹的绘制坐标，往返切换后连标签位置和宽度也逐项相同。静置期间的画布图像逐字节一致。跨语言重绘的抗锯齿会有轻微色差，因此重绘前后比对绘制指令。

## 第 6～11 行的 13 个新引擎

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

- `npm run build:registry`、`npm run build`、严格 TypeScript 检查、`npm test` 和 Prettier 检查通过。23 个组件各有 3 组预设，共 69 组。两份 README 覆盖全部分类及源文件路径。
- [目录 Schema](https://ui.shadcn.com/schema/registry.json) 与 [条目 Schema](https://ui.shadcn.com/schema/registry-item.json) 校验了 1 份索引和 23 份组件 JSON。加上 [llms.txt](../public/llms.txt) 与 [llms-full.txt](../public/llms-full.txt)，共 **26** 份静态分发文件。生产包包含 51 个 JS 分包、1 份 CSS 和 46 张本地 WebP。常规构建与空目录构建的 126 个文件逐字节相同。`npm run check:dist -- http://localhost:5173/` 确认所有 URL 返回 HTTP 200，内容与 `public/` 和 `dist/` 的 SHA-256 一致。
- [分发测试](../scripts/check-distribution.mjs)检查 TypeScript 语法树和动态导入。独立 TSX 只依赖 React 或 Three.js，无站点、调度器或其他舱的导入。23 份分发源码均通过独立严格编译，浏览器复制的真实源码与 JSON 完全一致。

### 浏览器与数值回归

| 检查 | 本次观测 |
|---|---|
| [全站交互](../scripts/qa.mjs) | 1280 与 1440 像素宽度下逐一比对每个框体坐标和跨度。23 舱均测试双主题、鼠标、预设、滑块、源码和安装路径。8 个数据舱均验证错误 JSON、非法结构和有效注入。 |
| [首次连续滚动](../scripts/check-scroll.mjs) | 1440×900 视口，首次从页顶到页底 3,012 像素再返回，每程 3.2 秒。下行 179.7 FPS、最长 11.2 ms，回程 180.0 FPS、最长 5.9 ms。1,151 个帧间隔均在 16.67 ms 内。 |
| 全页往返压力 | 4 秒两次全页往返，720 个间隔，平均 180.0 FPS，P95 为 5.6 ms，最长 6.0 ms。优化前曾记录 41.9 ms 长帧。两种滚动测试均记录完整的页面 requestAnimationFrame 时间间隔，结果仅适用于本机本轮测量，单舱巡航有独立限帧。 |
| [恢复与布局](../scripts/check-recovery.mjs) | 20 轮开关实验舱，100 次 GPU 画面恢复，未发现快照与首帧间的空档。每 5 轮强制回收后，JS 堆使用量在 11.33～12.53 MiB 之间。320、360、390、768、1024、1280 像素六种宽度下核对中英铭牌。 |
| [兼容性](../scripts/check-fallbacks.mjs) 与 [波动光学](../scripts/check-optics.mjs) | 03、05 共六组兼容路径。13、14 强制切换 RG16F、RGBA16F 和打包 RGBA8，验证可见像素和运动。13、14、15、19 分别检查双主题、输入、暂停和人为触发上下文丢失后的重建。 |
| [运动学](../scripts/check-motion.mjs) | 验证鸟群空间哈希、294 块 Voronoi 碎片与 795 段共享边、丝绸约束及回弹、字形粒子的旋度场。 |
| [护栏与步态](../scripts/check-embodied.mjs) | 348 条轨迹中截断 241 条，保留 107 条。52,200 个六足姿态、2,265 次落足、193,149 次连续支撑足坐标比较，最大滑移为 0。浏览器 0.2 倍速下观察到两组交替相位和全支撑过渡，另做 3,177 次支撑足比较，滑移仍为 0。 |
| [空间仪器](../scripts/check-spatial.mjs) | 11 的标尺、快捷键和五层 JSON 通过。20 以本地振荡器构造音频流，覆盖实测 FFT、静音、拒绝、暂停与释放，未调用物理麦克风。22 的 1 次地面点击、2 次按钮投柱均被扫描检出，三次路径规划分别用时 0.8、0.5、0.6 ms，碰撞计数为 0。另测视角旋转、拉近及 JSON 门架。 |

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
