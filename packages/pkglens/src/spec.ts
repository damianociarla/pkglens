export interface ParsedPackageSpec {
  name: string;
  selector: string;
}

export function parsePackageSpec(value: string): ParsedPackageSpec {
  const input = value.trim();
  if (!input) throw new Error("Enter a package name, for example vite or @types/node@latest.");

  if (input.startsWith("@")) {
    const slash = input.indexOf("/");
    if (slash < 2) throw new Error("Scoped packages must use the format @scope/name.");
    const versionSeparator = input.lastIndexOf("@");
    const hasSelector = versionSeparator > slash;
    const name = hasSelector ? input.slice(0, versionSeparator) : input;
    const selector = hasSelector ? input.slice(versionSeparator + 1) : "latest";
    if (!/^@[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/i.test(name) || !isValidSelector(selector)) {
      throw new Error("Invalid package specification.");
    }
    return { name, selector };
  }

  const versionSeparator = input.lastIndexOf("@");
  const hasSelector = versionSeparator > 0;
  const name = hasSelector ? input.slice(0, versionSeparator) : input;
  const selector = hasSelector ? input.slice(versionSeparator + 1) : "latest";
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(name) || !isValidSelector(selector)) throw new Error("Invalid package specification.");
  return { name, selector };
}

function isValidSelector(selector: string): boolean {
  return /^[a-z0-9][a-z0-9._+-]*$/i.test(selector);
}
