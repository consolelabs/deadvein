const PRELUDE = `#version 300 es
precision highp float;
precision highp int;
#define saturate(x) clamp(x, 0.0, 1.0)
uniform vec4 L0, L1, L2;
uniform vec4 V[30];
out vec4 ink;
struct Look { float w, h, time, beat; float light, open, on, turn; float x, y, size, count; };
struct Vein { float from, to, out_, back; float cut, chosen, age, joins; float went, came, born, reach; };
struct Hit { float tone; int kind; };
Vein pick(int i) { vec4 a = V[i * 3], b = V[i * 3 + 1], c = V[i * 3 + 2]; return Vein(a.x, a.y, a.z, a.w, b.x, b.y, b.z, b.w, c.x, c.y, c.z, c.w); }
const int BONE = 0, RED = 1, DRIED = 2, FLESH = 3, QUIET = 4;

float hash(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.547); }
vec2 spin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
float join(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float egg(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.0) / max(b, 1e-4); }
float cone(vec3 p, vec3 a, vec3 b, float ra, float rb) { vec3 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return length(p - a - d * h) - mix(ra, rb, h); }
float line(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
float squeeze(float beat, float at, float up, float down) { float u = fract(beat - at); return u < up ? smoothstep(0.0, up, u) : 1.0 - smoothstep(up, up + down, u); }
const vec3 KEY = vec3(-0.50, 0.62, 0.605);
`

const MAIN = `
void main() {
  Look l = Look(L0.x, L0.y, L0.z, L0.w, L1.x, L1.y, L1.z, L1.w, L2.x, L2.y, L2.z, L2.w);
  vec2 at = floor(gl_FragCoord.xy);
  float tone = 0.0; int votes[5] = int[5](0, 0, 0, 0, 0); float seen = 0.0;
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
    vec2 p = at + (vec2(float(i), float(j)) + 0.5) / 2.0;
    vec2 q = vec2(p.x - l.x, l.y - p.y) / l.size;
    if (abs(q.x) > 1.6 || abs(q.y) > 1.6) continue;
    Hit h = paint(q, l);
    if (h.kind == -1) continue;
    seen += 1.0;
    if (h.kind < 0) continue;
    tone += h.tone;
    votes[h.kind] += h.tone > 0.0 ? 1 : 0;
  }
  int kind = 0;
  for (int k = 1; k < 5; k++) if (votes[k] > votes[kind]) kind = k;
  ink = vec4(saturate(tone * 0.25 * l.light), float(kind) / 255.0, 0.0, seen * 0.25);
}
`

export type Scene = "heart" | "valve" | "germ" | "strip" | "glass"

