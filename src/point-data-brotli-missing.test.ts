import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createPointLayout } from "./point-data-layout.js";
import { fixtureSource } from "./__fixtures__/index.js";

// What a browser sees: no zlib, and a DecompressionStream that refuses brotli.
vi.mock("#brotli-native", () => ({ nativeBrotli: undefined }));

afterEach(() => vi.unstubAllGlobals());

describe("a BROTLI cloud where nothing can decompress it", () => {
  it("fails naming an import that exists", async () => {
    vi.stubGlobal("DecompressionStream", undefined);
    const { decompressNodeBytes } = await import("./point-data-brotli.js");
    const layout = createPointLayout(fixtureSource("brotli"));
    const error = await decompressNodeBytes(layout, new ArrayBuffer(8), 1).then(
      () => undefined,
      (e: unknown) => e as Error & { code: string },
    );
    expect(error?.code).toBe("brotli-unavailable");

    // The advice is the whole fix, so it has to resolve. It once named a subpath
    // of a package that never exported one.
    const specifier = /import\("([^"]+)"\)/.exec(error!.message)![1]!;
    const pkg = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf8"),
    ) as { name: string; exports: Record<string, unknown> };
    expect(Object.keys(pkg.exports).map((k) => pkg.name + k.slice(1))).toContain(specifier);
  });
});
