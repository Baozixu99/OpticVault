# OpticVault 2.0

[在线预览 Live Demo](https://baozixu99.github.io/OpticVault/) · [llms.txt](https://baozixu99.github.io/OpticVault/llms.txt) · [GitHub 源码仓库](https://github.com/Baozixu99/OpticVault) · [English](README.md)

**23 个可独立使用的 React 19 交互仿真组件** · TypeScript · MIT

在 11 行、44 个格子的陈列墙上探索图形学、物理和计算光学。先打开 **22 号无人机规划舱**，在飞行前方投放障碍柱，再切换至机载视角追踪点云和航线。接着对比 21 号抓取轨迹的截断与 23 号三角步态的世界坐标锁足。每个实验都能单独复制为一个 React TSX 文件。

在已配置 shadcn 的项目中执行以下命令，即可安装无人机规划组件。

```sh
npx shadcn@latest add https://baozixu99.github.io/OpticVault/r/uav-lidar-esdf-planner.json
```

## 分享实验舱与嵌入单个组件

打开[无人机实验舱](https://baozixu99.github.io/OpticVault/?capsule=uav-lidar-esdf-planner&theme=dark&lang=zh&preset=1)，点击顶栏的「复制分享链接」。如需嵌入项目主页或演示文稿，在底部切换到「嵌入 `<iframe>`」，点击「复制」即可。

```html
<iframe
  src="https://baozixu99.github.io/OpticVault/?embed=uav-lidar-esdf-planner&amp;theme=dark&amp;lang=zh&amp;preset=1&amp;hud=0"
  title="无人机 LiDAR 避障规划 · OpticVault"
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
| `hud` | 仅用于嵌入页。默认 `1` 显示右下角 OpticVault 链接，`0` 隐藏链接。 |

ID 取自[注册表](public/r/index.json)的 `name`。分享链接带上主题、语言和当前匹配的预设。自定义滑块与 JSON 数据请通过「用法 JSX」保留。独立源码按需高亮 TSX 和模板内的 GLSL，复制内容不含行号和文件体积。

[新增 13 舱 · 浅色](docs/screenshots/05-wave-light.webp) · [深色](docs/screenshots/06-wave-dark.webp) · [丝绸抓取](docs/screenshots/07-cloth.webp) · [六足步态](docs/screenshots/09-gait.webp) · [验收报告](docs/QA.md)

![动态柱体与无人机重规划](docs/screenshots/08-lidar.webp)

## 本地运行

建议使用 Node.js 24，也可使用默认支持 TypeScript 类型擦除的 Node.js 22.18 及以上版本。在仓库根目录执行以下命令。

```sh
npm ci
npm run dev
```

打开 [localhost:5173](http://localhost:5173)。默认中文、浅色光学主题。按 **/** 聚焦搜索框，悬停激活交互，点击标题或右上角斜箭头进入实验舱。轨道仪和棱镜支持拖动旋转，用 Ctrl 或 ⌘ 加滚轮切换三级镜头。普通滚轮正常滚动页面。

每个实验舱都有独立主题、时间倍率、暂停、复位、全屏、三组预设和实时参数。八个数据组件支持校验 JSON 并注入。底部面板提供省略默认值的 JSX、带高亮的完整源码、安装命令、AI 接入提示词和 iframe 代码。暂停首页巡航后仍可单独调试实验舱。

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

六个 Three.js 组件需安装 `three` 和 `@types/three`，已在 0.182 测试。其余 17 个组件只导入 React。12 个 GPU 场景优先使用 WebGL2，水波和反应扩散会验证浮点渲染目标并回退至打包 RGBA8。风洞和 SDF 晶体也支持较低分辨率的 CPU 渲染。其他 GPU 组件在 WebGL2 不可用时显示提示。构建后的站点可在本地 HTTP 服务断网运行。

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

21 号使用可复现测试的程序化随机策略，22 号基于虚拟几何、射线和解析有向距离场，23 号力矩标签估算单位载荷下的归一化力臂。三者均用于教学和交互可视化。

内置样本为模拟数据，FPS 和规模指标由组件在运行时报告。地球使用简化大陆轮廓。

## 架构与调度

- [组件层](src/capsules)维护渲染、输入和资源生命周期。[注册表](src/capsules/index.ts)按目录配对元数据、React.lazy 运行模块和独立的 Vite `?raw` 源码。实验舱与分发脚本共用 [Props 表及 JSX 生成器](src/capsules/integration.ts)。
- [视口调度](src/scheduler)通过单个观察器分配最多六个 WebGL 上下文。实验舱独占，首页按悬停、视口中心距离、最近使用顺序分配。快速滚动时，经过的新卡片先显示本地 WebP 画面，滚动趋稳后再加载，悬停可立即唤醒。活跃状态按显示器刷新率运行，DPR 上限为 2。可见巡航目标为 30 FPS，DPR 上限为 1.25。离屏或被实验舱遮挡时停止循环，2D 保留缓冲，GPU 先捕获 WebP 快照再卸载释放上下文。恢复时先显示快照，仿真从程序化初态重建。全局暂停或切到后台会冻结时间积分。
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

数值回归覆盖曲柄、机械链、流场、鸟群、碎裂拓扑、织物、轨迹截断和六足落点。用 `npx playwright install chromium` 安装浏览器，或通过 `CHROMIUM_PATH` 指向本地 Chromium。生产构建完成后依次运行下列命令。

~~~sh
npm test
npm run qa
npm run qa:sharing
npm run qa:guard
npm run qa:scroll
npm run qa:recovery
npm run qa:fallbacks
npm run qa:optics
npm run qa:spatial
~~~

设置 `CAPTURE=1` 可保存截图，`QA_DIR` 默认为 `.qa-reports`。依次采集 `qa` 和 `qa:guard` 后，运行 `npm run build:screenshots` 刷新 9 张文档 WebP。如修改了画面，可执行 `npm run build:previews` 刷新滚动与冷启动快照，再次执行 `npm run build`。详见[贡献指南](CONTRIBUTING.md)。

[MIT](LICENSE)
