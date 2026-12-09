# Riot Companion Helper

A Windows-only Electron tray app. It watches for League of Legends (`LeagueClient.exe`), Valorant (`VALORANT.exe`) and Teamfight Tactics (`TFTClient.exe`, its own client), starts configured companion apps such as Blitz when a bound game opens, and closes them when none of their games run.

Stack: Electron 39, electron-vite 5, React 19, TypeScript 5, electron-store 8, electron-updater, electron-builder (NSIS, x64).

## Commands

```bash
npm install
npm run dev        # app with hot reload
npm run check      # typecheck + lint (zero warnings) + tests; run before every commit
npm run build      # out/
npm run build:win  # dist/ installer
```

## Layout

- `src/main/`: main process. `poller.ts` owns every start and close decision. `process-detector.ts` keeps one PowerShell process alive for process lists. `launcher.ts` starts apps through `shell.openPath` and closes them with `taskkill /IM`. `settings-store.ts` validates all settings, both from disk and from the renderer. `index.ts` wires these together.
- `src/preload/index.ts`: the `window.api` bridge. Its `Api` type is the renderer's contract.
- `src/shared/types.ts`: types and pure helpers shared by main, preload and renderer.
- `src/renderer/src/`: React UI. `lib/use-app-data.ts` holds all IPC state. `lib/status.ts` builds the status text and is unit tested.
- `tests/`: Vitest in a Node environment. Mock `electron`, `electron-store` and `child_process`.
- `docs/`: the GitHub Pages site only.

## Rules

- Never point tests or manual runs at real processes such as Blitz. Use made-up image names. The poller closes matching processes.
- When you run the app by hand, pass `--user-data-dir=<temp dir>` so the real settings and startup registration stay untouched.
- A new IPC channel needs a handler in `ipc-handlers.ts` and a typed method in `src/preload/index.ts`.
- A new setting needs a default and validation in `sanitizeSettings` (`settings-store.ts`) and a test.
- Keep the poller free of Electron imports so it stays unit-testable.
- Commit messages follow Conventional Commits: `<type>(<scope>): <description>`.
- Never commit secrets or `.env` files.

## Release assets

Every GitHub release for this app must include the Windows installer `.exe` and `latest.yml`.
When packaging succeeds, upload these files from `dist/` to the matching GitHub release:

- `riot-companion-helper-<version>-setup.exe`
- `riot-companion-helper-<version>-setup.exe.blockmap`
- `latest.yml`

Do not publish a release as complete until `latest.yml` points at the same installer version as the tag.
