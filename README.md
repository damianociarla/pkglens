# PkgLens

Know what `npm install` is about to do.

PkgLens is an open-source TypeScript CLI, analysis library, serverless API, and web interface for inspecting public npm package metadata before installation. It surfaces lifecycle scripts, native-code indicators, dependency weight, maintenance signals, and npm provenance without executing package code.

## Try it

The public web app is deployed at [damianociarla.github.io/pkglens](https://damianociarla.github.io/pkglens/).

```bash
npx pkglens esbuild@latest
```

## Repository layout

- `packages/pkglens`: dependency-free analyzer and CLI
- `apps/api`: AWS Lambda HTTP handler
- `apps/web`: Vite documentation and live analysis site
- `infra/aws`: CloudFormation for AWS bootstrap and API resources

## Architecture

The site is hosted on GitHub Pages. Its live form calls an Amazon API Gateway HTTP API backed by an ARM64 Lambda. API Gateway throttles requests, Lambda concurrency is capped, logs expire after 14 days, and no database or continuously running server is used.

Deployments use GitHub Actions OIDC, so GitHub stores no long-lived AWS credentials. The reusable bootstrap stack creates a private, lifecycle-managed artifact bucket and least-privilege roles; the application stack owns only the API and Lambda.

## Local development

```bash
npm ci
npm run typecheck
npm test
VITE_API_URL=https://your-api-id.execute-api.eu-west-1.amazonaws.com npm run dev
```

Build everything with:

```bash
PUBLIC_BASE_PATH=/pkglens/ \
VITE_PUBLIC_SITE_URL=https://damianociarla.github.io/pkglens/ \
VITE_API_URL=https://your-api.example.com \
npm run build
```

## AWS bootstrap

Authenticate with the configured AWS SSO profile, then run:

```bash
aws sso login --profile portfolio-bootstrap
AWS_PROFILE=portfolio-bootstrap AWS_REGION=eu-west-1 ./infra/aws/deploy-bootstrap.sh
```

Add the three stack outputs as GitHub Actions repository variables named `AWS_ARTIFACT_BUCKET`, `AWS_ROLE_ARN`, and `AWS_LAMBDA_ROLE_ARN`; also add `AWS_REGION=eu-west-1`. Every merge to `main` then tests, deploys the API through CloudFormation, builds the site with the live API URL, and publishes GitHub Pages.

## Security

PkgLens analyzes registry metadata only. A low score is context, not a security guarantee. See [SECURITY.md](SECURITY.md) for responsible disclosure.

MIT © Damiano Ciarla
