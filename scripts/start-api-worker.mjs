import { spawn } from "node:child_process";
import { resolve } from "node:path";

const services = [
  { name: "API", file: "apps/api/dist/main.js" },
  { name: "Worker", file: "apps/worker/dist/main.js" },
];

const children = new Set();
let stopping = false;
let exitCode = 0;
let killTimer;

function finishIfDone() {
  if (stopping && children.size === 0) {
    clearTimeout(killTimer);
    process.exitCode = exitCode;
  }
}

function shutdown(code = 0) {
  if (!stopping) {
    stopping = true;
    exitCode = code;

    console.log("Stopping OrbitCRM API and Worker...");

    for (const child of children) {
      child.kill("SIGTERM");
    }

    killTimer = setTimeout(() => {
      for (const child of children) {
        child.kill("SIGKILL");
      }
    }, 10000);

    killTimer.unref();
  } else if (code !== 0) {
    exitCode = code;
  }

  finishIfDone();
}

process.on("SIGTERM", () => shutdown(0));
process.on("SIGINT", () => shutdown(0));

for (const service of services) {
  const child = spawn(
    process.execPath,
    [resolve(process.cwd(), service.file)],
    {
      cwd: process.cwd(),
      env: process.env,
      stdio: "inherit",
    },
  );

  children.add(child);

  child.on("error", (error) => {
    console.error(`[${service.name}] Failed to start:`, error);
    shutdown(1);
  });

  child.on("close", (code, signal) => {
    children.delete(child);

    console.log(
      `[${service.name}] exited (code=${code}, signal=${signal})`,
    );

    if (!stopping) {
      shutdown(code ?? 1);
    }

    finishIfDone();
  });
}

console.log("OrbitCRM API and Worker launcher started.");
