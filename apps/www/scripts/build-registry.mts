/**
 * Builds public/r/registry.json, __registry__/index.tsx, and public/r/*.json.
 *
 * Docs component flow (preview + auto Code tab): see registry/README.md
 */
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { createHighlighter } from "shiki";

import { generateUsageExampleFromTarget } from "../lib/docs/generate-usage-example-code.js";
import {
  assertRegistryBlocks,
  assertRegistryItem,
} from "./validate-registry-schema.js";

const require = createRequire(import.meta.url);

const CONTENT_MDX_PATHS = [
  path.join(process.cwd(), "content", "docs"),
  path.join(process.cwd(), "content", "blocks"),
  path.join(process.cwd(), "content", "ui"),
  path.join(process.cwd(), "content", "motion"),
  path.join(process.cwd(), "content", "icons"),
];

const UI_FRAMEWORK_PREFIX = /^(base|radix)-/;
const PRIMITIVE_MATCH_RE = /^registry\/primitives\/([^/]+)\/([^/]+)\//;
const BLOCKS_MATCH_RE = /^registry\/blocks\/([^/]+)\//;
const DEMO_BLOCKS_MATCH_RE = /^registry\/demo\/blocks\/([^/]+)\//;
const UI_MATCH_RE = /^registry\/ui\/(base|radix)\/([^/]+)\//;
const DEMO_UI_MATCH_RE = /^registry\/demo\/ui\/(base|radix)\/([^/]+)\//;
const DEMO_PRIMITIVE_MATCH_RE =
  /^registry\/demo\/primitives\/([^/]+)\/([^/]+)\//;

/**
 * Recursively collect all component/demo names referenced in .mdx files
 * via <ComponentPreview name="..."> and <ComponentInstallation name="..."> tags.
 * Returns a Set of allowed registry item names.
 */
async function collectDocumentedNames(): Promise<Set<string>> {
  const allowedNames = new Set<string>();

  async function walk(dir: string) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.name.endsWith(".mdx")) {
        const content = await fs.readFile(fullPath, "utf-8");
        // Match both <ComponentPreview name="..."> and <ComponentInstallation name="...">
        const matches = content.matchAll(
          /<Component(?:Preview|Installation)\s+name=["']([^"']+)["']/g
        );
        for (const match of matches) {
          const name = match[1];
          if (name) {
            allowedNames.add(name);
          }
        }
      }
    }
  }

  for (const contentPath of CONTENT_MDX_PATHS) {
    await walk(contentPath);
  }

  const baseNames = new Set(allowedNames);
  for (const name of baseNames) {
    allowedNames.add(`demo-${name}`);
    allowedNames.add(`radix-${name}`);
    allowedNames.add(`demo-radix-${name}`);
    allowedNames.add(`base-${name}`);
    allowedNames.add(`demo-base-${name}`);
  }

  return allowedNames;
}

interface RegistryItemFile {
  path: string;
  target?: string;
  type?: string;
}

interface RegistryItem {
  dependencies?: string[];
  description?: string;
  devDependencies?: string[];
  files?: RegistryItemFile[];
  meta?: {
    demoProps?: Record<string, Record<string, unknown>>;
    keywords?: string[];
    releaseDate?: string;
    inspiration?: {
      type: "inspired" | "reimplemented";
      label: string;
      stack?: string;
      url?: string;
    };
  };
  name: string;
  registryDependencies?: string[];
  type: string;
}

const TS_EXTENSION_RE = /\.tsx?$/;
let registryModuleTargets = new Map<string, string>();

function createRegistryModuleTargets(
  items: RegistryItem[]
): Map<string, string> {
  const targets = new Map<string, string>();
  for (const item of items) {
    for (const file of item.files ?? []) {
      if (
        !file.path.startsWith("registry/") ||
        !file.target?.startsWith("components/sora-ui/")
      ) {
        continue;
      }

      const sourcePath = file.path
        .slice("registry/".length)
        .replace(TS_EXTENSION_RE, "");
      const targetPath = file.target
        .slice("components/sora-ui/".length)
        .replace(TS_EXTENSION_RE, "");
      targets.set(sourcePath, targetPath);
      if (sourcePath.endsWith("/index")) {
        targets.set(sourcePath.slice(0, -"/index".length), targetPath);
      }
    }
  }
  return targets;
}

function inferSyntheticDemoTarget(item: RegistryItem): string {
  const target = item.files?.[0]?.target;
  if (target?.startsWith("components/sora-ui/")) {
    const rest = target.slice("components/sora-ui/".length);
    return `components/sora-ui/demo/${rest}`;
  }
  return `components/sora-ui/demo/${item.name}.tsx`;
}

function inferSyntheticDemoPath(item: RegistryItem): string {
  const sourcePath = item.files?.[0]?.path ?? "";
  if (sourcePath.includes("/ui/")) {
    return sourcePath.replace("/ui/", "/demo/ui/");
  }
  if (sourcePath.includes("/primitives/")) {
    return sourcePath.replace("/primitives/", "/demo/primitives/");
  }
  if (sourcePath.includes("/blocks/")) {
    return sourcePath.replace("/blocks/", "/demo/blocks/");
  }
  if (sourcePath.includes("/icons/")) {
    return sourcePath.replace("/icons/", "/demo/icons/");
  }
  if (sourcePath.includes("/components/")) {
    return sourcePath.replace("/components/", "/demo/components/");
  }
  return `registry/demo/${item.name}/index.tsx`;
}

