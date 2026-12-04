# Agent instructions

Sora UI is a Bun/Turborepo monorepo. Most component work is in `apps/www`; the registry is under `apps/www/registry`, and its contributor guide is [`apps/www/registry/README.md`](apps/www/registry/README.md). See [`CONTRIBUTING.md`](CONTRIBUTING.md) for setup and contribution workflows.

## Find code

- Use direct search and file reads for known symbols, localized fixes, and copy changes.
- Use Graphify (`graphify query`, `graphify path`, `graphify explain`) for unfamiliar architecture or cross-file dependency questions. Verify findings against source; the graph is only a navigation aid. If `graphify-out/` is missing or stale, use code search instead.
- Run `graphify update .` after meaningful structural source changes, not after copy or cosmetic edits.

## Commands

Use Bun (`bun@1.3.5`). Run from the repo root unless noted:

```sh
bun install
bun run dev:www       # docs site
bun run build
bun run check-types
bun run lint
bun run format:write  # only when formatting source changes
bun run doctor <name> # targeted registry health check
```

For registry or demoProps changes, run `bun run registry:build`; it formats its generated files. Do not run a second formatter just for those generated files. Useful focused checks are `bun run test:www-cli`, `bun run test:www-cli:slow`, and, from `apps/www`, `bun run test:registry`. There is no single repository-wide test suite. Avoid `doctor --all` during feature work.

On Windows, avoid bare `npx tsc`: it may resolve to an unrelated decoy package. Use `node_modules/.bin/tsc.exe --noEmit -p apps/www` for the www app.

For visual or interaction changes, browser verification is optional. Run `bunx agent-browser skills get core` for current usage; install the browser once with `bunx agent-browser install` if needed.

## Registry conventions

These rules apply to animated components in `apps/www/registry`:

- Use `"use client";` where needed and import `cn` from `@workspace/ui/lib/utils`.
- Respect reduced motion with `useReducedMotion()` for Motion primitives and UI components. Blocks showcases are exempt.
- Document props with JSDoc (including `@default` where relevant); expose a root `ref` prop where practical; support class overrides with `cn(...)`.
- Attribute external inspiration in `registry-item.json` and the component doc.
- For multi-file registry items, keep source files beside `index.tsx`, list it first, and avoid imports from helper modules back into `index.tsx`. See the registry guide for target paths, file groups, and full build behavior.

## Workflow

- Never commit or push unless the user explicitly asks.
- Follow the existing Ultracite formatting and lint rules. Prefer focused checks relevant to the changed files.
- Preserve accessibility, input validation, and meaningful error handling when changing behavior.
- Read the relevant Next.js guide under `apps/www/node_modules/next/dist/docs/` before changing Next.js code; this version may differ from prior conventions. The generated guidance in [`apps/www/AGENTS.md`](apps/www/AGENTS.md) also applies there.
