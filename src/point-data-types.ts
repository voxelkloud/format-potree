import type { BoundingBox, PointAttributeTypeName, Vec3 } from "@voxelkloud/core";
import type { PotreeWarning } from "./types.js";
import type { AttributeRole, PointAttribute } from "@voxelkloud/core";

// THE NEUTRAL HALF MOVED. Everything about a decoded node — `PointNodeRef`,
// `DecodedPointData`, the position frame, the attribute and colour shapes, the
// selection options — now lives in @voxelkloud/core, because the COPC and EPT
// drivers produce exactly the same objects and a renderer must not have to know
// which driver built one. Re-exported here so every existing import keeps
// resolving; import them from core in new code.
export type {
  DecodedArray,
  DecodedAttribute,
  DecodedColors,
  DecodedPointData,
  GpuVertexFormat,
  OriginPolicy,
  PointDataOptions,
  PointNodeRef,
  PointPositionFrame,
  PositionFormat,
  ScalarLane,
} from "@voxelkloud/core";

import type {
  DecodedPointData,
  GpuVertexFormat,
  NodeDecompress,
  OriginPolicy,
  PointDataOptions,
  PointNodeRef,
  PositionFormat,
  ScalarLane,
} from "@voxelkloud/core";

/**
 * A brotli decompressor.
 *
 * The neutral {@link NodeDecompress} under another name: the shape is
 * "decompress a whole node payload of known size", which is as true of EPT's
 * zstandard as of Potree's brotli. Kept as an alias because it is what this
 * driver's messages call it.
 */
export type BrotliDecompress = NodeDecompress;


/** `"morton"` only for position and colour under BROTLI. */
export type PointFieldCodec = "scalar" | "morton";

/** One selected field, with every addressing decision pre-resolved. */
export interface PointFieldPlan {
  readonly name: string;
  readonly role: AttributeRole | undefined;
  readonly type: PointAttributeTypeName;
  readonly numElements: number;
  readonly elementSize: number;
  /**
   * Where point 0's value for this field sits.
   * - DEFAULT — `attribute.byteOffset`, the offset within one record.
   * - BROTLI — the PREFIX WIDTH: the sum of `srcWidth` over all PRECEDING
   *   manifest attributes, selected or not. The block base is
   *   `srcOffset * numPoints`, so it depends on `numPoints` and is recomputed
   *   per node, never cached on the layout.
   */
  readonly srcOffset: number;
  /**
   * Source bytes per point for this field.
   * - DEFAULT — always `layout.stride`.
   * - BROTLI — 16 for position (morton), 8 for colour (morton), else
   *   `numElements * elementSize`.
   */
  readonly srcWidth: number;
  readonly codec: PointFieldCodec;
  /** Output components per point. */
  readonly itemSize: 1 | 2 | 3 | 4;
  /** Which array the output is written into. */
  readonly out: "f32" | "i32" | "u32" | "f64" | "i16" | "u16" | "i8" | "u8";
  readonly gpuFormat: GpuVertexFormat | undefined;
  /**
   * Task 2's precomputed float32 packing constants, COPIED VERBATIM and never
   * recomputed. `f32 = (v - offset) * scale`, with the `(max - min) || 1` guard
   * already baked in. Recomputing is exactly how the reference turns the brotli
   * fixture's degenerate gps-time (min === max === 0, potree/potree#909) into an
   * all-NaN buffer.
   */
  readonly pack:
    | { readonly offset: number; readonly scale: number }
    | undefined;
  /** Colour only. 0 or 8, decided once per source from `attribute.max`. */
  readonly shift: 0 | 8;
  /** Colour only. `Math.max(...attribute.max)`. */
  readonly declaredMax: number;
}

/**
 * The whole per-source decode plan, computed ONCE per (source, options) pair.
 *
 * PLAIN DATA and structured-cloneable: post it to a worker once, cache it there
 * by `sourceId`, and every subsequent message is just bytes plus a
 * {@link PointNodeRef}. Deliberately contains no `PotreeSource` (its
 * `transport.fetch` is a function, so structured clone throws) and no
 * `HierarchyNode` (cyclic).
 */
export interface PointRecordLayout {
  /** `source.urls.octree`. A worker's cache key. */
  readonly sourceId: string;
  readonly isBrotli: boolean;
  /**
   * Bytes per point in the blob the decoder reads.
   * - DEFAULT — `source.bytesPerPoint` (35 autzen, 18 synthetic).
   * - BROTLI — the sum of `srcWidth` over ALL manifest attributes, selected or
   *   not (47 on lion_takanawa, against a manifest `bytesPerPoint` of 41; the
   *   6-byte difference is exactly the morton padding 12->16 and 6->8).
   */
  readonly stride: number;
  /** Selected fields, in manifest order, INCLUDING position and colour. */
  readonly fields: readonly PointFieldPlan[];
  /** Index into `fields`. Position is always present. */
  readonly positionField: number;
  /** Index into `fields`, or `-1`. */
  readonly colorField: number;

  readonly quantScale: Vec3;
  readonly quantOffset: Vec3;
  readonly positionFormat: PositionFormat;
  readonly originPolicy: OriginPolicy;
  /** Resolved for `"cloud"` and `"file"`; `undefined` for `"node"`. */
  readonly origin: Vec3 | undefined;
  readonly computeBounds: boolean;
  /** Output bytes per point across all selected fields. autzen default: 16. */
  readonly bytesPerPointOut: number;

  /**
   * Tolerated anomalies, at most once per code. SOURCE level, so they live here
   * and are NOT copied onto every decoded node — which keeps a per-node worker
   * message small.
   */
  readonly warnings: readonly PotreeWarning[];
}

/**
 * Everything {@link DecodedPointData} needs and nothing it does not. Structured-
 * cloneable and transferable end to end.
 */
export interface PointDataRequest {
  readonly layout: PointRecordLayout;
  /** DEFAULT: the raw range. BROTLI: the DECOMPRESSED blob. */
  readonly buffer: ArrayBuffer;
  /**
   * Where this node's blob starts inside `buffer`. Never assume 0 — this is what
   * keeps sibling coalescing open for Task 6 without a signature change.
   */
  readonly byteOffset: number;
  readonly byteLength: number;
  readonly node: PointNodeRef;
  /** Resolved per node; equals `layout.origin` unless the policy is `"node"`. */
  readonly origin: Vec3;
  readonly maxPositionError: number;
}

/** What `fetchNodeBytes` returns. */
export interface NodeBytes {
  /** Exactly `node.byteSize` bytes, or length 0 when no request was issued. */
  readonly buffer: ArrayBuffer;
  /** `false` when `byteSize === 0` short-circuited and no request was made. */
  readonly fetched: boolean;
}


export interface LoadPointDataOptions extends PointDataOptions {
  /**
   * Aborts the octree.bin request. Propagates as the ORIGINAL `DOMException`,
   * unwrapped, exactly as in Tasks 2 and 3.
   */
  readonly signal?: AbortSignal;
  /**
   * Tier 1 of the brotli cascade. Supply this to bring your own decoder and the
   * built-in tiers are never touched. On a browser with no native brotli this is
   * the one-line fix named in the `"brotli-unavailable"` message:
   *
   * ```ts
   * const { brotliDecompress } = await import("@voxelkloud/format-potree/brotli");
   * await loadPointData(source, node, { decompress: brotliDecompress });
   * ```
   */
  readonly decompress?: BrotliDecompress;
  /** Refuse a node claiming more than this many bytes. Default 64 MiB. */
  readonly maxNodeBytes?: number;
}
