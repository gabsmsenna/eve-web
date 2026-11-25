# Repository Guidelines

## Project Structure

Eve Web is a local-first personal dashboard built with Next.js App Router, React, and TypeScript. Find Hoje in `app/page.tsx`, module pages under `app/agenda/`, `app/estudos/`, and `app/leitura/`, and Google Calendar OAuth handlers under `app/api/google-calendar/`. Shared components live in `components/`, with shadcn/ui primitives in `components/ui/`. Put date handling, validation, storage, and integration logic in `lib/`. Playwright specs live in `tests/`. Serve web assets from `public/` and keep original artwork in `assets/eve/`. See `PRODUCT.md` for scope and `DESIGN.md` for visual guidance.

## Development Commands

Use Node.js 24 or later and pnpm.

- `pnpm install --frozen-lockfile` installs the locked dependencies.
- `pnpm dev` serves Eve at `http://127.0.0.1:3001`. Securo uses port 3000.
- `pnpm typecheck` checks TypeScript without emitting files.
- `pnpm build` creates a production build. Run `pnpm start` to serve it locally on port 3001.

## Coding Style

Use two-space indentation, double quotes, and semicolons in TypeScript. Use kebab-case for module filenames, PascalCase for React components, and the `@/` alias for imports from the repository root. Keep client components limited to code that needs browser APIs or interactivity. Reuse existing Tailwind theme classes and UI primitives. Write user-facing text in Brazilian Portuguese and use `lib/dates.ts` for the app’s São Paulo date handling.

## Testing

Name browser tests `tests/<feature>.spec.ts` and use descriptive behavior-based titles. Prefer Playwright role and label locators. Run `pnpm exec playwright install chromium` once, then run `pnpm build` and `pnpm test:e2e`. Playwright starts the built app on port 3017. Set `EVE_CHROMIUM_PATH` to use an existing Chromium installation.

## Commits and Pull Requests

Use short, imperative commit subjects. In pull requests, describe the behavior change, report the checks you ran, link the related issue when available, and include screenshots for visible changes.

## Local Configuration

Use `.env.example` as the reference for `.env.local`. Keep OAuth credentials server-side and out of version control. Match the Google OAuth redirect URI to the exact local origin and port documented in `README.md`.
