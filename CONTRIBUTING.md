# Contributing

PkgLens welcomes focused issues and pull requests. Please open an issue before a large behavioral change.

## Development

Use Node.js 20 or newer, then run:

```bash
npm ci
npm run typecheck
npm test
VITE_API_URL=http://localhost:3000 npm run dev
```

Pull requests must keep the analyzer deterministic, avoid executing package code, and include tests for scoring changes.
