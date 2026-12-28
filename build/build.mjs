import { mkdir, writeFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as sass from "sass";

export const projectRoot = fileURLToPath(new URL("../", import.meta.url));

export const targets = {
  theme: {
    input: "src/scss/index.scss",
    output: "theme.css",
    watch: "src/scss",
    devOutput: ".obsidian/themes/PrismDev.css",
    label: "Theme"
  },
  mhs: {
    input: "src/snippets/Prism Mark Highlight System/MHS_index.scss",
    output: "src/snippets/Prism Mark Highlight System.css",
    watch: "src/snippets/Prism Mark Highlight System",
    devOutput: ".obsidian/snippets/Prism Mark Highlight System.css",
    label: "Mark Highlight System snippet"
  },
  callouts: {
    input: "src/snippets/Prism Callouts/C_index.scss",
    output: "src/snippets/Prism Callouts.css",
    watch: "src/snippets/Prism Callouts",
    devOutput: ".obsidian/snippets/Prism Callouts.css",
    label: "Callouts snippet"
  }
};

export async function buildTarget(name, outputPathOverride) {
  const target = targets[name];

  if (!target) {
    throw new Error(
      `Unknown build target "${name}". Valid targets: ${Object.keys(targets).join(", ")}`
    );
  }

  const inputPath = resolve(projectRoot, target.input);
  const outputPath = outputPathOverride
    ? resolve(outputPathOverride)
    : resolve(projectRoot, target.output);

  // Compile synchronously so Sass diagnostics are reported before the output is written.
  const result = sass.compile(inputPath, {
    charset: false,
    sourceMap: false,
    style: "expanded"
  });

  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, result.css, "utf8");

  console.log(`Built ${target.label}: ${relative(projectRoot, outputPath)}`);
}

async function run() {
  const requestedTargets = process.argv.slice(2);
  const selectedTargets = requestedTargets.length > 0
    ? requestedTargets
    : Object.keys(targets);

  for (const name of selectedTargets) {
    await buildTarget(name);
  }
}

const isMain = process.argv[1]
  && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  try {
    await run();
  } catch (error) {
    console.error("Build failed:");
    console.error(error);
    process.exitCode = 1;
  }
}
