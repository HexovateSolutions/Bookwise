import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const state = join(process.cwd(), ".bookwise-staging.json");
const stop = join(process.cwd(), ".bookwise-staging-stop");
if (!existsSync(state)) {
  console.error("No active staging session is registered.");
  process.exit(1);
}
const session = JSON.parse(readFileSync(state, "utf8"));
if (process.argv[2] === "stop") {
  writeFileSync(stop, "stop");
  console.log("Staging stop requested. The disposable database will be removed.");
} else {
  console.log("Staging URL: " + session.url);
  console.log("Open the local test accounts file: " + session.accounts);
  console.log("Stop and remove staging with npm run staging:stop.");
}
