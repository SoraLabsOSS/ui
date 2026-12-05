import { promises as fs } from "node:fs";
import path from "node:path";

const WWW_ROOT = process.cwd();
const REGISTRY_ROOT = path.join(WWW_ROOT, "registry");
const GENERATED_DIRS = [
  path.join(WWW_ROOT, "__registry__", "sources"),
  path.join(WWW_ROOT, "public", "r"),
];
const TARGET_PREFIX = "components/sora-ui/";
const IMPORT_PREFIX = "@/components/sora-ui/";
const SOURCE_FILE_EXT = /\.(tsx?|jsx?)$/;
const IMPORT_RE = /@\/components\/sora-ui\/[^"'`\s]+/g;

interface RegistryItem {
  files?: { target?: string }[];
}

interface GeneratedSource {
  code?: string;
  files?: { content?: string }[];
}

async function collectRegistryItems(
  directory: string
): Promise<RegistryItem[]> {
  const items: RegistryItem[] = [];
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }

    const childPath = path.join(directory, entry.name);
    const itemPath = path.join(childPath, "registry-item.json");
    try {
      const item = JSON.parse(
        await fs.readFile(itemPath, "utf-8")
      ) as RegistryItem;
      items.push(item);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        throw error;
      }
      items.push(...(await collectRegistryItems(childPath)));
    }
  }
  return items;
}

function collectTargetModules(items: RegistryItem[]): Set<string> {
  const targets = new Set<string>();
  for (const item of items) {
    for (const file of item.files ?? []) {
      const target = file.target?.replaceAll("\\", "/");
      if (!target?.startsWith(TARGET_PREFIX)) {
        continue;
      }

      const modulePath = target
        .slice(TARGET_PREFIX.length)
        .replace(SOURCE_FILE_EXT, "");
      targets.add(modulePath);
      if (modulePath.endsWith("/index")) {
        targets.add(modulePath.slice(0, -"/index".length));
      }
    }
  }
  return targets;
}

async function collectGeneratedSources(directory: string): Promise<string[]> {
  const files = await fs.readdir(directory);
  return files
    .filter((file) => file.endsWith(".json"))
    .map((file) => path.join(directory, file));
}

async function checkRegistryImports(): Promise<void> {
  const targetModules = collectTargetModules(
    await collectRegistryItems(REGISTRY_ROOT)
  );
  const missing = new Set<string>();
  let checked = 0;

  for (const directory of GENERATED_DIRS) {
    for (const filePath of await collectGeneratedSources(directory)) {
      const source = JSON.parse(
        await fs.readFile(filePath, "utf-8")
      ) as GeneratedSource;
      const contents = new Set([
        source.code,
        ...(source.files ?? []).map((file) => file.content),
      ]);

      for (const content of contents) {
        if (!content) {
          continue;
        }
        for (const match of content.matchAll(IMPORT_RE)) {
          checked++;
          const modulePath = match[0]
            .slice(IMPORT_PREFIX.length)
            .replace(SOURCE_FILE_EXT, "");
          if (!targetModules.has(modulePath)) {
            missing.add(`${path.relative(WWW_ROOT, filePath)}: ${match[0]}`);
          }
        }
      }
    }
  }

  if (missing.size > 0) {
    throw new Error(
      `Registry imports have no matching files[].target:\n${[...missing].map((entry) => `  - ${entry}`).join("\n")}`
    );
  }

  console.log(`Validated ${checked} Sora UI imports against registry targets.`);
}

checkRegistryImports().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
