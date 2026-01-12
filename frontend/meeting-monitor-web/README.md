# Meeting Monitor Web (React + Vite)

Single page app for AI Meeting Monitor. Renders dashboard, meeting list/detail, transcripts, summaries, highlights, and actions/decisions.

## Stack at a glance
- React 19, TypeScript, Vite 7, React Router.
- Charts via Recharts; styles are plain CSS.
- Tests: Vitest + @testing-library/react + jsdom.
- Lint: ESLint 9 (React Hooks + React Refresh).

## Prereqs
- Node 18+.
- npm 

## Quick start
1) Install deps:
```bash
cd frontend/meeting-monitor-web
npm install
```
2) Configure env (copy `.env.example` to `.env` and adjust):
```env
VITE_API_BASE=http://localhost:5000          # Flask backend base
VITE_REALTIME_URL=ws://localhost:8765/ws     # WS scheduler (if using live)
VITE_REALTIME_MODE=local                     # local | ws
VITE_DATA_MODE=mock                          # mock | api (switch to api to hit backend)
VITE_KNOWLEDGE_API_BASE=http://127.0.0.1:8000 # dataProcessing base if used
```
3) Run dev server:
```bash
npm run dev 
```
Open http://127.0.0.1:5173 (localhost works too). Ensure backend CORS allows this origin.

## NPM scripts
- `npm run dev`  start Vite dev server.
- `npm run build`  type-check + production build to `dist/`.
- `npm run preview`  serve the production build locally.
- `npm run lint`  ESLint across the repo.
- `npm test`  Vitest headless run (jsdom).
- `npm run test:watch`  Vitest watch/UI.

## Environment variables 
- `VITE_API_BASE`  REST base for backend (e.g., Flask at :5000).
- `VITE_REALTIME_URL`  WebSocket endpoint (scheduler/mail updates).
- `VITE_REALTIME_MODE`  `local` (no WS) or `ws` to enable WS client.
- `VITE_DATA_MODE`  `mock` (uses local mock data) or `api` (hits backend).
- `VITE_KNOWLEDGE_API_BASE`  dataProcessing base if you call knowledge APIs directly.

## Working with data modes
- `VITE_DATA_MODE=mock`: UI uses `src/mocks/*` data; good for UI-only work.
- `VITE_DATA_MODE=api`: UI hits real backend; set `VITE_API_BASE` accordingly. Keep `USE_DUMMY_MAIL=true` on backend for easier auth/testing.

## Project layout
- `src/pages/`  top-level routes (Dashboard, Meetings, MeetingDetail, Login, Profile).
- `src/components/`  reusable UI components (cards, tables, filters, banners).
- `src/features/meeting/`  meeting-specific types/constants.
- `src/services/`  HTTP/WS clients and API helpers.
- `src/mocks/`  mock data used when `VITE_DATA_MODE=mock`.
- `src/config.ts`  reads env and exposes `CONFIG`.
- `src/index.css` / `src/App.css`  global styles.

## Testing
```bash
npm test            
npm run test:watch  
```
Tests live under `src/**/*.test.ts(x)`; React Testing Library is configured via Vitest + jsdom.

## Linting and formatting
```bash
npm run lint
```
ESLint is configured for TypeScript + React Hooks + Refresh. Fix warnings before committing; see `docs/design-and-quality.md` for known intentional keeps.

## Build & preview 
```bash
npm run build
npm run preview   
```
Deploy the `dist/` folder via Nginx or any static host. Ensure `VITE_*` vars are set at build time to match the target backend/WS endpoints.

## Troubleshooting
- Blank data in dev: set `VITE_DATA_MODE=mock` to verify UI, then switch to `api` once backend is up.
- CORS/auth issues: confirm backend `CORS_ALLOW_ORIGINS` includes your dev host/port; use seeded user in `backend/db.sql` or set `USE_DUMMY_MAIL=true`.
- WS not connecting: ensure `VITE_REALTIME_MODE=ws` and `VITE_REALTIME_URL` matches the scheduler host/port.
