# Elysia Frontend

![Elysia](./public/logo.svg)

Elysia is a Next.js 16 application providing the full user interface for the Elysia AI platform. It covers authentication, multi-tenant session management, real-time AI chat, data collection management, file ingestion, model configuration, evaluation, and role-based administration. It communicates exclusively with the Bun/Elysia backend through an Eden-typed client.

---

## Tech Stack

**Framework & Core**

| Library      | Version          | Purpose                               |
| ------------ | ---------------- | ------------------------------------- |
| Next.js      | 16 (App Router)  | Framework, routing, SSR/static export |
| React        | 19               | Component model                       |
| TypeScript   | 7 (`tsc` native) | Type safety (`strict: true`)          |
| Tailwind CSS | 4                | Utility-first styling                 |
| Bun          | latest           | Package manager & dev runtime         |

**UI Components**

- **Radix UI** — accessible, unstyled primitives (dialog, dropdown, tabs, toast, select, etc.)
- **shadcn/ui** — pre-styled component layer on top of Radix UI, under `src/components/ui/`
- **Framer Motion** — animations and transitions
- **TanStack Query** — server state, one query/mutation hook per domain
- **Eden** — end-to-end typed backend client (`src/lib/eden.ts`)
- **React Markdown + React Syntax Highlighter** — chat message rendering

**3D & Visualization**

- **Three.js / React Three Fiber / Drei / Postprocessing** — 3D scenes and globe visualizations
- **Recharts** — data charts
- **XYFlow React** — node-based flow diagrams

---

## Requirements

- **Bun** ≥ 1.4 (the workspace pins the version in its lockfile)
- A running instance of the Elysia backend (port 3000)
- Modern browser with ES2020+ support

---

## Getting Started

### Standard (with backend)

```bash
# 1. Install dependencies
cd frontend
bun install

# 2. Configure environment
cp .env.example .env.local
# Set NEXT_PUBLIC_BACKEND_URL=http://localhost:3000

# 3. Start the dev server (port 3001)
bun run dev
```

Then visit `http://localhost:3001`.

> There is no mock mode: every call goes to the real backend through Eden
> (`src/lib/eden.ts`), so the backend must be running.

---

## Project Structure

```
frontend/
├── app/                              # Next App Router only: routing, layouts, metadata
│   ├── [locale]/                     # Locale segment — pages compose a view from src/views/
│   ├── dashboard/                    # Authenticated shell route
│   ├── api/og/                       # The one Next Route Handler (OG image)
│   ├── layout.tsx                    # Root layout — provider tree assembly
│   ├── globals.css                   # Tailwind entry
│   └── manifest.ts, robots.ts, sitemap.ts, llms*.txt
├── src/
│   ├── features/                     # One folder per product area (components + local logic)
│   │   ├── admin/ chat/ auth/ configuration/ data-import/ debugging/
│   │   ├── evaluation/ explorer/ landing/ presets/ settings/ theme/ threejs/
│   │   └── …                         # kebab-case files; `chat/` holds displays, nodes, contexts
│   ├── views/                        # Top-level page compositions (chat-page, data-page, …)
│   ├── contexts/                     # React context providers (auth, session, socket, …)
│   ├── components/                   # Cross-feature pieces: app-shell, layout, navigation,
│   │   └── ui/                       # shadcn/ui primitives (aliases point here)
│   ├── domain/                       # Shared types and pure rules (chat, displays, settings,
│   │   ├── config/                   # theme, objects, payloads) — no React, no fetch
│   │   └── display/
│   ├── hooks/                        # use-api-error-handler, use-globe-settings, use-mobile, …
│   └── lib/                          # Transport and utilities: eden.ts, api/, queries/,
│       ├── queries/                  #   api-client.ts (legacy), auth*, config, i18n/, utils
│       └── i18n/
├── locales/                          # i18n JSON resources (@locales/* alias)
└── public/                           # Static assets (logo, icons, images)
```

Aliases: `@/*` → `src/*`, `~/*` → `app/*`, `@locales/*` → `locales/*`.

---

## Features

### Authentication & Multi-Tenancy

- JWT-based login and registration
- Session management with automatic token refresh
- Role-based access: Owner, Admin, Member, Viewer, Guest
- Role-scoped settings panels (Owner / Admin / User)

### AI Chat

- Real-time conversation with configurable AI models
- Multiple display modes (text, flow, structured output)
- Stack mode and single-model mode switching
- Node-based flow display for multi-step reasoning

