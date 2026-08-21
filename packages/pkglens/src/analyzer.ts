import type {
  PackageAnalysis,
  PackageSignal,
  RegistryPackument,
  RegistryVersion,
  RiskLevel,
  SignalSeverity,
} from "./types.js";

const LIFECYCLE_SCRIPTS = ["preinstall", "install", "postinstall"] as const;
const NATIVE_PATTERN = /(?:node-gyp|node-pre-gyp|prebuild-install|cmake-js|\.node\b|node-addon-api)/i;
const NETWORK_PATTERN = /(?:curl\s|wget\s|https?:\/\/)/i;

interface WeightedSignal extends PackageSignal {
  weight: number;
}

export function analyzePackageVersion(
  manifest: RegistryVersion,
  publishedAt: string | null,
  now = new Date(),
): PackageAnalysis {
  const scripts = manifest.scripts ?? {};
  const lifecycle = LIFECYCLE_SCRIPTS.filter((name) => Boolean(scripts[name]));
  const allDependencyNames = [
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.optionalDependencies ?? {}),
  ];
  const scriptCommands = Object.values(scripts);
  const nativeEvidence = [
    ...allDependencyNames.filter((name) => NATIVE_PATTERN.test(name)),
    ...scriptCommands.filter((command) => NATIVE_PATTERN.test(command)),
  ];
  const networkEvidence = lifecycle
    .map((name) => scripts[name])
    .filter((command): command is string => Boolean(command && NETWORK_PATTERN.test(command)));
  const directDependencies = Object.keys(manifest.dependencies ?? {}).length;
  const optionalDependencies = Object.keys(manifest.optionalDependencies ?? {}).length;
  const unpackedSize = manifest.dist?.unpackedSize ?? null;
  const fileCount = manifest.dist?.fileCount ?? null;
  const provenance = Boolean(manifest.dist?.attestations?.provenance);
  const repository = normalizeRepository(manifest.repository);
  const ageInDays = publishedAt
    ? Math.max(0, Math.floor((now.getTime() - new Date(publishedAt).getTime()) / 86_400_000))
    : null;

  const signals: WeightedSignal[] = [
    lifecycle.length
      ? signal("lifecycle", "Install lifecycle", `${lifecycle.join(", ")} executes during installation.`, "danger", 30, lifecycle.map((name) => `${name}: ${scripts[name]}`))
      : signal("lifecycle", "Install lifecycle", "No preinstall, install, or postinstall scripts.", "safe", 0),
    nativeEvidence.length
      ? signal("native", "Native code", "Native build or prebuilt binary indicators detected.", "warning", 16, unique(nativeEvidence))
      : signal("native", "Native code", "No common native build indicators in package metadata.", "safe", 0),
    networkEvidence.length
      ? signal("network", "Install-time network", "A lifecycle script appears to contact the network.", "danger", 24, networkEvidence)
      : signal("network", "Install-time network", "No explicit network command in lifecycle scripts.", "safe", 0),
    provenance
      ? signal("provenance", "Release provenance", "npm provenance attestation is available.", "safe", 0)
      : signal("provenance", "Release provenance", "No npm provenance attestation was found.", "info", 5),
    manifest.deprecated
      ? signal("deprecated", "Package status", "This release is marked as deprecated by its publisher.", "danger", 35, [manifest.deprecated])
      : signal("deprecated", "Package status", "This release is not marked as deprecated.", "safe", 0),
    ageInDays !== null && ageInDays > 730
      ? signal("maintenance", "Release freshness", `Published ${formatAge(ageInDays)} ago.`, "warning", 12)
      : signal("maintenance", "Release freshness", ageInDays === null ? "Publish date unavailable." : `Published ${formatAge(ageInDays)} ago.`, ageInDays === null ? "info" : "safe", ageInDays === null ? 3 : 0),
    unpackedSize !== null && unpackedSize > 10_000_000
      ? signal("size", "Installed footprint", `${formatBytes(unpackedSize)} unpacked.`, "warning", 8)
      : signal("size", "Installed footprint", unpackedSize === null ? "Unpacked size unavailable." : `${formatBytes(unpackedSize)} unpacked.`, unpackedSize === null ? "info" : "safe", unpackedSize === null ? 2 : 0),
    directDependencies + optionalDependencies > 100
      ? signal("dependencies", "Dependency surface", `${directDependencies + optionalDependencies} direct and optional dependencies.`, "warning", 8)
      : signal("dependencies", "Dependency surface", `${directDependencies} direct · ${optionalDependencies} optional.`, "info", 0),
    manifest.license
      ? signal("license", "License", manifest.license, "safe", 0)
      : signal("license", "License", "No license declared in package metadata.", "warning", 10),
    repository
      ? signal("repository", "Source repository", "Repository metadata is declared.", "safe", 0)
      : signal("repository", "Source repository", "No source repository declared.", "warning", 6),
  ];

  const riskScore = Math.min(100, signals.reduce((total, item) => total + item.weight, 0));
  const riskLevel: RiskLevel = riskScore >= 45 ? "high" : riskScore >= 18 ? "medium" : "low";

  return {
    packageName: manifest.name,
    version: manifest.version,
    description: manifest.description ?? null,
    riskScore,
    riskLevel,
    publishedAt,
    deprecated: manifest.deprecated ?? null,
    license: manifest.license ?? null,
    provenance,
    metrics: {
      directDependencies,
      optionalDependencies,
      installScripts: lifecycle.length,
      unpackedSize,
      fileCount,
    },
    signals: signals.map(({ weight: _weight, ...item }) => item),
    links: {
      npm: `https://www.npmjs.com/package/${manifest.name}/v/${manifest.version}`,
      repository,
      tarball: manifest.dist?.tarball ?? null,
      attestations: manifest.dist?.attestations?.url ?? null,
    },
  };
}

export function resolveVersion(packument: RegistryPackument, selector: string): RegistryVersion {
  const version = packument.versions?.[selector]
    ? selector
    : packument["dist-tags"]?.[selector];
  if (!version) throw new Error(`Version or tag “${selector}” was not found for ${packument.name}.`);
  const manifest = packument.versions?.[version];
  if (!manifest) throw new Error(`Metadata for ${packument.name}@${version} is unavailable.`);
  return manifest;
}

function signal(
  id: string,
  label: string,
  summary: string,
  severity: SignalSeverity,
  weight: number,
  evidence?: string[],
): WeightedSignal {
  return evidence?.length
    ? { id, label, summary, severity, weight, evidence }
    : { id, label, summary, severity, weight };
}

function normalizeRepository(repository: RegistryVersion["repository"]): string | null {
  const raw = typeof repository === "string" ? repository : repository?.url;
  if (!raw) return null;
  return raw
    .replace(/^git\+/, "")
    .replace(/^git:\/\/github\.com\//, "https://github.com/")
    .replace(/\.git$/, "");
}

function unique(values: string[]): string[] {
  return [...new Set(values)].slice(0, 8);
}

function formatAge(days: number): string {
  if (days < 60) return `${days} days`;
  if (days < 730) return `${Math.round(days / 30)} months`;
  return `${(days / 365).toFixed(1)} years`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1_000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${(bytes / 1_000).toFixed(1)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
