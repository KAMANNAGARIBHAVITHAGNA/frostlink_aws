# FrostLink — GitHub Actions CI/CD Guide

All CI/CD runs natively in **GitHub Actions** (zero Jenkins, zero permanent AWS access keys).

| Workflow | Trigger | Purpose |
|---|---|---|
| [ci.yml](.github/workflows/ci.yml) | Push / PR to `main` | Django 22 tests, Bun typecheck & Next.js build, secret/XSS/SQLi scan, `cfn-lint` |
| [aws-ci.yml](.github/workflows/aws-ci.yml) | PR to `main` | Django tests, Bun build, `sam validate --region ap-south-1` |
| [aws-deploy.yml](.github/workflows/aws-deploy.yml) | Merge/push to `main` (backend/infra paths) or manual dispatch | Runs tests → builds SAM → authenticates via **AWS OIDC** → deploys `frostlink-production` → smoke tests `/api/v1/health` |
| [cd.yml](.github/workflows/cd.yml) | Manual `workflow_dispatch` | Safe dry-run (`dry_run: true` default) for manual `demo`/`prod` checks |

## Safe Defaults
- Pull requests trigger **CI only** — never deploy AWS resources.
- If `AWS_DEPLOY_ROLE_ARN` is not yet configured in the `production` GitHub Environment, `aws-deploy.yml` logs a notice and exits cleanly without touching AWS.
- Failed tests block deployment before `sam deploy` runs.
- Protect `main` in GitHub Branch Protection Rules so merges require passing CI checks.
