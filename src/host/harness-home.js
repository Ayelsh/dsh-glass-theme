// packages/contracts/src/package.ts
var PACKAGE_NAME = "dsh-glass-theme";

// packages/engine/node/harness-home.ts
import { homedir } from "node:os";
import { join } from "node:path";
function harnessPath(ctx, ...segments) {
  const resolvePath = typeof ctx?.get === "function" ? ctx.get("dshHomePath") : undefined;
  if (typeof resolvePath === "function") return resolvePath(...segments);
  const envHome = typeof process.env.DSH_HOME === "string" ? process.env.DSH_HOME.trim() : "";
  const root = envHome !== "" ? envHome : join(homedir(), ".dsh");
  return join(root, ...segments);
}

// packages/host/src/harness-home.ts
function pluginPath(ctx, ...segments) {
  return harnessPath(ctx, PACKAGE_NAME, ...segments);
}
export {
  harnessPath,
  pluginPath
};