export const SCENES: Record<Scene, string> = {
  heart: `${PRELUDE}
vec2 heart(vec3 p, float beat) {
  float sys = squeeze(beat, 0.0, 0.11, 0.34), atr = squeeze(beat, 0.80, 0.09, 0.16);
  vec3 q = p - vec3(0.02, 0.18, 0.0);
  q.xz = spin(q.xz, sys * 0.16 * (0.2 - q.y));
  q /= 1.0 - 0.085 * sys;
  q += vec3(0.02, 0.18, 0.0);
  float left = cone(q, vec3(0.15, 0.05, -0.02), vec3(0.37, -0.68, 0.12), 0.53, 0.20);
  float right = cone(q, vec3(-0.22, 0.02, 0.18), vec3(0.16, -0.56, 0.22), 0.42, 0.20);
  float body = join(left, right, 0.16);
  vec3 a = p * (1.0 + 0.07 * atr);
  float ears = egg(a - vec3(-0.50, 0.27, 0.02), vec3(0.25, 0.31, 0.27));
  ears = min(ears, egg(a - vec3(0.47, 0.42, -0.16), vec3(0.25, 0.20, 0.24)));
  ears = join(ears, egg(a - vec3(0.44, 0.33, 0.16), vec3(0.17, 0.11, 0.13)), 0.05);
  body = join(body, ears, 0.045);
  float w = 0.018 * squeeze(beat, 0.08, 0.12, 0.3);
  vec3 r = p - vec3(0.09, 0.80, -0.04);
  r.xz = spin(r.xz, -0.42);
  float arch = length(vec2(length(r.xy) - 0.24, r.z)) - 0.125 - w;
  arch = max(arch, -r.y);
  arch = min(arch, cone(p, vec3(-0.10, 0.36, 0.10), vec3(-0.13, 0.80, 0.07), 0.15 + w, 0.127 + w));
  arch = min(arch, cone(p, vec3(0.31, 0.80, -0.16), vec3(0.36, 0.20, -0.42), 0.125, 0.11));
  arch = join(arch, cone(p, vec3(-0.04, 0.98, 0.03), vec3(-0.13, 1.27, 0.05), 0.055, 0.050), 0.05);
  arch = join(arch, cone(p, vec3(0.09, 1.02, -0.04), vec3(0.08, 1.31, -0.03), 0.050, 0.046), 0.05);
  arch = join(arch, cone(p, vec3(0.21, 0.98, -0.10), vec3(0.28, 1.24, -0.11), 0.050, 0.046), 0.05);
  float pale = cone(p, vec3(0.02, 0.32, 0.36), vec3(0.18, 0.66, 0.24), 0.155 + w, 0.135 + w);
  pale = join(pale, cone(p, vec3(0.18, 0.66, 0.24), vec3(0.62, 0.80, 0.02), 0.125, 0.105), 0.06);
  float cava = cone(p, vec3(-0.47, 0.42, 0.0), vec3(-0.45, 1.10, -0.04), 0.115, 0.110);
  cava = max(cava, -max(cone(p, vec3(-0.45, 0.9, -0.04), vec3(-0.45, 1.3, -0.04), 0.075, 0.075), 0.95 - p.y));
  cava = max(cava, p.y - 1.10);
  cava = min(cava, cone(p, vec3(-0.36, 0.0, -0.18), vec3(-0.40, -0.66, -0.20), 0.115, 0.105));
  pale = min(pale, cava);
  float d = min(body, min(arch, pale));
  return vec2(d, d == body ? 0.0 : d == arch ? 1.0 : 2.0);
}
float vessels(vec2 p) {
  float d = line(p, vec2(0.00, 0.24), vec2(0.05, 0.02));
  d = min(d, line(p, vec2(0.05, 0.02), vec2(0.15, -0.26)));
  d = min(d, line(p, vec2(0.15, -0.26), vec2(0.24, -0.52)));
  d = min(d, line(p, vec2(0.24, -0.52), vec2(0.36, -0.76)));
  d = min(d, line(p, vec2(0.05, 0.02), vec2(0.27, -0.10)));
  d = min(d, line(p, vec2(0.27, -0.10), vec2(0.44, -0.32)));
  d = min(d, line(p, vec2(0.15, -0.26), vec2(0.31, -0.42)));
  d = min(d, line(p, vec2(-0.10, 0.22), vec2(-0.32, 0.06)));
  d = min(d, line(p, vec2(-0.32, 0.06), vec2(-0.40, -0.14)));
  d = min(d, line(p, vec2(-0.32, 0.06), vec2(-0.18, -0.18)));
  d = min(d, line(p, vec2(-0.18, -0.18), vec2(-0.06, -0.38)));
  return d;
}



Hit paint_heart(vec2 q, Look l) {
  float yaw = 0.16 + 0.17 * sin(l.time * 0.42), tip = 0.10 + 0.04 * sin(l.time * 0.31 + 1.0);
  vec3 o = vec3(0, 0, 5.2), d = normalize(vec3(q, -5.2));
  o.y += 0.17; o.x += 0.03;
  o.yz = spin(o.yz, tip); d.yz = spin(d.yz, tip);
  o.xz = spin(o.xz, yaw); d.xz = spin(d.xz, yaw);
  float s = 3.6; vec2 f = vec2(1, 0); bool hit = false; float near = 1.0;
  for (int i = 0; i < 80; i++) {
    f = heart(o + d * s, l.beat);
    near = min(near, f.x);
    if (f.x < 0.0025) { hit = true; break; }
    s += f.x * 0.85;
    if (s > 7.0) break;
  }
  if (!hit) return Hit(0.0, -1);
  vec3 p = o + d * s; vec2 e = vec2(0.004, -0.004);
  vec3 n = normalize(e.xyy * heart(p + e.xyy, l.beat).x + e.yyx * heart(p + e.yyx, l.beat).x + e.yxy * heart(p + e.yxy, l.beat).x + e.xxx * heart(p + e.xxx, l.beat).x);
  vec3 key = KEY;
  key.yz = spin(key.yz, tip); key.xz = spin(key.xz, yaw);
  float lit = saturate(dot(n, key)), face = saturate(-dot(n, d));
  float shine = pow(saturate(dot(reflect(d, n), key)), 22.0);
  float shade = saturate(heart(p + n * 0.13, l.beat).x / 0.13);
  float rim = pow(1.0 - face, 3.0);
  if (f.y == 2.0) return Hit(saturate((0.10 + 0.62 * lit + 0.5 * shine + 0.35 * rim) * mix(0.35, 1.0, shade)), BONE);
  float tone = (0.17 + 0.55 * pow(lit, 1.1) + 0.30 * rim) * mix(0.40, 1.0, shade) + 0.85 * shine;
  if (f.y == 1.0) return Hit(saturate(tone * 1.12 + 0.05), FLESH);
  if (n.z > 0.05) {
    float v = vessels(p.xy);
    if (v < 0.017) return Hit(1.0, FLESH);
    if (v < 0.046) tone *= 0.30;
  }
  tone += 0.05 * sin(p.y * 34.0 + p.x * 21.0) * lit;
  return Hit(saturate(tone), FLESH);
}
Hit paint(vec2 q, Look l) { return paint_heart(q, l); }
${MAIN}`,
  valve: `${PRELUDE}
vec2 valve(vec3 p, Look l) {
  float r = length(p.xy), a = atan(p.y, p.x);
  float ring = length(vec2(r - 0.86, p.z * 0.85)) - 0.115 - 0.012 * sin(a * 18.0);
  float third = 2.0943951;
  float m = (fract(a / third + 0.25) - 0.5) * third;
  float swing = l.open * 1.18 + 0.05 * sin(l.time * 2.0 + a) * (0.3 + l.open);
  vec2 base = vec2(0.79, 0.0), way = vec2(-cos(swing), sin(swing));
  float reach = mix(0.79, 0.62, l.open);
  float narrow = mix(1.0, sqrt(saturate(cos(m * 1.42))), l.open);
  vec2 c = vec2(r, p.z) - base;
  float along = clamp(dot(c, way), 0.0, reach * narrow);
  float belly = 0.10 + 0.13 * cos(m * 1.5);
  vec2 bend = way * along + vec2(-way.y, way.x) * (-belly * sin(along / 0.79 * 3.14159)) * (1.0 - 0.6 * l.open);
  float leaf = length(c - bend) - 0.030;
  float seam = abs(abs(m) - third * 0.5) * r;
  leaf = max(leaf, 0.022 + 0.01 * l.open - seam);
  leaf *= 0.62;
  float d = min(ring, leaf);
  return vec2(d, d == ring ? 0.0 : 1.0);
}

Hit paint_valve(vec2 q, Look l) {
  float yaw = -0.40 + 0.20 * sin(l.time * 0.4), tip = -0.36 + 0.07 * sin(l.time * 0.33);
  vec3 o = vec3(0, 0, 4.6), d = normalize(vec3(q * 1.10, -4.6));
  o.yz = spin(o.yz, tip); d.yz = spin(d.yz, tip);
  o.xz = spin(o.xz, yaw); d.xz = spin(d.xz, yaw);
  float s = 3.0; vec2 f = vec2(1.0); bool hit = false;
  for (int i = 0; i < 90; i++) { f = valve(o + d * s, l); if (f.x < 0.0025) { hit = true; break; } s += f.x * 0.8; if (s > 6.4) break; }
  if (!hit) s = 99.0;
  Hit res = Hit(0.0, -1);
  vec3 key = KEY;
  key.yz = spin(key.yz, tip); key.xz = spin(key.xz, yaw);
  if (hit) {
    vec3 p = o + d * s; vec2 e = vec2(0.004, -0.004);
    vec3 n = normalize(e.xyy * valve(p + e.xyy, l).x + e.yyx * valve(p + e.yyx, l).x + e.yxy * valve(p + e.yxy, l).x + e.xxx * valve(p + e.xxx, l).x);
    float lit = saturate(dot(n, key)), shine = pow(saturate(dot(reflect(d, n), key)), 20.0), rim = pow(1.0 - abs(dot(n, d)), 3.0);
    if (f.y == 0.0) res = Hit(saturate(0.14 + 0.62 * lit + 0.6 * shine + 0.25 * rim), BONE);
    else {
      float third = 2.0943951, side = abs(abs((fract(atan(p.y, p.x) / third + 0.25) - 0.5) * third) - third * 0.5) * length(p.xy);
      res = Hit(saturate(0.13 + 0.50 * lit + 0.7 * shine + 0.3 * rim + 0.45 * smoothstep(0.10, 0.03, side)), l.on > 0.5 ? FLESH : BONE);
    }
    if (l.on <= 0.5) res.tone *= 0.7;
  }
  if (l.open > 0.05 && l.on > 0.5) {
    for (int i = 0; i < 9; i++) {
      float k = float(i), z = fract(l.turn * 0.45 + k / 9.0);
      vec3 at = vec3((hash(k) - 0.5) * 0.62 * l.open, (hash(k + 4.0) - 0.5) * 0.62 * l.open, -1.5 + 3.4 * z);
      vec3 face = normalize(vec3(sin(l.time * 1.3 + k * 2.0), 0.7, cos(l.time * 1.1 + k)));
      vec3 m = o - at; float g = 1.7;
      vec3 mm = m + face * dot(m, face) * g, dd = d + face * dot(d, face) * g;
      float a = dot(dd, dd), b = dot(mm, dd), c = dot(mm, mm) - 0.0225 * smoothstep(0.0, 0.12, z) * smoothstep(1.0, 0.86, z);
      float disc = b * b - a * c;
      if (disc < 0.0) continue;
      float t = (-b - sqrt(disc)) / a;
      if (t < 0.0 || t > s) continue;
      s = t;
      vec3 n = normalize(mm + dd * t);
      vec3 p = m + d * t; float mid = length(p - face * dot(p, face)) / 0.15;
      res = Hit(saturate(0.45 + 0.6 * saturate(dot(n, key))) * (mid < 0.42 ? 0.55 : 1.0), FLESH);
    }
  }
  return res;
}
Hit paint(vec2 q, Look l) { return paint_valve(q, l); }
${MAIN}`,
  germ: `${PRELUDE}
vec3 thorn(int i, float n) { float k = float(i) + 0.5, f = acos(1.0 - 2.0 * k / n), a = 2.399963 * k; return vec3(sin(f) * cos(a), cos(f), sin(f) * sin(a)); }

vec2 germ(vec3 p, Look l) {
  vec3 g = p;
  g.xz = spin(g.xz, l.turn);
  float r = length(g);
  float d = r - 0.50 - 0.020 * sin(g.x * 13.0) * sin(g.y * 12.0) * sin(g.z * 14.0) - 0.012 * (1.0 - l.on) * sin(l.time * 4.0);
  float kind = 0.0;
  if (r > 1.0) { d = r - 0.88; kind = 1.0; } else {
    float best = 9.0;
    for (int i = 0; i < 24; i++) { vec3 t = thorn(i, 24.0); best = min(best, cone(g, t * 0.46, t * 0.74, 0.055, 0.026)); float knob = egg(g - t * 0.77, vec3(0.075)); best = min(best, knob); }
    if (best < d) { d = best; kind = 1.0; }
  }
  float far = mix(1.45, 0.86, l.on);
  for (int i = 0; i < 7; i++) {
    vec3 t = thorn(i * 3 + 1, 24.0);
    t.xz = spin(t.xz, -l.turn);
    if (length(p - t * (far + 0.2)) - 0.40 > d) continue;
    vec3 up = normalize(cross(t, vec3(0.3, 0.9, 0.2))), side = cross(t, up);
    float bob = (1.0 - l.on) * 0.07 * sin(l.time * 1.1 + float(i) * 1.7);
    vec3 at = t * (far + bob);
    vec3 c = vec3(dot(p - at, side), dot(p - at, t), dot(p - at, up));
    c.x = abs(c.x);
    float y = min(cone(c, vec3(0.035, 0.17, 0), vec3(0.035, 0.42, 0), 0.036, 0.036), cone(c, vec3(0.035, 0.17, 0), vec3(0.17, -0.02, 0), 0.036, 0.046));
    if (y < d) { d = y; kind = 2.0; }
  }
  return vec2(d, kind);
}

Hit paint_germ(vec2 q, Look l) {
  vec3 o = vec3(0, 0, 6.0), d = normalize(vec3(q * 1.28, -6.0));
  float s = 4.0; vec2 f = vec2(1.0); bool hit = false;
  for (int i = 0; i < 64; i++) { f = germ(o + d * s, l); if (f.x < 0.004) { hit = true; break; } s += f.x * 0.9; if (s > 8.0) break; }
  if (!hit) return Hit(0.0, -1);
  vec3 p = o + d * s; vec2 e = vec2(0.005, -0.005);
  vec3 n = normalize(e.xyy * germ(p + e.xyy, l).x + e.yyx * germ(p + e.yyx, l).x + e.yxy * germ(p + e.yxy, l).x + e.xxx * germ(p + e.xxx, l).x);
  float lit = saturate(dot(n, KEY)), shine = pow(saturate(dot(reflect(d, n), KEY)), 20.0), rim = pow(1.0 - saturate(-dot(n, d)), 3.0);
  if (f.y == 2.0) return Hit(saturate(0.30 + 0.70 * lit + 0.4 * shine), BONE);
  float tone = 0.16 + 0.55 * lit + 0.6 * shine + 0.25 * rim;
  if (f.y == 1.0) tone += 0.14;
  return Hit(saturate(tone * mix(1.0, 0.52, l.on)), FLESH);
}
Hit paint(vec2 q, Look l) { return paint_germ(q, l); }
${MAIN}`,
  strip: `${PRELUDE}
float sheet(vec2 p) {
  float x = clamp(p.x, -1.42, 0.92), curl = smoothstep(-0.95, -1.42, x);
  float y = -0.30 + 0.035 * sin(x * 2.6 + 0.6) + 0.34 * curl * curl;
  return length(p - vec2(x, y)) * 0.75;
}

vec2 strip(vec3 p) {
  float d = max(sheet(p.xy) - 0.012, abs(p.z) - 0.60), kind = 0.0;
  vec3 c = p - vec3(0.92, -0.02, 0.0);
  float r = length(c.xy), roll = max(max(r - 0.29, abs(c.z) - 0.60), 0.085 - r);
  if (roll < d) { d = roll; kind = 1.0; }
  float rod = max(r - 0.055, abs(c.z) - 0.74);
  if (rod < d) { d = rod; kind = 2.0; }
  return vec2(d, kind);
}

float trace(float x, Look l, int all_, out float hot) {
  float y = 0.0; hot = 0.0;
  for (int i = 0; i < int(l.count); i++) {
    float c = 0.52 - (float(i) + l.turn) * 0.23, k = (x - c) / 0.075;
    if (abs(k) > 1.2) continue;
    float h = pick(i).to;
    float v = k < -0.45 ? -0.20 * (1.0 - abs(k + 0.72) / 0.48) : k < 0.0 ? mix(-0.10, 1.0, (k + 0.45) / 0.45) : k < 0.42 ? mix(1.0, -0.40, k / 0.42) : mix(-0.40, 0.0, saturate((k - 0.42) / 0.3));
    y = v * h;
    hot = pick(i).chosen > 0.5 ? 1.0 : pick(i).cut > 0.5 ? 0.5 : 0.1;
  }
  return y;
}

Hit paint_strip(vec2 q, Look l, int all_) {
  float yaw = 0.20 + 0.05 * sin(l.time * 0.4), tip = 1.02 + 0.03 * sin(l.time * 0.3);
  vec3 o = vec3(0, 0, 5.4), d = normalize(vec3(q * 1.28, -5.4));
  o.yz = spin(o.yz, -tip); d.yz = spin(d.yz, -tip);
  o.xz = spin(o.xz, yaw); d.xz = spin(d.xz, yaw);
  o += vec3(-0.16, -0.24, 0.0);
  float s = 3.4; vec2 f = vec2(1.0); bool hit = false;
  for (int i = 0; i < 90; i++) { f = strip(o + d * s); if (f.x < 0.002) { hit = true; break; } s += f.x * 0.9; if (s > 7.6) break; }
  if (!hit) return Hit(0.0, -1);
  vec3 p = o + d * s; vec2 e = vec2(0.002, -0.002);
  vec3 n = normalize(e.xyy * strip(p + e.xyy).x + e.yyx * strip(p + e.yyx).x + e.yxy * strip(p + e.yxy).x + e.xxx * strip(p + e.xxx).x);
  float lit = saturate(dot(n, normalize(vec3(-0.45, 0.80, 0.40))));
  if (f.y == 2.0) return Hit(0.35 + 0.5 * lit, BONE);
  if (f.y == 1.0) {
    float r = length(p.xy - vec2(0.92, -0.02));
    return Hit(abs(p.z) > 0.59 ? (fract(r * 17.0) < 0.5 ? 0.75 : 0.12) : 0.10 + 0.72 * lit, BONE);
  }
  if (abs(n.y) < 0.4 || abs(p.z) > 0.575) return Hit(0.9, BONE);
  float hot, more, y = trace(p.x, l, 0, hot), next = trace(p.x + 0.006, l, 0, more);
  float slope = (next - y) / 0.006 * 0.62, off = abs(-p.z - y * 0.62 + 0.14) / sqrt(1.0 + slope * slope);
  if (off < 0.024) return Hit(1.0, hot > 0.7 ? BONE : hot > 0.2 ? RED : DRIED);
  if (off < 0.060) return Hit(0.0, -3);
  vec2 grid = abs(fract(vec2(p.x, p.z) * 5.0) - 0.5);
  return Hit(0.05 + 0.10 * lit + (max(grid.x, grid.y) > 0.465 ? 0.22 : 0.0), BONE);
}
Hit paint(vec2 q, Look l) { return paint_strip(q, l, 0); }
${MAIN}`,
  glass: `${PRELUDE}
float bulb(float y) { float t = saturate(abs(y) / 0.88); return 0.050 + 0.50 * pow(saturate(sin(3.14159 * pow(t, 0.80) * 0.86)), 0.72); }

vec2 glass(vec3 p, Look l) {
  float r = length(p.xz), kind = 0.0;
  float d = max(max(abs(abs(p.y) - 0.94) - 0.055, r - 0.64), 0.0) + min(max(abs(abs(p.y) - 0.94) - 0.055, r - 0.64), 0.0);
  for (int i = 0; i < 3; i++) { float a = 2.0943951 * float(i) + 0.5; d = min(d, max(length(p.xz - 0.56 * vec2(cos(a), sin(a))) - 0.032, abs(p.y) - 0.94)); }
  float wall = r - bulb(p.y) + 0.035, wave = 0.010 * sin(p.x * 9.0 + l.time * 2.2) + 0.010 * sin(p.z * 8.0 - l.time * 1.7);
  float high = mix(0.01, 0.80, l.open) - 0.10 * smoothstep(0.30, 0.0, r) * step(0.02, l.open) + wave;
  float low = mix(-0.92, -0.18, l.on) + 0.12 * smoothstep(0.32, 0.0, r) + wave;
  float top = max(max(wall, p.y - high), 0.03 - p.y), base = max(max(wall, p.y - low), -0.88 - p.y);
  float run = max(max(r - 0.028 - 0.012 * sin(p.y * 16.0 + l.time * 9.0), p.y - 0.10), low - p.y);
  float blood = min(min(top, base), l.open > 0.01 || l.on > 0.01 ? run : 9.0) * 0.55;
  if (blood < d) { d = blood; kind = 1.0; }
  return vec2(d, kind);
}

Hit paint_glass(vec2 q, Look l) {
  float yaw = l.time * 0.35, tip = -0.20 + 0.05 * sin(l.time * 0.4);
  vec3 o = vec3(0, 0, 5.4), d = normalize(vec3(q * 1.16, -5.4)), key = KEY;
  o.yz = spin(o.yz, tip); d.yz = spin(d.yz, tip); key.yz = spin(key.yz, tip);
  o.xz = spin(o.xz, yaw); d.xz = spin(d.xz, yaw); key.xz = spin(key.xz, yaw);
  float s = 4.2; vec2 f = vec2(1.0); bool hit = false;
  for (int i = 0; i < 100; i++) { f = glass(o + d * s, l); if (f.x < 0.0025) { hit = true; break; } s += f.x * 0.9; if (s > 6.8) break; }
  if (!hit) s = 99.0;
  Hit res = Hit(0.0, -1);
  if (hit) {
    vec3 p = o + d * s; vec2 e = vec2(0.004, -0.004);
    vec3 n = normalize(e.xyy * glass(p + e.xyy, l).x + e.yyx * glass(p + e.yyx, l).x + e.yxy * glass(p + e.yxy, l).x + e.xxx * glass(p + e.xxx, l).x);
    float lit = saturate(dot(n, key)), shine = pow(saturate(dot(reflect(d, n), key)), 22.0), rim = pow(1.0 - saturate(-dot(n, d)), 3.0);
    if (f.y == 0.0) res = Hit(saturate(0.16 + 0.70 * lit + 0.5 * shine), BONE);
    else res = Hit(saturate(0.24 + 0.55 * lit + 0.6 * shine + 0.30 * rim + 0.25 * smoothstep(0.6, 0.95, n.y)), FLESH);
  }
  float t = 4.2; bool met = false;
  for (int i = 0; i < 90; i++) { vec3 p = o + d * t; float g = max(length(p.xz) - bulb(p.y), abs(p.y) - 0.88) * 0.55; if (g < 0.003) { met = true; break; } t += g; if (t > 6.8) break; }
  if (met && t < s) {
    vec3 p = o + d * t; float slope = (bulb(p.y + 0.004) - bulb(p.y - 0.004)) / 0.008;
    vec3 n = normalize(vec3(p.x, -slope * length(p.xz), p.z));
    float rim = pow(1.0 - saturate(abs(dot(n, d))), 2.2), shine = pow(saturate(dot(reflect(d, n), key)), 26.0);
    float w = saturate(1.25 * rim + 0.9 * shine);
    if (w > 0.42 || (res.kind < 0 && w > 0.10)) res = Hit(w, BONE);
  }
  return res;
}
Hit paint(vec2 q, Look l) { return paint_glass(q, l); }
${MAIN}`,
}

