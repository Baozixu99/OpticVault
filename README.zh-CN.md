# OpticVault

[GitHub 源码仓库](https://github.com/Baozixu99/OpticVault)

**10 个可独立使用的 React 19 交互仿真组件** · TypeScript · MIT · [English](README.md) · [在线预览](https://baozixu99.github.io/OpticVault/)

在陈列墙上直接拨动光学仪器，打开实验舱查看压强投影、慢放骑行骨骼，或发射一束穿透棱镜的信号。每个组件都能作为单个 TSX 文件接入项目。几何体、精灵贴图、着色器和大陆轮廓全部由本地代码生成。构建后通过本地 HTTP 服务即可断网运行。

[浅色全景](docs/screenshots/01-light.png) · [暗色全景](docs/screenshots/02-dark.png) · [棱镜注入](docs/screenshots/03-signal.png) · [骑行慢放](docs/screenshots/04-ik.png)

![粒子骑行在 0.2 倍速下显示双骨 IK 与对置曲柄](docs/screenshots/04-ik.png)

## 本地运行

建议使用 Node.js 24，也可使用默认支持 TypeScript 类型擦除的 Node.js 22.18 及以上版本。在仓库根目录执行以下命令。

```sh
npm ci
npm run dev
```

打开 [localhost:5173](http://localhost:5173)。默认中文、浅色光学主题。按 **/** 聚焦搜索框，悬停激活交互，点击标题或右上角斜箭头进入实验舱。轨道仪和棱镜支持拖动旋转，用 Ctrl 或 ⌘ 加滚轮切换三级镜头。普通滚轮正常滚动页面。

每个实验舱都有独立主题、时间倍率、暂停、复位、全屏、三组预设和实时参数。四个数据组件支持校验 JSON 并注入。底部面板提供省略默认值的 JSX、带高亮的完整源码、安装命令与 AI 接入提示词。暂停首页巡航后仍可单独调试实验舱。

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

三个 Three.js 组件需要 `three` 与 `@types/three`，已在 0.182 版本测试。其余七个只依赖 React。三个 Three.js 场景需要 WebGL2，设备不支持时会显示提示。风洞按实际帧缓冲能力依次尝试混合浮点、RGBA16F 和打包的 RGBA8。风洞和 SDF 晶体均可降级至较低分辨率的 CPU 渲染。首次安装 npm 依赖和调用 shadcn CLI 可能需要联网。

## 组件矩阵

显示序号由 `meta.order` 决定。源码目录保留独立的固定前缀，下表直接链接到可复制的运行文件。

| 序号 | 组件 | 占格 | 引擎 | 交互与技术要点 |
|---|---|---|---|---|
| 01 | [多模态感官轨道仪](src/capsules/01-omni-modal-astrolabe/OmniModalAstrolabe.tsx) | 2×2 | Three.js | 五条倾斜轨道、融合核、信号追踪与三级穿透 |
| 02 | [双骨 IK 粒子骑行](src/capsules/02-ik-particle-cyclist/IKParticleCyclist.tsx) | 2×1 | Canvas 2D | 6,338 颗粒子、双脚锁定对置曲柄、无滑移滚动与阻尼回弹 |
| 03 | [欧拉网格流体风洞](src/capsules/03-navier-stokes-fluid/NavierStokesFluid.tsx) | 1×1 | WebGL2 | 速度与染料平流、涡度约束、18 步压强迭代与投影 |
| 04 | [液态玻璃数据舱](src/capsules/04-liquid-glass-metrics/LiquidGlassMetrics.tsx) | 1×1 | SVG + Canvas | 各通道独立记录采样历史、悬停放大、触发弹性脉冲 |
| 05 | [SDF 液态晶体](src/capsules/06-raymarched-metaballs/RaymarchedMetaballs.tsx) | 1×1 | WebGL2 | 牵引液滴，观察平滑并集、菲涅尔反射与折射色散 |
| 06 | [轨道粒子遥测地球](src/capsules/07-orbital-telemetry-globe/OrbitalTelemetryGlobe.tsx) | 1×1 | Three.js | 4,608 个海陆采样点、14 条动态生长的大圆飞线与双脉冲环 |
| 07 | [跨界双世界转场](src/capsules/08-spatial-clip-wipe/SpatialClipWipe.tsx) | 2×1 | Canvas 2D | 用同帧几何驱动制图和粒子渲染，拖动斜向裁剪边界 |
| 08 | [多模态融合棱镜](src/capsules/05-crystal-prism-injector/CrystalPrismInjector.tsx) | 2×2 | Three.js | 扫描卡投射光束，放大 8 个领域及 192 个实例化事件 |
| 09 | [旋度噪声粒子洋流](src/capsules/09-curl-noise-ocean/CurlNoiseOcean.tsx) | 2×1 | Canvas 2D | 4,800 颗粒子、三层 Perlin 流函数、偶极子与矢量网格 |
| 10 | [FABRIK 机械臂与柔体丝带](src/capsules/10-fabrik-verlet-tentacle/FabrikVerletTentacle.tsx) | 2×1 | Canvas 2D | 限角刚体链、120 Hz 韦尔莱积分与六条惯性丝带 |

默认遥测与指标为演示数据。地球使用简化大陆轮廓。各组件适用于交互演示、教学和可视化。

## 架构与调度

- [组件层](src/capsules)维护渲染、输入和资源生命周期。[注册表](src/capsules/index.ts)按目录配对元数据、组件和 Vite `?raw` 源码。实验舱与分发脚本共用 [Props 表及 JSX 生成器](src/capsules/integration.ts)。
- [视口调度](src/scheduler)使用单个观察器和最多六个首页 GPU 名额，悬停优先。活跃状态按显示器刷新率运行，DPR 上限为 2。可见巡航目标为 30 FPS，DPR 上限为 1.25。离屏或被实验舱遮挡时停止循环，2D 保留缓冲，GPU 先捕获 WebP 快照再卸载释放上下文。恢复时先显示快照，仿真从程序化初态重建。全局暂停或切到后台会冻结时间积分。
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

生产构建会自动检查类型、重新生成分发文件并打包到 `dist/`。可将目录托管在站点根路径或子目录。构建前可设置 `OPTIC_ORIGIN`，将手册中的默认地址 `https://baozixu99.github.io/OpticVault/` 换为包含部署路径的完整网址。实验舱的复制按钮会根据当前页面生成链接。

给 AI 编程助手提供 [llms.txt](public/llms.txt) 选择组件，再用 [llms-full.txt](public/llms-full.txt) 获取原理、完整 Props、JSX 示例和样本数据。程序可通过 [r/index.json](public/r/index.json) 枚举组件，再读取 `r/<id>.json` 中的依赖与 TSX。

## 验证

`npm test` 检查实际的曲柄、机械链和丝带求解器。使用 `npx playwright install chromium` 安装浏览器，或通过 `CHROMIUM_PATH` 指向本地 Chromium，构建后依次执行 `npm run qa`、`npm run qa:recovery` 和 `npm run qa:fallbacks`。脚本会临时启动本地服务器，分别检查整站交互、20 轮弹窗恢复和 GPU 能力不足时的渲染回退。设置 `CAPTURE=1` 可保存截图，`QA_DIR` 可指定输出目录，默认为 `.qa`。实测结果与适用范围见[验收记录](docs/QA.md)。

[如何用两个文件贡献新组件](CONTRIBUTING.md) · [MIT 许可](LICENSE)
