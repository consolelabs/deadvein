import codecs, concurrent.futures, contextlib, fcntl, http.server, json, os, pty, re, select, shutil, signal, socket, struct, subprocess, sys, tempfile, termios, threading, time

DEADVEIN = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "deadvein"))
HEAD = ",interface,state,bytes_in,bytes_out,rtt_avg,\n"

SUDO = r"""#!/bin/sh
echo "$@" >> "$HOME/sudo.log"
n=; v=; p=
while :; do
  case "$1" in
    -n) n=1; shift ;;
    -v) v=1; shift ;;
    -k) rm -f "$HOME/open"; exit 0 ;;
    -p) p="$2"; shift 2 ;;
    *) break ;;
  esac
done
if [ ! -f "$HOME/open" ]; then
  [ -n "$n" ] && exit 1
  printf '%s' "$p" > /dev/tty
  read -r word < /dev/tty
  [ "$word" = right ] || exit 1
  touch "$HOME/open"
fi
[ -n "$v" ] && exit 0
exec "$@"
"""

PF = r"""#!/bin/sh
case "$*" in
  "-sr") [ -f "$HOME/noanchor" ] && echo 'pass all' || echo 'anchor "com.apple/*" all'; exit 0 ;;
  "-E") echo "Token : 4242" >&2; echo enable >> "$HOME/pf.log"; exit 0 ;;
  *"-f -"*) cat > "$HOME/rules.new"; [ -f "$HOME/refuse" ] && exit 1; mv "$HOME/rules.new" "$HOME/pf.rules"; echo load >> "$HOME/pf.log"; exit 0 ;;
  *) echo "$@" >> "$HOME/pf.log"; case "$*" in *"-F rules"*) : > "$HOME/pf.rules" ;; esac; exit 0 ;;
esac
"""

NETTOP = r"""#!/bin/sh
i=0
while :; do
  i=$((i + 1))
  echo ",interface,state,bytes_in,bytes_out,rtt_avg,"
  sed "s/OUT/$((i * 1000))/; s/IN/$((i * 3000))/" "$HOME/scene"
  sleep 0.25
done
"""

DUMP = r"""#!/bin/sh
if [ "$2" = pktap ]; then
  echo "$@" >> "$HOME/grab.log"
  cat "$HOME/section"
  exec sleep 600
fi
echo "$2" >> "$HOME/heard.log"
cat "$HOME/capture"
exec sleep 600
"""

CURL = r"""#!/bin/sh
echo "$@" >> "$HOME/curl.log"
while [ $# -gt 1 ]; do [ "$1" = -o ] && out="$2"; shift; done
[ -f "$HOME/served" ] || exit 7
cat "$HOME/served" > "$out"
"""

ROUTE = r"""#!/bin/sh
[ -f "$HOME/router" ] || exit 1
printf '   route to: default\n    gateway: 10.0.0.1\n  interface: en0\n'
"""

ARP = r"""#!/bin/sh
echo "? (10.0.0.1) at $(cat "$HOME/router") on en0 ifscope [ethernet]"
"""


SCUTIL = r"""#!/bin/sh
if [ "$1" = --dns ]; then
  [ -f "$HOME/dns.port" ] && printf 'resolver #1\n  nameserver[0] : 127.0.0.1\n  port     : %s\n  flags    : Supplemental, Request A records\n\n' "$(cat "$HOME/dns.port")"
  cat "$HOME/resolvers"
  exit
fi
while read -r a b c d; do
  echo "$a $b $c $d" >> "$HOME/scutil.log"
  case "$a $b" in
  "d.add ServerPort") echo "$d" > "$HOME/dns.next" ;;
  set*) mv "$HOME/dns.next" "$HOME/dns.port" ;;
  remove*) rm -f "$HOME/dns.port" ;;
  esac
done
"""

AFPLAY = r"""#!/bin/sh
echo "$@" >> "$HOME/sound.log"
"""


GITHUB = r"""#!/bin/sh
cd "$HOME" || exit 1
for last; do :; done
out=
while [ $# -gt 0 ]; do [ "$1" = -o ] && out="$2"; shift; done
echo "$last" >> asked
[ -n "$out" ] && [ "$out" != /dev/null ] && dirname "$out" >> folders
[ -e offline ] && exit 6
case "$last" in
  */releases/latest) printf 'https://github.com/consolelabs/deadvein/releases/tag/v%s' "$(cat newest)" ;;
  *deadvein.rb) printf 'url "https://github.com/consolelabs/deadvein/releases/download/v%s/x.tar.gz"\n' "$(cat newest)" ;;
  *) cp "release/${last##*/}" "$out" ;;
esac
"""


def flow(near, far, port, state="Established"):
    return f"tcp4 10.0.0.2:{near}<->{far}:{port},en0,{state},IN,OUT,20.0 ms,\n"


SCENE = "Parley.3999001,,,IN,OUT,,\n" + flow(50001, "203.0.113.7", 443) + flow(50002, "198.51.100.8", 443) + "Kiln.3999002,,,IN,OUT,,\n" + flow(50003, "203.0.113.9", 8443)


def hello(name):
    n = name.encode()
    sni = struct.pack(">HHHBH", 0, len(n) + 5, len(n) + 3, 0, len(n)) + n
    body = b"\x03\x03" + bytes(32) + b"\0" + b"\0\x02\x13\x01" + b"\x01\0" + struct.pack(">H", len(sni)) + sni
    shake = b"\x01" + len(body).to_bytes(3, "big") + body
    return b"\x16\x03\x01" + struct.pack(">H", len(shake)) + shake


def capture(near, far, name):
    data = hello(name)
    tcp = struct.pack(">HHIIBBHHH", near, 443, 1, 1, 0x50, 0x18, 65535, 0, 0) + data
    ip = struct.pack(">BBHHHBBH4s4s", 0x45, 0, 20 + len(tcp), 0, 0, 64, 6, 0, socket.inet_aton("10.0.0.2"), socket.inet_aton(far)) + tcp
    frame = bytes(12) + b"\x08\0" + ip
    return struct.pack("<IHHiIII", 0xA1B2C3D4, 2, 4, 0, 0, 65535, 1) + struct.pack("<IIII", 0, 0, len(frame), len(frame)) + frame


WELCOMED = "Library/Application Support/deadvein/welcomed"


class Home:
    def __init__(self, scene=SCENE, tap=b""):
        self.at = os.path.realpath(tempfile.mkdtemp(prefix="deadvein-test-"))
        self.program = DEADVEIN
        os.mkdir(self.path("bin"))
        for name, text in (("sudo", SUDO), ("pfctl", PF), ("nettop", NETTOP), ("tcpdump", DUMP), ("curl", CURL), ("route", ROUTE), ("arp", ARP), ("scutil", SCUTIL), ("afplay", AFPLAY)):
            with open(self.path("bin", name), "w") as f:
                f.write(text)
            os.chmod(self.path("bin", name), 0o755)
        self.write("scene", scene)
        self.write(WELCOMED, "")
        with open(self.path("capture"), "wb") as f:
            f.write(tap)

    def path(self, *part):
        return os.path.join(self.at, *part)

    def write(self, name, text):
        os.makedirs(os.path.dirname(self.path(name)), exist_ok=True)
        with open(self.path(name) + ".tmp", "w") as f:
            f.write(text)
        os.replace(self.path(name) + ".tmp", self.path(name))

    def read(self, name):
        try:
            with open(self.path(name)) as f:
                return f.read()
        except FileNotFoundError:
            return ""

    def env(self, **more):
        e = {k: v for k, v in os.environ.items() if k not in ("NO_COLOR",)}
        e.update(HOME=self.at, TERM="xterm-256color", COLORTERM="truecolor", **more)
        return e

    def run(self, *words, **more):
        return subprocess.run([self.program, *words], env=self.env(**more), capture_output=True, text=True, timeout=40, stdin=subprocess.DEVNULL)

    def rules(self):
        return self.read(".config/deadvein/rules")


