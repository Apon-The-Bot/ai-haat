# AI Haat agent guide

AI Haat is a Next.js 15 App Router application using React 18, TypeScript, Prisma, NextAuth, Tailwind CSS, and server-side integrations for commerce, payments, subscriptions, email, and media.

## Fast navigation

- Route entries and API handlers: `src/app/`
- Customer-facing UI: `src/components/`, `src/app/dashboard/`, and feature route folders
- Admin UI: `src/app/admin/` and `src/components/admin/`
- Business and integration logic: `src/lib/` (commerce, auth, orders, payments, subscriptions, email, user-control, and user-intelligence)
- Reusable hooks, types, and utilities: `src/hooks/`, `src/types/`, `src/utils/`
- Database contract: `prisma/schema.prisma`
- Existing architecture and QA evidence: `docs/`
- Feature ownership and direct dependencies: `docs/architecture/FEATURE_INDEX.md`
- Cross-feature change rules: `docs/development/CHANGE_GUIDE.md`

## Safety rules

Preserve public URLs, API methods and payloads, auth/authorization checks, payment and subscription behavior, database transactions, environment variables, and visual behavior. Treat existing working-tree changes as user-owned. Do not reset or overwrite them. Keep framework-required route files in place and extract implementation only when behavior is covered.

Do not deploy, change production environment variables, apply production migrations, register production cron jobs, or send live WhatsApp messages as part of a refactor unless that action is explicitly authorized in the current task.

After completing and fully verifying any major feature or fix (passing `typecheck`, `architecture:check`, `lint`, `build`, `node scripts/check-secrets.mjs`, and `node scripts/test-auth-boundaries.mjs`), commit only the intended files cleanly and push to `origin/main` automatically unless explicitly told not to push.

## Conventions

Use the existing `@/*` alias for imports from `src`. Keep feature-specific code near its route/domain and move code to shared locations only when ownership is genuinely cross-feature. Avoid broad barrel files and new circular dependencies. Keep server-only code out of client modules. Maintain readable files; manually maintained source files must be 300 physical lines or fewer. Existing oversized files are tracked as a baseline in `docs/refactoring/BASELINE.md`; new oversized files fail the checker. Generated, vendored, lock, build, and report artifacts are excluded by the checker.

## Validation

- `npm run typecheck`
- `npm run lint` (the installed Next version may require migration if this command is unavailable)
- `npm run build`
- `npm run architecture:check`
- `node scripts/check-secrets.mjs`
- `node scripts/test-auth-boundaries.mjs` (CI `.github/workflows/security.yml` gate: whenever adding static or dynamic imports to boundary-tested routes such as `orders`, `admin/deliver`, `payment/*`, `gift/*`, update the mock dependency table in `scripts/test-auth-boundaries.mjs` before pushing)
- `npm audit --omit=dev --audit-level=high` (CI `.github/workflows/security.yml` gate)

Run targeted scripts under `scripts/` only with safe fixtures and never against production payment or customer data. Read `docs/PROJECT_MAP.md` and the relevant feature README before making a cross-cutting change.
