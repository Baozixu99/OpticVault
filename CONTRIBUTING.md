# Contributing to [OpticVault](https://github.com/Baozixu99/OpticVault)

## Add a capsule in two files

Create `src/capsules/24-your-slug/`. Give it a unique directory prefix, lowercase kebab-case registry ID, component name and display order. Start with the interfaces in [types.ts](src/capsules/types.ts). Vite discovers directories automatically.

1. **YourCapsule.tsx** contains the default-exported React client component and its local prop types. Keep any math, procedural textures, worker-free rendering code, shaders, styles and defaults in this file. Use React and optionally Three.js. Keep all imports independent of the site, scheduler, metadata and other capsules. The file must compile when copied alone. Size it to fill its parent and make it work without Tailwind.
2. **meta.ts** imports only `type { Meta } from '../types'` and exports an object with `satisfies Meta`. Use `id: 'your-slug'`, `component: 'YourCapsule'`, `order: 24`, a supported size, engine and category. Supply English and Chinese titles, summaries, interaction hints, mathematical principles, control names and three presets. Control keys are flat prop names, with matching defaults. See [the ocean](src/capsules/09-curl-noise-ocean/meta.ts) for all but the color control. For structured data supply `data`, `dataType`, a total `validate(unknown)` function. Provide a localized `action` name when the capsule exposes an explicit trigger. Bound array sizes and numeric ranges. See [the metrics example](src/capsules/04-liquid-glass-metrics/meta.ts).

The gallery, CLI JSON, prompt, agent manuals and source viewer all use these two files. Keep generated files synchronized by running the build. Any new engine or control type requires a separate change to the shared contract.

## Runtime checklist

- Implement optional `lang`, `theme`, `runState`, `timeScale`, `maxDpr` and `onTelemetry`. Apply input changes without losing simulation time. Support 0.2×, 0.5×, 1× and 2×. Use a stable integration step or substeps for stiff dynamics.
- Active mode follows refresh at DPR ≤ 2. Ambient mode draws at about 30 FPS at DPR ≤ 1.25, with autonomous motion. Pause stops integration and recurring animation frames. Report measured FPS and a meaningful scale no more than twice a second. Keep animation state outside React.
- Observe the host, including DPR changes. Release listeners, animation frames, observers, textures, framebuffers, geometry, programs and contexts on unmount. Preserve the last WebGL frame for the scheduler snapshot. Dispose the renderer before explicitly releasing a Three.js context.
- Keep wheel scrolling intact unless modified by Ctrl or ⌘. Handle pointer cancellation, touch input, a narrow host, a tab returning to focus and a lab closing during a drag.
- Light mode needs standard alpha, legible jewel colors and absorption where appropriate. Reserve additive blending for dark mode. Use only procedural content. Document approximations in numerical models and test the invariant that drives the interaction.

## Verify a change

Run `npm ci`, `npm test`, `npm run build`, then `npm run qa` with Chromium installed. Use `npx prettier --check src scripts` for formatting. Compare both themes and both languages, verify cleanup, copy the actual source and confirm that it compiles in isolation.

The v2 browser regression suite records a 23-card baseline. GPU capsules must call onReady after the first rendered frame. Run `npm run build:previews` after the initial build, then rebuild to bundle the light and dark WebP frames used when an entire wall loads at once. When extending that baseline for a release, update the layout and category expectations in the tests and add a focused interaction check. Include the generated registry item and index changes in the release commit. Describe any special GPU capability requirements in the pull request.
