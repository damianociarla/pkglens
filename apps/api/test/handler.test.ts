import { afterEach, describe, expect, it, vi } from "vitest";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { handler } from "../src/handler.js";

const event = (packageSpec?: string): APIGatewayProxyEventV2 => ({
  version: "2.0",
  routeKey: "GET /v1/analyze",
  rawPath: "/v1/analyze",
  rawQueryString: packageSpec ? `package=${encodeURIComponent(packageSpec)}` : "",
  headers: {},
  requestContext: { accountId: "", apiId: "", domainName: "", domainPrefix: "", http: { method: "GET", path: "/v1/analyze", protocol: "HTTP/1.1", sourceIp: "127.0.0.1", userAgent: "vitest" }, requestId: "test", routeKey: "GET /v1/analyze", stage: "$default", time: "", timeEpoch: 0 },
  isBase64Encoded: false,
  ...(packageSpec ? { queryStringParameters: { package: packageSpec } } : {}),
} as APIGatewayProxyEventV2);

afterEach(() => vi.unstubAllGlobals());

describe("API handler", () => {
  it("rejects a missing package", async () => {
    const result = await handler(event(), {} as never, () => undefined) as { statusCode: number };
    expect(result.statusCode).toBe(400);
  });

  it("returns an analyzed package", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      name: "tiny-package",
      "dist-tags": { latest: "1.0.0" },
      versions: { "1.0.0": { name: "tiny-package", version: "1.0.0", dist: { unpackedSize: 100 } } },
      time: { "1.0.0": "2026-08-01T00:00:00.000Z" },
    }), { status: 200 })));

    const result = await handler(event("tiny-package"), {} as never, () => undefined) as { statusCode: number; body?: string };
    expect(result.statusCode).toBe(200);
    expect(JSON.parse(result.body ?? "{}").packageName).toBe("tiny-package");
  });
});
