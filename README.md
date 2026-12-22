# Miunit Awake

A small Mac and Windows app that keeps the computer awake while AI agents work. It is the Keep
Awake feature of [Miunit](https://miunit.com) as a tool of its own; Miunit does not need to be
installed.

## Modes

| Mode                        | Best for                              | What it does                                                                 |
| --------------------------- | ------------------------------------- | ---------------------------------------------------------------------------- |
| Off                         | Following the system                  | The computer sleeps by its own settings.                                     |
| While agents work (default) | A balance of work and power           | Stays awake while an agent is in the middle of a turn.                       |
| Always                      | Remote access, like a personal server | Stays awake as long as the app runs. The screen can still turn off and lock. |
| Always, screen on           | Computer Use                          | Also keeps the display on, for agents that use the screen.                   |

Closing the window leaves the app in the menu bar or system tray. Quitting it releases the system
request. It never changes the system's power settings.

## Sleep check

`Check` on the main page answers "what is keeping this computer awake?": a one-line summary, the
power settings that count, and every app, sound or command that holds off sleep right now. It only
looks and never stops anything. Short activity of macOS itself (Bluetooth, Handoff, the delay before
the screen turns off) is listed apart and does not count, because it ends by itself.

- Mac: reads `pmset -g` and `pmset -g assertions`. No permission needed.
- Windows: reads the settings with `powercfg /q`. The list itself (`powercfg /requests`) is shown to
  administrators only, so Windows asks first, and only when you choose `Show full list`.

## Languages

English, Simplified Chinese, French, Japanese, Spanish, Brazilian Portuguese and German. The app follows
the system language; it can also be chosen at the top of the window. The texts are in `src/locales`.

## Permissions

None to keep the computer awake: no administrator rights, no Accessibility access, no agent setup. Sleep is held off with the
standard system request (Electron's `powerSaveBlocker`).

## How it knows that an agent is working

Every 15 seconds, and only in `While agents work`, it looks at the session records agents keep in
the home folder and reads the end of the recent ones to see whether the last turn is still open
(`src/main/agents.ts`, `src/main/turns.ts`). It only reads, and it makes no network requests.

Works best with Claude Code, Codex and Antigravity. Cursor, GitHub Copilot CLI and Gemini CLI are
checked too, but Cursor and Gemini CLI do not always record that a turn ended, and the newer Cursor
CLI (Grok Build) is not seen. Use `Always` when it matters.

- The records do not tell a slow command from a turn that waits for approval, so an open turn
  counts for up to 60 minutes after its last record. After that the computer may sleep.
- Work that continues after a turn has ended, such as a background command, is not counted.
- Agents inside WSL, containers or other computers are not seen. Nor is GitHub Copilot in VS
  Code.
- The formats are not a published contract. If an agent changes its format, its sessions count
  only while they are being written (5 minutes).

## Limits

- Closing the lid, choosing Sleep and an empty battery still put the computer to sleep.
- On Windows laptops with Modern Standby, Windows itself may end the request on battery power after
  the screen turns off. Keep the computer plugged in for long tasks.

## Development

Needs Node 22.18 or later.

```bash
npm install
npm start          # build and run
npm test
npm run typecheck
npm run dist:mac   # release/*.dmg for Apple silicon and Intel
npm run dist:win   # release/*.exe installer on Windows, a zip to unpack and run on a Mac
npm run icons      # redraw the menu bar and tray icons
```

Without a certificate these builds are for local use: macOS and Windows warn when someone else opens
them.

### Releases

Each platform is built, signed and uploaded on its own system, from committed code:

```bash
npm run release:mac                # tests, builds, signs, notarizes and checks the installers
npm run publish:mac -- --dry-run   # checks and lists what would be uploaded
npm run publish:mac                # uploads them and checks the files online
```

`release:win` and `publish:win` do the same on Windows. Raise the version in `package.json` first: a
published version is never replaced. The credentials are read from files outside this repository, in
`~/.miunit-release`:

- `mac.env`: `MIUNIT_MAC_SIGN_IDENTITY`, `APPLE_API_KEY`, `APPLE_API_KEY_ID`, `APPLE_API_ISSUER` and,
  for a separate signing keychain, `MIUNIT_MAC_SIGN_KEYCHAIN`
- `win.env`: `MIUNIT_WINDOWS_SIGNTOOL`, `MIUNIT_WINDOWS_SIGNING_DLIB`,
  `MIUNIT_WINDOWS_SIGNING_METADATA`, and the Azure sign-in unless `az login` was used
- `r2.env`: `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`

## License

The code is available under the [MIT License](LICENSE). The Miunit name and logo, including the app
icon, are not covered by it: please use your own name and icon if you distribute a changed version.
