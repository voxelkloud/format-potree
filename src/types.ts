import type { BoundingBox, PointCloudSourceBase, PointCloudWarning } from "@voxelkloud/core";
import type { PointCloudMetadata } from "./metadata.js";


/**
 * Fully resolved absolute URLs, computed once at load. Tasks 3 and 4 read these
 * and never re-derive anything. Plain strings, so they are JSON-serialisable,
 * structured-cloneable, and already the type `fetch` wants.
 */
export interface PointCloudUrls {
  /** Directory URL. Always ends with `/`. Query and fragment stripped. */
  readonly base: string;
  readonly metadata: string;
  readonly hierarchy: string;
  readonly octree: string;
}

/**
 * The only two attributes with a non-generic decode path in the reference
 * decoder. Deliberately a closed 2-member union, not an open taxonomy:
 * everything else (intensity, classification, gps-time, ...) goes down the
 * generic branch and is found by name via `attributesByName`.
 *
 * Assigned by exact-name membership, which collapses three aliases the
 * reference scatters across two files:
 *   position: "position" | "POSITION_CARTESIAN"
 *   color:    "rgb" | "rgba" | "RGBA"

/**
 * Anomalies THIS FORMAT can produce. A closed union on purpose: half of
 * these — `unknown-encoding`, `unexpected-version` — mean nothing to a COPC
 * or EPT reader, so they belong to the driver and not to the vocabulary.
 */
export type PotreeWarningCode =
  /** `version` absent, unparseable, or `"2.y"` with `y !== 0`. */
  | "unexpected-version"
  /** `encoding` outside {DEFAULT, BROTLI, UNCOMPRESSED}; kept verbatim. */
  | "unknown-encoding"
  /** `points` absent; defaulted to 0. */
  | "missing-point-count"
  /**
   * `size !== numElements * typeSize` or `elementSize !== typeSize`. The
   * canonical table wins; the message carries both numbers.
   */
  | "declared-size-mismatch"
  /**
   * `min[0] === max[0]` on a scalar with `elementSize > 4`; `normalization` was
   * synthesised with a denominator of 1.
   */
  | "degenerate-range"
  /** `min[i] > max[i]`; values copied verbatim regardless. */
  | "inverted-range"
  /**
   * Per-attribute `scale` not all-1 or `offset` not all-0 — exactly where the
   * reference decoder is silently wrong, since it reads neither.
   */
  | "non-identity-attribute-transform"
  /** `int64`/`uint64`; parses fine, Task 4 will throw. */
  | "undecodable-attribute-type"
  /** Two attributes share a name; `attributesByName` keeps the FIRST. */
  | "duplicate-attribute-name"
  /**
   * No attribute with `role === "position"`; `tightBoundingBox` falls back to
   * the cubic box.
   */
  | "missing-position-attribute"
  /**
   * Axis extents differ by more than a 1e-6 relative epsilon. Octree
   * subdivision halves each axis independently and is only valid on a cube.
   */
  | "non-cubic-bounding-box"
  /** The position attribute's min/max escapes `boundingBox`. */
  | "tight-bounds-outside-bounding-box"
  /**
   * `hierarchy.firstChunkSize` is not a multiple of 22 (the node record size).
   * Warned, not thrown — Task 3 fails loudly on a bad value.
   */
  | "suspicious-first-chunk-size"
  /**
   * A hierarchy record has `byteSize === 0` but claims `numPoints > 0`;
   * `numPoints` was forced to 0 (potree/potree#1125 — "some inner nodes
   * erroneously report >0 points"; `byteSize` is the trustworthy field). Task 4
   * must additionally issue NO request for such a node.
   */
  | "zero-byte-node"
  /**
   * `numPoints * bytesPerPoint !== byteSize` on a non-BROTLI source: the
   * hierarchy and the manifest's attribute list disagree about the record
   * stride, which is a Task 4 decode-garbage bug caught for free at parse time.
   * Gated on `!isBrotli` — a BROTLI `byteSize` is a COMPRESSED length, and 0 of
   * 117 brotli records satisfy the identity against 4378/4378 uncompressed.
   */
  | "stride-mismatch"
  /**
   * After full expansion, the sum of `numPoints` does not equal
   * `metadata.points`. Not fatal: every node's byte range is still
   * self-describing, so this poisons the LOD budget rather than the bytes.
   */
  | "point-count-mismatch"
  /**
   * The server answered 200 to a Range request. The body was the whole file and
   * has been adopted as the resident buffer, so every remaining chunk is served
   * from memory. Turns potree/potree#1078 — a swallowed TypeError plus an
   * unbounded per-frame retry storm — into a working viewer and one actionable
   * line naming the host.
   */
  | "range-requests-ignored"
  /**
   * The whole-file hierarchy prefetch was skipped or failed (over
   * `maxPrefetchBytes`, or the request errored), so the loader fell back to
   * per-chunk Range requests. This is why you might see 192 requests, not 1.
   */
  | "hierarchy-prefetch-skipped"
  /**
   * `cubicSide / min(scale) > 2 ** 23`, so float32 positions cannot hold one
   * quantization step even relative to the cloud origin. The message names the
   * computed worst-case error in metres and points at `positionFormat: "int32"`
   * and `origin: "node"`. autzen measures 2^18.83 — a factor of 18 of headroom.
   */
  | "position-precision-degraded"
  /**
   * A uint16 colour attribute declares `max <= 255`, which is genuinely
   * undecidable between 8-bit-stored-in-16 and a very dark 16-bit source.
   * Passthrough (no shift) is chosen.
   */
  | "ambiguous-color-range"
  /** The colour attribute's type is neither uint8 nor uint16. */
  | "unexpected-color-type"
  /**
   * The position attribute's type is not int32. It is read through its declared
   * type rather than the reference's hardcoded getInt32.
   */
  | "unexpected-position-type"
  /**
   * A selected BROTLI attribute has `numElements > 1` and is neither position
   * nor colour. Both of those are special-cased in the converter's writer, so a
   * third special case cannot be ruled out from the fixtures; the naive
   * `numElements * elementSize` width is assumed and the length identity
   * adjudicates.
   */
  | "unverified-brotli-attribute";

