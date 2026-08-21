import type { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { inspectPackage } from "pkglens";

const maxPackageSpecLength = 230;
const cache = new Map<string, { expiresAt: number; analysis: Awaited<ReturnType<typeof inspectPackage>> }>();
const cacheTtlMs = 5 * 60 * 1_000;

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  if (event.requestContext.http.method === "OPTIONS") return response(204, null);

  const packageSpec = event.queryStringParameters?.package?.trim();
  if (!packageSpec) return response(400, { error: "The package query parameter is required." });
  if (packageSpec.length > maxPackageSpecLength) return response(400, { error: "The package spec is too long." });

  try {
    const cached = cache.get(packageSpec);
    const analysis = cached && cached.expiresAt > Date.now()
      ? cached.analysis
      : await inspectPackage(packageSpec, fetchWithTimeout);
    if (!cached || cached.expiresAt <= Date.now()) {
      cache.set(packageSpec, { analysis, expiresAt: Date.now() + cacheTtlMs });
    }
    return response(200, analysis, { "Cache-Control": "public, max-age=300, s-maxage=3600" });
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "Analysis failed.";
    const isClientError = /not found|Invalid|Unknown|does not expose/i.test(message);
    return response(isClientError ? 404 : 502, { error: message });
  }
};

async function fetchWithTimeout(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  return fetch(input, { ...init, signal: AbortSignal.timeout(8_000) });
}

function response(statusCode: number, body: unknown, headers: Record<string, string> = {}) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
    body: body === null ? undefined : JSON.stringify(body),
  };
}
