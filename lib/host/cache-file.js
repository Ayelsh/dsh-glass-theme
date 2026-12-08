// packages/contracts/src/package.ts
var PACKAGE_NAME = "dsh-glass-theme";

// packages/engine/node/cache-file.ts
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join as join2 } from "node:path";
import { harnessPath } from "./harness-home.js";

// packages/engine/node/cache-file.ts
function createCacheFiles(packageName) {
  return {
    /** One path inside this plugin's cache directory in the harness home. */
    cachePath(ctx, ...segments) {
      return join2(harnessPath(ctx, "cache", packageName), ...segments);
    },
    /**
     * One JSON document from disk.
     *
     * @param ctx - host plugin context, for the warning a failure leaves.
     * @param path - the file to read.
     * @param label - what the file is, for the warning.
     * @returns the parsed document, or undefined when it is absent or unreadable.
     */
    async readJsonDocument(ctx, path, label) {
      try {
        return JSON.parse(await readFile(path, "utf8"));
      } catch (error) {
        if (error?.code !== "ENOENT") {
          ctx?.logger?.warn?.(`${packageName}: ${label} unreadable (${error.message})`);
        }
        return void 0;
      }
    },
    /**
     * Replace one cache file through a temporary file.
     *
     * @param ctx - host plugin context, for the warning a failure leaves.
     * @param path - the file to write.
     * @param label - what the file is, for the warning.
     * @param document - the value to store.
     * @returns whether the file now holds the document.
     */
    async writeJsonDocument(ctx, path, label, document) {
      const temporary = `${path}.${process.pid}.${Date.now()}.tmp`;
      try {
        await mkdir(dirname(path), { recursive: true });
        await writeFile(temporary, JSON.stringify(document), "utf8");
        await rename(temporary, path);
        return true;
      } catch (error) {
        await rm(temporary, { force: true }).catch(() => {});
        ctx?.logger?.warn?.(`${packageName}: ${label} not written: ${error.message}`);
        return false;
      }
    }
  };
}

// packages/host/src/cache-file.ts
var { cachePath, readJsonDocument, writeJsonDocument } = createCacheFiles(PACKAGE_NAME);
export {
  cachePath,
  readJsonDocument,
  writeJsonDocument
};
