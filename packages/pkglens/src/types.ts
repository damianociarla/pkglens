export type RiskLevel = "low" | "medium" | "high";
export type SignalSeverity = "safe" | "info" | "warning" | "danger";

export interface PackageSignal {
  id: string;
  label: string;
  summary: string;
  severity: SignalSeverity;
  evidence?: string[];
}

export interface PackageMetrics {
  directDependencies: number;
  optionalDependencies: number;
  installScripts: number;
  unpackedSize: number | null;
  fileCount: number | null;
}

export interface PackageLinks {
  npm: string;
  repository: string | null;
  tarball: string | null;
  attestations: string | null;
}

export interface PackageAnalysis {
  packageName: string;
  version: string;
  description: string | null;
  riskScore: number;
  riskLevel: RiskLevel;
  publishedAt: string | null;
  deprecated: string | null;
  license: string | null;
  provenance: boolean;
  metrics: PackageMetrics;
  signals: PackageSignal[];
  links: PackageLinks;
}

export interface RegistryDistribution {
  tarball?: string;
  integrity?: string;
  shasum?: string;
  unpackedSize?: number;
  fileCount?: number;
  attestations?: {
    url?: string;
    provenance?: { predicateType?: string };
  };
}

export interface RegistryVersion {
  name: string;
  version: string;
  description?: string;
  license?: string;
  deprecated?: string;
  repository?: string | { type?: string; url?: string; directory?: string };
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  dist?: RegistryDistribution;
}

export interface RegistryPackument {
  name: string;
  description?: string;
  "dist-tags"?: Record<string, string>;
  versions?: Record<string, RegistryVersion>;
  time?: Record<string, string>;
}
