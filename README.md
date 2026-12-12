# OpticVault 2.0

[Live Demo](https://baozixu99.github.io/OpticVault/) · [llms.txt](https://baozixu99.github.io/OpticVault/llms.txt) · [GitHub](https://github.com/Baozixu99/OpticVault) · [简体中文](README.zh-CN.md)

**23 interactive simulations for React 19** · TypeScript · MIT

Explore graphics, physics and computational optics in 44 cells across eleven rows. Start in **22 · LiDAR Flight Planner**. Drop a pillar on the flight path, then switch to the onboard camera to see the returns and the new corridor. Compare the arm’s clipped grasp proposals in 21 with the hexapod’s fixed contacts in 23. Every experiment ships as one React TSX file.

Install one component in a project configured for shadcn.

```sh
npx shadcn@latest add https://baozixu99.github.io/OpticVault/r/uav-lidar-esdf-planner.json
```

## Share or embed a simulation

[Open the LiDAR lab](https://baozixu99.github.io/OpticVault/?capsule=uav-lidar-esdf-planner&theme=dark&lang=en&preset=1) and choose **Copy Permalink**. To reuse the live instrument in a project page, open **Embed `<iframe>`** and press **Copy**.

```html
<iframe
  src="https://baozixu99.github.io/OpticVault/?embed=uav-lidar-esdf-planner&amp;theme=dark&amp;lang=en&amp;preset=1&amp;hud=0"
  title="LiDAR Flight Planner · OpticVault"
  width="100%" height="480" style="display:block;border:0"
  loading="lazy" allowfullscreen
></iframe>
```

| Query | Behaviour |
|---|---|
| `?capsule=<id>` | Open the lab over its card. Closing returns to that card and preserves unrelated query parameters and the fragment. |
| `?embed=<id>` | Fill the viewport with one active engine. A valid embed takes precedence over a lab link. |
| `theme`, `lang` | Choose `light` or `dark` and `zh` or `en`. Defaults are `light` and `zh`. |
| `preset` | Use the zero-based index `0`, `1` or `2`. Omit it for component defaults. |
| `hud` | Set `0` to hide the OpticVault link in embeds. The default is `1`. |

Use the `name` field from [the registry](public/r/index.json) as the ID. Links include the theme, language and a matching preset. Use the JSX tab to preserve custom sliders or injected JSON. The viewer highlights TSX and inline GLSL on demand. Copying the source excludes line numbers and the file size.

[New engines · Light](docs/screenshots/05-wave-light.webp) · [Dark](docs/screenshots/06-wave-dark.webp) · [Cloth](docs/screenshots/07-cloth.webp) · [Gait](docs/screenshots/09-gait.webp) · [QA report](docs/QA.md)

![Dynamic obstacle and flight replanning](docs/screenshots/08-lidar.webp)

## Run the gallery

Use Node.js 22.18+ with native TypeScript stripping, or Node 24. Install the locked packages once. Run from the repository root.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). The default language is Chinese. Choose **EN** for English. Press **/** to search, hover to interact, then select a title or its diagonal arrow. On the astrolabe and prism, drag to rotate and use Ctrl or ⌘ with the wheel to move through three zoom levels. Normal scrolling stays with the page.

The lab has its own theme and playback controls, three presets, live parameter editing and a reset button. Eight instruments accept validated JSON. The output panel provides current non-default JSX props, a highlighted source file, the install command, an integration prompt and an iframe. The gallery pause switch leaves the lab available.

## Take one component

Copy the standalone source tab into a React project or, from a project configured for shadcn, run the following command.

```sh
npx shadcn@latest add https://baozixu99.github.io/OpticVault/r/ik-particle-cyclist.json
```

Import the default export from the resulting file. Match the import path to your project's component directory. Give the parent a definite size.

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

The six Three.js components use `three` and `@types/three` (tested with 0.182). The other 17 import only React. Twelve scenes target WebGL2. Water and reaction diffusion probe floating-point targets and fall back to packed RGBA8. The wind tunnel and SDF crystal can also render on the CPU at reduced resolution. The other GPU scenes display a message if WebGL2 is unavailable. The built site runs on a local HTTP server without internet access.

The acoustic terrain starts with a synthesizer. Its microphone button requests permission only after a click in the lab. Use a secure context or localhost. FFT processing stays local. Silence or a denied request falls back to synthesis. Pausing, hiding the tab or closing the lab stops the input tracks.

## Capsule matrix

The display order below comes from `meta.order`. Directory prefixes are stable source identifiers. The paths link directly to the code you can copy.

| # | Capsule | Category | Cells | Renderer | What to try |
|---|---|---|---|---|---|
| 01 | [Multimodal Astrolabe](src/capsules/01-omni-modal-astrolabe/OmniModalAstrolabe.tsx) | Spatial data | 2×2 | Three.js | Target a moving node on one of five inclined orbits. |
| 02 | [Particle Cyclist · 2-Bone IK](src/capsules/02-ik-particle-cyclist/IKParticleCyclist.tsx) | Kinematics | 2×1 | Canvas 2D | Scatter 6,338 sprites. Check the opposed cranks with IK guides. |
| 03 | [Fluid Wind Tunnel](src/capsules/03-navier-stokes-fluid/NavierStokesFluid.tsx) | Fluids & fields | 1×1 | WebGL2 | Inject momentum into twin jets. Adjust vorticity confinement. |
| 04 | [Liquid Glass Metrics](src/capsules/04-liquid-glass-metrics/LiquidGlassMetrics.tsx) | Optics | 1×1 | SVG + Canvas | Edit independent sample histories and send a spring-driven pulse. |
| 05 | [Liquid Crystal](src/capsules/06-raymarched-metaballs/RaymarchedMetaballs.tsx) | Optics | 1×1 | WebGL2 | Pull an SDF bridge through reflected softboxes and vary dispersion. |
| 06 | [Orbital Telemetry Globe](src/capsules/07-orbital-telemetry-globe/OrbitalTelemetryGlobe.tsx) | Spatial data | 1×1 | Three.js | Trace 14 animated routes across 4,608 land and ocean samples. |
| 07 | [Spatial Clip Wipe](src/capsules/08-spatial-clip-wipe/SpatialClipWipe.tsx) | Transitions | 2×1 | Canvas 2D | Drag the diagonal boundary across a shared wave mechanism. |
| 08 | [Crystal Prism Injector](src/capsules/05-crystal-prism-injector/CrystalPrismInjector.tsx) | Spatial data | 2×2 | Three.js | Select a domain and enter a cloud of 192 instanced events. |
| 09 | [Curl Noise Ocean](src/capsules/09-curl-noise-ocean/CurlNoiseOcean.tsx) | Fluids & fields | 2×1 | Canvas 2D | Reverse the pointer vortex and reveal the rotated gradient field. |
| 10 | [FABRIK Arm & Verlet Silk](src/capsules/10-fabrik-verlet-tentacle/FabrikVerletTentacle.tsx) | Kinematics | 2×1 | Canvas 2D | Stop the arm abruptly to see six ribbons retain momentum. |
| 11 | [Photonic Stack Explorer](src/capsules/11-scroll-layer-exploder/ScrollLayerExploder.tsx) | Spatial data | 2×2 | Three.js | Separate a five-layer photonic stack to trace 32 pulse channels. Edit layer metrics as JSON. |
| 12 | [Spatial Boids Swarm](src/capsules/12-spatial-boids-swarm/SpatialBoidsSwarm.tsx) | Kinematics | 2×1 | Canvas 2D | Steer 1,344 birds apart with a moving predator. A spatial hash indexes local neighbours. |
| 13 | [Water Ripples & Caustics](src/capsules/13-water-ripples-caustics/WaterRipplesCaustics.tsx) | Fluids & fields | 1×1 | WebGL2 | Drag a V-shaped wake through a refracted grid. Follow the sun caustics on the floor. |
| 14 | [Turing Coral](src/capsules/14-reaction-diffusion-turing/ReactionDiffusionTuring.tsx) | Fluids & fields | 1×1 | WebGL2 | Paint seeds and switch between three Gray–Scott regimes. Inspect the concentration relief. |
| 15 | [Relativistic Gravity Lens](src/capsules/15-relativistic-gravity-lens/RelativisticGravityLens.tsx) | Optics | 1×1 | WebGL2 | Bend a star grid around a Schwarzschild lens. Drag to tilt the disk or change the radius. |
| 16 | [Voronoi Crystal Shatter](src/capsules/16-voronoi-crystal-shatter/VoronoiCrystalShatter.tsx) | Kinematics | 1×1 | Canvas 2D | Strike the gem to generate a Voronoi fracture, then watch the pieces rewind and lock together. |
| 17 | [Aerodynamic Verlet Cloth](src/capsules/17-aerodynamic-verlet-cloth/AerodynamicVerletCloth.tsx) | Kinematics | 2×1 | Canvas 2D | Pull a node of the 45×22 sheet. A turbulent wind field and anisotropic lighting reveal the folds. |
| 18 | [Kinetic Point Cloud Morph](src/capsules/18-kinetic-pointcloud-morph/KineticPointcloudMorph.tsx) | Transitions | 2×1 | Canvas 2D | Set a list of words. Watch 5,600 spring particles disperse in curl noise and relock to glyphs. |
| 19 | [Thin-Film Iridescence](src/capsules/19-thin-film-iridescence/ThinFilmIridescence.tsx) | Optics | 1×1 | WebGL2 | Tilt a microprism array and vary the film from 150 to 800 nm to explore interference. |
| 20 | [Fourier Terrain](src/capsules/20-fft-acoustic-terrain/FftAcousticTerrain.tsx) | Spatial data | 1×1 | Three.js | Orbit 48 spectrum ribbons. Choose synthetic harmonics or opt in to local microphone FFT. |
| 21 | [VLA Affordance & Guardrails](src/capsules/21-embodied-vla-affordance/EmbodiedVlaAffordance.tsx) | Spatial data | 2×1 | Canvas 2D | Move an obstacle across 12 sampled grasp trajectories. Inspect clipped branches and the selected path. |
| 22 | [LiDAR Flight Planner](src/capsules/22-uav-lidar-esdf-planner/UavLidarEsdfPlanner.tsx) | Spatial data | 2×2 | Three.js | Drop a pillar and switch to the onboard camera. Follow LiDAR returns, octree voxels, the ESDF and the replanned cubic B-spline. |
| 23 | [Adaptive Hexapod Gait](src/capsules/23-procedural-hexapod-gait/ProceduralHexapodGait.tsx) | Kinematics | 2×1 | Canvas 2D | Guide six legs over simplex terrain. Check planted feet, contact planes and alternating tripods at 0.2×. |

The arm uses a procedural stochastic policy. The flight planner uses simulated geometry, ray intersections and analytic signed distances. Hexapod torque labels estimate normalized lever arms under unit load. These are visual teaching models.

Built-in sample data is synthetic. Components report measured frame rates and scene sizes at runtime. Coastlines are approximate.

## Architecture

- [Capsules](src/capsules) own their render loops, resources, controls and input handling. [The registry](src/capsules/index.ts) pairs each metadata module with a React.lazy runtime and a separate Vite `?raw` import. The lab and distribution script share [prop descriptions and JSX generation](src/capsules/integration.ts).
- [The scheduler](src/scheduler) observes all frames and limits the wall to six live WebGL contexts. The lab is exclusive. Hover wins, then distance to the viewport centre, then recency of use. During a fast fling, incoming tiles can reuse local WebP frames while expensive mounts wait for scrolling to settle. Hover bypasses this delay. The active card and lab follow display refresh with DPR capped at 2. Ambient cards target 30 FPS and DPR ≤ 1.25. Offscreen or covered cards stop their loops. The scheduler captures a WebP before a GPU component unmounts and releases its context, then briefly overlays that image on remount. GPU simulations restart from procedural initial conditions. Dormant 2D canvases preserve their buffers. Global pause and background tab visibility freeze integration.
- [The site](src/site) uses Tailwind CSS, Lucide and React, with a four-column dense grid from 1280 px, two columns on smaller screens and one on phones. A frame reports FPS and a scale metric at half-second intervals. The lab is isolated from the gallery budget.
- **Light Optical** uses high-chroma alpha compositing, reflected highlights and subtractive ink on ice blue. **Dark Glow** uses additive highlights, neon edges and emissive fields. The lab can switch without changing the gallery. Standalone transparent instruments can inherit a custom surface through the CSS variable `--optic-surface`.

## Build and distribute

```sh
npm run check
npm test
npm run build:registry
npm run build
npm run check:dist
npm run preview
```

The build checks types, generates the registry and [social card](public/og-banner.webp), then bundles `dist/`. The default asset base is relative. Set `VITE_BASE_PATH` for an explicit subdirectory and `PUBLIC_ORIGIN` to the full published URL including that directory. The registry, CLI, manuals and social tags use this URL. `OPTIC_ORIGIN` remains a fallback. Share links and iframe snippets follow the current site so local previews work.

For agent integration, pass [llms.txt](public/llms.txt) to select a capsule and [llms-full.txt](public/llms-full.txt) for typed controls, numerical techniques, examples and sample data. Fetch [r/index.json](public/r/index.json) for the catalog and `r/<id>.json` for the corresponding TSX source with dependencies. These files are generated from the same modules as the lab.

## GitHub Pages

[CI](.github/workflows/ci.yml) checks pushes and pull requests. It verifies standalone source files before the build and compares the registry with `dist/` afterwards.

1. In **Settings → Pages → Build and deployment → Source**, select **GitHub Actions**. See [GitHub’s setup guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
2. Push to `main` or the current default branch `master`, or choose **Actions → Deploy GitHub Pages → Run workflow**. The [deployment workflow](.github/workflows/deploy-pages.yml) uploads only `dist/`. If the default branch moves to `main`, pushes to `master` stop triggering deployment.
3. For a fork, adjust the two deployment variables in the workflow. Reproduce this deployment in PowerShell with the following commands.

```powershell
$env:VITE_BASE_PATH = '/OpticVault/'
$env:PUBLIC_ORIGIN = 'https://baozixu99.github.io/OpticVault'
npm run build
npm run preview
```

## Verification

Numerical regression covers cranks, links, flow, flocking, fracture seams, cloth, rollout clipping and tripod contacts. Install Chromium with `npx playwright install chromium` or set `CHROMIUM_PATH` to an existing executable. After building, run the browser suites below.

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

Set `CAPTURE=1` for screenshots and `QA_DIR` for the output directory (default `.qa-reports`). Capture both `qa` and `qa:guard`, then run `npm run build:screenshots` to refresh the nine WebPs. After visual changes, run `npm run build:previews` and build again to update fast-scroll and cold-start WebPs. See [Contributing](CONTRIBUTING.md).

[MIT](LICENSE)
