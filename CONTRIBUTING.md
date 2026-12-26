# Contributing to [OpticVault](https://github.com/Baozixu99/OpticVault)

## Add a capsule in two files

Create `src/capsules/34-your-slug/`. Give it a unique directory prefix, lowercase kebab-case registry ID, component name and display order. Start with the interfaces in [types.ts](src/capsules/types.ts). Vite discovers directories automatically.

1. **YourCapsule.tsx** contains the default-exported React client component and its local prop types. Keep any math, procedural textures, worker-free rendering code, shaders, styles and defaults in this file. Use React and optionally Three.js. Keep all imports independent of the site, scheduler, metadata and other capsules. The file must compile when copied alone. Size it to fill its parent and make it work without Tailwind.
2. **meta.ts** imports only `type { Meta } from '../types'` and exports an object with `satisfies Meta`. Use `id: 'your-slug'`, `component: 'YourCapsule'`, `order: 34`, a supported size, engine and category. Supply English and Chinese titles, summaries, interaction hints, mathematical principles, control names and three presets. Control keys are flat prop names, with matching defaults. See [the ocean](src/capsules/09-curl-noise-ocean/meta.ts) for all but the color control. For structured data supply `data`, `dataType`, a total `validate(unknown)` function. Provide a localized `action` name when the capsule exposes an explicit trigger. Bound array sizes and numeric ranges. See [the metrics example](src/capsules/04-liquid-glass-metrics/meta.ts).

The gallery, CLI registry, MCP server, offline exporter, prompt, manuals and source viewer use these two files. Keep metadata defaults consistent with runtime defaults. [The parameter codec](src/parameters.ts) validates controls for both URLs and MCP. The gallery uses a matching `preset` or carries only changed controls in `p`. Injected JSON belongs in JSX and standalone HTML. Keep the component free of external asset requests so it also works on `file:` URLs. Any new engine or control type requires a separate change to the shared contract.

## Runtime checklist

- Put `'use client'` on the first line. Keep browser APIs and canvas resources inside mount or input handlers. Verify both themes with `npm run qa:ssr` after generating the registry.
- Implement optional `lang`, `theme`, `runState`, `timeScale`, `maxDpr` and `onTelemetry`. Apply input changes without losing simulation time. Support 0.2×, 0.5×, 1× and 2×. Use a stable integration step or substeps for stiff dynamics.
- Active mode follows refresh at DPR ≤ 2. Ambient mode draws at about 30 FPS at DPR ≤ 1.25, with autonomous motion. Pause stops integration and recurring animation frames. Report measured FPS and a meaningful scale no more than twice a second. Keep animation state outside React.
- Observe the host, including DPR changes. Release listeners, animation frames, observers, textures, framebuffers, geometry, programs and contexts on unmount. Preserve the last WebGL frame for the scheduler snapshot. Dispose the renderer before explicitly releasing a Three.js context. Shrink retired GPU canvases to 1×1 after cleanup. Preserve vertical touch scrolling in the gallery, including on nested canvases.
- Keep wheel scrolling intact unless modified by Ctrl or ⌘. Handle pointer cancellation, touch input, a narrow host, a tab returning to focus and a lab closing during a drag.
- Light mode needs standard alpha, legible jewel colors and absorption where appropriate. Reserve additive blending for dark mode. Use only procedural content. Document approximations in numerical models and test the invariant that drives the interaction.

## Verify a change

Run `npm ci`, `npm test`, `npm run build`, `npm run check:dist`, `npm run qa:systems`, `npm run qa:seasons` and `npm run qa` with Chromium installed. Use `npx prettier --check src scripts` for formatting. Compare both themes and languages. Check resource cleanup, source compilation in isolation, edited control values after a link round trip, and an exported HTML file with networking disabled.

The v3 browser suite covers 33 capsules over 16 rows (64 cells). GPU capsules must call `onReady` after the first rendered frame. Run `npm run build:previews` after the initial build, then rebuild to include light and dark WebP frames. When adding a capsule, update the grid and category expectations and add a focused interaction test. Describe special GPU requirements in the pull request.

Run `npm run build:registry` after changing metadata or component code. Include generated registry and manual changes in the release commit. Leave `public/standalone/`, `public/mcp/`, the generated package bin and catalog, and recorded videos out of version control. Run `npm run qa:mcp` to verify the stdio tools against the local registry. The [README](README.md#connect-an-mcp-client) includes a client configuration.

Run `npm run qa:mcp-package` to check the installed archive and its offline snapshot. Install both browsers with `npx playwright install chromium webkit` for `npm run qa:mobile`. Use `npm run qa:next` for a clean shadcn install and hydration in Next.js 15 and 16. The optional `node scripts/check-next.mjs 14` covers React 18. These framework checks download isolated dependencies under `.qa/`.
