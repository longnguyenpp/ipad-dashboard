# iPad dashboard

Turns an iPad (or any browser on the same Wi-Fi) into a status screen and button deck for this PC.
Needs Windows 11 and Node.js 24 or newer, no packages to install.

- Start: `start-dashboard.vbs`. It opens the page on this PC with the address and PIN for the iPad. The first start creates `config.json` from `config.example.json`.
- Autostart: put a shortcut to `start-dashboard.vbs` in the Startup folder (`shell:startup`) with `/quiet` after its path, so that the page does not open each time. Turn it off in Task Manager > Startup apps.
- Stop: "Kết nối iPad" > "Tắt bàn điều khiển" on this PC.
- Unpair every device and get a new PIN: stop, delete `state.json`, start.

## Buttons

On this PC, open the page and click "Chỉnh nút": drag to reorder, click a button to change it, then save. The previous file is
kept as `config.backup.json`. The iPad cannot edit buttons.

Or edit `config.json` by hand; open pages update when it is saved. Each button has a `label` and one of:

| Field | Does |
|---|---|
| `"open": "..."` | Opens a program, file, folder, URL or `shell:AppsFolder\<AppID>` (IDs: `Get-StartApps`). Optional `"args": ["..."]`. With `"process": "Code"` it switches to the running app instead; tap again for its next window. With `"tab": "Zalo"` it goes to an open Edge, Chrome or Brave tab whose title contains that text (case matters), and opens a new one only if there is none. |
| `"keys": "ctrl+shift+m"` | Presses keys in whatever window is active on the PC. |
| `"action": "lock"` | Locks the PC. |
| `"action": "mute"` or `"mic"` | Switches the sound or the microphone off and on. The button turns red while it is off. |
| `"action": "playpause"` | Plays or pauses the current media. The button shows which. |
| `"action": "output"` | Sends the sound back to the speakers or headphones used before, and lists them all to choose from. The button shows where the sound goes. |
| `"action": "claude"` | Shows what Claude said last, see below. |
| `"action": "clawd"` | Not a button but a picture as wide as two, see below. |

Optional:

- `"confirm": true` asks for a second tap.
- `"color"`: blue, aqua, violet, orange, yellow, magenta, green, red.
- `"icon"`: `"logo"` for the icon of the app or web site, or of Claude for its button (site icons are kept in `site-icons/`),
  an emoji, or a name from `icons` in `public/app.js`, drawn in white on a tile in the button's `color`.

Backslashes in JSON are doubled: `"C:\\Projects"`. Changing `port` needs a restart, and the same change in `start-dashboard.vbs`.

## Theme and language

The button at the right end of the header switches between a dark, a light, a glass and a dark glass theme (or the device's own
setting) and between Vietnamese and English. Every device remembers its own choice. The rest screen is always dark.

Texts are written in Vietnamese in the code and translated by `public/english.js`. Button names in `config.json` show as typed,
except the usual ones listed there, such as "Khóa máy". Logos that are plain white or plain black are inverted where they
would not show.

## Sound bar

The bar above the buttons has previous, next, the volume and what is playing, with its cover. It also offers play, mute and the
microphone as long as the deck has no button for them. Swiping sideways anywhere on it changes the volume.
Tapping the cover or the title opens the browser tab (Edge, Chrome or Brave) or the app it plays in.

## Claude sessions

A bar at the top tells when a session waits for an answer (yellow), was stopped by an error (red, with the reason: usage limit,
Claude servers, connection, login or a session that got too long) or has finished (green), on the rest screen too. If Claude
asks a question with choices, tapping it shows them on the iPad, see below; otherwise it brings the VS Code window of the
session to the front on the PC. The bar goes away once the session was opened, or its window was in front while the PC was in
use, and after 15 minutes for a finished one. The "claude" button shows on the iPad what Claude said last.

On the iPad a card on top also tells it, like a notification, unless the screen was touched in the last three seconds or the
session is in front on the PC. A tap does the same as on the bar, a swipe puts it away (a question still waits in the bar). It stays
until then, or until the PC has dealt with it; of several, the next one lies underneath. "Khi Claude xong hoặc hỏi" under theme
and language turns the cards off. What was opened closes two minutes after the last touch. Nothing can be read or answered while
the PC is locked.

### Answering questions

When Claude asks a question with choices, the iPad can answer it. This needs a hook in `~/.claude/settings.json`:

```json
"hooks": {
  "PermissionRequest": [
    { "matcher": "AskUserQuestion", "hooks": [{ "type": "http", "url": "http://127.0.0.1:8790/api/question", "timeout": 86400 }] }
  ]
}
```

VS Code shows the question as usual, and whichever is answered first counts. While the dashboard is not running, nothing changes.
Sessions that are already open notice the hook too. The iPad can only pick among the choices; typing another answer needs the PC.

Often Claude just writes its options as text, which gives no buttons. A few lines in `~/.claude/CLAUDE.md` change that for new
sessions:

