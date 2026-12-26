# @voxelkloud/format-potree

The Potree v2 driver for [voxelkloud](../../README.md) — one format among
several, not the shape of the library.

```sh
npm install @voxelkloud/format-potree
```

Most applications never install this directly: `@voxelkloud/loader` registers it
on the first load, so pointing the loader at a Potree directory just works.
Install it by name when you want the driver's own fields — `source.metadata`,
`source.isBrotli`, the decoded point records — or when you are pinning the
format on purpose.

## What is actually Potree-specific

That distinction is the reason this package exists. The vocabulary every driver
shares — bounding boxes, attributes, transport, warnings, the source and tree
contracts, octree subdivision and Morton order — lives in `@voxelkloud/core`.
What is here is what genuinely belongs to this format:

- the `metadata.json` schema, including `hierarchy.firstChunkSize` and `encoding`
- the 22-byte `hierarchy.bin` node record, and the proxy-chunk paging over it
- `r047` node naming — EPT keys a node `D-X-Y-Z`, COPC keys it `level-x-y-z`
- the DEFAULT interleaved stride and the BROTLI planar 47 B/pt block, with
  morton-coded positions and colour

## Using it directly

```ts
import { loadPotreeSource, loadHierarchy } from "@voxelkloud/format-potree";

const source = await loadPotreeSource("https://example.com/clouds/autzen/");
source.metadata.points;      // 10653336 — the driver's own field
source.pointCount;           // 10653336 — the neutral one
source.bytesPerPoint;        // 35
source.warnings;             // tolerated anomalies, never thrown

const tree = await loadHierarchy(source);
```

`potreeFormat` is the same driver as a registry entry, for
`formats.register(...)`.

## BROTLI

No browser exposes a brotli decoder to JS, so a `BROTLI`-encoded cloud needs one
supplied. Resolution is tiered — injected, then Node's `zlib`, then
`DecompressionStream` — and the vendored reference decoder is opt-in behind the
`@voxelkloud/format-potree/brotli` subpath and never auto-imported.

```ts
const { brotliDecompress } = await import("@voxelkloud/format-potree/brotli");

createPointCloudView({ canvas, decompress: brotliDecompress });
```

## Positions in older BROTLI clouds

PotreeConverter builds from before July 2026 write every position of a
`--encoding BROTLI` cloud one `scale` step too high on each axis: 1 cm at a
scale of 0.01. Later builds do not, and both call themselves version `2.0`, so
nothing in the files says which one you have and this driver reads them as
written. If the last step matters, convert again with a current build or use the
default encoding, which was never affected.

MIT. This package vendors the Brotli Authors' reference decoder; see
[THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md).
