import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

const ui = "src/components/ui";
const registry = "src/components/soleone";
const hook = "src/hooks/use-mobile.ts";
const manifest = "vendor-baseline.json";
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const hash = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");
const baseline = json(manifest);
const byPath = (a, b) => (a < b ? -1 : Number(a > b));
const generator = {
  shadcn: json("package.json").devDependencies.shadcn,
  components: hash("components.json"),
};

function files(root, path) {
  const full = join(root, path);
  const entry = lstatSync(full, { throwIfNoEntry: false });
  if (!entry) return [];
  if (entry.isDirectory())
    return readdirSync(full).flatMap((name) => files(root, `${path}/${name}`));
  if (!entry.isFile()) throw new Error(`Not a regular vendored file: ${full}`);
  return [path];
}

function snapshot(root) {
  const paths = [ui, registry, hook].flatMap((path) => files(root, path)).sort(byPath);
  return Object.fromEntries(paths.map((path) => [path, hash(join(root, path))]));
}

function compare(expected, actual) {
  const paths = [...new Set([...Object.keys(expected), ...Object.keys(actual)])].sort(byPath);
  const changed = paths.filter((path) => expected[path] !== actual[path]);
  for (const path of changed) {
    console.error(
      `${!(path in expected) ? "ADDED" : !(path in actual) ? "MISSING" : "CHANGED"} ${path}`,
    );
  }
  return changed;
}

function check() {
  try {
    const expected = { ...baseline.files };
    for (const [path, exception] of Object.entries(baseline.exceptions)) {
      if (!(path in expected)) throw new Error(`Exception has no upstream file: ${path}`);
      expected[path] = exception.local;
    }
    const changed = compare(expected, snapshot("."));
    const generatorChanged = compare(baseline.generator, generator);
    if (changed.length || generatorChanged.length) {
      throw new Error("Vendored baseline mismatch. See docs/vendor.md before updating it.");
    }
    console.log(`OK: ${Object.keys(expected).length} vendored files match the reviewed baseline.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }

  console.log("\nLooking for unused files, exports and dependencies (knip)...");
  const knip = spawnSync("pnpm", ["exec", "knip", "--no-progress"], { stdio: "inherit" });
  if (knip.error) throw knip.error;
  if (knip.status === 0) console.log("OK: no dead code.");
  else process.exitCode = 1;
}

function live() {
  const installed = json("node_modules/shadcn/package.json").version;
  if (installed !== generator.shadcn)
    throw new Error("Install the exact shadcn pin with pnpm install --frozen-lockfile first.");

  // Generate into an empty vendor tree: real writes capture actual bytes and detect missing files.
  // Only copy the project inputs shadcn needs; never run add --overwrite against the checkout.
  const scratch = mkdtempSync("node_modules/.vendor-review-");
  const inputs = [
    "components.json",
    "package.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "tsconfig.json",
    "src/index.css",
  ];
  let keep = false;
  try {
    for (const path of inputs) {
      const dest = join(scratch, path);
      mkdirSync(dirname(dest), { recursive: true });
      cpSync(path, dest);
    }
    const items = [
      ...readdirSync(ui)
        .filter((name) => name.endsWith(".tsx"))
        .map((name) => name.slice(0, -4)),
      ...readdirSync(registry).map((name) => `@soleone/${name}`),
    ];
    const shadcn = spawnSync(
      "pnpm",
      ["exec", "shadcn", "add", ...items, "--cwd", scratch, "--overwrite", "--yes"],
      { stdio: "inherit", timeout: 120_000 },
    );
    if (shadcn.error) throw shadcn.error;
    if (shadcn.status !== 0)
      throw new Error("Live shadcn generation failed; the reviewed baseline was not changed.");

    const generated = snapshot(scratch);
    console.log("\nComparing live output with the reviewed upstream bytes:");
    const changed = compare(baseline.files, generated);
    const generatorChanged = compare(baseline.generator, generator);
    const sideEffects = inputs.filter((path) => hash(path) !== hash(join(scratch, path)));
    for (const path of sideEffects) console.error(`GENERATOR ALSO MODIFIED ${path}`);
    if (changed.length || generatorChanged.length || sideEffects.length) {
      writeFileSync(
        join(scratch, manifest),
        `${JSON.stringify({ generator, files: generated, exceptions: baseline.exceptions }, null, 2)}\n`,
      );
      keep = true;
      console.log(`Review candidate files and manifest in ${scratch}/. Nothing was applied.`);
      process.exitCode = 1;
    } else {
      console.log("OK: live output matches the reviewed upstream baseline.");
    }
  } finally {
    if (!keep) rmSync(scratch, { recursive: true, force: true });
  }
}

if (process.argv.includes("--live")) live();
else check();
