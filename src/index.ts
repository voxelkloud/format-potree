// @voxelkloud/format-potree — the Potree v2 driver.
//
// One format among several. It reads `metadata.json` / `hierarchy.bin` /
// `octree.bin` and produces the NEUTRAL contracts from @voxelkloud/core, so
// nothing downstream of the source object knows which driver built it.
//
// The vocabulary this speaks — bounding boxes, attributes, transport, warnings,
// the source contract, octree and Morton math — lives in @voxelkloud/core and
// is shared with every other driver. What is here is what is genuinely Potree:
// the manifest schema, the 22-byte hierarchy record, the `r047` node naming,
// and the DEFAULT/BROTLI point-record encodings.

export { potreeFormat } from "./format.js";

export { loadPotreeSource } from "./load.js";
export { parsePotreeSource } from "./parse.js";
export { resolvePotreeUrls } from "./urls.js";
export { createHierarchy, loadHierarchy } from "./hierarchy.js";
export { createPointLayout } from "./point-data-layout.js";
export {
  createPointDataRequest,
  decodePointData,
} from "./point-data-decode.js";
export { fetchNodeBytes } from "./point-data-fetch.js";
export { decompressNodeBytes } from "./point-data-brotli.js";
export { loadPointData } from "./point-data.js";
export { openPotreePoints } from "./points-reader.js";
export type { PotreePointReader } from "./points-reader.js";

export {
  HIERARCHY_NODE_BYTE_SIZE,
  HIERARCHY_NODE_FIELD_OFFSET,
  HierarchyNodeType,
} from "./potree-record.js";
export type { HierarchyNodeRecord } from "./potree-record.js";
export { childNodeName } from "./node-name.js";

export type {
  HierarchyMetadata,
  PotreeEncoding,
  PotreeMetadata,
} from "./metadata.js";

export type {
  BrotliDecompress,
  DecodedArray,
  DecodedAttribute,
  DecodedColors,
  DecodedPointData,
  GpuVertexFormat,
  LoadPointDataOptions,
  NodeBytes,
  OriginPolicy,
  PointDataOptions,
  PointDataRequest,
  PointFieldCodec,
  PointFieldPlan,
  PointNodeRef,
  PointPositionFrame,
  PointRecordLayout,
  PositionFormat,
  ScalarLane,
} from "./point-data-types.js";

export type {
  CreateHierarchyOptions,
  ExpandOptions,
  HierarchyChildren,
  HierarchyChunkRef,
  HierarchyFailure,
  HierarchyNode,
  HierarchyNodeState,
  HierarchyOptions,
  HierarchyStats,
  LoadHierarchyOptions,
  PotreeHierarchy,
} from "./hierarchy-types.js";

export type { ResolvePotreeUrlsOptions } from "./urls.js";
export type { LoadPotreeOptions } from "./load.js";
export type {
  PotreeSource,
  PotreeUrls,
  PotreeWarning,
  PotreeWarningCode,
} from "./types.js";

// The renderer's tests still import these three under their old names. They go
// away before 1.0, once those do.
/** @deprecated Renamed to {@link parsePotreeSource}. */
export { parsePotreeSource as parsePointCloudSource } from "./parse.js";
/** @deprecated Renamed to {@link PotreeSource}. */
export type { PotreeSource as PointCloudSource } from "./types.js";
/** @deprecated Renamed to {@link PotreeHierarchy}. */
export type { PotreeHierarchy as PointCloudHierarchy } from "./hierarchy-types.js";
