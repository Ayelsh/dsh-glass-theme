// packages/contracts/src/package.ts
var PACKAGE_NAME = "dsh-glass-theme";

// packages/contracts/src/services.ts
var OFFICIAL_MODEL_GROUP = "deepseek-official";

// packages/contracts/src/prefs.ts
var QUICK_PROVIDERS_MAX = 64;
var PROVIDER_ID_MAX = 128;
var PREFS = {
  /**
   * The provider ids the picker's first level carries: ids rather than names,
   * so a catalog rename does not lose the stored selection. The official
   * service is the picker's default rather than a choice, so a stored id for it
   * is dropped.
   */
  quickProviders: { type: "list", default: [], max: QUICK_PROVIDERS_MAX, entryMax: PROVIDER_ID_MAX, drop: [OFFICIAL_MODEL_GROUP] },
  /**
   * The models each pinned provider carries in the picker's first level: a map
   * from provider id to the list of model ids the user ticked. A provider that
   * has NO entry here shows all of its models — the entry's absence is the
   * "never configured" state, and that is why this is a separate key rather
   * than pairs packed into `quickProviders` (whose entry budget the pairs would
   * consume). An empty array is a real choice: every model of that provider was
   * deselected, so the provider leaves the quick list.
   */
  quickModels: { type: "map", default: {} },
  workspaceView: { type: "boolean", default: true },
  /** 工作空间 panel: override binary for tapd-ai-cli; empty = `tapd` from PATH. */
  tapdCommand: { type: "text", default: "", max: 128 },
  /** 工作空间 panel: override binary for the WeCom CLI; empty = `wecom-cli` from PATH. */
  wecomCommand: { type: "text", default: "", max: 128 }
};

// packages/host/src/settings.ts
function isSchemaFactory(factory) {
  return (
    factory !== null &&
    factory !== void 0 &&
    typeof factory.object === "function" &&
    typeof factory.dict === "function" &&
    typeof factory.array === "function" &&
    typeof factory.string === "function" &&
    typeof factory.union === "function"
  );
}
async function resolveSchemaFactory() {
  try {
    const { createRequire } = await import("node:module");
    const { homedir } = await import("node:os");
    const { resolve } = await import("node:path");
    const anchors = [];
    if (typeof process.argv[1] === "string" && process.argv[1].trim() !== "") {
      anchors.push(process.argv[1]);
    }
    if (typeof import.meta.url === "string" && import.meta.url !== "") {
      anchors.push(import.meta.url);
    }
    if (typeof process.execPath === "string" && process.execPath !== "") {
      anchors.push(process.execPath);
    }
    const envHome = typeof process.env.DSH_HOME === "string" ? process.env.DSH_HOME.trim() : "";
    const dshHome = envHome !== "" ? envHome : resolve(homedir(), ".dsh");
    anchors.push(
      resolve(dshHome, "profiles", "desktop", "node_modules", ".anchor.js"),
      resolve(dshHome, "profiles", "web", "node_modules", ".anchor.js")
    );
    const seen = new Set();
    for (const anchor of anchors) {
      if (seen.has(anchor)) continue;
      seen.add(anchor);
      try {
        const factory = createRequire(anchor)("@deepseek-ai/schemastery");
        if (isSchemaFactory(factory)) return factory;
      } catch {
      }
    }
  } catch {
  }
  try {
    const specifier = "@deepseek-ai/schemastery";
    const resolved = await import(specifier);
    for (const candidate of [resolved?.default, resolved?.Schema, resolved]) {
      if (isSchemaFactory(candidate)) return candidate;
    }
  } catch {
  }
  return null;
}
var SchemaFactory = await resolveSchemaFactory();
function volatileField(field) {
  return typeof field?.volatile === "function" ? field.volatile() : field;
}
function prefsField(Schema, key) {
  var spec = PREFS[key];
  if (spec.type === "map") {
    return Schema.dict(Schema.array(Schema.string())).default(spec.default);
  }
  return Schema.union([Schema.string(), Schema.boolean(), Schema.array(Schema.string())]).default(spec.default);
}
function buildConfigSchema(factory) {
  if (!isSchemaFactory(factory)) return void 0;
  try {
    return factory.object(Object.fromEntries(
      Object.keys(PREFS).map((key) => [key, volatileField(prefsField(factory, key))])
    ));
  } catch {
    return void 0;
  }
}
var Config = buildConfigSchema(SchemaFactory);
function registerSettings(ctx) {
  if (typeof ctx.inject !== "function") return;
  ctx.inject(["settings"], (scope) => {
    const settings = scope.settings;
    if (typeof settings?.configure !== "function") return;
    scope.effect(
      () => settings.configure({ auto: false }, ctx.fiber),
      `${PACKAGE_NAME}: settings presentation`
    );
  });
}
export {
  Config,
  registerSettings
};