### Data Collections & File Ingestion

- Create, browse, and delete data collections
- Multi-step file import pipeline: upload → embedder config → preview → progress tracking
- Collection analysis and metadata management
- File record management with download support

### Model & Agent Configuration

- Named configuration profiles with sidebar navigation
- Per-collection embedder settings
- Agent pipeline configuration
- Stack mode slider for multi-model composition
- Tree-based settings view for advanced config

### Administration (Owner / Admin only)

- Admin dashboard with tenant overview
- Model provider management
- API key configuration
- Storage and Weaviate connection settings
- Timeout and logging configuration

### Evaluation & Feedback

- AI output evaluation workflows
- Feedback submission and review
- Evaluation history browsing

### Developer Tools

- Globe and 3D visualizations
- Rate limit dialog with user guidance
- Internal debugging panel

---

## Available Scripts

```bash
bun run dev              # Dev server on port 3001
bun run build            # Production build
bun run build:clean      # Clean build (removes .next/ and out/ first)
bun run build:static     # Static export build (NEXT_PUBLIC_IS_STATIC=true)
bun run build:proxy      # Proxy-mode build
bun run export           # Export static files to backend static dir
bun run assemble         # Static build + export in one step
bun run assemble:clean   # Clean static build + export
bun run start            # Start production server
bun run typecheck        # tsc --noEmit
bun run lint             # Run ESLint
bun run format:check     # Prettier check
bun test                 # Unit tests (bun:test)
bun run test:e2e         # Playwright end-to-end suite
```

---

## Environment Variables

Create `frontend/.env.local` (never commit this file):

| Variable                  | Required | Description                                                   |
| ------------------------- | -------- | ------------------------------------------------------------- |
| `NEXT_PUBLIC_BACKEND_URL` | Yes      | Base URL of the Elysia backend (e.g. `http://localhost:3000`) |
| `NEXT_PUBLIC_API_URL`     | Yes      | Same as above — used by `api-client.ts` and settings hooks    |
| `NEXT_PUBLIC_API_TIMEOUT` | No       | API call timeout in ms (default: `10000`)                     |
| `NEXT_PUBLIC_IS_STATIC`   | No       | Set to `true` for static export / GitHub Pages builds         |
| `NEXT_PUBLIC_PROXY_MODE`  | No       | Set to `true` for proxy-mode builds                           |
| `NEXT_PUBLIC_G_KEY`       | No       | Google Analytics 4 measurement ID (leave empty to disable)    |

---

## Architecture Notes

### Context Provider Tree

The root layout (`app/layout.tsx`) assembles a minimal provider tree. Only what is needed for the login screen is mounted at root level — heavy feature providers are composed inside the pages that need them:

```
AuthProvider → ToastProvider → SessionProvider → ModeProvider → StackModeProvider → children
```

Collection, Conversation, Socket, Processing, and Evaluation providers are scoped to their respective page trees.

### Transport (Eden + TanStack Query)

`frontend/src/lib/eden.ts` is the typed client: `treaty<App>()` against the backend's own `App` type, so a route rename breaks the build instead of a request. Reads and writes are TanStack Query hooks in `src/lib/queries/` (one file per domain). The older `src/lib/api/` functions are thin Eden wrappers the current components still call; `src/lib/api-client.ts` is the remaining legacy transport and is being retired, so new code must not import it.

### Routing

Navigation is handled client-side via `RouterContext` without full page reloads. Next.js App Router manages auth-gated layout boundaries; internal view switching (Chat ↔ Data ↔ Settings ↔ Admin) happens through context state.

### Role-Based UI

Page-level and component-level rendering is gated by the role from `SessionContext`. Admin pages and Owner-only settings are not rendered for lower-privilege roles — the server also enforces these constraints independently.

### Fonts

- **Space Grotesk** (`--font-text`) — body and UI text
- **Manrope** (`--font-heading`) — headings and display text

---

## Contributing

1. Branch off `main`: `<type>/<short-description>` (`feat/`, `fix/`, `chore/`, `docs/`, …).
2. Run `bun run lint` — zero errors **and** zero warnings.
3. Run `bun run build` — must exit clean before opening a pull request.
4. Open a pull request against `main` with a clear description of what changed and why.

> **Build gate:** TypeScript errors, missing imports, and broken component contracts are all caught at build time. The PR will not be accepted if the build fails.