class Screen:
    opened = []

    def __init__(self, home, *words, size=(40, 140), **more):
        self.raw = b""
        self.split = codecs.getincrementaldecoder("utf-8")("replace")
        self.rest = ""
        self.cells = {}
        self.inks = {}
        self.ink = ""
        self.row = self.col = 1
        self.pid, self.fd = pty.fork()
        if self.pid == 0:
            os.execve(home.program, [home.program, *words], home.env(**more))
        self.resize(*size)
        self.code = None
        Screen.opened.append(self)

    def resize(self, rows, cols):
        fcntl.ioctl(self.fd, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))

    def pump(self, seconds):
        end = time.time() + seconds
        while time.time() < end:
            if not select.select([self.fd], [], [], 0.02)[0]:
                continue
            try:
                b = os.read(self.fd, 65536)
            except OSError:
                return False
            if not b:
                return False
            if b"\x1b]11;?" in b:
                os.write(self.fd, b"\x1b]11;rgb:0c0c/0c0c/0c0c\x1b\\\x1b[?62c")
            self.raw += b
            self.draw(self.split.decode(b))
        return True

    def draw(self, new):
        new = self.rest + new
        cut = new.rfind("\x1b")
        self.rest = new[cut:] if cut >= 0 and re.fullmatch(r"\x1b(\[[0-9;?]*|\][^\x1b\x07]*)?", new[cut:]) else ""
        for part in re.findall(r"\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x1b\x07]*(?:\x1b\\|\x07)|\x1b.|[^\x1b]", new[:len(new) - len(self.rest)], re.S):
            if part[-1] == "H" and part[0] == "\x1b":
                at = (part[2:-1] or "1;1").split(";")
                self.row, self.col = int(at[0]), int(at[1])
            elif part in ("\x1b[2J", "\x1b[?1049h", "\x1b[?1049l"):
                self.cells = {}
            elif part == "\n":
                self.row += 1
            elif part == "\r":
                self.col = 1
            elif part[0] == "\x1b" and part[-1] == "m":
                ink = re.search(r"38;2;(\d+;\d+;\d+)", part)
                self.ink = ink[1] if ink else ""
            elif part[0] != "\x1b":
                self.cells[self.row, self.col] = part
                self.inks[self.row, self.col] = self.ink
                self.col += 1

    def shown_rows(self):
        out = []
        for (row, col), c in sorted(self.cells.items()):
            while len(out) < row:
                out.append("")
            out[row - 1] = out[row - 1].ljust(col - 1) + c
        return out

    def shown(self):
        return "\n".join(self.shown_rows())

    def text(self):
        return re.sub(r"\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x1b]*\x1b\\", "", self.raw.decode("utf-8", "replace"))

    def until(self, want, seconds=15):
        end = time.time() + seconds
        while time.time() < end:
            if want():
                return True
            if not self.pump(0.05):
                return bool(want())
        return False

    def sees(self, word, seconds=15):
        found = self.until(lambda: word in self.text() or word in self.shown(), seconds)
        assert found, f"never saw {word!r} in\n{self.shown()}"
        self.raw = b""

    def press(self, keys, wait=0.25):
        os.write(self.fd, keys.encode())
        self.pump(wait)

    def end(self, seconds=12):
        stop = time.time() + seconds
        while time.time() < stop:
            self.pump(0.05)
            pid, status = os.waitpid(self.pid, os.WNOHANG)
            if pid:
                self.code = os.waitstatus_to_exitcode(status)
                return self.code
        self.kill()
        raise AssertionError("deadvein didn't quit")

    def kill(self):
        os.kill(self.pid, signal.SIGKILL)
        while not os.waitpid(self.pid, os.WNOHANG)[0]:
            self.pump(0.02)
        self.code = -signal.SIGKILL


def waits(want, seconds=10):
    end = time.time() + seconds
    while time.time() < end:
        if want():
            return True
        time.sleep(0.05)
    return bool(want())


DOOR = "needs your Mac password"


def type_password(s, word="right"):
    s.press("\r", 0.1)
    s.sees("password: ")
    s.press(word + "\r", 0.1)


def watching(h, *words, **more):
    s = Screen(h, *words, **more)
    s.sees(DOOR)
    s.press(" ", 0.1)
    s.sees("only watching")
    return s


def denying(h, *words, **more):
    s = Screen(h, *words, **more)
    s.sees(DOOR)
    type_password(s)
    return s


def test_now_reports_what_nettop_says(h):
    r = h.run("now", "--json", "--no-lookup")
    assert r.returncode == 0, r.stderr
    rows = json.loads(r.stdout)
    assert [(x["app"], x["address"], x["port"]) for x in rows if x["app"] == "Kiln"] == [("Kiln", "203.0.113.9", 8443)]
    assert len(rows) == 3
    assert all(x["out_per_second"] == 1000 and x["in_per_second"] == 3000 for x in rows), rows


def test_a_silent_nettop_is_an_error(h):
    h.write("bin/nettop", "#!/bin/sh\nexit 1\n")
    os.chmod(h.path("bin/nettop"), 0o755)
    r = h.run("now")
    assert r.returncode == 1 and "nettop gave no answer" in r.stderr


def test_rule_commands_edit_the_file(h):
    assert h.run("deny", "Google Chrome", "*.ads.example:443", "tcp").returncode == 0
    assert h.run("allow", "curl").returncode == 0
    assert h.rules() == 'deny "Google Chrome" *.ads.example:443 tcp\nallow curl *\n'
    assert h.run("deny", "curl").returncode == 0
    assert h.rules() == 'deny "Google Chrome" *.ads.example:443 tcp\ndeny curl *\n'
    assert h.run("rules", "off", "1").returncode == 0
    assert " off\n" in h.rules()
    assert h.run("rules", "rm", "2").returncode == 0
    assert "curl" not in h.rules()
    assert "Google Chrome" in h.run("rules").stdout
    h.run("deny", "*", "local", "--profile", "cafe")
    assert h.rules().endswith("\n[cafe]\ndeny * local\n")
    h.run("deny", "Kiln", "*", "for=1h")
    shown = h.run("rules").stdout
    assert "deny Kiln *  for 59 more min" in shown or "deny Kiln *  for 60 more min" in shown, shown
    assert "until=" in h.rules() and "until=" not in shown


def test_mistakes_are_explained(h):
    for words, why in ((["deny"], "needs an app"), (["deny", "X", "a b;c"], "isn't a server"), (["nope"], "there is no nope"), (["--nope"], "there is no --nope"), (["rules", "rm", "x"], "say deadvein rules rm 3"), (["--days", "0", "history"], "--days needs"), (["lists", "add", "http://x.example/l"], "https://"), ([], "needs a terminal")):
        r = h.run(*words)
        assert r.returncode == 2 and why in r.stderr, (words, r)
    assert h.run("rules", "rm", "9").returncode == 1
    assert h.rules() == ""


def test_the_screen_opens_and_closes_cleanly(h):
    s = watching(h, "--no-lookup")
    s.sees("Parley")
    s.press("\t", 0.4)
    s.sees("nothing is denied")
    s.press("\t\t\t", 0.4)
    for size in ((24, 80), (10, 40), (5, 20), (60, 220)):
        s.resize(*size)
        s.pump(0.35)
    s.raw = b""
    s.press("q", 0)
    assert s.end() == 0
    for part in (b"\x1b[?1049l", b"\x1b[?25h", b"\x1b[?1000l", b"\x1b[?1004l", b"\x1b[?7h"):
        assert part in s.raw, part
    day = os.listdir(h.path("Library/Application Support/deadvein/traffic"))
    assert len(day) == 1 and "Parley\t" in h.read(f"Library/Application Support/deadvein/traffic/{day[0]}")
    past = json.loads(h.run("history", "--json").stdout)
    assert {x["app"] for x in past} == {"Parley", "Kiln"}


def test_the_password_comes_first(h):
    h.write(".config/deadvein/rules", "deny Kiln *\n")
    for size in ((42, 150), (24, 80), (10, 40)):
        s = Screen(h, "--no-lookup", size=size)
        s.sees(DOOR)
        s.pump(0.6)
        shown = s.shown()
        assert "Kiln" not in shown and "watch" in shown and "quit" in shown, shown
        assert (sum(map(is_dots, s.cells.values())) > 100) == (size[1] >= 80), shown
        s.press("\x1b", 0)
        assert s.end() == 0
    assert h.read("pf.log") == "" and set(h.read("sudo.log").split("\n")) == {"-n /usr/bin/true", ""}, h.read("sudo.log")
    h.write("open", "")
    s = Screen(h, "--no-lookup")
    s.sees("1 denied")
    assert DOOR not in s.shown() and s.until(lambda: "50003" in h.read("pf.rules"))
    s.press("\x03", 0)
    assert s.end() == 0
    assert "-k" not in h.read("sudo.log").split("\n")


def test_denying_cuts_only_that_app(h):
    s = denying(h, "--no-lookup")
    s.sees("nothing denied")
    s.press("/Kiln\r", 0.4)
    s.press("d", 0.4)
    s.sees("all servers")
    s.press("\r", 0.3)
    assert h.rules() == "deny Kiln *\n", h.rules()
    s.sees("denied all of Kiln, forever")
    s.sees("1 denied")
    assert s.until(lambda: "50003" in h.read("pf.rules")), h.read("pf.rules")
    got = h.read("pf.rules")
    assert got == "block return out quick inet proto tcp from any port 50003 to 203.0.113.9 port 8443\nblock drop in quick inet proto tcp from 203.0.113.9 port 8443 to any port 50003\n", got
    real = subprocess.run(["/sbin/pfctl", "-n", "-a", "com.apple/deadvein", "-f", "-"], input=got, capture_output=True, text=True)
    assert real.returncode == 0, real.stderr
    assert "-k" in h.read("sudo.log").split("\n")
    s.press("u", 0.2)
    assert s.until(lambda: "50003" not in h.read("pf.rules"))
    assert h.rules() == ""
    s.press("\x12", 0.2)
    assert s.until(lambda: "50003" in h.read("pf.rules"))
    assert h.rules() == "deny Kiln *\n"
    s.press("\x1b", 0.2)
    s.raw = b""
    s.press("q", 0.2)
    s.sees("press q again to quit")
    s.press("q", 0)
    assert s.end() == 0
    log = h.read("pf.log")
    assert log.endswith("-a com.apple/deadvein -F rules\n-a com.apple/deadvein -F Tables\n-X 4242\n"), log


