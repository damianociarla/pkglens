import { describe, expect, it } from "vitest";
import { parsePackageSpec } from "../src/spec.js";

describe("parsePackageSpec", () => {
  it("defaults unscoped packages to latest", () => {
    expect(parsePackageSpec("vite")).toEqual({ name: "vite", selector: "latest" });
  });

  it("parses explicit versions", () => {
    expect(parsePackageSpec("sharp@0.35.3")).toEqual({ name: "sharp", selector: "0.35.3" });
  });

  it("parses scoped packages and tags", () => {
    expect(parsePackageSpec("@types/node@latest")).toEqual({ name: "@types/node", selector: "latest" });
  });

  it("rejects malformed scoped names", () => {
    expect(() => parsePackageSpec("@types")).toThrow("Scoped packages");
    expect(() => parsePackageSpec("@scope/pkg/extra")).toThrow("Invalid");
    expect(() => parsePackageSpec("@scope/pkg@../../latest")).toThrow("Invalid");
  });
});
