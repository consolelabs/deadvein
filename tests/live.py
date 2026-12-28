import concurrent.futures, fcntl, json, os, pty, re, select, shutil, signal, socket, struct, subprocess, sys, tempfile, termios, time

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
cat "$HOME/capture"
exec sleep 600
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


class Home:
    def __init__(self, scene=SCENE, tap=b""):
        self.at = os.path.realpath(tempfile.mkdtemp(prefix="deadvein-test-"))
        os.mkdir(self.path("bin"))
        for name, text in (("sudo", SUDO), ("pfctl", PF), ("nettop", NETTOP), ("tcpdump", DUMP)):
            with open(self.path("bin", name), "w") as f:
                f.write(text)
            os.chmod(self.path("bin", name), 0o755)
        self.write("scene", scene)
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
        return subprocess.run([DEADVEIN, *words], env=self.env(**more), capture_output=True, text=True, timeout=40, stdin=subprocess.DEVNULL)

    def rules(self):
        return self.read(".config/deadvein/rules")


class Screen:
    def __init__(self, home, *words, size=(40, 140), **more):
        self.raw = b""
        self.pid, self.fd = pty.fork()
        if self.pid == 0:
            os.execve(DEADVEIN, [DEADVEIN, *words], home.env(**more))
        self.resize(*size)
        self.code = None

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
        return True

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
        found = self.until(lambda: word in self.text(), seconds)
        assert found, f"never saw {word!r} in {self.text()[-400:]!r}"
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
        os.kill(self.pid, signal.SIGKILL)
        os.waitpid(self.pid, 0)
        raise AssertionError("deadvein didn't quit")


def waits(want, seconds=10):
    end = time.time() + seconds
    while time.time() < end:
        if want():
            return True
        time.sleep(0.05)
    return bool(want())


def unlock(s, word="right"):
    s.press("b")
    s.sees("needs your Mac password")
    s.press("\r", 0.1)
    s.sees("password: ")
    s.press(word + "\r", 0.1)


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
    s = Screen(h, "--no-lookup")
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


def test_denying_cuts_only_that_app(h):
    s = Screen(h, "--no-lookup")
    s.sees("Kiln")
    s.press("/Kiln\r", 0.4)
    s.press("d", 0.4)
    s.sees("anywhere")
    s.press("\r", 0.3)
    assert h.rules() == "deny Kiln *\n", h.rules()
    s.sees("needs your Mac password")
    s.press("\r", 0.1)
    s.sees("password: ")
    s.press("right\r", 0.1)
    s.sees("guarding")
    assert s.until(lambda: "50003" in h.read("pf.rules")), h.read("pf.rules")
    got = h.read("pf.rules")
    assert got == "block return out quick inet proto tcp from any port 50003 to 203.0.113.9 port 8443\nblock drop in quick inet proto tcp from 203.0.113.9 port 8443 to any port 50003\n", got
    real = subprocess.run(["/sbin/pfctl", "-n", "-a", "com.apple/deadvein", "-f", "-"], input=got, capture_output=True, text=True)
    assert real.returncode == 0, real.stderr
    assert "-k" in h.read("sudo.log").split("\n")
    s.press("z", 0.2)
    assert s.until(lambda: "50003" not in h.read("pf.rules"))
    assert h.rules() == ""
    s.press("\x1b", 0.2)
    s.press("q", 0)
    assert s.end() == 0
    log = h.read("pf.log")
    assert log.endswith("-a com.apple/deadvein -F rules\n-a com.apple/deadvein -F Tables\n-X 4242\n"), log


def test_a_wrong_password_blocks_nothing(h):
    s = Screen(h, "--no-lookup")
    s.sees("Kiln")
    unlock(s, "wrong")
    s.sees("didn't accept that password")
    s.press("\x1b", 0.3)
    s.press("q", 0)
    assert s.end() == 0
    assert h.read("pf.log") == ""


def test_cuts_are_lifted_when_deadvein_is_killed(h):
    h.write(".config/deadvein/rules", "deny Kiln *\n")
    s = Screen(h, "--no-lookup")
    s.sees("Kiln")
    unlock(s)
    assert s.until(lambda: "50003" in h.read("pf.rules"))
    os.kill(s.pid, signal.SIGKILL)
    os.waitpid(s.pid, 0)
    assert waits(lambda: "-X 4242" in h.read("pf.log")), h.read("pf.log")
    assert h.read("pf.rules") == ""


def test_blocking_can_be_stopped(h):
    h.write(".config/deadvein/rules", "deny Kiln *\n")
    s = Screen(h, "--no-lookup")
    s.sees("Kiln")
    unlock(s)
    assert s.until(lambda: "50003" in h.read("pf.rules"))
    s.raw = b""
    s.press("b", 0.1)
    s.sees("only watching")
    assert h.read("pf.rules") == "" and "-X 4242" in h.read("pf.log")
    s.press("q", 0)
    assert s.end() == 0


def test_a_refused_rule_lifts_everything(h):
    h.write(".config/deadvein/rules", "deny Kiln *\n")
    h.write("refuse", "")
    s = Screen(h, "--no-lookup")
    s.sees("Kiln")
    unlock(s)
    s.sees("can't block")
    assert waits(lambda: "-X 4242" in h.read("pf.log"))
    s.press("q", 0)
    assert s.end() == 0


