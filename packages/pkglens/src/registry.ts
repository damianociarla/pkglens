import { analyzePackageVersion, resolveVersion } from "./analyzer.js";
import { parsePackageSpec } from "./spec.js";
import type { PackageAnalysis, RegistryPackument } from "./types.js";

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export async function inspectPackage(
  packageSpec: string,
  fetcher: FetchLike = fetch,
): Promise<PackageAnalysis> {
  const { name, selector } = parsePackageSpec(packageSpec);
  const endpoint = `https://registry.npmjs.org/${encodeURIComponent(name)}`;
  const response = await fetcher(endpoint, {
    headers: { Accept: "application/json" },
  });
  if (response.status === 404) throw new Error(`Package “${name}” was not found on npm.`);
  if (!response.ok) throw new Error(`npm registry returned ${response.status}. Try again shortly.`);
  const packument = await response.json() as RegistryPackument;
  const manifest = resolveVersion(packument, selector);
  return analyzePackageVersion(manifest, packument.time?.[manifest.version] ?? null);
}
