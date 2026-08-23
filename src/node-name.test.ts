import { describe, expect, it } from "vitest";
import { childNodeName } from "./node-name.js";

describe("childNodeName", () => {
  it("appends the child index to the parent name", () => {
    expect(childNodeName("r", 0)).toBe("r0");
    expect(childNodeName("r3", 5)).toBe("r35");
  });
});
