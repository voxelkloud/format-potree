import type { PointCloudFormat, FormatProbe } from "@voxelkloud/core";
import { loadHierarchy } from "./hierarchy.js";
import { loadPointCloudSource } from "./load.js";
import { openPotreePoints } from "./points-reader.js";
import { resolvePointCloudUrls } from "./urls.js";
import type { PointCloudSource } from "./types.js";

/**
 * The Potree v2 driver, as a registry entry.
 *
 * Registered by default in `@voxelkloud/loader` — it is the format this project
 * started with and zero-config must keep working — but it holds no privileged
 * position: it sniffs and loads through exactly the interface any other driver
 * implements.
 */
export const potreeFormat: PointCloudFormat<PointCloudSource> = {
  id: "potree-v2",
  label: "Potree v2",

  sniffUrl(url) {
    const path = url.split(/[?#]/)[0] ?? "";
    if (path.endsWith("/metadata.json")) return 2;
    // A bare directory is Potree's conventional shape, but it is also how an
    // EPT or 3D Tiles set is served. Weak on purpose: content decides.
    if (path.endsWith("/")) return 1;
    return 0;
  },

  probeUrl(url) {
    // `resolvePointCloudUrls` already handles both accepted inputs: a directory
    // and a metadata.json path. Anything that does not resolve is not ours.
    try {
      return resolvePointCloudUrls(url).metadata;
    } catch {
      return undefined;
    }
  },

  sniff(probe: FormatProbe) {
    const j = probe.json;
    if (j === undefined || j === null || typeof j !== "object") return 0;
    const o = j as Record<string, unknown>;
    // `version` plus `octreeDir`/`hierarchy` is the discriminator no other
    // manifest in this space carries. A v1 `cloud.js` has `octreeDir` but its
    // version is "1.x", which parse.ts rejects with a message naming the fix.
    if (typeof o["version"] !== "string") return 0;
    if (!o["version"].startsWith("2.")) return 0;
    return o["hierarchy"] !== undefined || o["octreeDir"] !== undefined ? 3 : 2;
  },

  load: (url, options) => loadPointCloudSource(url, options),

  openTree: (source, options) => loadHierarchy(source, { signal: options?.signal }),

  openPoints: (source, options) => openPotreePoints(source, options),
};
