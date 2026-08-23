import type { ChildIndex } from "@voxelkloud/core";

// Potree's node naming. NOT neutral: EPT keys a node `D-X-Y-Z` and COPC keys
// it `level-x-y-z`, so the string a node is called is a per-format decision
// even though the octree subdivision underneath is identical.
// Matches the reference loader's `current.name + childIndex` node naming
// (e.g. "r" -> "r3" -> "r31").
export function childNodeName(
  parentName: string,
  childIndex: ChildIndex,
): string {
  return `${parentName}${childIndex}`;
}

// Standard 10-bit-per-axis "magic bits" interleave: 30-bit output stays a
// safe 32-bit int, plenty for a 32^3 occupancy grid (see DecoderWorker.js's
