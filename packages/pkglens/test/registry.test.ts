import { describe, expect, it, vi } from "vitest";
import { inspectPackage } from "../src/registry.js";

describe("inspectPackage", () => {
  it("fetches registry metadata without executing package code", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({
      name: "fixture",
      "dist-tags": { latest: "1.0.0" },
      versions: {
        "1.0.0": {
          name: "fixture",
          version: "1.0.0",
          license: "MIT",
          repository: "https://github.com/example/fixture",
          dist: { unpackedSize: 1_000, fileCount: 3 },
        },
      },
      time: { "1.0.0": "2026-08-01T00:00:00.000Z" },
    }), { status: 200 }));

    const result = await inspectPackage("fixture", fetcher);
    expect(fetcher).toHaveBeenCalledOnce();
    expect(result.packageName).toBe("fixture");
    expect(result.metrics.fileCount).toBe(3);
  });

  it("reports missing packages clearly", async () => {
    const fetcher = vi.fn(async () => new Response("not found", { status: 404 }));
    await expect(inspectPackage("missing", fetcher)).rejects.toThrow("was not found");
  });
});
