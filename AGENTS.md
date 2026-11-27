# Repository Guidelines

## Project Structure

Eve Web is a local-first personal dashboard built with React 19, Vite, and TypeScript on the frontend and NestJS in the `api/` workspace. Find Hoje in `app/page.tsx`, frontend routes in `app/main.tsx`, module pages under `app/`, and the Google Calendar integration under `api/src/google-calendar/`. Shared components live in `components/`, with shadcn/ui primitives in `components/ui/`. Put date handling, validation, browser storage, and shared API contracts in `lib/`. Playwright specs live in `tests/`. Serve web assets from `public/` and keep original artwork in `assets/eve/`. See `PRODUCT.md` for scope and `DESIGN.md` for visual guidance.

## Development Commands

Use Node.js 24 or later and pnpm.

- `pnpm install --frozen-lockfile` installs the locked dependencies.
- `pnpm dev` serves the frontend at `http://127.0.0.1:3001`. Securo uses port 3000.
- `pnpm dev:api` starts NestJS on port 3002. The frontend proxies `/api/` to that service.
- `pnpm typecheck` checks TypeScript without emitting files.
- `pnpm build` builds both services. Run `pnpm start` and `pnpm start:api` in separate terminals to run the builds locally.

## Coding Style

Use two-space indentation, double quotes, and semicolons in TypeScript. Use kebab-case for module filenames, PascalCase for React components, and the `@/` alias for imports from the repository root. Reuse existing Tailwind theme classes and UI primitives. Write user-facing text in Brazilian Portuguese and use `lib/dates.ts` for the app’s São Paulo date handling.

## Testing

Follow test-driven development (TDD) for behavior changes: write or update a test that captures the expected behavior, run it and confirm it fails for the intended reason, implement the change, then rerun the test and confirm it passes. Add regression coverage for bug fixes, and update tests when requirements change. Name browser tests `tests/<feature>.spec.ts` and use descriptive behavior-based titles. Prefer Playwright role and label locators. Run `pnpm exec playwright install chromium` once, then run `pnpm build` and `pnpm test:e2e`. Playwright starts the built frontend on port 3017 and the API on port 3018. Set `EVE_CHROMIUM_PATH` to use an existing Chromium installation.

## Commits and Pull Requests

Use Conventional Commits for commit messages, following `<type>(<scope>): <description>` (for example, `feat(calendar): add event reminders` or `fix(auth): handle expired sessions`). Keep the description short and imperative. In pull requests, describe the behavior change, report the checks you ran, link the related issue when available, and include screenshots for visible changes.

## Local Configuration

Use `.env.example` as the reference for `.env.local`. Keep OAuth credentials server-side and out of version control. Match the Google OAuth redirect URI to the exact local origin and port documented in `README.md`.
