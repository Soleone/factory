# Factory

Factory works coding jobs with headless agents overnight, from workwork candidates, your own prompts and large goals split into graphs of jobs. It is published to npm as `@soleone/factory`; the page is one interface over the same state as the CLI.

## Where things are

- [spec/](spec/README.md) says what the app does, as rule tables. Read it before changing behavior.
- docs/ holds anything else worth keeping: decisions, evidence, research. Create it when needed.
- `.kit.json` records which kit template and revision this project was made from. Run `kit upgrade` to see what changed in the kit since.

## Spec

[spec/README.md](spec/README.md) holds the principles every rule follows; read them first. Behavior is written as rules in tables with a stable slug, `area.behavior`. Tests start their title with the slug (`test("queue.picks-first: ...")`), so `rg queue.picks-first` finds the rule, the test and usually the code. When behavior changes, change its rule and the test that cites it together. The spec describes the target app; it doesn't authorize building all of it at once. Evidence, status and counts never go in the spec. A new behavior's rule goes in with its first test.

## Principles

- **Build the smallest real slice.** Straightforward modules and concrete code first. Add abstractions, caches or performance machinery when real use and measurement justify them.
- **Make clean cuts.** One current model, not versioned code paths. Never add version-named files, identifiers, flags or env vars (`v2`, `new`, `legacy`); name things by responsibility.
- **Keep the UI calm.** Minimal and sleek is the baseline, not a later polish step. Show the main thing, disclose details on demand.

## UI

- shadcn on Base UI (`base-nova`). App code uses the components in `src/components/ui`; direct `@base-ui/react` imports are lint errors.
- Enabled native buttons and `[role="button"]` controls use the pointer cursor, set in global CSS rather than by editing vendored components.
- `src/components/ui` and `src/components/soleone` are vendored and match the reviewed upstream baseline, with only the exact exceptions documented in [docs/vendor.md](docs/vendor.md). Don't edit them in app jobs.
- Style through tokens and component props, never raw colors, arbitrary values or className overrides on primitives. The lint rules in `vite.config.ts` enforce this.
- Need a look the stock variants don't have? Wrap the primitive in `src/components/variants/` (e.g. `ToolbarButton` around `Button`) and use the wrapper. A plain class map plus `cn()` covers one state or one small set of kinds; reach for `cva` when a wrapper has several variant axes or compound variants, or exports its classes for use without the component. That folder is the only place allowed to restyle primitives or import `class-variance-authority`.
- The page always keeps the scrollbar's room (`scrollbar-gutter: stable` on `html`, in global CSS), so switching between a view that scrolls and one that doesn't never shifts the header or content sideways.
- Dialogs keep their top, left and right edges still. Switching tabs or revealing a field inside a dialog moves only its bottom edge, and a scrollbar appearing never squeezes the content sideways. Use `AnchoredDialogContent` from `src/components/variants/dialog.tsx` (pinned near the top, scrollbar room always kept); lint rejects the centered `DialogContent`. In a tabbed dialog, scroll only the active panel so the title and tabs stay in view.
- Themes come from `@soleone/theme`. `src/theme/config.ts` holds this app's default theme and storage key. Components use tokens only, so every theme works without knowing about them.
- Shared components belong in the registry (Soleone/shadcn-components), not copied between apps.
- Do not let UI interactions cause unexpected vertical layout shifts. In particular, selecting, changing, or clearing a selection must not move surrounding headings, rows, or controls. Keep the layout space for selection counts and actions stable even when those actions become available or unavailable, and check narrow viewports where controls can wrap.

## Before you finish

Run `pnpm check` and `pnpm test` and fix every error. `pnpm check` runs `vp check` and Factory's pinned replacement for `kit check` (vendored bytes and knip). An unused file, export or dependency is a finding; delete it rather than ignore it. Do not use the live registry as a job gate. See [docs/vendor.md](docs/vendor.md) for deliberate upstream reviews.
