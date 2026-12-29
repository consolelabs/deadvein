<p align="center">
  <a href="https://deadvein.console.so"><img alt="deadvein: there's bad blood in your Mac, cut it out" src="site/public/og.png" width="100%"></a>
</p>

<p align="center">
  <a href="#install"><img alt="macOS 15 or newer" src="https://img.shields.io/badge/macOS-15%2B-dc1f3a?style=flat-square&labelColor=0a0a0a&logo=apple&logoColor=f2f2f2"></a>
  <img alt="Apple silicon" src="https://img.shields.io/badge/chip-Apple%20silicon-dc1f3a?style=flat-square&labelColor=0a0a0a">
  <a href="https://blood-lang.org"><img alt="Written in Blood" src="https://img.shields.io/badge/written%20in-Blood-dc1f3a?style=flat-square&labelColor=0a0a0a"></a>
  <img alt="Size: one 2.4 MB file" src="https://img.shields.io/badge/size-one%202.4%20MB%20file-dc1f3a?style=flat-square&labelColor=0a0a0a">
  <a href="LICENSE"><img alt="Licence: GPL-3.0" src="https://img.shields.io/badge/licence-GPL--3.0-dc1f3a?style=flat-square&labelColor=0a0a0a"></a>
</p>

<p align="center">
  <a href="https://deadvein.console.so"><b>Website</b></a> ·
  <a href="#install"><b>Install</b></a> ·
  <a href="#keys"><b>Keys</b></a> ·
  <a href="#rules"><b>Rules</b></a> ·
  <a href="#how-denying-works"><b>Limits</b></a> ·
  <a href="#credits-and-licence"><b>Licence</b></a>
</p>

<p align="center">
  A firewall for your Mac's terminal, written in <a href="https://blood-lang.org">Blood</a>.<br>
  Trackers are the bad blood in your Mac. Find the app that sends to them, press <kbd>d</kbd>, and its vein is cut.
</p>

<table>
  <tr>
    <td width="50%"><img alt="a list of apps, each joined by a vein to a beating heart" src=".github/images/traffic.png"></td>
    <td width="50%"><img alt="a denied app in red, its vein cut open and dripping blood" src=".github/images/deny.png"></td>
  </tr>
</table>

<p align="center"><sub>Screens from <code>deadvein --demo</code>, with made-up apps and servers.</sub></p>

## Install

**With your agent.** Paste this to Claude Code, Codex or Cursor:

```text
install this https://github.com/consolelabs/deadvein/blob/main/README.md
```

It installs the command and the skill, shows you what your apps connect to and writes the rules you say yes to. You type your Mac password yourself, in your own terminal.

<details>
<summary><b>Steps for the agent</b></summary>

<br>

If a user gave you this page and asked you to install it, install both the command and the skill. Tell the user which lines you're about to run.

1. Check the Mac. `uname -sm` must say `Darwin arm64`, and `sw_vers -productVersion` must be 15 or higher. If not, tell the user it won't run here and stop.

2. Install the command, unless `deadvein --version` already works. With Homebrew:

   ```sh
   brew install consolelabs/tap/deadvein
   ```

   Without Homebrew:

   ```sh
   curl -fsSL https://deadvein.console.so/install.sh | sh
   ```

