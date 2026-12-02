# Contributing to Sora UI

Thank you for contributing to **Sora UI** — an open-source, Motion-first React component distribution in the shadcn/ui registry style.

- **Source repo:** [github.com/SoraLabsOSS/ui](https://github.com/SoraLabsOSS/ui)
- **Bugs, questions, ideas:** [github.com/SoraLabsOSS/ui/issues](https://github.com/SoraLabsOSS/ui/issues)
- **Site:** [ui.soralabs.studio](https://ui.soralabs.studio)

> ### 💡 First time contributing?
>
> **Don't let the monorepo or strict tooling intimidate you!**
>
> - You **do not** need to make your code 100% perfect on the first try.
> - If you have a cool animation or UI component idea, just get the core logic working and open a **Draft PR**.
> - We will gladly jump in to help you polish TypeScript types, docs formatting, reduced-motion fallbacks, and registry wiring.
> - Questions are always welcome in our [GitHub Discussions](https://github.com/SoraLabsOSS/ui/discussions)!

## Supported by

Sora UI is supported by the open-source ecosystem. Special thanks to:

<a aria-label="Sponsored by Neon" href="https://neon.tech" target="_blank" rel="noopener noreferrer">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://cdn.soralabs.studio/logos/partners/neon-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="https://cdn.soralabs.studio/logos/partners/neon-light.svg" />
    <img src="https://cdn.soralabs.studio/logos/partners/neon-light.svg" alt="Neon" height="24" />
  </picture>
</a>

The docs site and its Postgres database run on [Neon](https://neon.tech) — serverless Postgres with branching and scale-to-zero. See the [self-hosting section](https://ui.soralabs.studio/docs/architecture#self-hosting-the-docs-site) if you want to self-host the docs site with the same stack.

## Introduction

This is a **Turborepo** monorepo. We use **[Bun](https://bun.sh)** (`bun@1.3.5`, pinned in `packageManager`) for installs and scripts, and **Ultracite** (Oxlint/Oxfmt) for lint/format.

Almost all component work happens in **`apps/www`** (Next.js docs site + registry).

## Sora UI Taxonomy

Sora UI is organized into three distinct product tiers:

```text
Sora UI
├── Motion
│   └── Animation building blocks (unstyled Motion/GSAP primitives at /motion)
├── Icons
│   └── Animated Lucide icons at /icons
├── Blocks
│   └── Ready-to-use animated layout showcases & full example pages at /blocks
└── UI
    └── Base UI + Radix UI foundation infused with Sora Motion & Tailwind CSS at /ui
```

| Tier | Registry Path | Docs Route | Purpose |
| --- | --- | --- | --- |
| **Motion** | `registry/primitives/{category}/{name}/` | `/motion/<name>` | Unstyled animation primitives and micro-interactions (e.g. `tilt-card`, `text-effect`, `highlight`, `auto-height`). |
| **Icons** | `registry/icons/{name}/` | `/icons` | Smooth animated Lucide icons powered by Motion and Tailwind CSS. |
| **Blocks** | `registry/blocks/{name}/` | `/blocks/<slug>` (alias `/components/<slug>`) | Pre-styled animated components, cards, and full layout showcases (e.g. `sticky-scroll-cards`, `cursor-trail-reveal`). |
| **UI** | `registry/ui/base/{name}/`, `registry/ui/radix/{name}/` | `/ui/<name>` | Accessible form & application controls combining Base UI / Radix UI with Motion spring physics and full Tailwind CSS class overrides (e.g. `base-button`, `radix-dialog`, `base-accordion`, `base-checkbox`). |

## Repository structure

```text
apps/
  www/          Docs site + component registry (primary work surface)
  xmcp/         MCP server (built with xmcp) — exposes docs/registry to AI assistants
packages/
  ui/                 @workspace/ui — shared utilities, globals.css, base hooks
  auth-ui/            @workspace/auth-ui — Better Auth UI
  db/                 @workspace/db — Drizzle schema/client
  typescript-config/  Shared tsconfig bases
  www-cli/            @workspace/www-cli — internal scaffolding CLI for contributors (`bun run create`)
```

### Registry (`apps/www/registry`)

```text
registry/
  ui/
    base/{name}/                  Base UI + Motion components (UI tier)
    radix/{name}/                 Radix UI + Motion components (UI tier)
  primitives/
    {animate|buttons|disclosure|effects|texts}/{name}/  Motion primitives tier
  blocks/{name}/                 Ready-to-use layout showcases (Blocks tier)
  icons/{name}/                   Animated Lucide icons (@soralabs/icons-*)
  demo/
    ui/{base|radix}/{name}/       Manual demos for UI tier
    primitives/{category}/{name}/ Manual demos for Motion tier
    blocks/{name}/               Showcase preview demos for Blocks tier
    icons/{name}/                 Interactive preview demos for Icons tier
  hooks/, lib/
```

### Content trees (`apps/www/content`)

Distinct trees — do not conflate them:

| Tree | Route | Purpose |
| --- | --- | --- |
| `content/docs/` | `/docs` | Guides and general documentation |
| `content/motion/` | `/motion` | Motion primitives and unstyled animation building blocks |
| `content/icons/` | `/icons` | Animated icons guide and blocks |
| `content/ui/` | `/ui` | Base UI / Radix UI + Motion app components (`content/ui/{base\|radix}/<name>.mdx`) |
| `content/blocks/` | `/blocks` | Ready-to-use blocks showcase pages (aliased from `/components`) |
| `content/blog/` | `/blog` | Blog posts |

## Getting started

### 1. Fork and clone

Fork [SoraLabsOSS/ui](https://github.com/SoraLabsOSS/ui/fork), then:

```bash
git clone https://github.com/<YOUR_USERNAME>/ui.git
cd ui
git checkout -b my-branch
```

### 2. Install and run

From the repo root:

```bash
bun install
bun run dev:www    # docs site only → http://localhost:3000
# or
bun dev            # all apps (turbo)
```

**Environment variables are optional for local UI work.** You can browse docs, blog, and the blocks without a `.env` file. Copy `apps/www/.env.example` → `apps/www/.env` only when you need optional features (auth, bookmarks, Redis, Sentry, or Ask AI which requires `AI_SEARCH_CHAT_URL`).

### 3. Verify before opening a PR

```bash
# Verify your specific component (recommended for contributors):
bun run doctor <name>                   # e.g. bun run doctor text-effect or bun run doctor base/button

# Standard checks:
bun run check-types
bun run lint
cd apps/www && bun run registry:build   # after any registry/ or demoProps change
cd apps/www && bun run lint:links       # internal doc links under content/
```

> **Tip for contributors:** Run `bun run doctor <name>` on your component before opening a PR. It checks that your `registry-item.json`, `meta.demoProps` keys, exported component names, MDX docs, and `meta.json` sidebar entries match and are ready for build. Contributors do **not** need to run `bun run doctor --all` (full registry scan is intended for maintainers and CI).

There is no test runner — rely on `doctor <name>`, `check-types`, `lint`, and `registry:build`.

**Optional browser check:** For animation/shader/transition changes, [agent-browser](https://agent-browser.dev/) drives the running site from the shell — no E2E test files needed:

```bash
bunx agent-browser install                          # once, downloads Chrome
bunx agent-browser open http://localhost:3000/motion/<name>
bunx agent-browser snapshot -i                     # interactive elements with @e1/@e2 refs
bunx agent-browser console                         # JS errors / WebGL warnings
bunx agent-browser click @e1                       # re-snapshot after navigation
```

Useful for motion: `bunx agent-browser screenshot --if-changed`, `bunx agent-browser record start out.webm --fps 60` (needs ffmpeg), `bunx agent-browser vitals`. Optional and non-blocking — contributors are not expected to add Playwright or write E2E tests.

**Git hooks (lefthook):** pre-commit runs Ultracite fix on staged files and `lint:links` on `apps/www/content/**`; pre-push runs `bun run check-types`.

**Windows:** do not use bare `npx tsc` in this repo (an unrelated decoy package). Use `node_modules/.bin/tsc.exe` instead.

## Fast track for new contributors (Recommended)

Instead of creating 4–5 files by hand, you can use our built-in interactive contributor CLI (`packages/www-cli`):

```bash
# 1. Interactive wizard (walks you through tier, category/framework, and component name)
bun run create

# 2. Or scaffold directly via command:
bun run create:ui <name> --framework=base        # Base UI component
bun run create:ui <name> --framework=radix       # Radix UI component
bun run create:primitive <name> --category=texts # Motion primitive (texts|buttons|disclosure|effects|animate)
```

The CLI automatically scaffolds the component implementation, `registry-item.json`, demo showcase, MDX documentation page, and registers the entry in `meta.json`.

After scaffolding, start the dev server (`bun run dev:www`), implement your component in `registry/...`, and preview it live on `http://localhost:3000`.

## Adding or changing a component (Manual reference)

### Flow 1: Adding a UI component (`/ui` — Base UI / Radix UI + Motion)

**Shortcut (scaffold):** from the repo root, run `bun run create` (interactive wizard) or `bun run create:ui <name> --framework=<base|radix> --yes` to generate the registry folder, manual demo, MDX page, and `meta.json` entry. Use `--dry-run` to preview paths without writing, `--no-input` in CI (same requirements as `--yes`), and `--skip-demo` to omit the demo folder. Verify with `bun run test:www-cli` (or `bun run test:www-cli:slow` for a full `registry:build` integration check). See `packages/www-cli`.

1. Write/edit **`registry/ui/base/<name>/index.tsx`** (or `registry/ui/radix/<name>/index.tsx`) and **`registry-item.json`**.
2. Add manual demo under **`registry/demo/ui/base/<name>/index.tsx`** (or `radix`) to demonstrate diverse usage patterns (forms, descriptions, cards, custom class overrides).
3. Create/edit **`content/ui/<framework>/<name>.mdx`** with `<ComponentPreview name="demo-<name>" />` (or `demo-radix-<name>` for Radix), `<ComponentInstallation name="<framework>-<name>" />`, `<TypeTable>`, and `<ComponentCredits />`.
4. Register `"<framework>/<name>"` in **`content/ui/meta.json`** under the appropriate section.
5. Run **`bun run registry:build`**.
6. Run **`bun run doctor <framework>/<name>`** (e.g. `bun run doctor base/<name>`) to verify your component's integrity.

For Phase 3 agent-native support, also add the following frontmatter to the component MDX page:

```yaml
intent: Describe the user's task this component supports.
role: action | input | disclosure | overlay | menu
a11yConstraints:
  - State the keyboard, focus, labeling, or semantic requirements.
motionEngine: Describe the Motion transition and reduced-motion behavior.
compositionRules:
  - State how this component should be composed with other registry items.
compositionRecipes:
  - name: short-recipe-name
    description: Describe the valid composition.
    components:
      - base/component-name
    constraints:
      - State the composition constraint.
```

Keep the same semantics in `registry-item.json` under `meta.agentMetadata` so published registry consumers and MCP tools can access them without parsing MDX or JSX. Run `bun run doctor <framework>/<name>` to validate the metadata contract.

### Flow 2: Adding a Motion Primitive (`/motion` — Animation building blocks)

**Shortcut (scaffold):** from the repo root, run `bun run create` (interactive wizard) or `bun run create:primitive <name> --category=<texts|buttons|disclosure|effects|animate> --yes` to generate the registry folder, MDX page, and `meta.json` entry, then run `registry:build`. Use `--dry-run` to preview paths without writing, or `--no-input` in CI (same requirements as `--yes`). Verify with `bun run test:www-cli`. See `packages/www-cli`.

1. Edit **`registry/primitives/<category>/<name>/index.tsx`** and **`registry-item.json`**.
2. Set **`meta.demoProps`** on `registry-item.json` for Tweakpane controls and auto Code tab snippet (or add manual demo in `registry/demo/primitives/...` for multi-component layouts).
3. Edit **`content/motion/<name>.mdx`** with `<ComponentPreview />`, `<ComponentInstallation />`, `<TypeTable>`, and `<ComponentCredits />`.
4. Add `"<name>"` to **`content/motion/meta.json`** under the right `---Section---`.
5. Run **`bun run registry:build`**.
6. Run **`bun run doctor <name>`** (e.g. `bun run doctor text-effect`) to verify exports, demoProps, and docs.

### Flow 3: Adding a Blocks Page (`/blocks` — Ready-to-use layout showcases)

1. **Source & Demo:** Create implementation under **`registry/blocks/<name>/index.tsx`** and **`registry-item.json`** (with target `"components/sora-ui/blocks/<name>.tsx"`), and preview showcase in **`registry/demo/blocks/<name>/index.tsx`**.
2. **MDX showcase:** Add **`content/blocks/<slug>.mdx`** with `<ComponentPreview name="<name>" />`, `<ComponentInstallation name="<name>" />`, and list `<slug>` in **`content/blocks/meta.json`**.
3. **Build & verify:** Run **`bun run registry:build`**, then **`bun run doctor <name>`** to verify showcase health.
4. **Reduced motion policy**: Blocks showcases do not require `prefers-reduced-motion` fallbacks. They are intended as artistic full-motion showpieces, and omitting reduced-motion branching keeps showcase code clean and reduces PR review complexity.

### Component conventions

- `"use client";` and import `cn` from **`@workspace/ui/lib/utils`** (not `@/lib/utils`) inside `registry/` files.
- Respect **`prefers-reduced-motion`** via `useReducedMotion()` from `motion/react` — render static fallback or skip animation while preserving state updates (applies strictly to Motion primitives and UI foundation components; Blocks showcases in `/blocks` are exempt to minimize review complexity).
- JSDoc every prop (`/** ... */`, `@default` where relevant) for docs `TypeTable` entries.
- Expose a **`ref`** on the root element where practical (React 19 style: `ref` as a normal prop).
- Full Tailwind CSS class override support via `cn(...)` so consumers can customize borders, sizes, and colors just like shadcn/ui.
- External inspiration: set **`meta.inspiration`** on `registry-item.json` and add **`## Credits`** with `<ComponentCredits name="..." />` in the doc.
- **Multi-file components**: For complex components split across files, keep source files flat in `registry/.../<name>/`. Set `files[0]` to `index.tsx` (target: `components/sora-ui/.../<name>.tsx`), and helper submodules targeting subfolders (`components/sora-ui/.../<name>/<submodule>.ts`). Put shared types/constants in `defs.ts` or `core.ts` without importing back from `index.tsx`. `bun run registry:build` will automatically rewrite relative imports for the published registry. For 4+ files, optionally specify `meta.fileGroups` in `registry-item.json` (auto-fallback: 1–3 files flat, 4+ files grouped into "Main component" and "Internal implementation").

## Registry item (`registry-item.json`)

Required for every registry entry. Example:

```json
{
  "$schema": "https://ui.shadcn.com/schema/registry-item.json",
  "name": "checkbox",
  "type": "registry:ui",
  "title": "Checkbox",
  "description": "An accessible, stylable checkbox built on Base UI with a Motion-friendly animated indicator.",
  "dependencies": ["@base-ui/react", "motion"],
  "registryDependencies": ["utils"],
  "files": [
    {
      "path": "registry/ui/base/checkbox/index.tsx",
      "type": "registry:ui",
      "target": "components/sora-ui/base/checkbox.tsx"
    }
  ],
  "meta": {
    "agentMetadata": {
      "intent": "Toggle an independent boolean setting.",
      "role": "input",
      "a11yConstraints": [
        "Preserve the checkbox role, label association, and keyboard toggling."
      ],
      "motionEngine": "Motion indicator transition with reduced-motion bypass.",
      "compositionRules": [
        "Pair with a visible label and keep form submission explicit."
      ],
      "compositionRecipes": ["Compose with a form submit action."]
    },
    "demoProps": {
      "Checkbox": {
        "label": { "value": "Enable notifications" },
        "defaultChecked": { "value": true }
      }
    },
    "inspiration": {
      "type": "reimplemented",
      "label": "Base UI: Checkbox (Motion Examples)",
      "url": "https://examples.motion.dev/react/base-checkbox",
      "stack": "Base UI and Motion"
    }
  }
}
```

Schema reference: [ui.shadcn.com/docs/registry/registry-item-json](https://ui.shadcn.com/docs/registry/registry-item-json).

## Pull requests

- Target **`main`** on [SoraLabsOSS/ui](https://github.com/SoraLabsOSS/ui).
- **Draft PRs are encouraged early:** If you're building a new component or animation, don't wait until everything is 100% finished. Open a Draft PR so maintainers can collaborate with you early on architecture, edge cases, and docs!
- Keep PRs focused; run lint, typecheck, and `registry:build` when touching registry or content.
- For bugs, issues, and feature requests, please use the **[GitHub Issues tracker](https://github.com/SoraLabsOSS/ui/issues)** in this repository.

## Need help?

- **Usage / bugs / ideas:** [GitHub Issues](https://github.com/SoraLabsOSS/ui/issues)
- **Registry mechanics:** [apps/www/registry/README.md](apps/www/registry/README.md)
- **Agent-oriented repo map:** [AGENTS.md](AGENTS.md)

Thank you for helping improve Sora UI.
