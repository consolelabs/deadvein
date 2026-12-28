#!/usr/bin/env python3
import base64, csv, datetime, gzip, io, ipaddress, os, struct, sys, urllib.request, zipfile, zlib
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "src", "atlas_data.blood")
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", ".build", "atlas")
MONTH = sys.argv[2] if len(sys.argv) > 2 else datetime.date.today().strftime("%Y-%m")
SOURCES = {
    "countries.csv.gz": f"https://download.db-ip.com/free/dbip-country-lite-{MONTH}.csv.gz",
    "land.zip": "https://naturalearth.s3.amazonaws.com/50m_physical/ne_50m_land.zip",
    "places.zip": "https://naturalearth.s3.amazonaws.com/50m_cultural/ne_50m_admin_0_countries.zip",
}
SHORT = {"US": "United States", "GB": "United Kingdom", "KR": "South Korea", "KP": "North Korea", "RU": "Russia", "VN": "Vietnam", "HK": "Hong Kong", "MO": "Macao", "TW": "Taiwan", "CZ": "Czechia", "AE": "UAE", "BA": "Bosnia", "CD": "DR Congo", "CG": "Congo", "DO": "Dominican Rep.", "LA": "Laos", "IR": "Iran", "SY": "Syria", "EU": "Europe", "PS": "Palestine", "TR": "Turkey", "CF": "Central Africa", "TT": "Trinidad"}


def fetch(name):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        ask = urllib.request.Request(SOURCES[name], headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(ask, timeout=120) as r, open(path, "wb") as f:
            f.write(r.read())
    return open(path, "rb").read()


def member(name, ext):
    z = zipfile.ZipFile(io.BytesIO(fetch(name)))
    return z.read(next(n for n in z.namelist() if n.endswith(ext)))


def rings(shp):
    at = 100
    while at < len(shp):
        words = struct.unpack(">i", shp[at + 4:at + 8])[0]
        rec = shp[at + 8:at + 8 + words * 2]
        at += 8 + words * 2
        if struct.unpack("<i", rec[:4])[0] != 5:
            continue
        parts, points = struct.unpack("<ii", rec[36:44])
        starts = list(struct.unpack(f"<{parts}i", rec[44:44 + 4 * parts])) + [points]
        flat = struct.unpack(f"<{points * 2}d", rec[44 + 4 * parts:44 + 4 * parts + 16 * points])
        for a, b in zip(starts, starts[1:]):
            yield [(flat[2 * i], flat[2 * i + 1]) for i in range(a, b)]


def land():
    rows = [[] for _ in range(180)]
    for ring in rings(member("land.zip", ".shp")):
        for (x0, y0), (x1, y1) in zip(ring, ring[1:]):
            if y0 == y1:
                continue
            for r in range(180):
                y = 89.5 - r
                if min(y0, y1) <= y < max(y0, y1):
                    rows[r].append(x0 + (y - y0) * (x1 - x0) / (y1 - y0))
    bits = bytearray(8100)
    for r in range(180):
        cuts = sorted(rows[r])
        for a, b in zip(cuts[::2], cuts[1::2]):
            for c in range(360):
                if a <= c - 179.5 < b:
                    k = r * 360 + c
                    bits[k >> 3] |= 1 << (k & 7)
    return bytes(bits)


def places():
    dbf = member("places.zip", ".dbf")
    count, head, size = struct.unpack("<IHH", dbf[4:12])
    fields, at, off = [], 32, 1
    while dbf[at] != 13:
        fields.append((dbf[at:at + 11].split(b"\0")[0].decode(), off, dbf[at + 16]))
        off += dbf[at + 16]
        at += 32
    out = {}
    for i in range(count):
        rec = dbf[head + i * size:head + (i + 1) * size]
        row = {n: rec[o:o + w].decode("utf-8", "replace").strip(" \0") for n, o, w in fields}
        code = row["ISO_A2_EH"]
        if len(code) == 2 and code.isalpha() and code not in out:
            out[code] = (row["NAME"], float(row["LABEL_Y"]), float(row["LABEL_X"]))
    names = dict(l.rstrip("\n").split("\t") for l in open("/usr/share/zoneinfo/iso3166.tab") if l[0] != "#")
    for l in open("/usr/share/zoneinfo/zone.tab"):
        if l[0] == "#":
            continue
        code, spot = l.split("\t")[:2]
        if code in out:
            continue
        cut = max(spot.rfind("+"), spot.rfind("-"))

        def deg(s, d):
            return (int(s[1:1 + d]) + int(s[1 + d:3 + d]) / 60) * (-1 if s[0] == "-" else 1)
        out[code] = (names.get(code, code), deg(spot[:cut], 2), deg(spot[cut:], 3))
    out["EU"] = ("Europe", 50.0, 10.0)
    return {c: (SHORT.get(c, n), a, b) for c, (n, a, b) in out.items()}


def grid(spans, shift, low, high):
    parts, weigh, cell = [], defaultdict(int), None
    for a, b, c in spans:
        if b < low or a > high:
            continue
        first, last = a >> shift, b >> shift
        if first != cell:
            if weigh:
                parts.append((cell, max(weigh, key=weigh.get)))
            weigh, cell = defaultdict(int), first
        if first == last:
            weigh[c] += b - a + 1
            continue
        weigh[c] += ((first + 1) << shift) - a
        parts.append((cell, max(weigh, key=weigh.get)))
        if last > first + 1:
            parts.append((first + 1, c))
        weigh, cell = defaultdict(int), last
        weigh[c] += b - (last << shift) + 1
    if weigh:
        parts.append((cell, max(weigh, key=weigh.get)))
    out = []
    for at, c in parts:
        if not out or out[-1][1] != c:
            out.append((at, c))
    return out


def packed(table, base, index):
    gaps, marks, was = bytearray(), bytearray(), base
    for at, c in table:
        n, was = at - was, at
        while n > 127:
            gaps.append(n & 127 | 128)
            n >>= 7
        gaps.append(n)
        marks.append(index[c])
    return struct.pack("<II", len(table), len(gaps)) + bytes(gaps) + bytes(marks)


def main():
    known = places()
    codes = ["ZZ"] + sorted(known)
    index = {c: i for i, c in enumerate(codes)}
    v4, v6 = [], []
    for a, b, c in csv.reader(io.TextIOWrapper(gzip.GzipFile(fileobj=io.BytesIO(fetch("countries.csv.gz"))), "utf-8")):
        c = c if c in index else "ZZ"
        (v6 if ":" in a else v4).append((int(ipaddress.ip_address(a)), int(ipaddress.ip_address(b)), c))
    low = 0x2000 << 112
    t4 = grid(v4, 8, 0, (1 << 32) - 1)
    t6 = grid(v6, 88, low, (0x4000 << 112) - 1)
    raw = land() + packed(t4, 0, index) + packed(t6, low >> 88, index)
    text = base64.b64encode(zlib.compress(raw, 9)).decode()
    table = "|".join(f"{c},{known[c][0]},{known[c][1]:.1f},{known[c][2]:.1f}" for c in codes[1:])
    with open(OUT, "w") as f:
        f.write("namespace deadvein.atlas\n\n")
        f.write(f'pub const EDITION: str = "{MONTH}"\n\n')
        f.write(f"const RAW_BYTES: u64 = {len(raw)}\n\n")
        f.write(f'const PLACES: str = "{table}"\n\n')
        f.write(f'const PACKED: str = "{text}"\n')
    print(f"{len(codes)} places, {len(t4)} + {len(t6)} ranges, {len(raw)} bytes, {len(text)} as text")


main()