/** @deprecated Renamed to {@link PotreeWarningCode}. */
export type PointCloudWarningCode = PotreeWarningCode;

/** The neutral warning shape, narrowed to this format's codes. */
export type PotreeWarning = PointCloudWarning<PotreeWarningCode>;

/**
 * Everything Tasks 3-7 need about a point cloud, minus its actual points.
 *
 * Deeply frozen (the `ReadonlyMap` excepted — a Map's contents cannot be
 * frozen; it is readonly by type only). Nothing here triggers I/O and nothing
 * is mutated after construction.
 *
 * Every field except `transport` is structured-cloneable. The Task-4 decode
 * worker never needs `transport`: the main thread issues the Range request and
 * posts the ArrayBuffer plus `attributes`, `bytesPerPoint` and
 * `metadata.scale`/`offset`.
 */
export interface PointCloudSource extends PointCloudSourceBase {
  /**
   * The validated, defaulted manifest. Reach through this for `points`,
   * `spacing`, `scale`, `offset`, `boundingBox`, `hierarchy.firstChunkSize`,
   * `encoding`, `projection`, `name`. Not duplicated onto this object.
   */
  readonly metadata: PointCloudMetadata;
  readonly urls: PointCloudUrls;
  /**
   * Sum of every attribute's `byteSize`: the per-point record stride.
   *
   * @remarks DEFAULT/UNCOMPRESSED only. Never derive a point count from a byte
   * length when `isBrotli`.
   */
  readonly bytesPerPoint: number;
  /**
   * The ONLY encoding predicate any caller should branch on. Every reference
   * client compares `=== "BROTLI"` and any other comparison is a bug.
   */
  readonly isBrotli: boolean;
  /** Tolerated anomalies, in document order. Empty for both fixtures. */
  readonly warnings: readonly PotreeWarning[];
}
