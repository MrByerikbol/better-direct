import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const backend = fileURLToPath(new URL("../backend/", import.meta.url));
const frontend = fileURLToPath(new URL("../frontend/", import.meta.url));
const children = new Set();
let stopping = false;

function stop(exitCode) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  for (const child of children) child.kill();
}

process.once("SIGINT", () => stop(0));
process.once("SIGTERM", () => stop(0));

function run(args, options = {}) {
  const child = spawn(process.execPath, args, { stdio: "inherit", ...options });
  children.add(child);
  const finished = new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code, signal) => {
      children.delete(child);
      resolve(code ?? (signal ? 1 : 0));
    });
  });
  return { child, finished };
}

function watchServer(name, finished) {
  finished.then(code => {
    if (stopping) return;
    console.error(`${name} stopped unexpectedly (exit ${code}).`);
    stop(code || 1);
  }, error => {
    if (stopping) return;
    console.error(`Could not start ${name}: ${error.message}`);
    stop(1);
  });
}

async function start() {
  const requiredNode = readFileSync(new URL("../.nvmrc", import.meta.url), "utf8").trim();
  if (process.version !== requiredNode) {
    throw new Error(
      `This project uses Node.js ${requiredNode}. You are running ${process.version}.\n` +
      "Run nvm use from the repository root, or switch to the project's Node version, then run npm start again.",
    );
  }
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error("Run npm start from the repository root.");

  for (const directory of ["backend", "frontend"]) {
    console.log(`Installing ${directory} dependencies…`);
    const { finished } = run([npm, "--prefix", directory, "ci"], { cwd: root });
    const code = await finished;
    if (stopping) return;
    if (code) throw new Error(`Installing ${directory} dependencies failed (exit ${code}).`);
  }

  const api = run(["src/main.ts"], {
    cwd: backend,
    env: { ...process.env, PORT: "0" },
    stdio: ["inherit", "pipe", "inherit"],
  });
  const output = createInterface({ input: api.child.stdout });
  output.on("line", line => {
    console.log(line);
    const origin = /^Backend listening at (http:\/\/127\.0\.0\.1:\d+)$/.exec(line)?.[1];
    if (stopping || !origin) return;
    const web = run(["node_modules/vite/bin/vite.js", "--host", "127.0.0.1"], {
      cwd: frontend,
      env: { ...process.env, LARKFIELD_API_ORIGIN: origin },
    });
    watchServer("Frontend", web.finished);
  });
  watchServer("Backend", api.finished);
}

start().catch(error => {
  if (stopping) return;
  console.error(error.message);
  stop(1);
});
