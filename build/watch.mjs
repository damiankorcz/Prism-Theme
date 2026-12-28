import { watch } from "node:fs";
import { stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { buildTarget, projectRoot, targets } from "./build.mjs";

const targetName = process.argv[2];
const target = targets[targetName];
const vaultArgument = process.env.OBSIDIAN_VAULT?.trim();

if (!target) {
  console.error(
    `Usage: pnpm run dev:<target>\nTargets: ${Object.keys(targets).join(", ")}`
  );
  process.exit(1);
}

if (!vaultArgument) {
  console.error("Set OBSIDIAN_VAULT to the path of your Obsidian vault first.");
  process.exit(1);
}

const vaultPath = resolve(vaultArgument);
const vaultInfo = await stat(vaultPath).catch(() => null);

if (!vaultInfo?.isDirectory()) {
  console.error(`Obsidian vault directory does not exist: ${vaultPath}`);
  process.exit(1);
}

const watchPath = resolve(projectRoot, target.watch);
const outputPath = join(vaultPath, ...target.devOutput.split("/"));
let debounceTimer;
let building = false;
let rebuildQueued = false;

async function rebuild() {
  if (building) {
    rebuildQueued = true;
    return;
  }

  building = true;

  try {
    await buildTarget(targetName, outputPath);
  } catch (error) {
    // Keep the watcher alive so the next save can recover from a Sass error.
    console.error(`\n${target.label} build failed:`);
    console.error(error);
  } finally {
    building = false;

    if (rebuildQueued) {
      rebuildQueued = false;
      await rebuild();
    }
  }
}

function scheduleRebuild(filename) {
  if (filename && !String(filename).endsWith(".scss")) {
    return;
  }

  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    void rebuild();
  }, 120);
}

// Build once immediately, then rebuild whenever an SCSS source file changes.
await rebuild();

const watcher = watch(watchPath, { recursive: true }, (_eventType, filename) => {
  scheduleRebuild(filename);
});

console.log(`Watching ${target.watch} for SCSS changes. Press Ctrl+C to stop.`);
console.log(`Writing development output to ${outputPath}`);

function shutdown() {
  clearTimeout(debounceTimer);
  watcher.close();
  process.exit(0);
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