def test_a_firewall_without_room_is_reported(h):
    h.write("noanchor", "")
    s = Screen(h, "--no-lookup")
    s.sees("Kiln")
    unlock(s)
    s.sees("doesn't accept extra rules")
    s.press("q", 0)
    assert s.end() == 0
    assert "load" not in h.read("pf.log")


def test_names_from_tls_drive_rules(h):
    h.write("capture", "")
    with open(h.path("capture"), "wb") as f:
        f.write(capture(50001, "203.0.113.7", "edge.parley.example"))
    h.write(".config/deadvein/rules", "deny * *.parley.example\n")
    s = Screen(h, "--no-lookup")
    s.sees("Parley")
    unlock(s)
    assert s.until(lambda: "50001" in h.read("pf.rules")), h.read("pf.rules")
    assert "50002" not in h.read("pf.rules") and "50003" not in h.read("pf.rules")
    s.raw = b""
    s.press(" ", 0.5)
    s.press("/edge\r", 0.5)
    s.sees("edge.parley.example")
    s.press("\x1b", 0.2)
    s.press("q", 0)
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
    assert "cut" in out and "Parley" in out, out
    assert "-k" not in h.read("sudo.log").split("\n")


def test_asking_holds_until_answered(h):
    h.write(".config/deadvein/mode", "ask\n")
    s = Screen(h, "--no-lookup")
    s.sees("Kiln")
    unlock(s)
    s.sees("guarding")
    h.write("scene", SCENE + flow(50009, "192.0.2.44", 443))
    s.sees("wants to reach 192.0.2.44")
    assert s.until(lambda: "block drop out quick inet proto tcp from any port 50009" in h.read("pf.rules")), h.read("pf.rules")
    s.pump(0.5)
    s.press("a", 0.2)
    assert s.until(lambda: "50009" not in h.read("pf.rules"))
    assert h.rules() == "allow Kiln 192.0.2.44\n", h.rules()
    s.press("q", 0)
    assert s.end() == 0


def test_a_blocklist_cuts(h):
    h.write(".config/deadvein/lists", "mine https://lists.example/mine\n")
    h.write("Library/Caches/deadvein/mine.list", "203.0.113.0/24\n")
    s = Screen(h, "--no-lookup")
    s.sees("Kiln")
    unlock(s)
    assert s.until(lambda: "table <deadvein> { 203.0.113.0/24 }" in h.read("pf.rules")), h.read("pf.rules")
    assert s.until(lambda: "50001" in h.read("pf.rules") and "50003" in h.read("pf.rules"))
    assert "50002" not in h.read("pf.rules")
    real = subprocess.run(["/sbin/pfctl", "-n", "-a", "com.apple/deadvein", "-f", "-"], input=h.read("pf.rules"), capture_output=True, text=True)
    assert real.returncode == 0, real.stderr
    s.press("q", 0)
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
        s = Screen(h, "--no-lookup")
        s.sees(first[0]["app"])
        unlock(s)
        assert s.until(lambda: "50055" in h.read("pf.rules"))
        helper.stdin.write("\n")
        helper.stdin.flush()
        near = helper.stdout.readline().strip()
        assert s.until(lambda: f"port {near} to {own} port {port}" in h.read("pf.rules"), 5), h.read("pf.rules")
        s.press("q", 0)
        assert s.end() == 0
    finally:
        helper.kill()
        helper.wait()
        door.close()


def test_no_color_means_no_color(h):
    s = Screen(h, "--no-lookup", NO_COLOR="1")
    s.pump(1.5)
    s.press("q", 0)
    assert s.end() == 0
    assert b"\x1b[0;38;" not in s.raw and b"38;2;" not in s.raw and b"48;" not in s.raw
    assert "Parley" in s.text()


def test_hostile_names_cant_reach_the_terminal(h):
    h.write("scene", "Bad\x1b]0;owned\x07.3999003,,,IN,OUT,,\n" + flow(50001, "203.0.113.7", 443))
    s = Screen(h, "--no-lookup")
    s.sees("Bad")
    s.press("q", 0)
    s.end()
    assert b"owned\x07" not in s.raw and b"\x1b]0;" not in s.raw
    assert "\x1b" not in h.run("now", "--no-lookup").stdout


def one(name, test):
    h = Home()
    start = time.time()
    try:
        test(h)
        return name, "", time.time() - start
    except Exception as e:
        return name, f"{type(e).__name__}: {e}"[:1500], time.time() - start
    finally:
        shutil.rmtree(h.at, ignore_errors=True)


def main():
    want = sys.argv[1:]
    tests = [(n[5:].replace("_", " "), t) for n, t in globals().items() if n.startswith("test_") and (not want or any(w in n for w in want))]
    bad = 0
    with concurrent.futures.ProcessPoolExecutor(min(6, len(tests))) as pool:
        for done in concurrent.futures.as_completed([pool.submit(one, n, t) for n, t in tests]):
            name, why, took = done.result()
            bad += bool(why)
            print(f"{'FAIL' if why else 'ok  '} {took:5.1f}s  {name}{chr(10) + '      ' + why if why else ''}", flush=True)
    print(f"{len(tests) - bad} of {len(tests)} passed")
    sys.exit(bool(bad))


if __name__ == "__main__":
    main()
