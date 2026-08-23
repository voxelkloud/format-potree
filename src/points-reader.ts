// The Potree driver's side of the neutral point seam.
//
// A thin adapter, and deliberately so: `createPointLayout` and `loadPointData`
// already did this work, and the only thing missing was a shape a renderer
// could hold without naming this package. What it adds is the plan-once
// discipline — one layout per cloud rather than one per node — which the
// previous call site achieved by threading a layout through by hand.

import type {
  DecodedPointData,
  OpenPointsOptions,
  PointNodeRef,
  PointReader,
  ReadPointsOptions,
} from "@voxelkloud/core";
import { createPointLayout } from "./point-data-layout.js";
import { loadPointData } from "./point-data.js";
import type { PointCloudSource } from "./types.js";
import type { PointRecordLayout } from "./point-data-types.js";

/** A Potree reader also exposes the record layout it planned. */
export interface PotreePointReader extends PointReader {
  readonly layout: PointRecordLayout;
}

/**
 * Open a reader over one Potree cloud.
 *
 * `options.decompress` is the brotli hook: on a browser with no native brotli a
 * BROTLI cloud needs one, and this is where it is supplied once instead of on
 * every node request.
 */
export function openPotreePoints(
  source: PointCloudSource,
  options: OpenPointsOptions = {},
): PotreePointReader {
  const layout = createPointLayout(source, options);

  return {
    layout,

    hasPayload(node) {
      // `byteSize === 0` is Potree's way of saying "this node has no payload of
      // its own" — 47 such nodes on autzen.
      const ref = node as unknown as PointNodeRef;
      return (ref.byteSize ?? 0) > 0 && ref.numPoints > 0;
    },

    packingFor(name) {
      return layout.fields.find((f) => f.name === name)?.pack;
    },

    read(node: PointNodeRef, read: ReadPointsOptions = {}): Promise<DecodedPointData> {
      return loadPointData(
        source,
        node,
        {
          ...options,
          ...(read.signal !== undefined ? { signal: read.signal } : {}),
          ...(read.computeBounds !== undefined
            ? { computeBounds: read.computeBounds }
            : {}),
        },
        layout,
      );
    },

    dispose() {
      // Nothing retained: the layout is plain data and every request took its
      // own signal.
    },
  };
}