export const VERT = `#version 300 es
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`

export const DOTS = `#version 300 es
precision highp float;
uniform sampler2D page;
uniform sampler2D blood;
uniform vec2 size;
uniform vec2 room;
uniform float pitch;
uniform float fade;
out vec4 ink;
float speck(vec2 c) {
  float b = 52.9829189 * fract(0.06711056 * c.x + 0.00583715 * c.y);
  float g = abs(sin(c.x * 12.9898 + c.y * 78.233) * 43758.5453);
  return 0.05 + (fract(b) * 0.7 + fract(g) * 0.3) * 0.87;
}
vec3 flesh(float tone) { return tone > 0.86 ? vec3(255, 112, 122) : tone > 0.52 ? vec3(220, 31, 58) : tone > 0.30 ? vec3(168, 22, 46) : vec3(122, 18, 38); }
vec3 bone(float tone) { return tone > 0.62 ? vec3(228) : tone > 0.34 ? vec3(166) : vec3(104); }
void main() {
  vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec2 cell = floor(px / pitch);
  if (cell.x >= room.x || cell.y >= room.y) { ink = vec4(0.0); return; }
  vec4 t = texelFetch(page, ivec2(cell), 0);
  vec4 b = texture(blood, (cell + 0.5) / room);
  float need = speck(cell);
  bool on = false; vec3 c = vec3(0.0);
  if (t.a > 0.45) {
    int kind = int(t.g * 255.0 + 0.5);
    on = (kind == 3 ? sqrt(t.r) : t.r) > need;
    c = kind == 0 ? bone(t.r) : kind == 3 ? flesh(t.r) : kind == 1 ? vec3(220, 31, 58) : kind == 2 ? vec3(122, 18, 38) : vec3(74);
  }
  if (b.a > 0.35 && (b.b > 0.5 || t.a <= 0.45 || (int(t.g * 255.0 + 0.5) == 0 && t.r < 0.14))) {
    float tone = b.r;
    bool pale = b.g > 0.5;
    on = (pale ? tone : sqrt(tone)) > need;
    c = pale ? bone(tone) : flesh(tone);
  }
  float r = pitch * 0.42, d = length(px - (cell + 0.5) * pitch);
  float a = on ? smoothstep(r + 0.6, r - 0.6, d) * fade : 0.0;
  ink = vec4(c / 255.0 * a, a);
}
`
