import { DOTS, SCENES, VERT, type Scene } from "./shaders"

export type Look = { scene: Scene; time: number; beat?: number; light?: number; open?: number; on?: number; turn?: number; x: number; y: number; size: number; spikes?: number[]; fade?: number }
type Spots = Map<string, WebGLUniformLocation | null>
type Program = { p: WebGLProgram; at: Spots }

const FINE = 2

export class Plate {
  private gl: WebGL2RenderingContext
  private programs = new Map<string, Program>()
  private page: WebGLTexture
  private blood: WebGLTexture
  private frame: WebGLFramebuffer
  private sheet = document.createElement("canvas")
  private pen: CanvasRenderingContext2D
  private cols = 0
  private rows = 0
  pitch = 4
  ratio = 1
  w = 0
  h = 0

  static on(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" })
    return gl ? new Plate(canvas, gl) : null
  }

  private constructor(
    private canvas: HTMLCanvasElement,
    gl: WebGL2RenderingContext,
  ) {
    this.gl = gl
    this.pen = this.sheet.getContext("2d")!
    gl.bindVertexArray(gl.createVertexArray())
    this.page = gl.createTexture()!
    this.blood = gl.createTexture()!
    this.frame = gl.createFramebuffer()!
  }

  fit(w: number, h: number, pitch: number) {
    const { gl } = this
    this.w = w
    this.h = h
    this.pitch = pitch
    this.ratio = Math.min(2, devicePixelRatio || 1)
    this.canvas.width = Math.round(w * this.ratio)
    this.canvas.height = Math.round(h * this.ratio)
    this.cols = Math.max(2, Math.ceil(w / pitch))
    this.rows = Math.max(2, Math.ceil(h / pitch))
    this.sheet.width = this.cols * FINE
    this.sheet.height = this.rows * FINE
    gl.bindTexture(gl.TEXTURE_2D, this.page)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.cols, this.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    this.smooth(gl.NEAREST)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.page, 0)
  }

  private smooth(kind: number) {
    const { gl } = this
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, kind)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, kind)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }

  private program(key: string, source: string) {
    const got = this.programs.get(key)
    if (got) return got
    const { gl } = this
    const p = gl.createProgram()!
    for (const [kind, text] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, source],
    ] as const) {
      const s = gl.createShader(kind)!
      gl.shaderSource(s, text)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${key}: ${gl.getShaderInfoLog(s)}`)
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    const made = { p, at: new Map() as Spots }
    this.programs.set(key, made)
    return made
  }

  private spot(p: Program, name: string) {
    if (!p.at.has(name)) p.at.set(name, this.gl.getUniformLocation(p.p, name))
    return p.at.get(name)!
  }

  paint(l: Look, draw?: (c: CanvasRenderingContext2D) => void) {
    const { gl } = this
    if (!this.cols || gl.isContextLost()) return
    const one = this.program(l.scene, SCENES[l.scene])
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame)
    gl.viewport(0, 0, this.cols, this.rows)
    gl.useProgram(one.p)
    const spikes = l.spikes ?? []
    gl.uniform4f(this.spot(one, "L0"), this.cols, this.rows, l.time, l.beat ?? 0.6)
    gl.uniform4f(this.spot(one, "L1"), l.light ?? 1, l.open ?? 0, l.on ?? 1, l.turn ?? 0)
    gl.uniform4f(this.spot(one, "L2"), l.x / this.pitch, l.y / this.pitch, l.size / this.pitch, spikes.length / 12)
    if (spikes.length) {
      const all = new Float32Array(120)
      all.set(spikes.slice(0, 120))
      gl.uniform4fv(this.spot(one, "V"), all)
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    const c = this.pen
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, this.sheet.width, this.sheet.height)
    if (draw) {
      c.setTransform(FINE / this.pitch, 0, 0, FINE / this.pitch, 0, 0)
      draw(c)
    }
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.blood)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.sheet)
    this.smooth(gl.LINEAR)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.page)

    const two = this.program("dots", DOTS)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.useProgram(two.p)
    gl.uniform1i(this.spot(two, "page"), 0)
    gl.uniform1i(this.spot(two, "blood"), 1)
    gl.uniform2f(this.spot(two, "size"), this.canvas.width, this.canvas.height)
    gl.uniform2f(this.spot(two, "room"), this.cols, this.rows)
    gl.uniform1f(this.spot(two, "pitch"), this.pitch * this.ratio)
    gl.uniform1f(this.spot(two, "fade"), l.fade ?? 1)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  close() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext()
  }
}

export const ink = (tone: number, pale = false, front = false) => `rgb(${Math.round(Math.min(1, Math.max(0, tone)) * 255)} ${pale ? 255 : 0} ${front ? 255 : 0})`