def test_denying_one_connection_leaves_the_others(h):
    s = denying(h, "--no-lookup")
    s.sees("nothing denied")
    s.press("/Parley\r", 0.4)
    s.press("/203.0.113.7\r", 0.4)
    s.press("jdd", 0.3)
    assert s.until(lambda: "50001" in h.read("pf.rules")), h.read("pf.rules") + s.shown()
    assert "50002" not in h.read("pf.rules") and "50003" not in h.read("pf.rules")
    assert h.rules() == "deny Parley 203.0.113.7\n", h.rules()
    s.press("\x03", 0)
    assert s.end() == 0


def test_denying_while_only_watching_asks_first(h):
    s = watching(h, "--no-lookup")
    s.press("/Kiln\r", 0.4)
    s.press("d", 0.2)
    s.sees("denying needs your Mac password")
    s.press("\x1b", 0.3)
    assert h.rules() == "" and "how long" not in s.shown(), s.shown()
    s.press("d", 0.2)
    type_password(s)
    s.sees("how long")
    s.press("d", 0.2)
    assert s.until(lambda: "50003" in h.read("pf.rules")), h.read("pf.rules")
    s.press("\x03", 0)
    assert s.end() == 0


def test_a_wrong_password_denies_nothing(h):
    s = Screen(h, "--no-lookup")
    s.sees(DOOR)
    type_password(s, "wrong")
    s.sees("didn't accept that password")
    s.press(" ", 0.3)
    s.sees("only watching")
    s.press("q", 0)
    assert s.end() == 0
    assert h.read("pf.log") == ""


def test_cuts_are_lifted_when_deadvein_is_killed(h):
    h.write(".config/deadvein/rules", "deny Kiln *\n")
    s = denying(h, "--no-lookup")
    s.sees("Kiln")
    assert s.until(lambda: "50003" in h.read("pf.rules"))
    s.kill()
    assert waits(lambda: "-X 4242" in h.read("pf.log")), h.read("pf.log")
    assert h.read("pf.rules") == ""


def test_denying_can_be_paused(h):
    h.write(".config/deadvein/rules", "deny Kiln *\n")
    s = denying(h, "--no-lookup")
    s.sees("Kiln")
    assert s.until(lambda: "50003" in h.read("pf.rules"))
    s.raw = b""
    s.press("P", 0.1)
    s.sees("only watching")
    s.sees("to deny")
    assert h.read("pf.rules") == "" and "-X 4242" in h.read("pf.log")
    s.press("q", 0)
    assert s.end() == 0


def test_a_refused_rule_lifts_everything(h):
    h.write(".config/deadvein/rules", "deny Kiln *\n")
    h.write("refuse", "")
    s = denying(h, "--no-lookup")
    s.sees("Kiln")
    s.sees("can't deny")
    assert waits(lambda: "-X 4242" in h.read("pf.log"))
    s.press("q", 0)
    assert s.end() == 0


def test_a_firewall_without_room_is_reported(h):
    h.write("noanchor", "")
    s = denying(h, "--no-lookup")
    s.sees("Kiln")
    s.sees("doesn't accept extra rules")
    s.press("q", 0)
    assert s.end() == 0
    assert "load" not in h.read("pf.log")


def test_names_from_tls_drive_rules(h):
    h.write("capture", "")
    with open(h.path("capture"), "wb") as f:
        f.write(capture(50001, "203.0.113.7", "edge.parley.example"))
    h.write(".config/deadvein/rules", "deny * *.parley.example\n")
    s = denying(h, "--no-lookup")
    s.sees("Parley")
    assert s.until(lambda: "50001" in h.read("pf.rules")), h.read("pf.rules")
    assert "50002" not in h.read("pf.rules") and "50003" not in h.read("pf.rules")
    s.raw = b""
    s.press(" ", 0.5)
    s.press("/edge\r", 0.5)
    s.sees("edge.parley.example")
    s.press("\x1b", 0.2)
    s.press(":q\r", 0)
    assert s.end() == 0


def test_guard_blocks_without_a_screen(h):
    h.write(".config/deadvein/rules", "deny Parley *\n")
    h.write("open", "")
    p = subprocess.Popen([DEADVEIN, "guard", "--no-lookup"], env=h.env(), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, preexec_fn=lambda: signal.signal(signal.SIGINT, signal.SIG_DFL))
    try:
        assert waits(lambda: "50001" in h.read("pf.rules") and "50002" in h.read("pf.rules"), 15), h.read("pf.rules")
        h.write(".config/deadvein/rules", "deny Kiln *\n")
        assert waits(lambda: "50003" in h.read("pf.rules") and "50001" not in h.read("pf.rules"), 15), h.read("pf.rules")
        time.sleep(0.3)
    finally:
        p.send_signal(signal.SIGINT)
        try:
            out = p.communicate(timeout=10)[0].decode()
        except subprocess.TimeoutExpired:
            p.kill()
            raise
    assert waits(lambda: "-X 4242" in h.read("pf.log"))
    assert h.read("pf.rules") == ""
    assert "denied" in out and "Parley" in out, out
    assert "-k" not in h.read("sudo.log").split("\n")


def test_asking_holds_until_answered(h):
    h.write(".config/deadvein/mode", "ask\n")
    s = denying(h, "--no-lookup")
    s.sees("Kiln")
    s.sees("nothing denied")
    h.write("scene", SCENE + flow(50009, "192.0.2.44", 443))
    s.sees("wants to reach 192.0.2.44")
    assert s.until(lambda: "block drop out quick inet proto tcp from any port 50009" in h.read("pf.rules")), h.read("pf.rules")
    s.pump(0.5)
    s.press("a", 0.2)
    assert s.until(lambda: "50009" not in h.read("pf.rules"))
    assert h.rules() == "allow Kiln 192.0.2.44\n", h.rules()
    s.pump(2)
    s.press("ZZ", 0)
    assert s.end() == 0


def test_a_blocklist_cuts(h):
    h.write(".config/deadvein/lists", "mine https://lists.example/mine\n")
    h.write("Library/Caches/deadvein/mine.list", "203.0.113.0/24\n")
    s = denying(h, "--no-lookup")
    s.sees("Kiln")
    assert s.until(lambda: "table <deadvein> { 203.0.113.0/24 }" in h.read("pf.rules")), h.read("pf.rules")
    assert s.until(lambda: "50001" in h.read("pf.rules") and "50003" in h.read("pf.rules"))
    assert "50002" not in h.read("pf.rules")
    real = subprocess.run(["/sbin/pfctl", "-n", "-a", "com.apple/deadvein", "-f", "-"], input=h.read("pf.rules"), capture_output=True, text=True)
    assert real.returncode == 0, real.stderr
    s.press("\x03", 0)
    assert s.end() == 0


