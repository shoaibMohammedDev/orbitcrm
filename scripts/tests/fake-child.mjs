import { appendFileSync, readFileSync } from "node:fs";

const name = process.argv[2];
const mode = process.argv[3] ?? "stable";
const events = process.env.FAKE_EVENTS;
const stateDir = process.env.FAKE_STATE_DIR;

function record(event) {
  appendFileSync(events, `${name}:${event}:${process.pid}\n`);
}

let count = 0;
if (mode === "exit" || mode === "die-once") {
  const counterFile = `${stateDir}/${name}.count`;
  try {
    count = Number(readFileSync(counterFile, "utf8"));
  } catch {
    count = 0;
  }
}

if (mode === "exit" || (mode === "die-once" && count === 0)) {
  count += 1;
  appendFileSync(`${stateDir}/${name}.count`, String(count));
  record(`exit-${count}`);
  process.exit(Number(process.env.FAKE_EXIT_CODE ?? 1));
}

record("start");
process.on("SIGTERM", () => {
  record("term");
  process.exit(0);
});
process.on("SIGINT", () => {
  record("term");
  process.exit(0);
});
setInterval(() => undefined, 1000);