```markdown
When a reply ends with a choice for me to make (numbered options, a yes/no go-ahead), ask it with the AskUserQuestion tool
instead of writing the options as plain text. First write the explanation and your recommendation as normal text, then ask.
```

## Clawd

A small pixel room with Clawd, the mascot of Claude Code. It types while Claude runs, holds up a sign when a session waits
(yellow), stopped with an error (red) or has finished (green) and for unread Teams messages (violet, with their number),
dances to music, walks about when there is nothing to do and falls asleep after a minute of that. The window shows the
weather and the time of day. Tapping Clawd only pleases it. It stands still if the device is set to reduce motion.

Around Vietnamese holidays the room is decorated and Clawd wears something to match: New Year, Tết, Valentine's Day, Women's Day
(8 March and 20 October), Hùng Kings' Day, 30 April, 1 May, 1 June, 2 September, Mid-Autumn, Halloween, Teachers' Day and
Christmas. "Trang trí" in the button editor picks one for good or none (`"season"` in `config.json`: `"none"` or a name from
`public/seasons.js`, which also has the dates).

Clawd belongs to Anthropic. `public/clawd.js` is fan art drawn for this project, which has no connection with Anthropic.

## Press counts

The PC page shows how often each button was pressed under "Thống kê". The counts are kept per day in `stats.json`, on this PC
only; delete the file while the dashboard is stopped to start over.

## Rest screen

When the PC is locked, or idle for `restAfterMinutes` (default 5, 0 turns it off) with nothing playing and no app using the
microphone, the iPad shows a dim clock with weather, unread Teams messages and Claude status. It also appears after a minute
without a connection. Locking shows it at once, otherwise it waits until two minutes after the last touch. Touching the iPad
brings the buttons back for two minutes; using the PC brings them back at once.

After five minutes of that with the PC locked, off or out of reach, the screen goes black and the page stops keeping the iPad
awake. The iPad then locks itself after the time set under Settings > Display & Brightness > Auto-Lock.

## Weather

The panel says when rain is likely to start or stop within twelve hours (a chance of 50 % or more), on the rest screen too.
Tapping it shows the temperature and the chance of rain hour by hour, until the next tap or for 30 seconds.

`weather` in `config.json` sets the place (`name`, `latitude`, `longitude`); remove it to hide the panel. Data comes from
[Open-Meteo](https://open-meteo.com) (CC BY 4.0), refreshed every 15 minutes while a page is open.

## How it works

- `server.js` serves the page, keeps five minutes of history and streams samples to it.
- `agent.ps1` is a PowerShell child process that reads the sensors and carries out taps. It sleeps while no page is open.
- Tapping a Claude topic brings its VS Code window to the front, maximized on the main screen. Tapping it while it is in front
  there puts the window back where it was, or in free room on the second screen if it was on the main screen all along.
  The window is found by its title, so this needs the topic's own tab name to be in the title.
- Claude topics come from `~/.claude/sessions`, an internal format that a Claude Code update may change. Ticks made in the older `claude-topics-widget`, if it is installed next to this folder, show up here, read only.

- What Claude said last comes from the conversation files in `~/.claude/projects`, also an internal format. They are only read when
  a page asks, for a session that is open, and nothing of them is stored or logged.
- Switching the sound output uses `IPolicyConfig`, the undocumented interface behind the sound settings of Windows. The device for
  calls moves along if it was the same one.
- Unread Teams messages: Teams draws the count on its taskbar button and offers it nowhere else, but notes every change in its
  log, `%LOCALAPPDATA%\Packages\MSTeams_8wekyb3d8bbwe\LocalCache\Microsoft\MSTeams\Logs`. Only the count and its time are taken
  from there; now and then they arrive up to 15 seconds late. Who wrote is shown if Teams sends its notifications through
  Windows. Message text is never read. What counts as unread is up to Teams. The log is an internal format, tested with Teams
  26334: the header warns when Teams is not running, or has not noted a count since it was started.
- Claude plan usage is read from the copy Claude Code caches in `~/.claude.json`, so it is only as fresh as that copy; the
  panel shows its age. Tapping it runs `claude -p /usage`, which makes Claude Code renew that copy without using up any of the
  plan. That works with Claude Code 2.1.358 but is not documented, so an update may change it. The dashboard itself never
  touches the Claude login.
- Open pages reload by themselves when the server restarts with changed files.
- The iPad stays awake while the page is open because `public/awake.mp4`, a silent black clip, keeps playing. The Wake Lock API would need HTTPS. Safari needs one touch after each launch to start it.

## Security

Other devices must enter the PIN once; five wrong tries lock pairing for five minutes. A paired device can only
trigger what is in `config.json`, plus volume, mute, media keys, the sound output, opening what is playing or a listed topic
and refreshing the Claude usage. It can also read the last words of open Claude sessions and pick among
the answers Claude offers, but not type any. Traffic is plain HTTP, so use it on a Wi-Fi you trust and stop it on public ones.
