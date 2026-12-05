import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, test } from "node:test";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const fakeChild = join(here, "fake-child.mjs");
const running = new Set();
const exitPromises = new WeakMap();

afterEach(async () => {
  for (const child of running) {
    if (child.exitCode === null) {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {
        child.kill("SIGKILL");
      }
    }
    await Promise.race([exited(child), new Promise((done) => setTimeout(done, 2000))]);
  }
  running.clear();
});

function startSupervisor(overrides = {}) {
  const dir = mkdtempSync(join(tmpdir(), "orbitcrm-supervisor-"));
  const events = join(dir, "events.log");
  writeFileSync(events, "");
  const child = spawn("bash", ["scripts/start-all.sh"], {
    cwd: root,
    env: {
      ...process.env,
      API_WORKDIR: dir,
      WORKER_WORKDIR: dir,
      COPILOT_WORKDIR: dir,
      API_CMD: `node ${fakeChild} api ${overrides.apiMode ?? "stable"}`,
      WORKER_CMD: `node ${fakeChild} worker ${overrides.workerMode ?? "stable"}`,
      COPILOT_CMD: `node ${fakeChild} ai-copilot ${overrides.aiMode ?? "stable"}`,
      FAKE_EVENTS: events,
      FAKE_STATE_DIR: dir,
      SHUTDOWN_GRACE_SECONDS: "3",
      BACKOFF_BASE_SECONDS: "1",
      BACKOFF_MAX_SECONDS: "1",
      ...overrides.env,
    },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  running.add(child);
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    output += chunk.toString();
  });
  const logs = () => output;
  const eventLog = () => readFileSync(events, "utf8");
  return { child, dir, events, logs, eventLog };
}

async function waitFor(predicate, timeout = 15000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((done) => setTimeout(done, 50));
  }
  throw new Error("timed out waiting for condition");
}

function exited(child) {
  if (!exitPromises.has(child)) {
    exitPromises.set(
      child,
      new Promise((done) => child.once("exit", (code, signal) => done({ code, signal }))),
    );
  }
  return exitPromises.get(child);
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

function childPids(log) {
  return [...log.matchAll(/:([a-z-]+):(\d+)\n/g)].map((match) => Number(match[2]));
}

test("normal startup starts all three processes and SIGTERM stops them cleanly", async () => {
  const supervisor = startSupervisor();
  await waitFor(() =>
    ["api:start", "worker:start", "ai-copilot:start"].every((event) =>
      supervisor.eventLog().includes(event),
    ),
  );
  assert.match(supervisor.eventLog(), /api:start/);
  assert.match(supervisor.eventLog(), /worker:start/);
  assert.match(supervisor.eventLog(), /ai-copilot:start/);
  const pids = childPids(supervisor.eventLog());
  assert.equal(pids.length, 3);

  supervisor.child.kill("SIGTERM");
  const result = await exited(supervisor.child);
  assert.equal(result.code, 0);
  assert.match(supervisor.eventLog(), /api:term/);
  assert.match(supervisor.eventLog(), /worker:term/);
  assert.match(supervisor.eventLog(), /ai-copilot:term/);
  await new Promise((done) => setTimeout(done, 200));
  for (const pid of pids) assert.equal(isAlive(pid), false, `pid ${pid} is orphaned`);
});

test("worker crash is detected and restarted without stopping the container", async () => {
  const supervisor = startSupervisor({ workerMode: "die-once" });
  await waitFor(
    () =>
      supervisor.eventLog().includes("worker:exit-1") &&
      supervisor.eventLog().includes("worker:start"),
  );
  assert.match(supervisor.logs(), /worker \(pid \d+\) exited \(status 1\)/);
  assert.match(supervisor.logs(), /restarting worker \(attempt 1\//);
  assert.equal(supervisor.child.exitCode, null);

  supervisor.child.kill("SIGTERM");
  assert.equal((await exited(supervisor.child)).code, 0);
});

test("AI crash is detected and restarted", async () => {
  const supervisor = startSupervisor({ aiMode: "die-once" });
  await waitFor(
    () =>
      supervisor.eventLog().includes("ai-copilot:exit-1") &&
      (supervisor.eventLog().match(/ai-copilot:start/g) ?? []).length === 1,
  );
  assert.match(supervisor.logs(), /restarting ai-copilot \(attempt 1\//);
  assert.equal(supervisor.child.exitCode, null);

  supervisor.child.kill("SIGTERM");
  assert.equal((await exited(supervisor.child)).code, 0);
});

test("repeated worker crashes hit the restart limit and stop all processes", async () => {
  const supervisor = startSupervisor({
    workerMode: "exit",
    env: { WORKER_MAX_RESTARTS: "2", BACKOFF_BASE_SECONDS: "1", BACKOFF_MAX_SECONDS: "1" },
  });
  await waitFor(() => supervisor.logs().includes("exceeded restart limit"), 20000);
  const result = await exited(supervisor.child);
  assert.notEqual(result.code, 0);
  assert.match(supervisor.eventLog(), /api:term/);
  assert.match(supervisor.eventLog(), /ai-copilot:term/);
});

test("API failure propagates its exit code and terminates the container", async () => {
  const supervisor = startSupervisor({
    apiMode: "exit",
    env: { FAKE_EXIT_CODE: "7" },
  });
  await waitFor(() => supervisor.logs().includes("API process exited"));
  const result = await exited(supervisor.child);
  assert.equal(result.code, 7);
  assert.match(supervisor.eventLog(), /worker:term/);
  assert.match(supervisor.eventLog(), /ai-copilot:term/);
});

test("SIGINT also shuts down all children", async () => {
  const supervisor = startSupervisor();
  await waitFor(() => (supervisor.eventLog().match(/:start/g) ?? []).length === 3);
  supervisor.child.kill("SIGINT");
  assert.equal((await exited(supervisor.child)).code, 0);
  assert.match(supervisor.eventLog(), /worker:term/);
  assert.match(supervisor.eventLog(), /ai-copilot:term/);
});