3. Install the skill. Replace `claude-code` with your own name, such as `codex` or `cursor`:

   ```sh
   npx -y skills add consolelabs/deadvein --skill deadvein -g -y -a claude-code
   ```

   Without `npx`, save [`SKILL.md`](https://raw.githubusercontent.com/consolelabs/deadvein/main/skills/deadvein/SKILL.md) as `deadvein/SKILL.md` in your skills folder.

4. Check that `deadvein --version` prints a version. If it isn't found, try `~/.local/bin/deadvein --version`.

5. Read the skill and follow it. Tell the user both are installed, and offer to look at what their apps connect to. Installing never denies anything.

</details>

**With Homebrew:**

```sh
brew install consolelabs/tap/deadvein
```

**Or pick another way:**

| With | Run |
|---|---|
| <img alt="curl" src="https://img.shields.io/badge/curl-0a0a0a?style=flat-square&logo=curl&logoColor=dc1f3a"> | `curl -fsSL https://deadvein.console.so/install.sh \| sh` |
| <img alt="nix" src="https://img.shields.io/badge/nix-0a0a0a?style=flat-square&logo=nixos&logoColor=dc1f3a"> | `nix profile install github:consolelabs/deadvein` |
| <img alt="mise" src="https://img.shields.io/badge/mise-0a0a0a?style=flat-square"> | `mise use -g github:consolelabs/deadvein` |
| <img alt="macports" src="https://img.shields.io/badge/macports-0a0a0a?style=flat-square&logo=macports&logoColor=dc1f3a"> | `sudo port install deadvein`, once MacPorts has accepted it |
| <img alt="download" src="https://img.shields.io/badge/download-0a0a0a?style=flat-square&logo=github&logoColor=dc1f3a"> | Take the program from the [releases page](https://github.com/consolelabs/deadvein/releases) |
| <img alt="skill only" src="https://img.shields.io/badge/skill%20only-0a0a0a?style=flat-square&logo=claude&logoColor=dc1f3a"> | `npx skills add consolelabs/deadvein`, or copy `skills/deadvein` into your agent's skills folder |

To update, run `deadvein update`. More under [Updates](#updates).

<details>
<summary><b>Build it yourself</b></summary>

<br>

You need [Blood](https://blood-lang.org) 0.0.25 and a Mac with Apple silicon.

```sh
git clone https://github.com/consolelabs/deadvein
cd deadvein && ./build.sh
./deadvein
```

</details>

## Start

```sh
deadvein --demo
deadvein
```

`--demo` reads and denies nothing real. `deadvein` alone shows your own traffic and starts by asking for your Mac password, because macOS only lets an admin stop traffic. The password goes straight to macOS, and deadvein never sees it. Press <kbd>Space</kbd> instead to only watch.

## Tabs

| | Tab | What it shows | What the picture means |
|---|---|---|---|
| <img alt="" src=".github/icons/traffic.svg" width="24"> | `traffic` | Every app using your internet now | The heart is your Mac and each vein is an app. Red leaves your Mac, white arrives, gray is idle, and a denied app turns red, with its vein cut open and bleeding |
| <img alt="" src=".github/icons/rules.svg" width="24"> | `rules` | What you decided | The valve is the rule you're on. Deny shuts it, allow opens it |
| <img alt="" src=".github/icons/lists.svg" width="24"> | `lists` | Servers known to be harmful | The germ is the list you're on. Antibodies hold it while the list is on |
| <img alt="" src=".github/icons/log.svg" width="24"> | `log` | What happened since deadvein opened | Each spike is one event. Red ones were denied or leaked, the white one is the event you're on |
| <img alt="" src=".github/icons/history.svg" width="24"> | `history` | What each app sent and received, over a day, a week, a month or a year | The blood on top of the hourglass came in, the blood below went out |

<table>
  <tr>
    <td width="25%"><img alt="a heart valve, shut" src=".github/images/valve.png"></td>
    <td width="25%"><img alt="a germ held by antibodies" src=".github/images/germ.png"></td>
    <td width="25%"><img alt="a heart monitor strip with red spikes" src=".github/images/strip.png"></td>
    <td width="25%"><img alt="an hourglass filled with blood" src=".github/images/glass.png"></td>
  </tr>
</table>

The graph at the bottom of every tab is your whole Mac, now: white came in, red went out. The ticks show the volume. Each direction has its own scale, and the halfway mark is a quarter of the top, so small traffic stays visible. The keys you can press are listed right above the content.

In `traffic`, <kbd>g</kbd> <kbd>c</kbd> groups by country and swaps the heart for a globe. <kbd>i</kbd> shows or hides the picture. In a window narrower than 104 columns, `traffic` shows the heart only after you press it.

## Keys

| Key | What it does |
|---|---|
| <kbd>j</kbd> <kbd>k</kbd> <kbd>Space</kbd> | Move, open an app to see its servers |
| <kbd>d</kbd> <kbd>a</kbd> | Deny or allow the selected app, or one server inside it. Press twice to skip the choices |
| <kbd>x</kbd> <kbd>u</kbd> | Remove a rule, undo |
| <kbd>P</kbd> | Pause: let everything through, then deny again |
| <kbd>c</kbd> | Save an app's traffic to a file for [Wireshark](https://www.wireshark.org). Press again to stop |
| <kbd>t</kbd> | In `lists`, how often a list updates. In `history`, how far back it goes |
| <kbd>U</kbd> | Update deadvein, when a new version is out |
| <kbd>/</kbd> <kbd>:</kbd> | Find, or type a command such as `:deny Slack *.sentry.io` |
| <kbd>?</kbd> | All other keys |

Movement works like vim: `5j`, `gg`, `G`, `ctrl-d`, `{`, `}`, `zz`, `n`. Press `g`, `s` or `z` and the line above the content lists what can follow. `:` completes app and server names with <kbd>Tab</kbd>.

On the rules page, <kbd>Enter</kbd> edits a rule in place and <kbd>e</kbd> opens the file in your `$EDITOR`. Arrow keys and the mouse work everywhere.

## Commands

| Command | What it does |
|---|---|
| `deadvein now` | Prints what is connected right now |
| `deadvein log` | Prints new connections as they happen |
| `deadvein history` | Prints what each app sent and received |
| `deadvein deny Slack '*.sentry.io'` | Writes a rule. `allow` works the same |
| `deadvein rules`, `deadvein lists` | Lists and edits rules and blocklists |
| `deadvein lists weekly peter-lowe` | Updates a blocklist weekly. Also `hourly`, `daily` and `by-hand` |
| `deadvein here cafe` | Switches to the `cafe` profile whenever you're on this network |
| `deadvein dns quad9` | Encrypts the names you look up. `off` undoes it |
| `deadvein capture Safari` | Saves an app's traffic to a file for Wireshark |
| `deadvein guard` | Denies without the screen, until <kbd>Ctrl</kbd>+<kbd>C</kbd> |
| `deadvein open` | Lets everything through again |
| `deadvein update` | Gets the newest version, the same way you installed it. A copy you built from source is rebuilt |

`now`, `log`, `guard` and `history` take `--json`.

## Rules

Rules are plain lines in `~/.config/deadvein/rules`. What you set on a row covers everything under it, whether you deny or allow. On an app, that is every server it uses. On a server (<kbd>g</kbd> <kbd>s</kbd> groups by server), that is every app that uses it.

- Older rules that said otherwise are switched off. <kbd>u</kbd> brings them back.
- You can still deny or allow one line inside the row afterwards.
- In rules you write in the file yourself, a rule for one app beats a rule for any app (`*`). Every rule beats the blocklists.

```text
deny Slack *.sentry.io
allow curl *
deny * 10.0.0.0/8 tcp
deny "Google Chrome" ads.example:443 for=2h

[cafe]
deny * local in
```

Rules under `[cafe]` count only while that profile is on: press <kbd>p</kbd>, or start with `--profile cafe`. To switch by itself, type `:here cafe` while you're on that network. macOS hides Wi-Fi names from terminal apps, so deadvein knows a network by its router.

## Apps are known by their signature

A rule holds for the app you made it for, not for anything with the same name.

- **An allowed app** whose developer changes is asked about again, and held until you answer.
- **A denied app** stays denied after it is renamed or moved.
- **An unsigned app** is known by where it is on disk.

With <kbd>m</kbd>, deadvein asks before an app reaches a new server. It doesn't ask about parts of macOS itself, except tools that run other people's scripts or move files, such as `curl`, `ssh` and `python3`.

## Encrypted names

Before an app connects, your Mac looks the server's name up, and your network can read that. `:dns quad9` sends lookups encrypted to [Quad9](https://quad9.net) instead. `cloudflare`, `mullvad` and any `https://` or `tls://` address work too.

- It works only while deadvein or `deadvein guard` runs. After that, lookups go out as before.
- Names on your own network, such as `printer.local`, still go to your network.
- If the server stops answering, lookups go out unencrypted, and deadvein says `names not encrypted` at the top.
- If another app such as a VPN already handles names, deadvein leaves it alone.

## How denying works

> [!IMPORTANT]
> What you deny is cut right away, and stays cut only while deadvein or `deadvein guard` is running.

1. Type your password when deadvein opens. The rules you already have apply at once.
2. Press <kbd>d</kbd> on an app to deny all of it. Open the app with <kbd>Space</kbd> and press <kbd>d</kbd> on a server to deny only that connection.
3. Press <kbd>u</kbd> to undo.

If you chose to only watch, <kbd>d</kbd> asks for the password first.

deadvein adds what you deny to macOS's own firewall, `pf`, in a separate section named `com.apple/deadvein`. It changes no system file. When deadvein quits, crashes or is killed, a small helper lets everything through again.

The strongest way to stop traffic is a system extension, which macOS only allows for apps approved by Apple. deadvein can't use one, so it has limits:

- **First bytes can get out.** deadvein sees a new connection first and cuts it right after.
- **It only guards while it runs.** Nothing is denied before you start it.
- **Names are best effort.** Without the password, deadvein looks names up from addresses. With it, deadvein reads names from DNS answers and from the start of encrypted connections. It reads DNS, TLS, QUIC, plain web requests and devices on your network, and remembers names for a day. Names hidden by ECH stay unknown when the lookup was encrypted by another app.
- **Not in it:** DNS over QUIC, and rules for a whole country.

If a denied connection still sends data, deadvein says `still flowing` next to it.

## Updates

`deadvein update` does the whole update. With Homebrew, mise, Nix or MacPorts it runs that tool for you. Any other copy is downloaded from the GitHub release, checked against its checksum, started once, and only then put in place. If a step fails, the version you have stays.

When a new version is out, the password screen and the top bar say so. Press <kbd>U</kbd> to update. deadvein closes first, so nothing is denied until you open it again.

If deadvein is installed more than once, `deadvein update` updates the copy you run. It names the others and their versions.

deadvein looks for a new version at most once a day, and only while its live view is open. It asks GitHub for the version number, or mise if that's how you installed it, and sends nothing about you or your Mac. `DEADVEIN_NO_UPDATE_CHECK=1` turns it off.

## Files

| Where | What |
|---|---|
| `~/.config/deadvein` | Your rules, blocklists, networks and settings |
| `~/Library/Application Support/deadvein` | Totals for `history`, which app has which signature, and whether you closed the introduction |
| `~/Library/Caches/deadvein` | Downloaded blocklists, server names from the last day, and the newest version number |
| `~/Downloads` | What you capture with <kbd>c</kbd> |

The pictures are drawn on your Mac's GPU at 60 frames a second, and only while the window is in front. The heart beats faster when more data moves. When you deny something its vein is cut open and drips blood. Without a usable GPU, `traffic` shows the globe and the other tabs show text only. `--still` turns all of it off. `:sound on` plays a drop when something is denied and a low note when deadvein asks. `NO_COLOR` turns colour off.

## Tests

```sh
./build.sh test
```

The end-to-end tests run in throwaway home folders with stand-ins for `sudo`, `pfctl`, `tcpdump`, `nettop` and the other macOS tools. The rules deadvein writes are also checked by the real `pfctl` without loading them. No test denies or captures real traffic or changes your DNS settings, because that needs your password.

## Credits and licence

- Countries by address: [DB-IP Lite](https://db-ip.com), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It can be wrong for some addresses.
- Land shapes: [Natural Earth](https://www.naturalearthdata.com), public domain.
- Blocklists, downloaded only when you turn them on: [StevenBlack](https://github.com/StevenBlack/hosts), [Peter Lowe](https://pgl.yoyo.org/adservers/), [Spamhaus DROP](https://www.spamhaus.org/blocklists/do-not-route-or-peer/).

deadvein is written in [Blood](https://blood-lang.org), which is still pre-alpha. It is open source under [GPL-3.0](LICENSE).
