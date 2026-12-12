# OpticVault v1.0 工程交付与验收记录

2026-12-12 · Windows · Node 24.12.0 · Chromium 159.0.8154.6 · NVIDIA GeForce RTX 4060 / ANGLE D3D11

[中文说明](../README.zh-CN.md) · [English documentation](../README.md) · [数值测试](../scripts/check-physics.mjs) · [浏览器验收脚本](../scripts/qa.mjs) · [本次实测数据](screenshots/qa.json)

[在线预览](https://baozixu99.github.io/OpticVault/) · [组件索引](https://baozixu99.github.io/OpticVault/r/index.json) · [精简目录](https://baozixu99.github.io/OpticVault/llms.txt) · [完整手册](https://baozixu99.github.io/OpticVault/llms-full.txt)

## 逐舱审计与升级清单

表中编号按陈列墙的 `meta.order` 排列。工程目录前缀保持原有顺序，链接直达实际组件。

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

## 构建与分发

- [组件注册表](../src/capsules/index.ts) 通过 Vite 的 `?raw` 按需读取组件本体。[分发检查](../scripts/check-distribution.mjs) 遍历 TypeScript 语法树，检查导入、重导出和动态依赖。组件层没有引用 [展示站](../src/site) 或 [调度器](../src/scheduler)。10 个 TSX 从各自 JSON 提取后通过独立严格编译。
- `npm run build:registry`、`npm run build`、`npm run check:dist` 与格式检查通过。11 个 JSON 通过 [shadcn 目录 Schema](https://ui.shadcn.com/schema/registry.json) 和 [组件 Schema](https://ui.shadcn.com/schema/registry-item.json) 校验。十个实验舱的剪贴板源码与各自分发源码一致。
- 生产站可托管在根路径或子目录。GitHub Pages 从 `gh-pages` 发布。运行 `npm run check:dist -- https://baozixu99.github.io/OpticVault/` 可复验远端文件。实测首页、索引、10 个组件 JSON 和两份手册均为 HTTP 200，13 份分发文件与本地 SHA-256 一致。公网 Chromium 验证了 4×5 排布、五个 GPU 画面、棱镜发射、动态源码、安装命令路径、弹窗关闭恢复与矢量网格。

## 自动检查与实测边界

| 检查 | 结果 |
|---|---|
| `npm test` | 1,440 组双腿角度，最大脚踏锁定误差 3.55×10⁻¹⁵。27,000 步刚柔求解含 2,139 次完全伸展，最大连杆长度误差 1.99×10⁻¹³。三种指针场的 6,144 个网格内点，最大数值散度绝对值 5.38×10⁻⁹。 |
| [急停测试](../scripts/check-whip.mjs) | 无风条件下，挂点停稳后自由端继续移动 314.18 个场景单位，在 0.792 秒时越过挂点 115.76 个单位，峰值拉伸 4%。 |
| `npm run qa` | 1440 和 1280 像素下逐卡验证 20 格无空洞。通过暂停像素冻结、双主题、双语言、筛选、全屏、预设、调参、数据校验和复制测试。无控制台警告、页面异常、失败响应或第三方请求。 |
| [恢复与布局](../scripts/check-recovery.mjs) | 两个主题共开关 20 轮。5 个底层 GPU 组件共 100 次释放与恢复，逐次检查上下文、画面对比度及像素变化。快照留至首帧就绪，未检出交接空档。中英文界面在 320、360、390、768、1024、1280 像素下的标题、探针、展开按钮、扫描卡和可见标签均通过边界检查。 |
| [渲染回退](../scripts/check-fallbacks.mjs) | 模拟缺线性过滤、混合 FBO 失败、缺浮点扩展、全部 FBO 失败和两舱禁用 WebGL2。6 个场景均采样到彩色且持续变化的像素。 |
| 内存抽样 | 强制回收后，第 10 轮和第 20 轮分别使用 11.72 和 11.69 MiB JS 堆，均有 302 个监听器。最后一轮之前的旧画布与弹窗弱引用全部释放。该结果只覆盖本次测试时长及浏览器，未直接测量显存。 |
| 滚动采样 | 1440×900 视口，4 秒往返两次，630 个页面帧间隔，平均 157.5 FPS，P95 为 11.1 ms，98.73% 的间隔不超过 16.67 ms，最长 55.6 ms。巡航组件独立限频至约 30 FPS。 |

休眠中的 2D 画布保留缓冲。GPU 组件以快照过渡，从程序化初态重新开始，流体场和三维视角不会跨卸载保存。风洞与晶体的 CPU 回退降低分辨率，三项 Three.js 场景缺少 WebGL2 时显示兼容性提示。实测覆盖 Windows Chromium 与模拟能力缺失，未覆盖 Safari、Firefox 或移动真机。

## 浏览器实测截图

以下均取自生产构建。全景使用足以容纳整面陈列墙的真实视口。

### 1 · Light Optical

![浅色光学全景](screenshots/01-light.png)

### 2 · Dark Glow

![暗色辉光全景](screenshots/02-dark.png)

### 3 · 信号注入

修改后的 Pulse 数据通过扫描卡向多模态融合棱镜发射，舞台独立使用暗色主题和 0.5 倍速。

![棱镜光束](screenshots/03-signal.png)

### 4 · 0.2 倍速双骨 IK

![慢放与骨架引导](screenshots/04-ik.png)