def test_new_sockets_are_cut_between_samples(h):
    probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    probe.connect(("192.0.2.1", 9))
    own = probe.getsockname()[0]
    probe.close()
    if own.startswith("127."):
        return
    door = socket.socket()
    door.bind((own, 0))
    door.listen(4)
    port = door.getsockname()[1]
    helper = subprocess.Popen([sys.executable, "-c", f"import socket,sys\nsys.stdin.readline()\ns=socket.create_connection(('{own}',{port}))\nprint(s.getsockname()[1],flush=True)\nsys.stdin.readline()"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    try:
        h.write("scene", f"python.{helper.pid},,,IN,OUT,,\n" + flow(50055, "203.0.113.50", 443))
        first = json.loads(h.run("now", "--json", "--no-lookup").stdout)
        h.write(".config/deadvein/rules", f"deny {json.dumps(first[0]['app'])} *\n")
        s = denying(h, "--no-lookup")
        s.sees(first[0]["app"])
        assert s.until(lambda: "50055" in h.read("pf.rules"))
        helper.stdin.write("\n")
        helper.stdin.flush()
        near = helper.stdout.readline().strip()
        assert s.until(lambda: f"port {near} to {own} port {port}" in h.read("pf.rules"), 5), h.read("pf.rules")
        s.press("ZZ", 0)
        assert s.end() == 0
    finally:
        helper.kill()
        helper.wait()
        door.close()


def test_no_color_means_no_color(h):
    s = Screen(h, "--no-lookup", NO_COLOR="1")
    s.pump(1)
    s.press(" ", 1.5)
    s.press("q", 0)
    assert s.end() == 0
    assert b"\x1b[0;38;" not in s.raw and b"38;2;" not in s.raw and b"48;" not in s.raw
    assert "Parley" in s.text()


def test_hostile_names_cant_reach_the_terminal(h):
    h.write("scene", "Bad\x1b]0;owned\x07.3999003,,,IN,OUT,,\n" + flow(50001, "203.0.113.7", 443))
    s = watching(h, "--no-lookup")
    s.sees("Bad")
    s.press("q", 0)
    s.end()
    assert b"owned\x07" not in s.raw and b"\x1b]0;" not in s.raw
    assert "\x1b" not in h.run("now", "--no-lookup").stdout


def test_keys_move_like_vim(h):
    h.write(".config/deadvein/rules", "".join(f"deny App{n} *\n" for n in range(1, 10)))
    s = watching(h, "--no-lookup")
    s.sees("Parley")
    for keys, app in (("2gt", 1), ("3j", 4), ("G", 9), ("gg", 1), ("7G", 7), ("2k", 5), (":3\r", 3), ("H", 1), ("L", 9)):
        s.press(keys, 0.3)
        s.press("d", 0.1)
        s.raw = b""
        s.press("x", 0.3)
        assert waits(lambda: f"App{app} " not in h.rules()), (keys, h.rules())
        s.press("u", 0.3)
        assert waits(lambda: f"App{app} " in h.rules()), (keys, h.rules())
    s.press("q", 0)
    assert s.end() == 0


def test_rules_are_typed_and_edited_in_place(h):
    s = watching(h, "--no-lookup")
    s.sees("Kiln")
    s.press(":deny ki\r", 0.3)
    s.press("203\r", 0.4)
    assert waits(lambda: h.rules() == "deny Kiln 203.0.113.9\n"), h.rules()
    s.press(":deny Kiln nonsense here\r", 0.3)
    s.sees("isn't a server")
    s.press("\x1b", 0.2)
    s.press(":rules\r", 0.3)
    s.press("\r", 0.3)
    s.press("\x17*\r", 0.4)
    assert waits(lambda: h.rules() == "deny Kiln *\n"), h.rules()
    s.press("a", 0.3)
    assert waits(lambda: h.rules() == "allow Kiln *\n"), h.rules()
    s.press(" ", 0.3)
    assert waits(lambda: h.rules() not in ("allow Kiln *\n", "")), h.rules()
    s.press("uuuu", 0.4)
    assert waits(lambda: h.rules() == ""), h.rules()
    s.press("q", 0)
    assert s.end() == 0


def test_the_rules_file_opens_in_your_editor(h):
    h.write("bin/edit", "#!/bin/sh\necho editing $2 > /dev/tty\nsleep 1\nprintf 'deny Kiln *\\n' > \"$2\"\n")
    os.chmod(h.path("bin/edit"), 0o755)
    s = denying(h, "--no-lookup", VISUAL="", EDITOR=h.path("bin/edit") + " -f")
    s.sees("Kiln")
    s.sees("nothing denied")
    s.press("e", 0.2)
    s.sees("editing")
    s.sees("using 1 rule from the file")
    assert s.until(lambda: "50003" in h.read("pf.rules")), h.read("pf.rules")
    s.press("?", 0.3)
    s.sees("scroll to here")
    s.press("q", 0.3)
    s.sees("Parley")
    s.press("ZZ", 0)
    assert s.end() == 0


def test_a_typed_deny_beats_older_allow_rules(h):
    h.write(".config/deadvein/rules", "allow Kiln 203.0.113.9\nallow * 203.0.113.7\n")
    done = h.run("deny", "Kiln")
    assert done.returncode == 0 and "1 older rule is off now" in done.stdout, done.stdout
    assert h.rules() == "allow Kiln 203.0.113.9 off\nallow * 203.0.113.7\ndeny Kiln *\n", h.rules()


def test_a_new_deny_beats_older_allow_rules(h):
    h.write(".config/deadvein/rules", "allow Kiln 203.0.113.9\nallow * 203.0.113.7\n")
    s = denying(h, "--no-lookup")
    s.sees("nothing denied")
    s.press("/Kiln\r", 0.4)
    s.press("dd", 0.3)
    s.sees("1 older rule is off now")
    assert s.until(lambda: "50003" in h.read("pf.rules")), h.read("pf.rules")
    assert h.rules() == "allow Kiln 203.0.113.9 off\nallow * 203.0.113.7\ndeny Kiln *\n", h.rules()
    s.press("u", 0.3)
    assert waits(lambda: h.rules() == "allow Kiln 203.0.113.9\nallow * 203.0.113.7\n"), h.rules()
    s.press("\x1b", 0.2)
    s.press("/Parley\r", 0.4)
    s.press("dd", 0.3)
    assert s.until(lambda: "50001" in h.read("pf.rules") and "50002" in h.read("pf.rules")), h.read("pf.rules")
    s.press(":allow * 203.0.113.7\r", 0.3)
    s.sees("also set for Parley")
    assert s.until(lambda: "50001" not in h.read("pf.rules")) and "50002" in h.read("pf.rules"), h.read("pf.rules")
    s.press("\x03", 0)
    assert s.end() == 0


def test_a_server_row_covers_every_app_under_it(h):
    h.write(".config/deadvein/rules", "allow Kiln *\nallow Parley 203.0.113.7\n")
    s = denying(h, "--no-lookup")
    s.sees("nothing denied")
    s.press("gs", 0.5)
    for far, port in (("203.0.113.9", "50003"), ("203.0.113.7", "50001")):
        s.press(f"/{far}\r", 0.4)
        s.press("dd", 0.3)
        assert s.until(lambda: port in h.read("pf.rules")), h.rules() + s.shown()
        s.press("aa", 0.3)
        assert s.until(lambda: port not in h.read("pf.rules")), h.rules() + s.shown()
    assert "50002" not in h.read("pf.rules")
    s.press("\x03", 0)
    assert s.end() == 0


def covers(h, view, names):
    def under(s, name):
        rows, inside, found = s.shown_rows(), False, []
        for line in rows:
            top = re.match(r"^  [▸▾] (\S+)", line)
            if top:
                inside = top[1] == name
            elif inside and line[4:44].strip():
                found.append(line[:46])
            else:
                inside = False
        return found

    s = Screen(h, "--demo", size=(71, 139))
    s.sees("5 denied")
    s.press(view, 0.5)
    for name in names:
        s.press(f"/{name}\r", 0.4)
        s.press(" ", 0.3)
        for keys, word in (("dd", "denied"), ("aa", "allowed"), ("d\r", "denied"), ("a\r", "allowed")):
            s.press(keys[0], 0.15)
            s.press(keys[1], 0.3)
            assert s.until(lambda: under(s, name) and all(word in line for line in under(s, name)), 3), f"{view} {name} {keys!r} {under(s, name)}\n{s.shown()}"
        s.press(" ", 0.3)
    s.press("\x03", 0)
    assert s.end() == 0


def test_an_app_row_covers_everything_under_it(h):
    covers(h, "ga", ("Lantern", "Stowaway"))


def test_every_other_app_row_does_too(h):
    covers(h, "ga", ("Overtone", "Kiln"))


def test_a_server_row_covers_everything_under_it(h):
    covers(h, "gs", ("stowaway.example", "sentrypost.example"))


def test_every_other_server_row_does_too(h):
    covers(h, "gs", ("kiln.example", "brightpixel.example"))


def test_allowing_an_app_allows_all_of_it(h):
    h.write(".config/deadvein/rules", "deny Parley 203.0.113.7\ndeny * 198.51.100.8\n")
    h.write(".config/deadvein/lists", "mine https://lists.example/mine\n")
    h.write("Library/Caches/deadvein/mine.list", "203.0.113.0/24\n")
    s = denying(h, "--no-lookup")
    s.sees("Kiln")
    assert s.until(lambda: all(p in h.read("pf.rules") for p in ("50001", "50002", "50003"))), h.read("pf.rules")
    s.press("/Parley\r", 0.4)
    s.press("aa", 0.3)
    s.sees("allowed all of Parley, forever. 1 older rule is off now")
    assert s.until(lambda: "50001" not in h.read("pf.rules") and "50002" not in h.read("pf.rules")), h.read("pf.rules")
    assert "50003" in h.read("pf.rules") and "table" not in h.read("pf.rules"), h.read("pf.rules")
    assert h.rules() == "deny Parley 203.0.113.7 off\ndeny * 198.51.100.8\nallow Parley *\n", h.rules()
    s.press("/203.0.113.7\r", 0.4)
    s.press("jdd", 0.3)
    assert s.until(lambda: "50001" in h.read("pf.rules")), h.read("pf.rules") + s.shown()
    assert "50002" not in h.read("pf.rules")
    s.press("\x03", 0)
    assert s.end() == 0


def test_the_mouse_works_everywhere(h):
    h.write(".config/deadvein/rules", "deny Kiln *\nallow Parley *\n")
    s = denying(h, "--no-lookup")
    s.sees("Kiln")

    def click(word):
        for row, line in enumerate(s.shown_rows(), 1):
            if word in line:
                s.press(f"\x1b[<0;{line.index(word) + 1};{row}M\x1b[<0;{line.index(word) + 1};{row}m", 0.4)
                return
        raise AssertionError(f"no {word!r} in\n{s.shown()}")

    click("rules")
    s.sees("last used")
    click("Parley")
    click("remove")
    assert waits(lambda: h.rules() == "deny Kiln *\n"), h.rules()
    click("traffic")
    s.sees("last minute")
    click("country")
    click("server")
    click("app")
    click("Parley")
    click("deny")
    s.sees("how long")
    click("for 1 day")
    click("any app")
    click("enter")
    assert waits(lambda: "deny * *" in h.rules()), h.rules()
    s.press("\x03", 0)
    assert s.end() == 0


def test_the_introduction_shows_until_it_is_closed(h):
    os.remove(h.path(WELCOMED))
    line = "these apps are using your internet right now"
    s = Screen(h, "--demo")
    s.sees(line)
    s.press("\x1b", 0.5)
    assert line not in s.shown(), s.shown()
    s.press("q", 0)
    assert s.end() == 0
    assert not os.path.exists(h.path(WELCOMED)), "the demo wrote a file"
    s = watching(h)
    s.sees(line)
    s.press("jk", 0.5)
    assert line in s.shown(), s.shown()
    s.press("\x1b", 0.5)
    assert line not in s.shown(), s.shown()
    assert os.path.exists(h.path(WELCOMED))
    s.press("q", 0)
    assert s.end() == 0
    s = watching(h)
    s.sees("Parley")
    s.pump(0.5)
    assert line not in s.shown(), s.shown()
    s.press("q", 0)
    assert s.end() == 0


RED = "220;31;58"


def test_a_denied_app_turns_red_and_its_vein_bleeds(h):
    def name_inks(s):
        return [{s.inks[row, col] for col in range(5, 9)} for row, line in enumerate(s.shown_rows(), 1) if line[4:].startswith("Kiln")]

    def drops(s):
        return any(is_dots(s.cells.get((row, col), " ")) for row in range(15, 25) for col in range(99, 120))

    for still in (False, True):
        s = denying(h, "--no-lookup", *["--still"] * still, size=(42, 150))
        s.sees("nothing denied")
        assert not s.until(lambda: drops(s), 1.5), s.shown()
        assert name_inks(s) and {RED} not in name_inks(s), name_inks(s)
        s.press("/Kiln\r", 0.4)
        s.press("dd", 0.3)
        s.press("\x1b", 0.3)
        assert s.until(lambda: name_inks(s) == [{RED}], 5), name_inks(s)
        if not still:
            assert s.until(lambda: drops(s), 8), s.shown()
        s.press("u", 0.4)
        assert s.until(lambda: {RED} not in name_inks(s), 5), name_inks(s)
        s.press("\x03", 0)
        assert s.end() == 0


def test_animation_runs_at_sixty_frames(h):
    s = Screen(h, "--demo")
    s.sees("Lantern")
    s.press("jd", 1)
    s.raw = b""
    s.pump(3)
    frames = s.raw.count(b"\x1b[?2026h") / 3
    assert 50 <= frames <= 66, f"{frames:.0f} frames a second"
    s.press("\x03", 0)
    assert s.end() == 0


def is_dots(c):
    return "\u2801" <= c <= "\u28ff"


APPS = ["Lantern", "Stowaway", "Overtone", "nightly-backup", "Parley", "git", "Courier", "Paperweight", "Kiln"]


def test_every_app_has_a_vein(h):
    s = Screen(h, "--demo", "--still", size=(42, 150))
    s.sees("arriving")
    s.pump(0.5)

    def joined():
        first = 98 if "leaving" in s.shown() else 148
        out = []
        for row, line in enumerate(s.shown_rows(), 1):
            for app in APPS:
                if line[4:].startswith(app):
                    out.append(any(is_dots(s.cells.get((row, first + k), " ")) for k in range(4)))
        return out

    assert joined() == [True] * len(APPS), s.shown()
    assert "╸╺ denied" in s.shown() and "5 denied" in s.shown(), s.shown()
    s.press("P", 0.8)
    assert "leaving" in s.shown() and "╸╺" not in s.shown() and "2 to deny" in s.shown(), s.shown()
    assert joined() == [True] * len(APPS), s.shown()
    s.press("i", 0.5)
    assert "leaving" not in s.shown() and "signed by" not in s.shown(), s.shown()
    s.press("i", 0.5)
    assert joined() == [True] * len(APPS), s.shown()
    s.press("gc", 0.5)
    assert "Netherlands" in s.shown() and "leaving" not in s.shown(), s.shown()
    s.press("\x03", 0)
    assert s.end() == 0


TABS = [
    ("Lantern", "Stowaway", "out"),
    ("what you decided", "beats a rule for any app", "the valve is the rule"),
    ("servers known to be harmful", "turn a list on", "the germ is the list"),
    ("what happened since deadvein opened", "new servers, denied ones and leaks", "each spike on the paper"),
    ("what each app sent and received", "the last 7 days", "the blood on top came in"),
]


def graph(s):
    rows = s.shown_rows()
    at = max(i for i, line in enumerate(rows) if re.match(r"^  out \S", line))
    top = bottom = at + 1
    while any(is_dots(s.cells.get((top - 1, col), " ")) for col in range(16, 70)):
        top -= 1
    while any(is_dots(s.cells.get((bottom + 1, col), " ")) for col in range(16, 70)):
        bottom += 1
    return range(top, bottom + 1)


def test_the_graph_stays_and_the_keys_sit_above_the_content(h):
    for size, high in (((71, 139), 10), ((30, 110), 8), ((24, 80), 4)):
        s = Screen(h, "--demo", "--still", size=size)
        s.sees("Lantern")
        s.pump(0.5)
        for tab, (first, title) in enumerate((("space", "app"), ("space", "rule"), ("space", "list"), ("enter", "time"), ("t", "the last"))):
            rows = s.shown_rows()
            keys = [i for i, line in enumerate(rows) if re.match(rf"^  {first} ", line) and "? keys" in line]
            tops = [i for i, line in enumerate(rows) if re.match(rf"^ +{title} ", line)]
            assert len(keys) == 1 and tops and tops[0] - keys[0] == 2, f"tab {tab} at {size}: keys {keys}, titles {tops}\n{s.shown()}"
            foot = graph(s)
            assert size[0] - 2 <= foot[-1] <= size[0] and len(foot) <= high, f"tab {tab} at {size}: graph {foot}\n{s.shown()}"
            ticks = [line for line in s.shown_rows()[-high - 2:] if re.match(r"^ +(1|2|4|8|10|20|40|80|100|200|400|800|2\.5|25|250|500) .?B/s ", line)]
            assert len(ticks) == (4 if high == 10 else 2), f"tab {tab} at {size}: ticks {ticks}\n{s.shown()}"
            s.press("gt", 0.4)
        s.press("\x03", 0)
        assert s.end() == 0


def test_the_question_floats_over_the_page(h):
    for size in ((71, 139), (42, 150), (30, 110), (24, 80)):
        s = Screen(h, "--demo", "--still", size=size)
        s.sees("Lantern")
        s.press("\x1b", 0.5)
        s.press("jj", 0.4)
        where = lambda: {a: i for i, line in enumerate(s.shown_rows()) for a in APPS if re.match(rf"^  . {a}\b", line)}
        was, foot, keys = where(), graph(s), [i for i, line in enumerate(s.shown_rows()) if line.startswith("  space open")]
        own = sorted(was.values())[2]
        s.press("d", 0.5)
        rows = s.shown_rows()
        lid = next(i for i, line in enumerate(rows) if "\u250c" in line)
        assert lid == own + 1, f"at {size}: the box starts on {lid}, the row is {own}\n{s.shown()}"
        now = where()
        assert len(now) >= 3 and all(was[a] == i for a, i in now.items()), f"at {size}: {was} became {now}\n{s.shown()}"
        assert graph(s)[-1] == foot[-1], f"at {size}: the graph moved\n{s.shown()}"
        assert [i for i, line in enumerate(rows) if line.startswith("  space open")] == keys, s.shown()
        s.press("\x1b", 0.5)
        assert where() == was and graph(s) == foot and "\u250c" not in s.shown(), s.shown()
        s.press("\x03", 0)
        assert s.end() == 0


def test_every_tab_explains_itself(h):
    for size in ((42, 150), (30, 110), (24, 104), (24, 80)):
        s = Screen(h, "--demo", "--still", size=size)
        s.sees("Lantern")
        s.pump(0.5)
        for one in TABS:
            if size == (24, 80) and one is TABS[1]:
                s.press("i", 0.4)
            shown = re.sub(r"\s+", " ", s.shown())
            for words in one:
                assert words in shown, f"{words!r} at {size}\n{s.shown()}"
            head = 6 if size[0] >= 34 else 3
            foot = min(graph(s))
            dots = sum(is_dots(c) for (row, _), c in s.cells.items() if head < row < foot)
            assert dots > (25 if size == (24, 80) else 40) or size == (24, 80) and one is TABS[0], f"{dots} dots at {size}\n{s.shown()}"
            s.press("gt", 0.4)
        s.press("\x03", 0)
        assert s.end() == 0


def test_the_valve_follows_the_rule(h):
    h.write(".config/deadvein/rules", "deny Kiln *\nallow Parley *\n")
    s = watching(h, "--no-lookup", "--still", size=(42, 150))
    s.sees("Kiln")
    s.press("gt", 0.6)
    middle = lambda: sum(is_dots(s.cells.get((row, col), " ")) for row in range(14, 19) for col in range(115, 129))
    shut = middle()
    s.press("j", 0.6)
    opened = middle()
    assert shut > 55 and opened < shut * 0.75, (shut, opened, s.shown())
    s.press("\x03", 0)
    assert s.end() == 0


def one(name, test):
    h = Home()
    start = time.time()
    try:
        test(h)
        return name, "", time.time() - start
    except Exception as e:
        return name, f"{type(e).__name__}: {e}"[:6000], time.time() - start
    finally:
        for s in Screen.opened:
            if s.code is None:
                try:
                    s.kill()
                except (ProcessLookupError, ChildProcessError):
                    pass
        Screen.opened.clear()
        shutil.rmtree(h.at, ignore_errors=True)


def test_lists_update_on_their_own(h):
    h.write("served", "0.0.0.0 ads.example\n")
    assert "1 servers, updated daily" in h.run("lists", "add", "https://lists.example/one", "one").stdout
    h.run("lists", "add", "https://lists.example/two", "two")
    assert h.run("lists", "weekly", "two").stdout == "two is updated weekly\n"
    assert h.read(".config/deadvein/lists") == "one https://lists.example/one\ntwo https://lists.example/two weekly\n"
    assert h.run("lists", "hourly", "three").returncode == 1 and h.run("lists", "hourly").returncode == 2
    old = time.time() - 2 * 86400
    for name in ("one", "two"):
        os.utime(h.path("Library/Caches/deadvein", name + ".list"), (old, old))
    h.write("curl.log", "")
    s = watching(h, "--no-lookup")
    s.sees("Kiln")
    assert waits(lambda: "lists.example/one" in h.read("curl.log"), 6), h.read("curl.log")
    s.press("3gt", 0.5)
    assert s.until(lambda: "daily, just now" in s.shown() and "weekly, 2 days ago" in s.shown(), 5), s.shown()
    s.press("/one\r", 0.3)
    s.press("t", 0.3)
    assert s.until(lambda: "one https://lists.example/one weekly" in h.read(".config/deadvein/lists"), 3), h.read(".config/deadvein/lists")
    assert "two" not in h.read("curl.log"), h.read("curl.log")
    os.remove(h.path("served"))
    s.press("r", 0.5)
    assert s.until(lambda: "couldn't reach the server" in s.shown(), 5), s.shown()
    s.press("\x03", 0)
    assert s.end() == 0


def test_a_network_picks_its_profile(h):
    h.write(".config/deadvein/rules", "deny Kiln *\n\n[cafe]\ndeny Parley *\n")
    h.write("router", "2:0:0:0:0:1")
    assert "is new to deadvein" in h.run("here").stdout
    s = watching(h, "--no-lookup")
    s.sees("Kiln")
    assert "cafe profile" not in s.shown()
    s.pump(1)
    h.write("router", "2:0:0:0:0:2")
    s.sees("new network", 9)
    s.press(':here cafe "corner cafe"\r', 0.4)
    s.sees("cafe profile whenever you're on this network")
    assert h.read(".config/deadvein/networks") == '02:00:00:00:00:02 cafe "corner cafe"\n'
    h.write("router", "2:0:0:0:0:1")
    assert s.until(lambda: "cafe profile" not in s.shown_rows()[1], 9), s.shown()
    h.write("router", "2:0:0:0:0:2")
    s.sees("this is corner cafe. cafe profile from now on", 9)
    assert "cafe profile" in s.shown_rows()[1], s.shown()
    s.press("\x03", 0)
    assert s.end() == 0
    assert h.run("here").stdout == "corner cafe uses the cafe profile\n"
    assert h.run("here", "beach").returncode == 1
    assert "no profile on this network" in h.run("here", "none").stdout and "02:00:00:00:00:02 none" in h.read(".config/deadvein/networks")


def test_history_goes_back_a_year(h):
    folder = "Library/Application Support/deadvein/traffic/"
    day = lambda back: time.strftime("%Y-%m-%d", time.localtime(time.time() - back * 86400))
    h.write(folder + day(0), "Quill\ta.example\tUS\t1000\t2000\n")
    h.write(folder + day(3), "Quill\tb.example\tUS\t500\t70000\nMarrow\tc.example\tUS\t9000\t10\n")
    h.write(folder + day(20), "Quill\tb.example\tUS\t0\t4000000\n")
    h.write(folder + day(200), "Marrow\tc.example\tUS\t8000000\t0\n")
    h.write(folder + day(500), "Marrow\tc.example\tUS\t5\t5\n")
    h.write(f"Library/Application Support/deadvein/hours/{int(time.time()) // 3600 - 2}", "Quill\ta.example\tUS\t321000\t0\n")
    s = watching(h, "--no-lookup", size=(50, 140))
    s.sees("Kiln")
    s.press("5gt", 0.6)
    line = lambda name: next((r[:70] for r in s.shown_rows() if re.match(rf"^  [▸ ] {name} ", r)), "")
    assert s.until(lambda: re.search(r"1\.5 kB +72 kB", line("Quill")) and re.search(r"9 kB +10 B", line("Marrow")), 5), s.shown()
    for title, name, want in (("30 days", "Quill", r"1\.5 kB +4 MB"), ("12 months", "Marrow", r"8 MB +10 B"), ("24 hours", "Quill", r"321 kB")):
        s.press("t", 0.4)
        assert s.until(lambda: "the last " + title in s.shown() and re.search(want, line(name)), 5), f"{title}\n{s.shown()}"
    s.press("t", 0.4)
    s.press("/Quill\r", 0.3)
    s.press("h", 0.3)
    assert s.until(lambda: re.search(r"1 kB +2 kB", line("Quill")), 3), s.shown()
    s.press("hhh", 0.3)
    assert s.until(lambda: re.search(r"500 B +70 kB", line("Quill")), 3), s.shown()
    assert waits(lambda: not os.path.exists(h.path(folder + day(500))), 3) and os.path.exists(h.path(folder + day(200)))
    s.press("\x03", 0)
    assert s.end() == 0


@contextlib.contextmanager
def napping():
    nap = subprocess.Popen(["/bin/sleep", "60"])
    try:
        yield nap
    finally:
        nap.kill()
        nap.wait()


def test_an_impostor_is_asked_about(h):
    with napping() as nap:
        h.write("scene", f"sleep.{nap.pid},,,IN,OUT,,\n" + flow(50001, "203.0.113.7", 443) + "Kiln.3999002,,,IN,OUT,,\n" + flow(50003, "203.0.113.9", 8443))
        h.write(".config/deadvein/rules", "allow sleep *\n")
        h.write("Library/Application Support/deadvein/signatures", "sleep\tEVIL000000/evil\n")
        s = denying(h, "--no-lookup")
        s.sees("sleep isn't the one you allowed, and wants to reach 203.0.113.7")
        assert s.until(lambda: "50001" in h.read("pf.rules")), h.read("pf.rules")
        s.pump(0.5)
        s.press("a", 0.3)
        assert s.until(lambda: "EVIL000000/evil|apple/com.apple.sleep" in h.read("Library/Application Support/deadvein/signatures"), 5), h.read("Library/Application Support/deadvein/signatures")
        assert s.until(lambda: "50001" not in h.read("pf.rules"), 5), h.read("pf.rules")
        s.press("\x03", 0)
        assert s.end() == 0


def test_a_renamed_app_stays_denied(h):
    with napping() as nap:
        h.write("scene", f"sleep.{nap.pid},,,IN,OUT,,\n" + flow(50001, "203.0.113.7", 443) + "Kiln.3999002,,,IN,OUT,,\n" + flow(50003, "203.0.113.9", 8443))
        h.write(".config/deadvein/rules", "deny Nap *\n")
        h.write(".config/deadvein/mode", "ask\n")
        h.write("Library/Application Support/deadvein/signatures", "nap\tapple/com.apple.sleep\n")
        s = denying(h, "--no-lookup")
        assert s.until(lambda: "50001" in h.read("pf.rules")), h.read("pf.rules")
        assert "sleep wants to reach" not in s.text()
        s.press("\x1b", 0.2)
        s.press("\x03", 0)
        assert s.end() == 0


def section(size):
    head = struct.pack("<IIIHHq", 0x0A0D0D0A, 28, 0x1A2B3C4D, 1, 0, -1) + struct.pack("<I", 28)
    return head + struct.pack("<II", 6, size + 12) + bytes(size) + struct.pack("<I", size + 12)


def test_one_app_is_captured_to_a_file(h):
    os.makedirs(h.path("Downloads"))
    with open(h.path("section"), "wb") as f:
        f.write(section(1000) + b"\x06\0\0\0half")
    s = denying(h, "--no-lookup")
    s.sees("Kiln")
    s.press("/Kiln\r", 0.3)
    s.press("c", 0.3)
    s.sees("capturing Kiln")
    assert s.until(lambda: "● capturing Kiln, 1 kB" in s.shown(), 5), s.shown()
    assert "pid = 3999002 or epid = 3999002" in h.read("grab.log"), h.read("grab.log")
    assert "3999001" not in h.read("grab.log")
    s.press("c", 0.5)
    s.sees("saved ~/Downloads/Kiln ")
    assert "● capturing" not in s.shown()
    files = os.listdir(h.path("Downloads"))
    assert len(files) == 1 and files[0].startswith("Kiln 20") and files[0].endswith(".pcapng"), files
    with open(h.path("Downloads", files[0]), "rb") as f:
        assert f.read() == section(1000)
    s.press("\x03", 0)
    assert s.end() == 0


def test_the_command_line_captures_too(h):
    with open(h.path("section"), "wb") as f:
        f.write(section(500))
    h.write("open", "")
    p = subprocess.Popen([DEADVEIN, "capture", "kiln", h.path("out.pcapng")], env=h.env(), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, stdin=subprocess.DEVNULL, preexec_fn=lambda: signal.signal(signal.SIGINT, signal.SIG_DFL))
    assert waits(lambda: os.path.exists(h.path("out.pcapng")) and os.path.getsize(h.path("out.pcapng")) == len(section(500)), 8), p.poll()
    p.send_signal(signal.SIGINT)
    p.wait(5)
    assert h.run("capture", "kiln", h.path("out.pcapng")).returncode == 1
    assert h.run("capture").returncode == 2


def test_sounds_are_off_until_asked_for(h):
    h.write(".config/deadvein/rules", "deny Kiln *\n")
    s = denying(h, "--no-lookup")
    s.sees("1 denied")
    s.pump(1)
    assert h.read("sound.log") == ""
    s.press(":sound on\r", 0.5)
    assert s.until(lambda: "Bottle.aiff" in h.read("sound.log"), 4)
    assert h.read(".config/deadvein/sounds") == "on\n"
    s.press(":sound off\r", 0.5)
    assert h.read(".config/deadvein/sounds") == "off\n"
    s.press("\x03", 0)
    assert s.end() == 0


@contextlib.contextmanager
def answering():
    asked = []

    class Answer(http.server.BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def do_POST(self):
            q = self.rfile.read(int(self.headers["Content-Length"]))
            asked.append(name_in(q))
            a = q[:2] + b"\x81\x80\0\x01\0\x01\0\0\0\0" + q[12:] + b"\xc0\x0c\0\x01\0\x01\0\0\0\x3c\0\x04" + bytes([203, 0, 113, 77])
            self.send_response(200)
            self.send_header("Content-Length", str(len(a)))
            self.end_headers()
            self.wfile.write(a)

        def log_message(self, *a):
            pass

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Answer)
    server.daemon_threads = True
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield server.server_address[1], asked
    finally:
        server.shutdown()
        server.server_close()


def name_in(q):
    out, i = [], 12
    while q[i]:
        out.append(q[i + 1:i + 1 + q[i]].decode())
        i += q[i] + 1
    return ".".join(out)


def look_up(port, name, wait=4):
    q = b"\x12\x34\x01\0\0\x01\0\0\0\0\0\0" + b"".join(bytes([len(p)]) + p.encode() for p in name.split(".")) + b"\0\0\x01\0\x01"
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        s.settimeout(wait)
        s.sendto(q, ("127.0.0.1", port))
        return s.recv(4096)


RESOLVERS = "DNS configuration\n\nresolver #1\n  search domain[0] : hall.example\n  nameserver[0] : 192.0.2.1\n  if_index : 14 (en0)\n  flags    : Request A records\n\nDNS configuration (for scoped queries)\n"


def test_names_are_encrypted_and_put_back(h):
    h.write("resolvers", RESOLVERS)
    with answering() as (web, asked):
        s = denying(h, "--no-lookup")
        s.sees("Kiln")
        s.press(f":dns http://127.0.0.1:{web}/dns-query\r", 0.3)
        assert s.until(lambda: "encrypted names" in s.shown_rows()[1], 8), s.shown()
        port = int(h.read("dns.port"))
        got = look_up(port, "Quill.example")
        assert got[:2] == b"\x12\x34" and got.endswith(bytes([203, 0, 113, 77])), got
        assert "quill.example" in asked or "Quill.example" in asked, asked
        assert look_up(port, "printer.hall.example")[3] & 15 == 2
        assert look_up(port, "printer")[3] & 15 == 2
        assert not [n for n in asked if "printer" in n], asked
        s.press(":dns off\r", 0.3)
        assert s.until(lambda: not os.path.exists(h.path("dns.port")), 5), h.read("scutil.log")
        assert s.until(lambda: "encrypted" not in s.shown_rows()[1], 5), s.shown()
        s.press(f":dns http://127.0.0.1:{web}/dns-query\r", 0.3)
        assert s.until(lambda: os.path.exists(h.path("dns.port")), 8)
        os.kill(s.pid, signal.SIGKILL)
        assert waits(lambda: not os.path.exists(h.path("dns.port")), 5), h.read("scutil.log")


def test_another_dns_app_is_left_alone(h):
    h.write("resolvers", RESOLVERS.replace("flags    : Request", "flags    : Supplemental, Request"))
    h.write(".config/deadvein/dns", "quad9\n")
    s = denying(h, "--no-lookup")
    s.sees("another app already handles names on this Mac", 8)
    assert "names not encrypted" in s.shown_rows()[1], s.shown()
    assert "set" not in h.read("scutil.log")
    s.press("\x03", 0)
    assert s.end() == 0
    assert h.run("dns", "nope").returncode == 2 and h.run("dns", "off").returncode == 0
    assert h.read(".config/deadvein/dns") == "off\n"


def test_listening_follows_the_network(h):
    h.write("router", "2:0:0:0:0:1")
    s = denying(h, "--no-lookup")
    s.sees("Kiln")
    assert waits(lambda: h.read("heard.log") == "en0\n", 6), h.read("heard.log")
    script = h.path("bin", "route")
    with open(script) as f:
        text = f.read()
    with open(script, "w") as f:
        f.write(text.replace("en0", "utun9"))
    assert s.until(lambda: h.read("heard.log") == "en0\nutun9\n", 9), h.read("heard.log")
    s.press("\x03", 0)
    assert s.end() == 0


def test_every_key_is_listed_in_a_small_window(h):
    s = Screen(h, "--demo", size=(24, 80))
    s.sees("traffic")
    s.press("?", 0.4)
    assert s.until(lambda: "open all, close all" in s.shown() and "capture an app to a file" in s.shown() and re.search(r"q +quit", s.shown()), 4), s.shown()
    s.press("\x03", 0)
    assert s.end() == 0


PACKED = "deadvein-macos-arm64.tar.gz"
MINE = "deadvein 0.1.0"
KEPT = "Library/Caches/deadvein/newest"


def program(h, name, text):
    h.write(name, text)
    os.chmod(h.path(name), 0o755)


def put(h, name):
    os.makedirs(os.path.dirname(h.path(name)), exist_ok=True)
    shutil.copy(DEADVEIN, h.path(name))
    return h.path(name)


def offer(h, says="9.9.9", version="9.9.9"):
    program(h, "release/deadvein", f"#!/bin/sh\necho deadvein {says}\n")
    subprocess.run(["tar", "czf", PACKED, "deadvein"], cwd=h.path("release"), check=True)
    with open(h.path("release", PACKED + ".sha256"), "w") as f:
        subprocess.run(["shasum", "-a", "256", PACKED], cwd=h.path("release"), check=True, stdout=f)
    program(h, "bin/curl", GITHUB)
    h.write("newest", version)


def version(path):
    return subprocess.run([path, "--version"], text=True, capture_output=True).stdout.strip()


def update(h, path, *more):
    r = subprocess.run([path, "update", *more], text=True, capture_output=True, stdin=subprocess.DEVNULL, env={"HOME": h.at, "PATH": f"{h.path('brew/bin')}:/usr/bin:/bin", "BLOOD": h.path("bin/blood")})
    return r.returncode, r.stdout + r.stderr


def asked(h):
    return len(h.read("asked").split())


def test_update_replaces_a_downloaded_copy(h):
    tool = put(h, "my tools/deadvein")
    offer(h)
    h.write("offline", "")
    code, said = update(h, tool)
    assert code == 1 and "are you online?" in said and f'| tar xz -C "{h.path("my tools")}"' in said and version(tool) == MINE, said
    os.remove(h.path("offline"))
    for n in ("0.1.0", "0.0.9", "later", "9.9", "9.9.9-beta"):
        h.write("newest", n)
        code, said = update(h, tool)
        assert code == (0 if n[0] == "0" else 1) and version(tool) == MINE, (n, said)
    offer(h)
    with open(h.path("release", PACKED), "ab") as f:
        f.write(b"x")
    code, said = update(h, tool)
    assert code == 1 and "checksum" in said and version(tool) == MINE, said
    offer(h, says="9.9.8")
    code, said = update(h, tool)
    assert code == 1 and "doesn't start" in said and version(tool) == MINE, said
    offer(h)
    code, said = update(h, tool)
    assert code == 0 and "deadvein 9.9.9 is ready" in said and version(tool) == "deadvein 9.9.9" and os.listdir(h.path("my tools")) == ["deadvein"], said
    used = set(h.read("folders").split("\n")) - {""}
    assert len(used) == 3 and not any(os.path.lexists(x) for x in used), used


def test_a_locked_folder_asks_for_the_password(h):
    tool = put(h, "my tools/deadvein")
    offer(h)
    program(h, "bin/sudo", f'#!/bin/sh\n[ "$1" = -p ] && shift 2\nchmod 755 "{h.path("my tools")}"\nexec "$@"\n')
    os.chmod(h.path("my tools"), 0o555)
    code, said = update(h, tool)
    assert code == 0 and "needs your Mac password" in said and version(tool) == "deadvein 9.9.9", said


def test_update_goes_through_homebrew_and_mise(h):
    keg = put(h, "brew/Cellar/deadvein/0.1.0/bin/deadvein")
    offer(h)
    os.makedirs(h.path("brew/bin"))
    link = h.path("brew/bin/deadvein")
    os.symlink(keg, link)
    program(h, "brew/bin/brew", '#!/bin/sh\necho "$@" >> "$HOME/brewed"\n')
    code, said = update(h, link)
    assert h.read("brewed") == "update\nupgrade deadvein\n" and code == 1 and "isn't version 9.9.9" in said and "brew upgrade deadvein" in said, said
    program(h, "brew/bin/brew", '#!/bin/sh\n[ "$1" = update ] && exit 1\ncd "$HOME"\nrm brew/bin/deadvein\ncp release/deadvein brew/bin/deadvein\n')
    code, said = update(h, link)
    assert code == 0 and "deadvein 9.9.9 is ready" in said, said
    folder = "mise/installs/github-consolelabs-deadvein"
    tool = put(h, f"{folder}/0.1.0/deadvein")
    program(h, ".local/bin/mise", '#!/bin/sh\n[ "$1" = latest ] && exit 0\nexit 1\n')
    code, said = update(h, tool)
    assert code == 0 and "a day after" in said, said
    program(h, ".local/bin/mise", f'#!/bin/sh\n[ "$1" = latest ] && echo 9.9.9 && exit 0\ncd "$HOME/{folder}"\nmkdir 9.9.9\ncp "$HOME/release/deadvein" 9.9.9/\n')
    code, said = update(h, tool)
    assert code == 0 and "deadvein 9.9.9 is ready" in said, said


def test_update_names_another_copy(h):
    tool = put(h, ".local/bin/deadvein")
    offer(h, version="0.1.0")
    code, said = update(h, tool)
    assert code == 0 and "you have the newest version, 0.1.0." in said and "another copy" not in said, said
    keg = put(h, "brew/Cellar/deadvein/0.1.0/bin/deadvein")
    os.makedirs(h.path("brew/bin"))
    os.symlink(keg, h.path("brew/bin/deadvein"))
    offer(h)
    code, said = update(h, tool)
    assert code == 0 and "9.9.9 is ready" in said and "another copy is at ~/brew/bin/deadvein, version 0.1.0." in said and version(keg) == MINE, said


def test_update_rebuilds_a_copy_from_source(h):
    tool = put(h, "tree/deadvein")
    h.write("tree/package.blood", 'Package {\n    name: "deadvein"\n}\n')
    h.write("tree/src/main.blood", "")
    h.write("tree/build.sh", 'echo broken; exit 1\n')
    os.utime(tool)
    code, said = update(h, tool)
    assert code == 0 and "already built" in said, said
    code, said = update(h, tool, "--force")
    assert code == 1 and "can't find the Blood compiler" in said, said
    program(h, "bin/blood", "")
    code, said = update(h, tool, "--force")
    assert code == 1 and "broken" in said and version(tool) == MINE, said
    h.write("tree/build.sh", 'echo not a program > "$1"\n')
    code, said = update(h, tool, "--force")
    assert code == 1 and "doesn't start" in said and version(tool) == MINE and not os.path.exists(h.path("tree/.deadvein-new")), said
    h.write("tree/build.sh", 'printf "#!/bin/sh\\necho deadvein 0.1.1\\n" > "$1"; chmod 755 "$1"\n')
    code, said = update(h, tool, "--force")
    assert code == 0 and "deadvein 0.1.1 is ready" in said and version(tool) == "deadvein 0.1.1", said


def test_deadvein_looks_for_a_new_version_once_a_day(h):
    h.program = put(h, "my tools/deadvein")
    offer(h)
    for words in (["now"], ["rules"], ["history"], ["--version"]):
        h.run(*words)
    for words, more in (([], {"DEADVEIN_NO_UPDATE_CHECK": "1"}), (["--demo"], {})):
        s = Screen(h, *words, **more)
        s.sees("traffic" if words else DOOR)
        s.pump(1)
        s.press("\x03", 0)
        s.end()
    assert asked(h) == 0, h.read("asked")

    def opened(want):
        s = Screen(h)
        s.sees(DOOR)
        s.until(want, 5)
        s.pump(0.5)
        shown = s.shown()
        s.press("q", 0)
        s.end()
        return shown
    h.write("offline", "")
    for _ in range(2):
        assert "is out" not in opened(lambda: asked(h) > 0)
    assert asked(h) == 1 and not os.path.exists(h.path(KEPT)), asked(h)
    os.remove(h.path("offline"))
    os.utime(h.path(KEPT + ".asked"), (time.time() - 3700,) * 2)
    assert "9.9.9 is out  U update" in opened(lambda: h.read(KEPT))
    assert asked(h) == 2 and "9.9.9 is out  U update" in opened(lambda: True) and asked(h) == 2, asked(h)
    for bad in ("0.0.1", "https://github.com/consolelabs/deadvein/releases/tag/v9.9.9\x1b[31mred", "<html>", ""):
        h.write(KEPT, bad)
        assert "is out" not in opened(lambda: True), bad


def test_the_password_screen_offers_the_update(h):
    h.program = put(h, "my tools/deadvein")
    offer(h)
    for size in ((40, 140), (24, 80), (12, 44)):
        s = Screen(h, size=size)
        assert s.until(lambda: "9.9.9 is out  U update" in s.shown() and "esc" in s.shown(), 8), (size, s.shown())
        s.press("q", 0)
        s.end()
    s = Screen(h)
    s.sees("9.9.9 is out")
    s.press("U", 0)
    assert s.end() == 0 and "deadvein 9.9.9 is ready" in s.text() and version(h.program) == "deadvein 9.9.9", s.text()[-400:]


def test_updating_while_denying_asks_first(h):
    h.program = put(h, "my tools/deadvein")
    offer(h)
    h.write(".config/deadvein/rules", "deny Parley *\n")
    s = denying(h, "--no-lookup")
    assert s.until(lambda: "denied" in s.shown() and "9.9.9 is out  U update" in s.shown(), 12), s.shown()
    assert s.until(lambda: "203.0.113.7" in h.read("pf.rules")), h.read("pf.rules")
    again = "press U again to update"
    for _ in range(2):
        s.press("U")
        assert s.until(lambda: again in s.shown(), 4) and version(h.program) == MINE, s.shown()
        s.press("j")
        assert s.until(lambda: again not in s.shown(), 4), s.shown()
    s.press("U")
    assert s.until(lambda: again in s.shown(), 4), s.shown()
    s.press("U", 0)
    assert s.end(20) == 0 and h.read("pf.rules") == "" and "nothing is denied until you open deadvein again" in s.text() and version(h.program) == "deadvein 9.9.9", s.text()[-400:]


def test_a_narrow_window_offers_the_update_too(h):
    h.program = put(h, "my tools/deadvein")
    offer(h)
    s = watching(h, "--no-lookup", size=(24, 80))
    assert s.until(lambda: "U get 9.9.9" in s.shown(), 8), s.shown()
    s.press("U", 0)
    assert s.end() == 0 and version(h.program) == "deadvein 9.9.9", s.text()[-400:]


def main():
    want = sys.argv[1:]
    tests = [(n[5:].replace("_", " "), t) for n, t in globals().items() if n.startswith("test_") and (not want or any(w in n for w in want))]
    bad = 0
    with concurrent.futures.ProcessPoolExecutor(min(8, len(tests))) as pool:
        for done in concurrent.futures.as_completed([pool.submit(one, n, t) for n, t in tests]):
            name, why, took = done.result()
            bad += bool(why)
            print(f"{'FAIL' if why else 'ok  '} {took:5.1f}s  {name}{chr(10) + '      ' + why if why else ''}", flush=True)
    print(f"{len(tests) - bad} of {len(tests)} passed")
    sys.exit(bool(bad))


if __name__ == "__main__":
    main()
