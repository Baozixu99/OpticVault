# OpticVault

[GitHub repository](https://github.com/Baozixu99/OpticVault)

**10 interactive simulations for React 19** · TypeScript · MIT · [简体中文](README.zh-CN.md) · [Live gallery](https://baozixu99.github.io/OpticVault/)

Inspect a pressure solver, take a particle rig down to one-fifth speed, or fire a signal through a crystal. Each capsule runs inside the gallery, expands into a lab, and ships as one TSX file. Geometry, shaders, continent outlines and sprite textures are generated locally. Once built, the site runs from a local HTTP server without access to the internet.

[Light gallery](docs/screenshots/01-light.png) · [Dark gallery](docs/screenshots/02-dark.png) · [Prism injection](docs/screenshots/03-signal.png) · [IK slow motion](docs/screenshots/04-ik.png)

![A beam from the scanner crossing the prism’s modality rings](docs/screenshots/03-signal.png)

## Run the gallery

Use Node.js 22.18+ with native TypeScript stripping, or Node 24. Install the locked packages once. Run from the repository root.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). The default language is Chinese. Choose **EN** for English. Press **/** to search, hover to interact, then select a title or its diagonal arrow. On the astrolabe and prism, drag to rotate and use Ctrl or ⌘ with the wheel to move through three zoom levels. Normal scrolling stays with the page.

The lab has its own theme and playback controls, three presets, live parameter editing and a reset button. Four instruments accept validated JSON. The output panel provides current non-default JSX props, a syntax-highlighted source file, the install command and an integration prompt. The gallery pause switch leaves the lab available.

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

Three.js capsules require `three` and `@types/three` (tested with 0.182). The other seven only import React. The three Three.js scenes require WebGL2 and show a message if unavailable. The wind tunnel tests its render targets, trying compact float textures, RGBA16F and packed RGBA8 in turn. Both the wind tunnel and the SDF crystal can fall back to lower-resolution CPU rendering. npm installation and the shadcn CLI may require a connection. The finished gallery and component rendering have no remote asset dependencies.

## Capsule matrix

The display order below comes from `meta.order`. Directory prefixes are stable source identifiers. The paths link directly to the code you can copy.

| # | Capsule | Cells | Engine | What to try |
|---|---|---|---|---|
| 01 | [Multimodal Astrolabe](src/capsules/01-omni-modal-astrolabe/OmniModalAstrolabe.tsx) | 2×2 | Three.js | Target a moving node on one of five inclined orbits. |
| 02 | [Particle Cyclist](src/capsules/02-ik-particle-cyclist/IKParticleCyclist.tsx) | 2×1 | Canvas 2D | Scatter 6,338 sprites. Check the opposed cranks with IK guides. |
| 03 | [Fluid Wind Tunnel](src/capsules/03-navier-stokes-fluid/NavierStokesFluid.tsx) | 1×1 | WebGL2 | Inject momentum into twin jets. Adjust vorticity confinement. |
| 04 | [Liquid Glass Metrics](src/capsules/04-liquid-glass-metrics/LiquidGlassMetrics.tsx) | 1×1 | SVG + Canvas | Edit independent sample histories and send a spring-driven pulse. |
| 05 | [Liquid Crystal](src/capsules/06-raymarched-metaballs/RaymarchedMetaballs.tsx) | 1×1 | WebGL2 | Pull an SDF bridge through reflected softboxes and vary dispersion. |
| 06 | [Orbital Telemetry Globe](src/capsules/07-orbital-telemetry-globe/OrbitalTelemetryGlobe.tsx) | 1×1 | Three.js | Trace 14 animated routes across 4,608 land and ocean samples. |
| 07 | [Spatial Clip Wipe](src/capsules/08-spatial-clip-wipe/SpatialClipWipe.tsx) | 2×1 | Canvas 2D | Drag the diagonal boundary across a shared wave mechanism. |
| 08 | [Crystal Prism Injector](src/capsules/05-crystal-prism-injector/CrystalPrismInjector.tsx) | 2×2 | Three.js | Select a domain and enter a cloud of 192 instanced events. |
| 09 | [Curl Noise Ocean](src/capsules/09-curl-noise-ocean/CurlNoiseOcean.tsx) | 2×1 | Canvas 2D | Reverse the pointer vortex and reveal the rotated gradient field. |
| 10 | [FABRIK Arm & Verlet Silk](src/capsules/10-fabrik-verlet-tentacle/FabrikVerletTentacle.tsx) | 2×1 | Canvas 2D | Stop the arm abruptly to see six ribbons retain momentum. |

Sample metrics and telemetry are synthetic. Coastlines are approximate. The simulations are visual and educational models.

## Architecture

- [Capsules](src/capsules) own their render loops, resources, controls and input handling. [The registry](src/capsules/index.ts) pairs each metadata module with a component and lazy Vite `?raw` import. The lab and distribution script share [prop descriptions and JSX generation](src/capsules/integration.ts).
- [The scheduler](src/scheduler) observes all frames and allocates up to six concurrent GPU slots in the gallery, prioritizing pointer focus. The active card and lab follow display refresh with DPR capped at 2. Ambient cards target 30 FPS and DPR ≤ 1.25. Offscreen or covered cards stop their loops. The scheduler captures a WebP before a GPU component unmounts and releases its context, then briefly overlays that image on remount. GPU simulations restart from procedural initial conditions. Dormant 2D canvases preserve their buffers. Global pause and background tab visibility freeze integration.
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

The production build checks strict types, regenerates distribution files and bundles the static root in `dist/`. Serve it at the site root or in a subdirectory. Set `OPTIC_ORIGIN` to the full deployment URL before building to change the links in the manuals. The default is `https://baozixu99.github.io/OpticVault/`. Copy buttons resolve URLs relative to the page.

For agent integration, pass [llms.txt](public/llms.txt) to select a capsule and [llms-full.txt](public/llms-full.txt) for typed controls, numerical techniques, examples and sample data. Fetch [r/index.json](public/r/index.json) for the catalog and `r/<id>.json` for the corresponding TSX source with dependencies. These files are generated from the same modules as the lab.

## Verification

`npm test` samples the real crank, link and ribbon solvers. For browser verification, install Chromium with `npx playwright install chromium` or set `CHROMIUM_PATH` to a local executable, then run `npm run qa`, `npm run qa:recovery` and `npm run qa:fallbacks` after the build. Each suite starts a local server. The recovery suite checks the gallery through 20 lab cycles. The fallback suite simulates missing GPU capabilities. Set `CAPTURE=1` to save screenshots and optionally set `QA_DIR` (default `.qa`). See [the verification report](docs/QA.md) for measured results and limitations.

[Contribute a two-file capsule](CONTRIBUTING.md) · [MIT license](LICENSE)
