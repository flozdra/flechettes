# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev          # Start dev server (exposed on LAN via --host)
pnpm build        # Production build
pnpm generate     # Static site generation
pnpm lint         # ESLint
pnpm typecheck    # vue-tsc --noEmit
pnpm test         # Vitest (engines, commands, migration; fake-indexeddb)
```

Validate changes with `pnpm typecheck && pnpm lint && pnpm test`.

## Architecture

**Fléchettes** is a dart game scoring PWA — a fully client-side SPA (`ssr: false`) built with Nuxt 4 + Vue 3. Data is stored in **Dexie (IndexedDB)** using an **event-log model** (state and stats are derived from events, never stored) — see `CONTEXT.md` and `docs/adr/`. Games from the old localStorage version are imported by `app/core/migration/`.
