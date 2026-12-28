<p align="center">
  <img alt="deadvein: apps and servers on the left, a dotted globe on the right, red traffic below" src=".github/images/traffic.png" width="100%">
</p>

<h1 align="center">deadvein</h1>

<p align="center">
  Shows where your Mac bleeds, and stops it.<br>
  A firewall for the terminal, written in <a href="https://blood-lang.org">Blood</a>.
</p>

<table>
  <tr>
    <td width="50%"><img alt="denying an app: a clot closes the vein" src=".github/images/deny.png"></td>
    <td width="50%"><img alt="an app wants to reach a new server: allow or deny" src=".github/images/ask.png"></td>
  </tr>
</table>

<p align="center"><sub>Screens from <code>deadvein --demo</code>, with made-up apps and servers.</sub></p>

## Start

You need a Mac with Apple silicon and [Blood](https://blood-lang.org) 0.0.25.

```sh
./build.sh
./deadvein --demo
./deadvein
```

`--demo` reads and blocks nothing real. `deadvein` alone shows your own traffic and needs no password.

## Keys

| Key | What it does |
|---|---|
| <kbd>↑</kbd> <kbd>↓</kbd> <kbd>Space</kbd> | Move, open an app to see its servers |
| <kbd>d</kbd> <kbd>a</kbd> | Deny or allow what is selected |
| <kbd>b</kbd> | Start or stop blocking. Asks for your Mac password |
| <kbd>m</kbd> | Ask about every new server |
| <kbd>?</kbd> | All other keys |

The mouse works too.

## Commands

| Command | What it does |
|---|---|
| `deadvein now` | Prints what is connected right now |
| `deadvein log` | Prints new connections as they happen |
| `deadvein history` | Prints what each app sent and received |
| `deadvein deny Slack '*.sentry.io'` | Writes a rule. `allow` and `ask` work the same |
| `deadvein rules`, `deadvein lists` | Lists and edits rules and blocklists |
| `deadvein guard` | Blocks without the screen, until <kbd>Ctrl</kbd>+<kbd>C</kbd> |
| `deadvein open` | Lifts every cut |

`now`, `log`, `guard` and `history` take `--json`.

## Rules

Rules are plain lines in `~/.config/deadvein/rules`. An exact rule beats a broad one.

```text
deny Slack *.sentry.io
allow curl *
deny * 10.0.0.0/8 tcp
deny "Google Chrome" ads.example:443 for=2h

[cafe]
deny * local in
```

Rules under `[cafe]` count only while that profile is on: press <kbd>p</kbd>, or start with `--profile cafe`.

## How blocking works

> [!IMPORTANT]
> Rules do nothing until you press <kbd>b</kbd> and see `guarding`. Blocking ends when deadvein closes.

deadvein adds its cuts to macOS's own firewall, `pf`, in a separate section named `com.apple/deadvein`. It changes no system file. When deadvein quits, crashes or is killed, a small helper lifts every cut.

The strongest way to stop traffic is a system extension, which macOS only allows for apps approved by Apple. deadvein can't use one, so it has limits:

- **First bytes can get out.** deadvein sees a new connection first and cuts it right after.
- **It only guards while it runs.** Nothing is blocked before you start it.
- **Names are best effort.** Without the password, deadvein looks names up from addresses. With it, deadvein reads names from DNS answers and from the start of encrypted connections. Hidden names (ECH) and encrypted DNS stay unknown.
- **Left out:** automatic profile switching, encrypted DNS and sounds.

If a denied connection still sends data, deadvein says `still flowing` next to it.

## Files

| Where | What |
|---|---|
| `~/.config/deadvein` | Your rules, blocklists and mode |
| `~/Library/Application Support/deadvein` | Daily totals for `history` |
| `~/Library/Caches/deadvein` | Downloaded blocklists |

`--still` turns the animation off. `NO_COLOR` turns colour off.

## Tests

```sh
./build.sh test
```

The end-to-end tests run in throwaway home folders with stand-ins for `sudo`, `pfctl`, `tcpdump` and `nettop`. The rules deadvein writes are also checked by the real `pfctl` without loading them. No test blocks real traffic, because that needs your password.

## Credits

- Countries by address: [DB-IP Lite](https://db-ip.com), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It can be wrong for some addresses.
- Land shapes: [Natural Earth](https://www.naturalearthdata.com), public domain.
- Blocklists, downloaded only when you turn them on: [StevenBlack](https://github.com/StevenBlack/hosts), [Peter Lowe](https://pgl.yoyo.org/adservers/), [Spamhaus DROP](https://www.spamhaus.org/blocklists/do-not-route-or-peer/).
