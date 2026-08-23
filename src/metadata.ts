import type { BoundingBox, Vec3 } from "@voxelkloud/core";

// The Potree v2 `metadata.json` schema. Format-specific by construction: a
// COPC file has no `hierarchy.firstChunkSize` and an EPT manifest has no
// `encoding`. Neutral vocabulary — Vec3, BoundingBox, attribute type widths —
// lives in @voxelkloud/core and is shared with every other driver.

export interface HierarchyMetadata {
  /**
   * Byte length of the FIRST chunk of hierarchy.bin, starting at offset 0. The
   * only entry point into the hierarchy, and the only field of this object any
   * reference client reads.
   *
   * Real: 5654 = 257 * 22. Synthetic: 198 = 9 * 22 (the whole file).
   */
  readonly firstChunkSize: number;

  /**
   * HINT ONLY — never load-bearing. Zero readers in the reference client.
   * Truthful in the real fixture (4) and nonsense in the synthetic one (100,
   * for a 2-level tree). Task 3 MUST derive chunk layout from proxy records
   * alone.
   */
  readonly stepSize?: number;

  /** HINT ONLY. Max node level, 0-based (real: 7, i.e. 8 levels). */
  readonly depth?: number;
}

/**
 * `"DEFAULT"` and `"UNCOMPRESSED"` both mean raw interleaved fixed-stride
 * records; `"BROTLI"` means per-attribute compressed blocks with a completely
 * different on-disk layout.
 *
 * Open on purpose: PotreeConverter stores `--encoding` verbatim with zero
 * validation, and every reference client branches only on `=== "BROTLI"`. An
 * unrecognised value must parse (with a warning), not fail.
 */
export type PointCloudEncoding =
  | "DEFAULT"
  | "BROTLI"
  | "UNCOMPRESSED"
  | (string & {});

/**
 * The validated, defaulted Potree v2 manifest — everything except the
 * attribute list.
 */
export interface PointCloudMetadata {
  /**
   * `"2.0"` in both fixtures. Never read by any reference client (format
   * dispatch there is by filename). Defaults to `""` when absent.
   */
  readonly version: string;
  /** Defaults to `""`. */
  readonly name: string;
  /** Defaults to `""` — which is also what the converter actually emits. */
  readonly description: string;
  /**
   * Total point RECORDS in octree.bin. Inner nodes hold a subsampled layer that
   * is NOT duplicated in descendants, so this is the true record count:
   * `points * bytesPerPoint === octree.bin length` holds exactly in both
   * fixtures. Defaults to 0 (with a warning) when absent.
   */
  readonly points: number;
  /**
   * Opaque proj4/WKT string — NEVER parsed. PotreeConverter `master` hardcodes
   * this to `""` regardless of the source data. Defaults to `""`.
   */
  readonly projection: string;
  readonly hierarchy: HierarchyMetadata;
  /**
   * Position DECODE offset: `absolute[i] = stored[i] * scale[i] + offset[i]`.
   *
   * A DIFFERENT quantity from `boundingBox.min` (the scene origin), even though
   * PotreeConverter currently makes them elementwise equal. The reference keeps
   * them as two separate values and so do we. Never conflate.
   */
  readonly offset: Vec3;
  /** Position quantization scale. No component may be 0. */
  readonly scale: Vec3;
  /**
   * Root-node point spacing in CRS units; child spacing is `parent / 2` per
   * level. Read from the manifest, NEVER derived: it equals `side/128` exactly
   * in the real fixture but is 16x off in the synthetic one (1.25 vs 0.078125),
   * and the synthetic fixture is a supported input.
   */
  readonly spacing: number;
  /**
   * The CUBIC octree bounds in absolute CRS units. Feed THIS to
   * `childBoundingBox` — anything else desyncs traversal from the server.
   *
   * NOT the tight extent of the data: in the real fixture the cube is
   * 4655.510000000009 on all three axes while the true Z extent is 209.12, a
   * 22x overshoot. See `PointCloudSource.tightBoundingBox`.
   */
  readonly boundingBox: BoundingBox;
  readonly encoding: PointCloudEncoding;
}
