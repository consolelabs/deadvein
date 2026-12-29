---
name: deadvein
description: Shows which apps on a Mac talk to which servers, and denies the ones the user doesn't want, with the deadvein command line tool. It covers live connections, how much each app sent and received, trackers and ads, blocklists, and rules for one app or one server. Use when the user asks what their Mac or an app is connecting to, what uses their internet, how to stop an app from phoning home, or how to block a tracker, or when they name deadvein.
compatibility: Needs macOS 15 or newer on Apple silicon, and a shell.
---

# deadvein

You look, explain and write rules. The user types their Mac password in their own terminal, because only an admin can stop traffic. Never ask for that password, and never start deadvein with `sudo`.

## Get the command

Check with `deadvein --version`. If it's missing:

1. Check the Mac. `uname -sm` must say `Darwin arm64`, and `sw_vers -productVersion` must be 15 or higher. If not, tell the user it won't run here and stop.
2. Tell the user which line you're about to run, then use the first that fits.

With Homebrew:

```sh
brew install consolelabs/tap/deadvein
```

Without Homebrew:

```sh
mkdir -p ~/.local/bin && curl -fsSL https://github.com/consolelabs/deadvein/releases/latest/download/deadvein-macos-arm64.tar.gz | tar xz -C ~/.local/bin
```

If `~/.local/bin` isn't on the `PATH`, call it as `~/.local/bin/deadvein`.

To get a newer version, tell the user you're about to run `deadvein update`, then run it. It updates the copy the same way it was installed. If it needs a password, let the user run it in their own terminal.

## Look

Nothing in this table changes anything.

| The user wants to know | Run |
|---|---|
| What is connected right now | `deadvein now --json` |
| What each app sent and received | `deadvein history --json --days 7` |
| Which rules there are | `deadvein rules` |
| Which blocklists are on | `deadvein lists` |

`history` only knows the time while deadvein was open. If it's empty, say so.

In `now`, `state` says whether a connection is open or denied, and `rule` names the rule behind it. `out_per_second` and `in_per_second` are bytes. A server without a name shows its address: without the password, deadvein looks names up from addresses, and some have none.

Tell the user what a server is for only if you know. If you don't, say that.

## Deny or allow

Show the exact line first and wait for a clear yes. A rule for `*` cuts the whole app off.

```sh
deadvein deny "Google Chrome" www.google-analytics.com
deadvein deny Slack '*.sentry.io'
deadvein allow Spotify '*'
```

- The app comes first: a name, a path, or `*` for every app. Quote names with spaces.
- Then the server: a name, `*.name` for a name and everything below it, an address, a range like `10.0.0.0/8`, `local`, or `*` for all.
- Add `:443` for a port, and `tcp`, `udp`, `in`, `out` or `for=2h` after it.

`deadvein rules rm 3` removes rule 3, and `deadvein rules off 3` pauses it. Read `deadvein rules` again first, because the numbers move.

Don't deny parts of macOS, such as `mDNSResponder`, `trustd` or `softwareupdated`, unless the user names them and knows what stops working.

A blocklist denies thousands of servers at once: `deadvein lists add peter-lowe`. `deadvein lists` shows the names. Ask before you turn one on.

## Make the rules count

Rules only work while deadvein is running. Ask the user to run one of these in their own terminal:

- `deadvein` for the live view. Deny with `d`, allow with `a`, undo with `u`.
- `deadvein guard` to deny without the screen, until ctrl-c.

`deadvein open` lets everything through again.

## Be honest about its limits

- deadvein sees a new connection first and cuts it right after, so the first bytes can get out.
- Nothing is denied while it isn't running.
- A firewall with a system extension is stronger. If the user needs one that never misses a connection, say so.