function getScaffoldHint(item: RegistryItem): string | null {
  if (item.name.startsWith("primitives-") || item.name.startsWith("icons-")) {
    return null;
  }

  const sourcePath = item.files?.[0]?.path ?? "";

  const primitiveMatch = sourcePath.match(PRIMITIVE_MATCH_RE);
  if (primitiveMatch) {
    const [, category, name] = primitiveMatch;
    return `bun run create:primitive ${name} --category=${category} --yes`;
  }

  const blocksMatch = sourcePath.match(BLOCKS_MATCH_RE);
  if (blocksMatch) {
    const [, name] = blocksMatch;
    return `bun run create:blocks ${name} --yes`;
  }

  const demoBlocksMatch = sourcePath.match(DEMO_BLOCKS_MATCH_RE);
  if (demoBlocksMatch) {
    const [, name] = demoBlocksMatch;
    return `bun run create:blocks ${name} --yes`;
  }

  const uiMatch = sourcePath.match(UI_MATCH_RE);
  if (uiMatch) {
    const [, framework, name] = uiMatch;
    return `bun run create:ui ${name} --framework=${framework} --yes`;
  }

  const demoUiMatch = sourcePath.match(DEMO_UI_MATCH_RE);
  if (demoUiMatch) {
    const [, framework, name] = demoUiMatch;
    return `bun run create:ui ${name} --framework=${framework} --yes`;
  }

  const demoPrimitiveMatch = sourcePath.match(DEMO_PRIMITIVE_MATCH_RE);
  if (demoPrimitiveMatch) {
    const [, category, name] = demoPrimitiveMatch;
    return `bun run create:primitive ${name} --category=${category} --yes`;
  }

  if (item.name.startsWith("base-")) {
    return `bun run create:ui ${item.name.slice("base-".length)} --framework=base --yes`;
  }

  if (item.name.startsWith("radix-")) {
    return `bun run create:ui ${item.name.slice("radix-".length)} --framework=radix --yes`;
  }

  if (item.name.startsWith("demo-radix-")) {
    const name = item.name.slice("demo-radix-".length);
    return `bun run create:ui ${name} --framework=radix --yes`;
  }

  if (item.name.startsWith("demo-")) {
    const name = item.name.slice("demo-".length);
    return `bun run create:primitive ${name} --category=effects --yes`;
  }

  return `bun run create:primitive ${item.name} --category=effects --yes`;
}

function logUndocumentedRegistrySkip(item: RegistryItem): void {
  console.log(`⏭️  Skipping undocumented registry item: ${item.name}`);

  const hint = getScaffoldHint(item);
  if (hint) {
    console.log(`   → Scaffold docs + meta.json: ${hint}`);
    return;
  }

  console.log(
    "   → Add an MDX page with ComponentPreview / ComponentInstallation for this item."
  );
}

const REGISTRY_JSON_PATH = path.join(
  process.cwd(),
  "public",
  "r",
  "registry.json"
);

/** www-only blocks previews — not included in shadcn install bundles. */
const BLOCKS_PREVIEW_IMPORT_OVERRIDES: Record<string, string> = {
  "scroll-gallery": "@/components/blocks/scroll-gallery-blocks-preview",
  "demo-scroll-gallery": "@/components/blocks/scroll-gallery-blocks-preview",
};

function resolveBlocksPreviewPath(
  itemName: string,
  defaultPath: string
): string {
  return BLOCKS_PREVIEW_IMPORT_OVERRIDES[itemName] ?? defaultPath;
}

function rewriteRegistryModulePath(content: string): string {
  const rest = content.slice("@/registry/".length);
  const target = registryModuleTargets.get(rest.replace(TS_EXTENSION_RE, ""));
  if (target) {
    return `@/components/sora-ui/${target}`;
  }

  if (rest.startsWith("lib/") || rest.startsWith("hooks/")) {
    return `@/${rest}`;
  }

  const demoPrefixes = [
    "demo/ui/",
    "demo/primitives/",
    "demo/components/",
    "demo/blocks/",
    "demo/icons/",
  ];
  for (const prefix of demoPrefixes) {
    if (rest.startsWith(prefix)) {
      return `@/components/sora-ui/demo/${rest.slice(prefix.length)}`;
    }
  }

  const standardPrefixes = ["ui/", "components/", "blocks/", "icons/"];
  for (const prefix of standardPrefixes) {
    if (rest.startsWith(prefix)) {
      return `@/components/sora-ui/${rest.slice(prefix.length)}`;
    }
  }

  return `@/components/sora-ui/${rest}`;
}

/**
 * Replace registry paths with component paths.
 * @param inputStr - The input string to process.
 * @returns The processed string with registry paths replaced.
 */
