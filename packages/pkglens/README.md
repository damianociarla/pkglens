# PkgLens

Inspect an npm package before you install it. PkgLens highlights lifecycle scripts, native code indicators, dependency weight, maintenance signals, and npm provenance without executing package code.

```bash
npx pkglens sharp@latest
```

Use JSON output in CI or other tools:

```bash
npx pkglens vite@latest --json
```

PkgLens performs a static metadata inspection. A low score is not a security guarantee, and a high score is not proof that a package is malicious.

Website: <https://damianociarla.github.io/pkglens/>

Source: <https://github.com/damianociarla/pkglens>
