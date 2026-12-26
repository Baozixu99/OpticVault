# OpticVault 3.2

[在线预览 Live Demo](https://baozixu99.github.io/OpticVault/) · [llms.txt](https://baozixu99.github.io/OpticVault/llms.txt) · [GitHub 源码仓库](https://github.com/Baozixu99/OpticVault) · [English](README.md)

**33 个可独立使用的 React 19 交互仿真组件** · TypeScript · MIT

[![彩墨、粒子骑行、激光雷达规划和跨域门铃四宫格实拍](docs/screenshots/00-showreel-grid.webp)](https://baozixu99.github.io/OpticVault/?showreel=1&lang=zh)

[打开四宫格实时演示](https://baozixu99.github.io/OpticVault/?showreel=1&lang=zh) · [录制演示视频](#录制演示视频) · [双语首发手册](docs/LAUNCH_KIT.md)

陈列墙共 16 行、64 格，第 12～13 行是系统微架构与实时内核专区，第 14～16 行是四季专区。在 **24 号跨域共享内存与门铃中断舱** 打开双端洪泛并触发实时门铃，观察 P99 往返时延。接着在 25 号查看仲裁权重与截止期，在 26 号比较局部和随机跨页访存，最后按住 27 号的核心，观察热量扩散与降频保护。

在已配置 shadcn 的项目中执行以下命令，即可安装跨域共享内存组件。

```sh
npx shadcn@latest add https://baozixu99.github.io/OpticVault/r/cross-domain-ipc-ring.json
```

## 分享实验舱与嵌入单个组件

打开[降频阈值设为 80°C、关闭等温线的 SoC 实验舱](https://baozixu99.github.io/OpticVault/?capsule=soc-thermal-diffusion&theme=dark&lang=zh&p=eyJ0aHJlc2hvbGQiOjgwLCJpc290aGVybXMiOmZhbHNlfQ)。调参时地址栏会自动更新。点击顶栏的「复制分享链接」即可分享实验舱，或在「嵌入 `<iframe>`」中复制无框仿真代码。

```html
<iframe
  src="https://baozixu99.github.io/OpticVault/?embed=soc-thermal-diffusion&amp;theme=dark&amp;lang=zh&amp;p=eyJ0aHJlc2hvbGQiOjgwLCJpc290aGVybXMiOmZhbHNlfQ&amp;hud=0"
  title="异构 SoC 热扩散与 DVFS · OpticVault"
  width="100%" height="480" style="display:block;border:0"
  loading="lazy" allowfullscreen
></iframe>
```

| 参数 | 效果 |
|---|---|
| `?capsule=<id>` | 直接定位并打开实验舱。关闭后回到对应框体，保留无关参数和页面锚点。 |
| `?embed=<id>` | 单个引擎以激活状态铺满视口。两种模式同时出现时，有效的嵌入 ID 优先。 |
| `theme`、`lang` | 主题可选 `light` 或 `dark`，语言可选 `zh` 或 `en`，默认浅色中文。 |
| `preset` | 从零开始编号，`0`、`1`、`2` 分别对应三组预设。省略时使用组件默认参数。 |
| `p` | 用 Base64URL 编码的 JSON 对象，只包含偏离默认值的控件。合法值覆盖预设，无效内容会被忽略。 |
| `speed` | 播放倍率可选 `0.2`、`0.5`、`1`（默认）或 `2`。 |
| `touch` | 嵌入页默认由画布接管手势。设为 `scroll` 可放行纵向滑动。 |
| `hud` | 默认为 `1`。单独打开丝绸演示时，按钮通往特效库。iframe 内保留指向当前实验舱的角标。设为 `0` 可隐藏入口和相关提示。 |

ID 取自[注册表](public/r/index.json)的 `name`。参数与预设完全匹配时会使用短参数 `preset`，自行修改的数值、颜色、开关和选项会编码进 `p`。分享链接不包含注入的 JSON 或仿真过程。要保留已应用的数据，可复制「用法 JSX」或导出 HTML。

首页画布允许上下滑动浏览。点标题或箭头打开实验舱，窄屏下可折叠舞台下方的参数面板。01、08、22、24 号实验舱和嵌入页支持双指缩放。

## 导出离线单文件 HTML

在实验舱完成调参和 JSON 数据应用后，点击「导出离线单文件 HTML」。浏览器会从站点读取当前组件和共享运行时，按需加入 Three.js，因此导出时需要能访问站点。下载后可断网双击 `<id>.html` 铺满浏览器窗口运行，文件不发起任何外部网络请求。每次打开都会以保存的参数、主题、语言、倍率和已应用的 JSON 重新启动仿真，暂停状态和当前帧不会保存。

本地执行 `npm run build:registry` 会调用 [esbuild 预编译脚本](scripts/build-standalone.mjs)，把静态脚本写入 Git 忽略的 `public/standalone/`。运行 `npm run dev` 或 `npm run build` 时会自动完成这一步。

[第二批组件 · 浅色](docs/screenshots/05-wave-light.webp) · [深色](docs/screenshots/06-wave-dark.webp) · [丝绸抓取](docs/screenshots/07-cloth.webp) · [六足步态](docs/screenshots/09-gait.webp) · [验收报告](docs/QA.md)

![动态柱体与无人机重规划](docs/screenshots/08-lidar.webp)

## 本地运行

建议使用 Node.js 24，也可使用默认支持 TypeScript 类型擦除的 Node.js 22.18 及以上版本。在仓库根目录执行以下命令。

```sh
npm ci
npm run dev
```

打开 [localhost:5173](http://localhost:5173)。默认中文、浅色光学主题。按 **/** 聚焦搜索框，悬停激活交互，点击标题或右上角斜箭头进入实验舱。轨道仪和棱镜支持拖动旋转，用 Ctrl 或 ⌘ 加滚轮切换三级镜头。普通滚轮正常滚动页面。

每个实验舱都有独立主题、时间倍率、暂停、复位、全屏、三组预设和实时参数。九个数据组件支持校验 JSON 并注入。底部面板提供省略默认值的 JSX、带高亮的完整源码、安装命令、AI 接入提示词和 iframe 代码。暂停首页巡航后仍可单独调试实验舱。

## 引入单个组件

可直接从实验舱复制源码。若项目已配置 shadcn，在目标项目中执行以下命令。

```sh
npx shadcn@latest add https://baozixu99.github.io/OpticVault/r/ik-particle-cyclist.json
```

按目标项目实际路径导入默认导出。组件占满容器，需要为父元素设置有效高度和宽度。

```tsx
import IKParticleCyclist from './IKParticleCyclist'

export function MotionStudy() {
  return (
    <div style={{ width: '100%', height: 420 }}>
      <IKParticleCyclist theme="light" timeScale={0.2} skeleton />
    </div>
  )
}
```

七个 Three.js 组件需安装 `three` 和 `@types/three`，已在 0.182 测试。其余 20 个组件只导入 React。14 个 GPU 场景优先使用 WebGL2，水波和反应扩散会验证浮点渲染目标并回退至打包 RGBA8。风洞、SDF 晶体和 SoC 热扩散支持 CPU 渲染。构建后的站点可在本地 HTTP 服务断网运行。

20 号声学地形默认使用合成信号。只有在实验舱点击麦克风按钮后才申请访问，需浏览器支持的安全上下文或 localhost。频谱在本地计算。拒绝权限或静音时使用合成信号，暂停、切换到后台或关闭实验舱时释放麦克风。

## 组件矩阵

显示序号由 `meta.order` 决定。源码目录保留独立的固定前缀，下表直接链接到可复制的运行文件。

| 序号 | 成品舱 | 分类 | 占格 | 渲染 | 互动与技术要点 |
|---|---|---|---|---|---|
| 01 | [多模态感官轨道仪](src/capsules/01-omni-modal-astrolabe/OmniModalAstrolabe.tsx) | 空间数据 | 2×2 | Three.js | 五条倾斜轨道、融合核、信号追踪与三级穿透 |
| 02 | [双骨 IK 粒子骑行](src/capsules/02-ik-particle-cyclist/IKParticleCyclist.tsx) | 运动学 | 2×1 | Canvas 2D | 6,338 颗粒子、双脚锁定对置曲柄、无滑移滚动与阻尼回弹 |
| 03 | [欧拉网格流体风洞](src/capsules/03-navier-stokes-fluid/NavierStokesFluid.tsx) | 流体与场 | 1×1 | WebGL2 | 速度与染料平流、涡度约束、18 步压强迭代与投影 |
| 04 | [液态玻璃数据舱](src/capsules/04-liquid-glass-metrics/LiquidGlassMetrics.tsx) | 计算光学 | 1×1 | SVG + Canvas | 各通道独立记录采样历史、悬停放大、触发弹性脉冲 |
| 05 | [SDF 液态晶体](src/capsules/06-raymarched-metaballs/RaymarchedMetaballs.tsx) | 计算光学 | 1×1 | WebGL2 | 牵引液滴，观察平滑并集、菲涅尔反射与折射色散 |
| 06 | [轨道粒子遥测地球](src/capsules/07-orbital-telemetry-globe/OrbitalTelemetryGlobe.tsx) | 空间数据 | 1×1 | Three.js | 4,608 个海陆采样点、14 条动态生长的大圆飞线与双脉冲环 |
| 07 | [跨界双世界转场](src/capsules/08-spatial-clip-wipe/SpatialClipWipe.tsx) | 空间转场 | 2×1 | Canvas 2D | 用同帧几何驱动制图和粒子渲染，拖动斜向裁剪边界 |
| 08 | [多模态融合棱镜](src/capsules/05-crystal-prism-injector/CrystalPrismInjector.tsx) | 空间数据 | 2×2 | Three.js | 扫描卡投射光束，放大 8 个领域及 192 个实例化事件 |
| 09 | [旋度噪声粒子洋流](src/capsules/09-curl-noise-ocean/CurlNoiseOcean.tsx) | 流体与场 | 2×1 | Canvas 2D | 4,800 颗粒子、三层 Perlin 流函数、偶极子与矢量网格 |
| 10 | [FABRIK 机械臂与柔体丝带](src/capsules/10-fabrik-verlet-tentacle/FabrikVerletTentacle.tsx) | 运动学 | 2×1 | Canvas 2D | 限角刚体链、120 Hz 韦尔莱积分与六条惯性丝带 |
| 11 | [光电异构架构拆解](src/capsules/11-scroll-layer-exploder/ScrollLayerExploder.tsx) | 空间数据 | 2×2 | Three.js | 拖动标尺拆开五层光电模组，追踪 32 条通信通道，编辑 JSON 吞吐与时延。 |
| 12 | [空间鸟群涌现编队](src/capsules/12-spatial-boids-swarm/SpatialBoidsSwarm.tsx) | 运动学 | 2×1 | Canvas 2D | 以三维空间哈希解算 1,344 个体，划动指针让鸟群分流再汇合。 |
| 13 | [交互水波与折射焦散](src/capsules/13-water-ripples-caustics/WaterRipplesCaustics.tsx) | 流体与场 | 1×1 | WebGL2 | 在折射网格上划出 V 形尾波，观察水底的焦散光网。 |
| 14 | [反应扩散图灵珊瑚](src/capsules/14-reaction-diffusion-turing/ReactionDiffusionTuring.tsx) | 流体与场 | 1×1 | WebGL2 | 播撒化学种子，切换 Gray–Scott 珊瑚、细胞和迷宫三组参数。 |
| 15 | [相对论引力透镜与吸积盘](src/capsules/15-relativistic-gravity-lens/RelativisticGravityLens.tsx) | 计算光学 | 1×1 | WebGL2 | 拖动调节史瓦西半径与倾角，切换星轨晶体透镜和多普勒吸积盘。 |
| 16 | [泰森晶体碎裂与时光倒流](src/capsules/16-voronoi-crystal-shatter/VoronoiCrystalShatter.tsx) | 运动学 | 1×1 | Canvas 2D | 点击晶体按冲击点生成 Voronoi 碎片，观察刚体倒飞并复原。 |
| 17 | [风洞柔体丝绸网格](src/capsules/17-aerodynamic-verlet-cloth/AerodynamicVerletCloth.tsx) | 运动学 | 2×1 | Canvas 2D | 抓取 45×22 丝绸网格，观察三维湍流里的回弹和各向异性高光。 |
| 18 | [粒子点云排版形变场](src/capsules/18-kinetic-pointcloud-morph/KineticPointcloudMorph.tsx) | 空间转场 | 2×1 | Canvas 2D | 自定义文字循环，让 5,600 颗弹簧粒子经旋度扰动重新锁定字形。 |
| 19 | [薄膜干涉全息光学镀膜](src/capsules/19-thin-film-iridescence/ThinFilmIridescence.tsx) | 计算光学 | 1×1 | WebGL2 | 倾转微棱镜阵列，调节 150～800 nm 膜厚、折射率和周期。 |
| 20 | [傅里叶声学地形](src/capsules/20-fft-acoustic-terrain/FftAcousticTerrain.tsx) | 空间数据 | 1×1 | Three.js | 旋转 48 道瀑布频谱，可选合成谐波或本地麦克风 FFT。 |
| 21 | [具身 VLA 可供性场与安全护栏](src/capsules/21-embodied-vla-affordance/EmbodiedVlaAffordance.tsx) | 空间数据 | 2×1 | Canvas 2D | 拖动障碍或抓取目标，比较 12 条候选路径在护栏处的截断与选优。 |
| 22 | [无人机 LiDAR 避障规划](src/capsules/22-uav-lidar-esdf-planner/UavLidarEsdfPlanner.tsx) | 空间数据 | 2×2 | Three.js | 向航路投柱并切至机载视角，观察 LiDAR 回波、八叉树体素、ESDF 与三次 B 样条重规划。 |
| 23 | [六足机器人地形自适应步态](src/capsules/23-procedural-hexapod-gait/ProceduralHexapodGait.tsx) | 运动学 | 2×1 | Canvas 2D | 在 Simplex 地形引导六足行走，0.2 倍速查看交替三角步态、世界锁足和支撑平面拟合。 |
| 24 | [跨域共享内存与门铃中断](src/capsules/24-cross-domain-ipc-ring/CrossDomainIpcRing.tsx) | 空间数据 | 2×2 | Three.js | 在双端洪泛下触发 MMIO 门铃，查看实时环 P99 往返时延，用 JSON 调整两环容量与传输时间。 |
| 25 | [混合关键级实时流量调度](src/capsules/25-mixed-criticality-scheduler/MixedCriticalityScheduler.tsx) | 空间数据 | 2×1 | Canvas 2D | 向 LC 队列注入洪峰，观察仲裁权重随水位改变，对照 HC 时延曲线与截止期。 |
| 26 | [两阶段地址翻译与缓存一致性](src/capsules/26-two-stage-mmu-walker/TwoStageMmuWalker.tsx) | 计算光学 | 1×1 | Canvas 2D | 左侧局部访存、右侧随机跨页。刷新 TLB 后追踪 GVA → GPA → HPA 与 MESI 状态。 |
| 27 | [异构 SoC 热扩散与 DVFS](src/capsules/27-soc-thermal-diffusion/SocThermalDiffusion.tsx) | 流体与场 | 1×1 | WebGL2 | 按住核心加热，双帧缓冲交替求解各向异性热传导。最高结温触发降频，降至阈值以下 12°C 后恢复。 |
| 28 | [凝露与散景](src/capsules/28-coalescing-raindrop-bokeh/CoalescingRaindropBokeh.tsx) | 计算光学 | 2×1 | WebGL2 | 划过玻璃擦雾推落水珠，左右移动改变横风。 |
| 29 | [雪檐与微雪崩](src/capsules/29-avalanche-snow-accumulation/AvalancheSnowAccumulation.tsx) | 流体与场 | 2×2 | Canvas 2D | 快扫雪檐卷起积雪。开启暖阳后移动光束，双击实验舱画布清空雪层。 |
| 30 | [呵气冰窗](src/capsules/30-dendritic-frost-breath/DendriticFrostBreath.tsx) | 计算光学 | 1×1 | WebGL2 | 划动或按住融霜，移开后观察再结晶。 |
| 31 | [雷暴击穿](src/capsules/31-dielectric-lightning-storm/DielectricLightningStorm.tsx) | 流体与场 | 1×1 | Canvas 2D | 点击设置下一次放电的引雷点。 |
| 32 | [秋叶尾旋](src/capsules/32-aerodynamic-autumn-vortex/AerodynamicAutumnVortex.tsx) | 运动学 | 2×1 | Canvas 2D | 沿地面快速划动卷起落叶。 |
| 33 | [樱吹雪与花筏](src/capsules/33-sakura-hanaikada-stream/SakuraHanaikadaStream.tsx) | 空间转场 | 2×1 | Canvas 2D | 上方挥动送风，划过水面用双涡拆散花筏。 |

21 号使用可复现测试的程序化随机策略，22 号基于虚拟几何、射线和解析有向距离场，23 号力矩标签估算单位载荷下的归一化力臂。三者均用于教学和交互可视化。

内置样本为模拟数据，FPS 和规模指标由组件在运行时报告。地球使用简化大陆轮廓。系统专区的时延、超期次数和结温反映仿真模型的运行情况。

[系统专区浅色实拍](docs/screenshots/10-systems-light.webp) · [系统专区深色实拍](docs/screenshots/11-systems-dark.webp)

## 四季大气与相变物理专区

第 14～16 行共 12 格。先在 28 号的雾窗上划一道，观察滑落水滴如何吞并小水珠。右侧 29 号雪场跨两行，横扫雪檐可使积雪坍落。在实验舱开启暖阳融雪，或双击画布重新积雪。30 号冰窗可用指尖写字，移开后观察晶枝重新封冻。31 号点击引雷，32 号贴地挥动卷起落叶，33 号在溪面拨散花筏。

每舱有 3 组预设。运行 `npm run build` 后执行 `npm run qa:seasons` 可复验相变、双主题亮度、帧率与兼容路径，结果见[交付报告](docs/QA.md)。

[浅色光学实拍](docs/seasons/light.webp) · [深空辉光实拍](docs/seasons/dark.webp)

## 录制演示视频

执行 `npm run build` 和 `npx playwright install chromium` 后，在预览地址加上 `?showreel=1&lang=zh` 即可观看四个真实引擎同屏自动演示。仅允许两个 WebGL 上下文的设备会将右下角的 IPC 换成 2D 机械臂。追加 `&shot=3` 可单独观看彩墨流体。[录制脚本](scripts/record-showreel.mjs)每输出一帧视频就推进两次仿真。

~~~sh
npm run record:showreel
npm run record:showreel -- --extended
~~~

第一条命令生成 10 秒、1280×720、30 帧每秒的 `.qa-reports/opticvault-showreel.webm`，同时更新顶部封面。将带有 libvpx-vp9 和 libx264 的 FFmpeg 加入 PATH，或设置 `FFMPEG_PATH` 指向可执行文件，即可同时生成 H.264 MP4。第二条命令需要该编码器，会额外生成包含七段特写的 34 秒 MP4。视频保留在 Git 之外。详见[验收报告](docs/QA.md)。

## 架构与调度

- [组件层](src/capsules)维护渲染、输入和资源生命周期。[注册表](src/capsules/index.ts)按目录配对元数据、React.lazy 运行模块和独立的 Vite `?raw` 源码。实验舱与分发脚本共用 [Props 表及 JSX 生成器](src/capsules/integration.ts)。
- [视口调度](src/scheduler)通过单个观察器分配 WebGL 上下文。视口小于 768 像素或报告内存不超过 4 GB 时最多 2 个，768～1024 像素最多 3 个，更宽时粗指针设备最多 2 个，其他设备最多 6 个。实验舱独占，首页按悬停、视口中心距离、最近使用顺序分配。快速滚动时，经过的新卡片先显示本地 WebP 画面，滚动趋稳后再加载，悬停可立即唤醒。活跃卡片、实验舱和嵌入页在受限设备和平板上将 DPR 限制为 1.5，桌面上限为 2。巡航目标为 30 FPS，双上下文档的 DPR 上限为 1，其余为 1.25。离屏或被实验舱遮挡时停止循环，2D 保留缓冲，GPU 先捕获 WebP 快照再卸载释放上下文。恢复时先显示快照，仿真从程序化初态重建。全局暂停或切到后台会冻结时间积分。
- [展示站](src/site)使用 Tailwind CSS、Lucide 和 React。桌面宽度达到 1280 像素时按四列密排，小屏切为两列或一列。遥测以半秒为间隔报告 FPS 和规模。实验舱独立控制舞台。
- **Light Optical** 在冰蓝底上采用标准透明混合、宝石色、镜面高光和彩墨吸收。**Dark Glow** 使用自发光、加色高光和霓虹轮廓。带透明底的独立仪器可通过 CSS 变量 `--optic-surface` 调整背景。

## 构建与 AI 接入

```sh
npm run check
npm test
npm run build:registry
npm run build
npm run check:dist
npm run preview
```

生产构建会检查类型、生成分发文件和[社交分享图](public/og-banner.webp)，并打包到 `dist/`。资源默认使用相对路径。可用 `VITE_BASE_PATH` 指定子目录，`PUBLIC_ORIGIN` 指定包含子目录的完整发布网址，供注册表、CLI、手册和社交标签使用。兼容旧变量 `OPTIC_ORIGIN`。分享链接和 iframe 跟随当前站点，便于本地预览。

给 AI 编程助手提供 [llms.txt](public/llms.txt) 选择组件，再用 [llms-full.txt](public/llms-full.txt) 获取原理、完整 Props、JSX 示例和样本数据。程序可通过 [r/index.json](public/r/index.json) 枚举组件，再读取 `r/<id>.json` 中的依赖与 TSX。

## 接入 MCP Server

**免克隆接入，需 Node.js 22 或更高版本。** [独立包](packages/opticvault-mcp/README.md)内置全部 33 份 TSX 源码、双语参数与预设。在已构建的四季版站点打开「接入指南 → MCP Server → npx」复制配置，即可从该站点获取固定版本归档。复制的配置通过 `PUBLIC_ORIGIN` 让嵌入链接和安装地址也指向该站点。下方示例适用于已部署 1.1.0 归档的站点。从 npm 启动全部 33 舱请用 `npx --yes opticvault-mcp@1.1.0`，旧版 1.0.0 包含原来的 27 舱。本地预览请改用本机地址并保持服务运行。

```json
{
  "mcpServers": {
    "opticvault": {
      "command": "npx",
      "args": ["--yes", "--package=https://baozixu99.github.io/OpticVault/mcp/opticvault-mcp-1.1.0.tgz", "opticvault-mcp"]
    }
  }
}
```

若需彻底离线启动，在接入指南下载归档和 SHA-256 文件，核对摘要后选择「离线包」。把示例路径改为本机绝对路径。子包无运行时依赖，stdio 工具从内置快照读取数据。此方式直接使用静态站点的归档，无需依赖 npm 公共仓库发布。

```sh
npx --offline --yes --package=/absolute/path/to/opticvault-mcp-1.1.0.tgz opticvault-mcp
```

需要切换数据源时才设置 `OPTICVAULT_REGISTRY_URL`，可填可信本地路径、文件 URL 或 HTTP(S) 地址。跨版本请用完整的 `mcp/catalog.json`，普通 `r/index.json` 镜像须与内置源码匹配。通过 `PUBLIC_ORIGIN` 单独设置生成的嵌入和安装链接的站点根地址。

**源码接入。** 在 Node.js 22.18+ 的仓库根目录执行 `npm ci` 和 `npm run build:registry`。客户端可调用 `node /绝对路径/OpticVault/scripts/mcp-server.mjs`，或在仓库目录运行 `npm run --silent mcp`。使用 `npm run qa:mcp-package` 打包并在空白项目中验证。

| 工具 | 参数 | 返回内容 |
|---|---|---|
| `list_capsules` | 可选 `category`、`stack`、`keyword` | 按顺序返回组件摘要。可尝试 `{"category":"field","stack":"WebGL2","keyword":"DVFS"}`。 |
| `get_capsule_detail` | `id` | 控件 Schema、默认值、三组预设、原理和依赖。 |
| `get_capsule_source` | `id` | 完整 TSX 源码与指定父容器尺寸的 JSX 示例。 |
| `get_embed_snippet` | `id`，可选 `theme`、`lang`、`params` | 嵌入链接、iframe 和 shadcn 安装命令。 |

将 `{"id":"soc-thermal-diffusion","theme":"dark","lang":"zh","params":{"threshold":80,"isotherms":false}}` 传给 `get_embed_snippet`，即可复现上文示例的参数。

## 启用 GitHub Pages

[CI](.github/workflows/ci.yml) 对每次推送和拉取请求执行检查。构建前校验单文件组件，构建后再次比对注册表与 `dist/`。

1. 在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。详见 [GitHub 配置说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。
2. 推送到 `main` 或当前默认分支 `master`，也可以在 **Actions → Deploy GitHub Pages → Run workflow** 手动运行。[部署流程](.github/workflows/deploy-pages.yml)仅上传 `dist/`。默认分支改为 `main` 后，推送 `master` 将不再触发部署。
3. Fork 时请同步修改工作流里的两个环境变量。可在 PowerShell 中按下面的方式复现子路径部署。

```powershell
$env:VITE_BASE_PATH = '/OpticVault/'
$env:PUBLIC_ORIGIN = 'https://baozixu99.github.io/OpticVault'
npm run build
npm run preview
```

## 验证

数值回归覆盖曲柄、机械链、流场、鸟群、碎裂拓扑、织物、轨迹截断和六足落点。用 `npx playwright install chromium webkit` 安装两种浏览器。`CHROMIUM_PATH` 可单独指定 Chromium 路径。生产构建完成后依次运行下列命令。

~~~sh
npm test
npm run qa:ssr
npm run qa:mobile
npm run qa:seasons
npm run qa:next
npm run qa
npm run qa:sharing
npm run qa:guard
npm run qa:scroll
npm run qa:recovery
npm run qa:fallbacks
npm run qa:optics
npm run qa:spatial
npm run qa:mcp
npm run qa:mcp-package
npm run qa:systems
~~~

Next.js 专项会联网在 `.qa/next-gate` 下安装独立的 shadcn 和框架依赖，默认验证 15、16 两版。执行 `node scripts/check-next.mjs 14` 可检查 React 18 旧项目的兼容性。移动专项使用 Playwright 模拟设备，iPhone 上的内存占用和长期稳定性需另做真机测试。

设置 `CAPTURE=1` 可保存截图，`QA_DIR` 默认为 `.qa-reports`。采集 `qa` 和 `qa:guard` 后运行 `npm run qa:systems`，生成系统专区两张实测图，并验证交互、链接还原、离线下载和 MCP 调用。执行 `npm run build:screenshots` 可刷新 11 张文档 WebP。如修改了画面，可运行 `npm run build:previews` 刷新滚动与冷启动快照，再次执行 `npm run build`。详见[贡献指南](CONTRIBUTING.md)。

[MIT](LICENSE)
