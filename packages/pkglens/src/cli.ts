#!/usr/bin/env node
import process from "node:process";
import { formatBytes, inspectPackage } from "./index.js";

const HELP = `PkgLens — inspect npm packages before you install them

Usage:
  pkglens <package[@version]> [--json]

Examples:
  pkglens sharp
  pkglens vite@latest
  pkglens @types/node@latest --json
`;

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    console.log(HELP);
    return;
  }
  const packageSpec = args.find((arg) => !arg.startsWith("-"));
  if (!packageSpec) throw new Error("Missing package name.");
  const analysis = await inspectPackage(packageSpec);
  if (args.includes("--json")) {
    console.log(JSON.stringify(analysis, null, 2));
    return;
  }

  const level = analysis.riskLevel.toUpperCase();
  console.log(`\n${analysis.packageName}@${analysis.version}`);
  console.log(`Risk ${analysis.riskScore}/100 · ${level}`);
  console.log("─".repeat(56));
  for (const signal of analysis.signals) {
    const mark = signal.severity === "safe" ? "✓" : signal.severity === "danger" ? "✕" : signal.severity === "warning" ? "!" : "·";
    console.log(`${mark} ${signal.label.padEnd(22)} ${signal.summary}`);
  }
  console.log("─".repeat(56));
  const size = analysis.metrics.unpackedSize === null ? "unknown size" : formatBytes(analysis.metrics.unpackedSize);
  console.log(`${analysis.metrics.directDependencies} direct dependencies · ${size} unpacked`);
  console.log(`npm: ${analysis.links.npm}\n`);
  if (analysis.riskLevel === "high") process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(`PkgLens failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
});