function replaceRegistryPaths(inputStr: string): string {
  return inputStr.replaceAll(/(['"])([\s\S]*?)\1/g, (match, quote, content) => {
    if (content.startsWith("@/registry/")) {
      return `${quote}${rewriteRegistryModulePath(content)}${quote}`;
    }
    if (content.startsWith("@workspace/ui/")) {
      const rest = content.slice("@workspace/ui/".length);
      return `${quote}@/${rest}${quote}`;
    }
    return match;
  });
}

const RELATIVE_SPECIFIER_RE = /(["'])(\.{1,2}\/[^"'\n]+)\1/g;
const INDEX_FILE_SUFFIX = "/index.tsx";

/**
 * Re-point relative imports at the published layout, which may differ from the
 * source layout (e.g. `index.tsx` installs one level above its modules).
 */
function rewriteRelativeImportTargets<
  T extends { path: string; target?: string; content?: string },
>(files: T[]): T[] {
  const targetsByImportKey = new Map<string, string>();

  for (const file of files) {
    if (!file.target) {
      continue;
    }
    const sourcePath = file.path.replaceAll("\\", "/");
    targetsByImportKey.set(sourcePath, file.target);
    targetsByImportKey.set(
      sourcePath.replace(TS_EXTENSION_RE, ""),
      file.target
    );
    if (sourcePath.endsWith(INDEX_FILE_SUFFIX)) {
      targetsByImportKey.set(
        sourcePath.slice(0, -INDEX_FILE_SUFFIX.length),
        file.target
      );
    }
  }

  return files.map((file) => {
    if (!(file.target && file.content)) {
      return file;
    }
    const targetDir = path.posix.dirname(file.target);
    const sourceDir = path.posix.dirname(file.path.replaceAll("\\", "/"));
    const content = file.content.replaceAll(
      RELATIVE_SPECIFIER_RE,
      (match, quote: string, specifier: string) => {
        const dependencyTarget = targetsByImportKey.get(
          path.posix.join(sourceDir, specifier).replace(TS_EXTENSION_RE, "")
        );
        if (!dependencyTarget) {
          return match;
        }
        const relative = path.posix
          .relative(targetDir, dependencyTarget)
          .replace(TS_EXTENSION_RE, "");
        const specifierPath = relative.startsWith(".")
          ? relative
          : `./${relative}`;
        return `${quote}${specifierPath}${quote}`;
      }
    );
    return { ...file, content };
  });
}

const SHADCN_BUILTIN_REGISTRY_DEPS = new Set(["utils"]);

function normalizeRegistryDependencyName(dependency: string): string {
  if (dependency.startsWith("@soralabs/")) {
    return dependency.slice("@soralabs/".length);
  }

  return dependency;
}

const BASE_PREFIX_RE = /^base-/;
const RADIX_PREFIX_RE = /^radix-/;

/** Scope Sora registry deps so the CLI resolves them from @soralabs, not ui.shadcn.com. */
function scopeRegistryDependency(
  dependency: string,
  soraRegistryNames: Set<string>,
  sourceItem?: RegistryItem
): string {
  if (dependency.startsWith("@soralabs/")) {
    return dependency;
  }
  if (SHADCN_BUILTIN_REGISTRY_DEPS.has(dependency)) {
    return dependency;
  }
  const normalized = normalizeRegistryDependencyName(dependency);

  // If source item is Radix, prefer Radix dependency if available
  const isSourceRadix =
    sourceItem?.name?.startsWith("radix-") ||
    sourceItem?.files?.some((f) => f.path?.includes("/ui/radix/"));

  if (isSourceRadix) {
    const cleanDep = normalized.replace(RADIX_PREFIX_RE, "");
    const radixVariant = `radix-${cleanDep}`;
    if (soraRegistryNames.has(radixVariant)) {
      return `@soralabs/${radixVariant}`;
    }
  }

  // If source item is Base UI, prefer Base dependency if available
  const isSourceBase =
    sourceItem?.name?.startsWith("base-") ||
    sourceItem?.files?.some((f) => f.path?.includes("/ui/base/"));

  if (isSourceBase) {
    const cleanDep = normalized.replace(BASE_PREFIX_RE, "");
    const baseVariant = `base-${cleanDep}`;
    if (soraRegistryNames.has(baseVariant)) {
      return `@soralabs/${baseVariant}`;
    }
    if (soraRegistryNames.has(cleanDep)) {
      return `@soralabs/${cleanDep}`;
    }
  }

  if (soraRegistryNames.has(normalized)) {
    return `@soralabs/${normalized}`;
  }
  return dependency;
}

function scopeRegistryDependencies(
  item: RegistryItem,
  soraRegistryNames: Set<string>
): RegistryItem {
  if (!item.registryDependencies?.length) {
    return item;
  }

  return {
    ...item,
    registryDependencies: item.registryDependencies.map((dependency) =>
      scopeRegistryDependency(dependency, soraRegistryNames, item)
    ),
  };
}

function collectTransitiveRegistryDependencyNames(
  items: RegistryItem[],
  seedNames: Set<string>
): Set<string> {
  const itemByName = new Map(items.map((item) => [item.name, item]));
  const resolvedNames = new Set(seedNames);
  let changed = true;

  while (changed) {
    changed = false;

    for (const name of resolvedNames) {
      const item = itemByName.get(name);
      if (!item?.registryDependencies?.length) {
        continue;
      }

      for (const dependency of item.registryDependencies) {
        const normalizedName = normalizeRegistryDependencyName(dependency);
        if (!resolvedNames.has(normalizedName)) {
          resolvedNames.add(normalizedName);
          changed = true;
        }
      }
    }
  }

  return resolvedNames;
}

/**
 * Function to build the merged registry.json file.
 * It searches for all registry-item.json files in the registry directory,
 * removes the $schema property, and merges them into the base registry.json items array.
 */
async function buildRegistryFile() {
  const registryJsonContent = await fs.readFile(REGISTRY_JSON_PATH, "utf-8");
  const registryData = JSON.parse(registryJsonContent);
  const registryFolderPath = path.join(process.cwd(), "registry");
  const newItems = await getRegistryItemsFromFolder(registryFolderPath);
  registryModuleTargets = createRegistryModuleTargets(newItems);

  // Collect all names referenced in docs
  const documentedNames = await collectDocumentedNames();

  const documentedItems = newItems.filter((item) => {
    if (item.name.startsWith("primitives-") || item.name.startsWith("demo-")) {
      return false;
    }

    return documentedNames.has(item.name);
  });

  // Icons live under registry/icons/* and are surfaced through the /icons
  // gallery rather than MDX docs, so seed them to keep them in the published registry.
  const iconSeedNames = new Set(documentedItems.map((item) => item.name));
  for (const item of newItems) {
    if (item.name.startsWith("icons-")) {
      iconSeedNames.add(item.name);
    }
  }

  const publishedNames = collectTransitiveRegistryDependencyNames(
    newItems,
    iconSeedNames
  );

  const filteredItems = newItems.filter((item) => {
    // Exclude demo items from the public published registry (public/r/*.json).
    // Demos are preview-only and rendered via __registry__/index.tsx on the docs site.
    if (item.name.startsWith("demo-")) {
      return false;
    }

    // Publish internal primitives (primitives-*) only when they're a required
    // transitive dependency of a documented/icon item (present in
    // publishedNames) — e.g. icons-icon → primitives-animate-slot. Otherwise
    // they stay internal and out of the public registry.
    if (!publishedNames.has(item.name)) {
      if (!item.name.startsWith("primitives-")) {
        logUndocumentedRegistrySkip(item);
      }
      return false;
    }

    if (!documentedNames.has(item.name)) {
      console.log(`📦 Including transitive registry dependency: ${item.name}`);
    }

    return true;
  });

  const soraRegistryNames = new Set(
    newItems.map((item: RegistryItem) => item.name)
  );

  registryData.items = [
    {
      name: "index",
      type: "registry:style",
      dependencies: [
        "tw-animate-css",
        "class-variance-authority",
        "lucide-react",
      ],
      registryDependencies: ["utils"],
      cssVars: {},
      files: [],
    },
    ...filteredItems.map((item: RegistryItem) =>
      scopeRegistryDependencies(item, soraRegistryNames)
    ),
  ];

  assertRegistryBlocks(registryData, REGISTRY_JSON_PATH);

  await fs.writeFile(REGISTRY_JSON_PATH, JSON.stringify(registryData, null, 2));
}

/**
 * Recursively search for registry-item.json files in a given directory.
 * @param dir - Directory to search in.
 * @returns An array of registry item objects.
 */
async function getRegistryItemsFromFolder(dir: string) {
  const items: RegistryItem[] = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    const fullPath = path.join(dir, entry.name);
    const registryItemPath = path.join(fullPath, "registry-item.json");

    try {
      await fs.access(registryItemPath);
    } catch {
      items.push(...(await getRegistryItemsFromFolder(fullPath)));
      continue;
    }

    const content = await fs.readFile(registryItemPath, "utf-8");
    let item: unknown;
    try {
      item = JSON.parse(content);
    } catch (error) {
      throw new Error(
        `Invalid JSON in ${registryItemPath}: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error }
      );
    }

    assertRegistryItem(item, registryItemPath);

    const parsed = item as RegistryItem & { $schema?: string };
    parsed.$schema = undefined;
    items.push(parsed);
  }
  return items;
}

/**
 * Function to build the registry index file.
 * This function reads the registry.json items and builds a dynamic index file.
 */
// oxlint-disable-next-line sonarjs/cognitive-complexity -- The generator intentionally runs ordered registry build phases in one pipeline.
async function buildRegistryIndex() {
  const registryJsonContent = await fs.readFile(REGISTRY_JSON_PATH, "utf-8");
  const registryItems = JSON.parse(registryJsonContent);
  const registryFolderPath = path.join(process.cwd(), "registry");
  const allItemsFromFolder =
    await getRegistryItemsFromFolder(registryFolderPath);

  // Collect documented names, then expand to include transitive
  // registryDependencies (e.g. shared hooks) so the docs UI (File Structure,
  // manual install tab) can look them up in `index` too — not just the item
  // that's directly referenced in an .mdx page.
  const documentedNames = await collectDocumentedNames();
  // Seed icons-* so the /icons gallery can read them from the index
  // (they're not referenced in MDX). Transitive deps pull in icons-icon.
  const includedSeedNames = new Set(documentedNames);
  for (const item of allItemsFromFolder) {
    if (item.name.startsWith("icons-")) {
      includedSeedNames.add(item.name);
    }
  }
  const includedNames = collectTransitiveRegistryDependencyNames(
    allItemsFromFolder,
    includedSeedNames
  );

  let index = `/* eslint-disable @typescript-eslint/ban-ts-comment */
/* eslint-disable @typescript-eslint/no-explicit-any */
// @ts-nocheck
// This file is autogenerated by scripts/build-registry.mts
// Do not edit this file directly.
import * as React from "react";

const PASCAL_CASE_RE = /^[A-Z]/;

export const index: Record<string, any> = {`;

  let previewIndex = `/* eslint-disable @typescript-eslint/ban-ts-comment */
/* eslint-disable @typescript-eslint/no-explicit-any */
// @ts-nocheck
// This file is autogenerated by scripts/build-registry.mts
// Do not edit this file directly.
import * as React from "react";

const PASCAL_CASE_RE = /^[A-Z]/;

export const previewComponents: Record<string, any> = {`;

  // Remove duplicates: only keep the last item with a given name
  const uniqueItemsMap = new Map<string, (typeof registryItems.items)[0]>();
  // Public registry.json items (documented, non-primitive)
  for (const item of registryItems.items) {
    if (uniqueItemsMap.has(item.name)) {
      console.warn(
        `Duplicate item name detected: ${item.name}. Overwriting previous entry.`
      );
    }
    uniqueItemsMap.set(item.name, item);
  }
  // Primitives/icons and other registry-only items (for previews + install docs)
  for (const item of allItemsFromFolder) {
    uniqueItemsMap.set(item.name, item);
  }

  const physicalDemoNames = new Set(
    allItemsFromFolder
      .filter((item: RegistryItem) => item.name.startsWith("demo-"))
      .map((item: RegistryItem) => item.name)
  );

  const isCanonicalDemoForItem = (
    demoName: string,
    depName: string
  ): boolean => {
    const rawDep = normalizeRegistryDependencyName(depName);
    const strippedDep = rawDep.replace(UI_FRAMEWORK_PREFIX, "");
    return (
      demoName === rawDep ||
      demoName === `demo-${rawDep}` ||
      demoName === `demo-${strippedDep}`
    );
  };

  const getNonemptyDemoProps = (item: RegistryItem | undefined) => {
    const demoProps = item?.meta?.demoProps;
    return demoProps && Object.keys(demoProps).length > 0
      ? demoProps
      : undefined;
  };

  const resolveDemoProps = (
    item: RegistryItem
  ): Record<string, Record<string, unknown>> => {
    const own = getNonemptyDemoProps(item);
    if (own) {
      return own;
    }

    if (!item.name.startsWith("demo-")) {
      const demoItem = uniqueItemsMap.get(`demo-${item.name}`) as
        | RegistryItem
        | undefined;
      const fromDemo = getNonemptyDemoProps(demoItem);
      if (fromDemo) {
        return fromDemo;
      }
    }

    for (const dep of item.registryDependencies ?? []) {
      const rawDep = normalizeRegistryDependencyName(dep);
      if (isCanonicalDemoForItem(item.name, dep)) {
        const depItem = uniqueItemsMap.get(rawDep) || uniqueItemsMap.get(dep);
        const inherited = getNonemptyDemoProps(depItem);
        if (inherited) {
          return inherited;
        }
      }
    }
    return {};
  };

  const sourcesToWrite: {
    name: string;
    code: string;
    files: {
      path: string;
      type: string;
      target: string;
      content: string;
    }[];
  }[] = [];
  const sourcesLoadersList: string[] = [];
  const sourcesWithoutHighlight = new Set<string>();

  const appendIndexEntry = (
    item: RegistryItem,
    filesWithContent: {
      path: string;
      type: string;
      target: string;
      content: string;
    }[],
    options?: { componentPath?: string; codeOnly?: boolean }
  ) => {
    const componentPath = options?.componentPath ?? "";
    const demoPropsJson = JSON.stringify(resolveDemoProps(item));

    if (filesWithContent.length > 0) {
      sourcesToWrite.push({
        name: item.name,
        code: filesWithContent[0]?.content ?? "",
        files: filesWithContent,
        fileGroups: item.meta?.fileGroups,
      });
      sourcesLoadersList.push(
        `  "${item.name}": () => import("./sources/${item.name}.json"),`
      );
      if (options?.codeOnly) {
        sourcesWithoutHighlight.add(item.name);
      }
    }

    const filesMetadata = filesWithContent.map(({ path, type, target }) => ({
      path,
      type,
      target,
    }));

    index += `
  "${item.name}": {
    name: ${JSON.stringify(item.name)},
    description: ${JSON.stringify(item.description ?? "")},
    type: "${item.type}",
    dependencies: ${JSON.stringify(item.dependencies)},
    devDependencies: ${JSON.stringify(item.devDependencies)},
    registryDependencies: ${JSON.stringify(item.registryDependencies)},
    files: ${JSON.stringify(filesMetadata, null, 2)},
    fileGroups: ${JSON.stringify(item.meta?.fileGroups ?? null)},
    hasSource: ${filesWithContent.length > 0},
    keywords: ${JSON.stringify(item.meta?.keywords ?? [])},
    releaseDate: ${JSON.stringify(item.meta?.releaseDate ?? null)},
    inspiration: ${JSON.stringify(item.meta?.inspiration ?? null)},
    component: ${
      options?.codeOnly || !componentPath
        ? "null"
        : `(function() {
      const LazyComp = React.lazy(async () => {
        const mod = await import("${componentPath}");
        const demoProps = ${demoPropsJson};
        const demoExportName = Object.keys(demoProps)[0];
        const pascalExportName = Object.keys(mod).find(
          (key) => typeof mod[key] === "function" && PASCAL_CASE_RE.test(key)
        );
        const functionExportName = Object.keys(mod).find(
          (key) => typeof mod[key] === "function"
        );
        const Comp =
          mod.default ||
          (demoExportName ? mod[demoExportName] : undefined) ||
          (pascalExportName ? mod[pascalExportName] : undefined) ||
          (functionExportName ? mod[functionExportName] : undefined);
        if (mod.animations) {
          (LazyComp as any).animations = mod.animations;
        }
        if (mod.supportedStaticAnimations) {
          (LazyComp as any).supportedStaticAnimations =
            mod.supportedStaticAnimations;
        }
        return { default: Comp };
      });
      LazyComp.demoProps = ${demoPropsJson};
      return LazyComp;
    })()`
    },
    command: '@soralabs/${item.name}',
  },`;
  };

  const appendPreviewEntry = (
    item: RegistryItem,
    options?: { componentPath?: string; codeOnly?: boolean }
  ) => {
    const componentPath = options?.componentPath ?? "";
    if (!componentPath || options?.codeOnly) {
      return;
    }

    previewIndex += `
  "${item.name}": React.lazy(async () => {
    const mod = await import("${componentPath}");
    const pascalExportName = Object.keys(mod).find(
      (key) => typeof mod[key] === "function" && PASCAL_CASE_RE.test(key)
    );
    const functionExportName = Object.keys(mod).find(
      (key) => typeof mod[key] === "function"
    );
    const Comp =
      mod.default ||
      (pascalExportName ? mod[pascalExportName] : undefined) ||
      (functionExportName ? mod[functionExportName] : undefined);
    return { default: Comp };
  }),`;
  };

  // Process only unique items
  for (const item of uniqueItemsMap.values()) {
    // Skip items without files
    if (!item.files) {
      continue;
    }
    // Skip items not referenced in any doc page or transitively depended on
    // (keep primitives as internal deps)
    if (
      !item.name.startsWith("primitives-") &&
      item.name !== "index" &&
      !includedNames.has(item.name)
    ) {
      continue;
    }

    console.log("Processing item:", item.name);
    const componentFile =
      item.files.find((file: RegistryItemFile) =>
        file.path?.endsWith("/index.tsx")
      ) ?? item.files[0];
    let componentPath = componentFile?.path ? `@/${componentFile.path}` : "";

    const demoName = `demo-${item.name}`;
    if (
      !(item.name.startsWith("demo-") || item.name.startsWith("icons-")) &&
      physicalDemoNames.has(demoName)
    ) {
      const demoItem = uniqueItemsMap.get(demoName) as RegistryItem | undefined;
      const demoComponentFile =
        demoItem?.files?.find((file) => file.path?.endsWith("/index.tsx")) ??
        demoItem?.files?.[0];
      if (demoComponentFile?.path) {
        componentPath = `@/${demoComponentFile.path}`;
      }
    }

    componentPath = resolveBlocksPreviewPath(item.name, componentPath);

    // Read files and add content preserving newlines
    const filesWithContent = await Promise.all(
      item.files.map(async (file) => {
        const filePath = typeof file === "string" ? file : file.path;
        const resolvedFilePath = path.resolve(filePath);

        try {
          // Read the file content (preserving newlines as LF)
          const content = await fs.readFile(resolvedFilePath, "utf-8");
          const processedContent = replaceRegistryPaths(content)
            .replaceAll("\r\n", "\n")
            .trim(); // Trim leading/trailing spaces

          return {
            path: filePath,
            type: file.type || "unknown",
            target: file.target || "",
            content: processedContent, // Keep original formatting (newlines will be \n in JSON)
          };
        } catch (error) {
          console.error(`Error reading file ${filePath}:`, error);
          return {
            path: filePath,
            type: file.type || "unknown",
            target: file.target || "",
            content: "",
          };
        }
      })
    );
    const publishedFiles = rewriteRelativeImportTargets(filesWithContent);

    appendIndexEntry(item as RegistryItem, publishedFiles, {
      componentPath,
    });
    appendPreviewEntry(item as RegistryItem, { componentPath });
  }

  for (const item of uniqueItemsMap.values()) {
    const registryItem = item as RegistryItem;
    if (registryItem.name.startsWith("demo-")) {
      continue;
    }
    if (
      !registryItem.name.startsWith("primitives-") &&
      registryItem.name !== "index" &&
      !includedNames.has(registryItem.name)
    ) {
      continue;
    }

    const demoName = `demo-${registryItem.name}`;
    if (physicalDemoNames.has(demoName)) {
      continue;
    }

    const demoProps = resolveDemoProps(registryItem);
    if (Object.keys(demoProps).length === 0) {
      continue;
    }

    const target = registryItem.files?.[0]?.target;
    const generatedContent =
      target && generateUsageExampleFromTarget(target, demoProps);
    if (!generatedContent) {
      continue;
    }

    console.log(`📝 Generated usage example: ${demoName}`);

    appendIndexEntry(
      {
        name: demoName,
        description: `Usage example for ${registryItem.name}.`,
        type: registryItem.type,
        dependencies: registryItem.dependencies,
        devDependencies: registryItem.devDependencies,
        registryDependencies: [registryItem.name],
        meta: registryItem.meta,
        files: [
          {
            path: inferSyntheticDemoPath(registryItem),
            type: "registry:ui",
            target: inferSyntheticDemoTarget(registryItem),
          },
        ],
      },
      [
        {
          path: inferSyntheticDemoPath(registryItem),
          type: "registry:ui",
          target: inferSyntheticDemoTarget(registryItem),
          content: generatedContent,
        },
      ],
      { codeOnly: true }
    );
  }

  index += `
  };

export { loadComponentSource, loadComponentFiles, loadComponentHtml } from "./sources";`;

  previewIndex += `
}`;

  // Write sources chunk files and sources loader
  const sourcesDir = path.join(process.cwd(), "__registry__", "sources");
  await fs.rm(sourcesDir, { force: true, recursive: true });
  await fs.mkdir(sourcesDir, { recursive: true });

  const highlighter = await createHighlighter({
    themes: ["github-light", "github-dark"],
    langs: ["tsx", "typescript", "bash", "json", "css"],
  });

  function getLangFromPath(filePath: string): string {
    const ext = filePath.split(".").pop();
    if (ext === "ts") {
      return "typescript";
    }
    if (ext === "css") {
      return "css";
    }
    if (ext === "json") {
      return "json";
    }
    return "tsx";
  }

  function highlightSourceCode(
    highlighterInstance: Awaited<ReturnType<typeof createHighlighter>>,
    code: string,
    filePath = "index.tsx"
  ): string | undefined {
    if (!code) {
      return;
    }
    try {
      return highlighterInstance.codeToHtml(code, {
        lang: getLangFromPath(filePath),
        themes: {
          light: "github-light",
          dark: "github-dark",
        },
        defaultColor: false,
      });
    } catch {
      // Syntax highlighting failure fallback
    }
  }

  for (const s of sourcesToWrite) {
    const shouldHighlight = !sourcesWithoutHighlight.has(s.name);
    const isMultiFile = (s.files?.length ?? 0) > 1;

    let rootHtml: string | undefined;
    let filesWithHtml = s.files;

    if (shouldHighlight && isMultiFile) {
      // For multi-file components, highlight each file individually
      filesWithHtml = s.files?.map((file) => {
        const fileHtml = file.content
          ? highlightSourceCode(highlighter, file.content, file.path)
          : undefined;
        return fileHtml ? { ...file, highlightedHtml: fileHtml } : file;
      });
    } else if (shouldHighlight && s.code) {
      // For single-file components, only highlight the root code to avoid duplicate payloads
      rootHtml = highlightSourceCode(highlighter, s.code);
    }

    const payload: Record<string, unknown> = {
      ...s,
      files: filesWithHtml,
    };
    if (rootHtml) {
      payload.highlightedHtml = rootHtml;
    }

    await fs.writeFile(
      path.join(sourcesDir, `${s.name}.json`),
      JSON.stringify(payload, null, 2)
    );
  }

  const sourcesTs = `/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/ban-ts-comment */
// @ts-nocheck
// This file is autogenerated by scripts/build-registry.mts
// Do not edit this file directly.

export const sourceLoaders: Record<string, () => Promise<any>> = {
${sourcesLoadersList.join("\n")}
};

const sourceCache = new Map<string, string>();
const htmlCache = new Map<string, string>();
const filesCache = new Map<string, any[]>();

export async function loadComponentSource(name: string): Promise<string | null> {
  const cached = sourceCache.get(name);
  if (cached) {
    return cached;
  }
  const loader = sourceLoaders[name];
  if (!loader) {
    return null;
  }
  try {
    const mod = await loader();
    const data = mod.default || mod;
    const code = data.code || data.files?.[0]?.content || null;
    if (code) {
      sourceCache.set(name, code);
    }
    return code;
  } catch {
    return null;
  }
}

export async function loadComponentHtml(name: string): Promise<string | null> {
  const cached = htmlCache.get(name);
  if (cached) {
    return cached;
  }
  const loader = sourceLoaders[name];
  if (!loader) {
    return null;
  }
  try {
    const mod = await loader();
    const data = mod.default || mod;
    const html =
      data.highlightedHtml || data.files?.[0]?.highlightedHtml || null;
    if (html) {
      htmlCache.set(name, html);
    }
    return html;
  } catch {
    return null;
  }
}

export async function loadComponentFiles(name: string): Promise<any[] | null> {
  const cached = filesCache.get(name);
  if (cached) {
    return cached;
  }
  const loader = sourceLoaders[name];
  if (!loader) {
    return null;
  }
  try {
    const mod = await loader();
    const data = mod.default || mod;
    const files = data.files || null;
    if (files) {
      filesCache.set(name, files);
    }
    return files;
  } catch {
    return null;
  }
}
`;

  await fs.rm(path.join(process.cwd(), "__registry__/sources.ts"), {
    force: true,
  });
  await fs.writeFile(
    path.join(process.cwd(), "__registry__/sources.ts"),
    sourcesTs
  );

  // Remove the previous registry index file and write the new one.
  await fs.rm(path.join(process.cwd(), "__registry__/index.tsx"), {
    force: true,
  });
  await fs.writeFile(path.join(process.cwd(), "__registry__/index.tsx"), index);

  // Write the lightweight preview-only registry.
  await fs.rm(path.join(process.cwd(), "__registry__/preview.tsx"), {
    force: true,
  });
  await fs.writeFile(
    path.join(process.cwd(), "__registry__/preview.tsx"),
    previewIndex
  );
}

function resolveShadcnCli(): string {
  return require.resolve("shadcn");
}

function runShadcnBuild(): Promise<void> {
  const shadcnCli = resolveShadcnCli();

  return new Promise((resolve, reject) => {
    const runtime = process.versions.bun ? "node" : process.execPath;
    const child = spawn(
      runtime,
      [shadcnCli, "build", "public/r/registry.json", "--output", "./public/r/"],
      { cwd: process.cwd(), stdio: "inherit" }
    );

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`shadcn build exited with code ${code}`));
    });
  });
}

function formatGeneratedFiles(): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        "x",
        "ultracite",
        "fix",
        "__registry__/index.tsx",
        "__registry__/preview.tsx",
        "__registry__/sources.ts",
        "__registry__/sources",
        "public/r",
      ],
      { cwd: process.cwd(), stdio: "inherit" }
    );

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`ultracite fix exited with code ${code}`));
    });
  });
}

/**
 * Function to build the registry.
 * It clears the previous registry directory, builds the registry files,
 * and replaces specific path strings in the generated files.
 */
async function buildRegistry() {
  // 1. Ensure 'public/r' exists
  await fs.mkdir("public/r", { recursive: true });

  // 2. Remove everything except registry.json
  const entries = await fs.readdir("public/r");
  await Promise.all(
    entries.map(async (entry) => {
      if (entry === "registry.json") {
        return;
      }
      const entryPath = path.join("public/r", entry);
      await fs.rm(entryPath, { recursive: true, force: true });
    })
  );

  // 3. Build item JSON with the locally installed shadcn CLI (pinned in package.json)
  await runShadcnBuild();

  // 4. Replace `@/registry/...` path strings in published JSON (see replaceRegistryPaths)
  const files = await fs.readdir(path.join(process.cwd(), "public/r"));

  await Promise.all(
    files.map(async (file) => {
      const content = await fs.readFile(
        path.join(process.cwd(), "public/r", file),
        "utf-8"
      );

      const registryItem = JSON.parse(content);

      // Replace `@/registry` in file contents and normalize line endings to LF
      if (registryItem.files) {
        registryItem.files = rewriteRelativeImportTargets(
          registryItem.files.map(
            (entry: RegistryItemFile & { content?: string }) => {
              if (entry.content) {
                entry.content = entry.content.replaceAll("\r\n", "\n");
              }
              if (
                entry.content?.includes("@/registry") ||
                entry.content?.includes("@workspace/ui/")
              ) {
                entry.content = replaceRegistryPaths(entry.content);
              }
              return entry;
            }
          )
        );
      }

      if (file === "registry.json") {
        assertRegistryBlocks(registryItem, file);
      } else {
        assertRegistryItem(registryItem, file);
      }

      // Write the updated file back to disk
      await fs.writeFile(
        path.join(process.cwd(), "public/r", file),
        JSON.stringify(registryItem, null, 2)
      );
    })
  );
}

// Execute the build process in the following order:
// 1. Build the merged registry.json file with new items from registry-item.json files.
// 2. Build the registry index.
// 3. Build the registry.
try {
  console.log("🔨 Building merged registry file...");
  await buildRegistryFile();
  console.log("🗂️ Building registry/__index__.tsx...");
  await buildRegistryIndex();
  console.log("🏗️ Building registry...");
  await buildRegistry();
  console.log("✨ Formatting generated registry files...");
  await formatGeneratedFiles();
} catch (error) {
  console.error(error);
  process.exit(1);
}
