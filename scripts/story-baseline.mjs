// Bundle the simulator and its transitive dependencies, never the React app.
// A change to the executable input invalidates the baseline even without a tier bump.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

const output = "src/lib/analytics/story-baseline.json";
const cache = ".next/cache/story-baseline.json";
const hash = value => createHash("sha256").update(value).digest("hex").slice(0, 20);

async function save(file, value) {
  const temp = file + "." + process.pid;
  await writeFile(temp, value);
  await rename(temp, file);
}

async function generate() {
  const { outputFiles } = await build({
    entryPoints: ["scripts/story-simulation.ts"], bundle: true, write: false,
    minify: true, platform: "node", format: "esm", target: "node22",
  });
  const bundle = outputFiles[0].contents;
  const version = hash(bundle);
  const url = "data:text/javascript;base64," + Buffer.from(bundle).toString("base64");
  const { cells, games } = await import(url);
  const jobs = cells();
  function valid(rows) {
    return rows && Object.keys(rows).length === jobs.length && jobs.every(({ key, equipped }) => {
      const row = rows[key];
      return Array.isArray(row) && row.length === 2 + equipped.length && row[0] <= row[1] &&
        row.every(x => Number.isInteger(x) && x >= 0 && x <= games);
    });
  }
  if (!process.argv.includes("--force")) {
    for (const file of [output, cache]) {
      const stored = await readFile(file, "utf8").then(JSON.parse).catch(() => null);
      if (stored?.version !== version || stored.games !== games || !valid(stored.rows) ||
          stored.checksum !== hash(JSON.stringify(stored.rows))) continue;
      if (file !== output) await save(output, JSON.stringify(stored, null, 2) + "\n");
      console.log("Story simulation unchanged", version, jobs.length, "loadouts");
      return;
    }
  }
  const count = Math.min(8, availableParallelism());
  console.log("Refreshing Story baseline", version, jobs.length * games, "games on", count, "workers");
  const rows = {};
  let done = 0;
  await Promise.all(Array.from({ length: count }, (_, index) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { url, index, count } });
    worker.on("message", ([key, row]) => {
      rows[key] = row;
      if (++done % 25 === 0) console.log("Story loadouts", done, "/", jobs.length);
    });
    worker.on("error", reject);
    worker.on("exit", code => code ? reject(Error("Simulation worker exited " + code)) : resolve());
  })));
  if (!valid(rows)) throw Error("Incomplete Story baseline");
  const sorted = Object.fromEntries(jobs.map(({key}) => [key, rows[key]]));
  const result = JSON.stringify({ version, games, checksum: hash(JSON.stringify(sorted)), rows: sorted }, null, 2) + "\n";
  await mkdir(".next/cache", { recursive: true });
  await save(cache, result);
  await save(output, result);
  console.log("Verified Story baseline", version, done * games, "games");
}

if (isMainThread) {
  await generate();
} else {
  const { url, index, count } = workerData;
  const { cells, simulate } = await import(url);
  const jobs = cells();
  for (let i = index; i < jobs.length; i += count) {
    parentPort.postMessage([jobs[i].key, simulate(jobs[i])]);
  }
}
