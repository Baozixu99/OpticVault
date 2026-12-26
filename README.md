# OpticVault 3.2

[Live Demo](https://baozixu99.github.io/OpticVault/) · [llms.txt](https://baozixu99.github.io/OpticVault/llms.txt) · [GitHub](https://github.com/Baozixu99/OpticVault) · [简体中文](README.zh-CN.md)

**33 interactive simulations for React 19** · TypeScript · MIT

[![Color mixing, a particle cyclist, LiDAR navigation and IPC rings](docs/screenshots/00-showreel-grid.webp)](https://baozixu99.github.io/OpticVault/?showreel=1&lang=en)

[Play the four live scenes](https://baozixu99.github.io/OpticVault/?showreel=1&lang=en) · [Record a clip](#record-a-clip) · [Launch kit](docs/LAUNCH_KIT.md)

Explore 64 cells across 16 rows. Systems and real-time kernel labs occupy rows 12–13, followed by the three seasonal rows. In **24 · Cross-Domain IPC Rings**, flood both senders and trigger an RT doorbell. Track the P99 round-trip time. In 25, inject a traffic surge to see how the scheduler protects periodic control messages. Try random page accesses in 26, then hold a core in 27 to see heat spread and the clock slow down.

Install one component in a project configured for shadcn.

```sh
npx shadcn@latest add https://baozixu99.github.io/OpticVault/r/cross-domain-ipc-ring.json
```

## Share or embed a simulation

[Open the SoC lab with an 80°C limit and isotherms off](https://baozixu99.github.io/OpticVault/?capsule=soc-thermal-diffusion&theme=dark&lang=en&p=eyJ0aHJlc2hvbGQiOjgwLCJpc290aGVybXMiOmZhbHNlfQ). Changing controls updates the address bar. Choose **Copy Permalink** to share the lab or **Embed `<iframe>`** to copy the live instrument.

```html
<iframe
  src="https://baozixu99.github.io/OpticVault/?embed=soc-thermal-diffusion&amp;theme=dark&amp;lang=en&amp;p=eyJ0aHJlc2hvbGQiOjgwLCJpc290aGVybXMiOmZhbHNlfQ&amp;hud=0"
  title="SoC Heat &amp; DVFS · OpticVault"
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
| `p` | A Base64URL-encoded JSON object containing only changed controls. Valid values override a preset. Invalid payloads are ignored. |
| `speed` | Playback rate of `0.2`, `0.5`, `1` (default) or `2`. |
| `touch` | Embedded canvases capture gestures by default. Use `touch=scroll` to allow vertical swipes. |
| `hud` | Defaults to `1`. Standalone silk demos link to the gallery. Iframes keep the compact link to the current experiment. Set `0` to hide both the link and any hints. |

Use the `name` field from [the registry](public/r/index.json) as the ID. Exact preset matches use the short `preset` link. Other changes to numbers, colors, switches and selections use `p`. Links omit injected JSON and transient simulation state. Use **JSX** or an HTML export to keep applied data.

Swipe vertically on gallery canvases to browse. Tap a title or arrow to open a lab. Use two fingers to zoom in labs and embeds with a zoom control (01, 08, 22, 24). On narrow screens the controls can be folded below the stage.

## Export a single offline HTML file

In the lab, apply any JSON edits, then choose **Export Standalone .html**. The browser fetches the selected capsule and shared runtime from the site, adding Three.js only when needed. Keep the site reachable during export. Double-click the downloaded `<id>.html` offline to run a full-window simulation with the saved controls, theme, language, speed and applied data. The file makes no external requests. It starts a fresh run, so the current frame and pause state are not saved.

For a local build, `npm run build:registry` runs [the esbuild packager](scripts/build-standalone.mjs) and creates `public/standalone/`. This generated directory is ignored by Git. Both `npm run dev` and `npm run build` prepare it automatically.

[Wave 2 · Light](docs/screenshots/05-wave-light.webp) · [Dark](docs/screenshots/06-wave-dark.webp) · [Cloth](docs/screenshots/07-cloth.webp) · [Gait](docs/screenshots/09-gait.webp) · [QA report](docs/QA.md)

![Dynamic obstacle and flight replanning](docs/screenshots/08-lidar.webp)

## Run the gallery

Use Node.js 22.18+ with native TypeScript stripping, or Node 24. Install the locked packages once. Run from the repository root.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). The default language is Chinese. Choose **EN** for English. Press **/** to search, hover to interact, then select a title or its diagonal arrow. On the astrolabe and prism, drag to rotate and use Ctrl or ⌘ with the wheel to move through three zoom levels. Normal scrolling stays with the page.

The lab has its own theme and playback controls, three presets, live parameter editing and a reset button. Nine instruments accept validated JSON. The output panel provides current non-default JSX props, a highlighted source file, the install command, an integration prompt and an iframe. The gallery pause switch leaves the lab available.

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

Seven Three.js components use `three` and `@types/three` (tested with 0.182). The other 20 import only React. Fourteen scenes target WebGL2. Water and reaction diffusion probe floating-point targets and fall back to packed RGBA8. The wind tunnel, SDF crystal and SoC thermal model support CPU rendering. The built site runs on a local HTTP server without internet access.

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
| 24 | [Cross-Domain IPC Rings](src/capsules/24-cross-domain-ipc-ring/CrossDomainIpcRing.tsx) | Spatial data | 2×2 | Three.js | Flood the data ring and trigger an MMIO doorbell. Inspect P99 latency and edit ring capacity and transit time in JSON. |
| 25 | [Mixed-Criticality Scheduler](src/capsules/25-mixed-criticality-scheduler/MixedCriticalityScheduler.tsx) | Spatial data | 2×1 | Canvas 2D | Inject bursts into an LC queue and compare the HC latency trace with the deadline as the arbiter changes weights. |
| 26 | [Two-Stage MMU Walker](src/capsules/26-two-stage-mmu-walker/TwoStageMmuWalker.tsx) | Optics | 1×1 | Canvas 2D | Compare local accesses on the left with random pages on the right. Flush the TLB and follow GVA → GPA → HPA and MESI states. |
| 27 | [SoC Heat & DVFS](src/capsules/27-soc-thermal-diffusion/SocThermalDiffusion.tsx) | Fluids & fields | 1×1 | WebGL2 | Hold a core to heat it. Two FBOs solve anisotropic diffusion. The measured peak triggers DVFS, with a 12°C recovery margin. |
| 28 | [Rain on Glass](src/capsules/28-coalescing-raindrop-bokeh/CoalescingRaindropBokeh.tsx) | Optics | 2×1 | WebGL2 | Wipe the mist and push drops together. Move sideways to steer the wind. |
| 29 | [Snowdrift Lab](src/capsules/29-avalanche-snow-accumulation/AvalancheSnowAccumulation.tsx) | Fluids & fields | 2×2 | Canvas 2D | Flick a shelf. Steer the solar beam when enabled. Double-click the lab canvas to clear the drifts. |
| 30 | [Frost Ferns](src/capsules/30-dendritic-frost-breath/DendriticFrostBreath.tsx) | Optics | 1×1 | WebGL2 | Draw or hold to melt ice. Lift to let the film refreeze. |
| 31 | [Storm Leader](src/capsules/31-dielectric-lightning-storm/DielectricLightningStorm.tsx) | Fluids & fields | 1×1 | Canvas 2D | Click to place a lightning rod for the next discharge. |
| 32 | [Autumn Vortex](src/capsules/32-aerodynamic-autumn-vortex/AerodynamicAutumnVortex.tsx) | Kinematics | 2×1 | Canvas 2D | Sweep the ground quickly to launch a vortex. |
| 33 | [Petal Rafts](src/capsules/33-sakura-hanaikada-stream/SakuraHanaikadaStream.tsx) | Transitions | 2×1 | Canvas 2D | Brush the air for a gust or stir the water to separate rafts. |

The arm uses a procedural stochastic policy. The flight planner uses simulated geometry, ray intersections and analytic signed distances. Hexapod torque labels estimate normalized lever arms under unit load. These are visual teaching models.

Built-in sample data is synthetic. Components report measured frame rates and scene sizes at runtime. Coastlines are approximate. The systems labs simulate timing, page walks and temperature. Latencies, deadline counts and thermal readings describe those models only.

[Systems labs in Light Optical](docs/screenshots/10-systems-light.webp) · [Systems labs in Dark Glow](docs/screenshots/11-systems-dark.webp)

## Atmospheric & Seasonal Phase-Change Physics

Rows 14–16 fill twelve cells. Wipe the glass in 28 and follow the merging droplets. On the right, 29 spans two rows. Flick a shelf to release snow, enable the solar beam to melt it, or double-click the lab canvas to start over. Draw a warm path in 30 and watch ice return. Place a lightning rod in 31, lift the carpet of leaves in 32, then stir the floating blossoms in 33.

Each simulation has three presets. Run `npm run build` followed by `npm run qa:seasons` to check transitions, luminance, frame rates and renderer fallbacks. See [test results](docs/QA.md).

[Light Optical capture](docs/seasons/light.webp) · [Dark Glow capture](docs/seasons/dark.webp)

## Record a clip

After `npm run build` and `npx playwright install chromium`, open `?showreel=1` in the preview for four live scenes. On two-context devices, a 2D mechanical arm takes the place of the IPC rings. Add `&shot=3` to fill the frame with the fluid solver. The [recorder](scripts/record-showreel.mjs) drives the same components at two simulation steps per video frame.

~~~sh
npm run record:showreel
npm run record:showreel -- --extended
~~~

The first command writes a 10-second, 1280×720, 30 fps WebM to `.qa-reports/opticvault-showreel.webm` and refreshes the cover above. Install FFmpeg with libvpx-vp9 and libx264 on PATH or set `FFMPEG_PATH` to its executable to generate H.264 MP4 as well. The second command requires this encoder and adds a 34-second MP4 with seven close-ups. Keep videos outside Git. See [test results](docs/QA.md).

## Architecture

- [Capsules](src/capsules) own their render loops, resources, controls and input handling. [The registry](src/capsules/index.ts) pairs each metadata module with a React.lazy runtime and a separate Vite `?raw` import. The lab and distribution script share [prop descriptions and JSX generation](src/capsules/integration.ts).
- [The scheduler](src/scheduler) observes all frames and budgets up to two simultaneous WebGL contexts below 768 px or on devices reporting ≤4 GB, three from 768 to 1024 px, and six on wider fine-pointer devices. Wider coarse-pointer devices use two. The lab is exclusive. Hover wins, then distance to the viewport centre, then recency of use. During a fast fling, incoming tiles can reuse local WebP frames while expensive mounts wait for scrolling to settle. Hover bypasses this delay. The active card, lab and embed cap DPR at 1.5 on constrained devices and tablets, 2 on desktop. Ambient cards target 30 FPS, with DPR capped at 1 on the two-context tier and 1.25 otherwise. Offscreen or covered cards stop their loops. The scheduler captures a WebP before a GPU component unmounts and releases its context, then briefly overlays that image on remount. GPU simulations restart from procedural initial conditions. Dormant 2D canvases preserve their buffers. Global pause and background tab visibility freeze integration.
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

## Connect an MCP client

**Zero-clone setup, Node.js 22+.** The [standalone package](packages/opticvault-mcp/README.md) ships all 33 TSX files, bilingual controls and presets. In a running build with the seasonal labs, open **Quick start → MCP Server → npx** and copy the configuration. It uses the versioned archive on that site and sets `PUBLIC_ORIGIN` so generated links open on the same host. The following example assumes that the site hosts the 1.1.0 archive. For npm, use `npx --yes opticvault-mcp@1.1.0` for all 33 entries. Version 1.0.0 contains the original 27. For a local preview, replace the base with the preview URL and keep the server running.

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

For a fully offline startup, download the archive and its SHA-256 file in Quick start, verify the checksum and use the **Offline** tab. Replace the placeholder with an absolute path. The package has no runtime dependencies. Its stdio tools read the bundled catalog in memory. The GitHub Pages URL points to an archive and does not require an npm registry publication.

```sh
npx --offline --yes --package=/absolute/path/to/opticvault-mcp-1.1.0.tgz opticvault-mcp
```

Set `OPTICVAULT_REGISTRY_URL` only to override the catalog with a trusted file or HTTP(S) URL. Use `mcp/catalog.json` for a new snapshot. An ordinary `r/index.json` mirror must match the packaged sources. Set `PUBLIC_ORIGIN` separately for the generated embed and install links.

**From source.** With Node.js 22.18+ run `npm ci` and `npm run build:registry` from a checkout. Configure your client to run `node /absolute/path/to/OpticVault/scripts/mcp-server.mjs`, or run `npm run --silent mcp` in the checkout. Use `npm run qa:mcp-package` to pack and test the tarball in an empty project.

| Tool | Arguments | Result |
|---|---|---|
| `list_capsules` | Optional `category`, `stack`, `keyword` | Ordered summaries. Try `{"category":"field","stack":"WebGL2","keyword":"DVFS"}`. |
| `get_capsule_detail` | `id` | Control schema, defaults, three presets, principles and dependencies. |
| `get_capsule_source` | `id` | Complete TSX and a JSX example with a sized parent. |
| `get_embed_snippet` | `id`, optional `theme`, `lang`, `params` | Live URL, iframe and shadcn command. |

To reproduce the example above, call `get_embed_snippet` with `{"id":"soc-thermal-diffusion","theme":"dark","lang":"en","params":{"threshold":80,"isotherms":false}}`.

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

Numerical regression covers cranks, links, flow, flocking, fracture seams, cloth, rollout clipping and tripod contacts. Install both browsers with `npx playwright install chromium webkit`. `CHROMIUM_PATH` can override the Chromium executable. After building, run the browser suites below.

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

The Next.js test installs shadcn and framework dependencies in `.qa/next-gate` and needs network access. It checks 15 and 16 by default. Run `node scripts/check-next.mjs 14` for legacy React 18 compatibility. Playwright's WebKit check uses a mobile viewport. Physical iPhone memory and stability still require device testing.

Set `CAPTURE=1` for screenshots and `QA_DIR` for the output directory (default `.qa-reports`). Capture `qa` and `qa:guard`, then run `npm run qa:systems` for the two systems views, interaction checks, URL restoration, offline downloads and MCP calls. Use `npm run build:screenshots` to refresh the eleven documentation WebPs. After visual changes, run `npm run build:previews` and rebuild for fast-scroll and cold-start WebPs. See [Contributing](CONTRIBUTING.md).

[MIT](LICENSE)
