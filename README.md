# Riot Companion Helper

> Opens Blitz when League of Legends, Valorant or Teamfight Tactics starts, and closes it when you stop playing.

[![Version](https://img.shields.io/github/v/release/hideoneric/riot-companion-helper?label=version&color=7c5cbf)](https://github.com/hideoneric/riot-companion-helper/releases/latest)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11-blue)](https://github.com/hideoneric/riot-companion-helper/releases/latest)
[![CI](https://github.com/hideoneric/riot-companion-helper/actions/workflows/ci.yml/badge.svg)](https://github.com/hideoneric/riot-companion-helper/actions/workflows/ci.yml)

Riot Companion Helper is a small Windows tray app. It watches for League of Legends, Valorant and Teamfight Tactics (TFT) and starts your companion apps (Blitz, Porofessor, or anything else) when a game opens. When no game needs them, it closes them again.

**[Website](https://hideoneric.github.io/riot-companion-helper/) · [Download](https://github.com/hideoneric/riot-companion-helper/releases/latest)**

## Features

- Starts up to four companion apps, each tied to any mix of League of Legends, Valorant and TFT.
- Closes each app when none of its games are running. You can turn this off per app.
- Finds a standard Blitz install on first launch.
- Accepts `.exe` files and `.lnk` shortcuts.
- Runs in the system tray and can start with Windows, hidden.
- Updates itself and waits until no game is running before it restarts.
- Installs per user, with no admin rights.

## Installation

1. Download `riot-companion-helper-x.y.z-setup.exe` from [Releases](https://github.com/hideoneric/riot-companion-helper/releases/latest) and run it.
2. Open the app. Click **Add** next to Blitz, or **Browse** to pick a different program.
3. Open **Settings** with the gear at the top right and turn on **Start with Windows** if you want it always running.

Closing the window keeps the app running in the tray. Use **Quit** in the tray menu to exit.

## Settings

| Setting                       | What it does                                                                                                                                        | Default   |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Companion apps                | The programs to start. Each has its own on/off switch, games, and process name.                                                                     | None      |
| Opens with                    | Which games start this app.                                                                                                                         | All games |
| Close when no game is running | Closes the app whenever none of its games are open, even if you started it yourself.                                                                | On        |
| Process name                  | The process the app looks for to tell whether the companion app is open. Taken from the file name for `.exe` files; shortcuts (`.lnk`) need it set. | From file |
| Games (Settings)              | Turns automation on or off for League of Legends, Valorant and TFT.                                                                                 | On        |
| Monitoring (home screen)      | Pauses everything. Also in the tray menu.                                                                                                           | On        |
| Check every                   | 1, 2, 3, 5 or 10 seconds.                                                                                                                           | 3 seconds |
| Start with Windows            | Registers the app to start when you sign in.                                                                                                        | Off       |
| Start hidden in the tray      | Keeps the window closed at startup.                                                                                                                 | Off       |

Settings are stored in `%APPDATA%\Riot Companion Helper\config.json`.

## How it works

The app keeps one hidden PowerShell process open and asks it for the running process names on every check, which takes about 4 ms. It doesn't use `tasklist.exe` because that is blocked on some machines. Starting a fresh PowerShell for every check would cost about 300 ms of CPU each time.

On each check, for every enabled companion app:

- If one of its games just started and the app isn't open, it starts the app.
- If none of its games are running and **Close when no game is running** is on, it closes every process with the app's process name (`taskkill /IM <name> /F /T`).

If the process list can't be read three times in a row, the app shows a tray notification and does nothing until reading works again.

## Development

Requires Windows, Node.js 22 and npm.

```bash
git clone https://github.com/hideoneric/riot-companion-helper.git
cd riot-companion-helper
npm install
npm run dev
```

| Command             | What it does                                            |
| ------------------- | ------------------------------------------------------- |
| `npm run dev`       | Starts the app with hot reload.                         |
| `npm run check`     | Runs typecheck, lint and tests. CI runs the same steps. |
| `npm test`          | Runs the Vitest suite.                                  |
| `npm run build`     | Builds main, preload and renderer into `out/`.          |
| `npm run build:win` | Builds the NSIS installer into `dist/`.                 |
| `npm run icon`      | Regenerates the app icon in `resources/` and `docs/`.   |
| `npm run launch`    | Starts the last build without the dev server.           |

Packaging needs [Windows Developer Mode](ms-settings:developers) turned on, or electron-builder fails to create symlinks.

### Layout

| Path                           | Contents                                                                         |
| ------------------------------ | -------------------------------------------------------------------------------- |
| `src/main/index.ts`            | App entry: window, tray, single-instance lock, wiring.                           |
| `src/main/poller.ts`           | Decides when to start and close companion apps.                                  |
| `src/main/process-detector.ts` | Long-lived PowerShell process that lists running processes.                      |
| `src/main/launcher.ts`         | Starts apps through the Windows shell, closes them with `taskkill`, finds Blitz. |
| `src/main/settings-store.ts`   | Validates and stores settings with `electron-store`.                             |
| `src/main/ipc-handlers.ts`     | IPC handlers the window calls.                                                   |
| `src/main/updater.ts`          | Background updates through GitHub releases.                                      |
| `src/main/tray.ts`             | Tray icon and menu.                                                              |
| `src/preload/index.ts`         | The typed `window.api` bridge.                                                   |
| `src/shared/types.ts`          | Types and helpers used by every process.                                         |
| `src/renderer/src/`            | The React UI.                                                                    |
| `tests/`                       | Vitest tests. Electron and child processes are mocked.                           |
| `docs/`                        | The GitHub Pages site.                                                           |

### Releasing

1. Bump the version: `npm version x.y.z`.
2. Build: `npm run build:win`.
3. Create the GitHub release with all three files from `dist/`. electron-updater needs `latest.yml` and the blockmap to find and download updates.

```bash
gh release create vX.Y.Z \
  dist/riot-companion-helper-X.Y.Z-setup.exe \
  dist/riot-companion-helper-X.Y.Z-setup.exe.blockmap \
  dist/latest.yml \
  --title "vX.Y.Z" --notes "..."
```

## Tech stack

Electron 39, React 19, TypeScript 5, electron-vite, electron-store 8, electron-updater, electron-builder (NSIS).
