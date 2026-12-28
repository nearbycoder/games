// The browser's side of the 3D arcade. world.wasm, written in Blood, decides
// what to draw and calls these few functions; they only pass it on to WebGL 2.
const VERTEX = [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 3, 32], [4, 2, 44], [5, 3, 52]];
const PANEL = [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 4, 36], [4, 4, 52], [5, 4, 68], [6, 3, 84]];
const UNIFORMS = ["VP", "F", "D", "H"];

export class Host {
  constructor(canvas, load) {
    const gl = this.gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("This browser has no WebGL 2.");
    this.canvas = canvas;
    this.hdr = Boolean(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
    gl.getExtension("OES_texture_float_linear");
    this.sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    this.programs = [null];
    this.textures = new Map();
    this.targets = new Map();
    this.bound = [];
    this.into = 0;
    this.nothing = gl.createVertexArray();
    this.load = load;
    this.blank = this.texture(0, 1, 1, new Uint8Array([0, 0, 0, 255]));
    const host = this;
    this.imports = { env: {
      host_program: (v, vn, f, fn) => host.program(host.text(v, vn), host.text(f, fn)),
      host_use(p) { host.current = host.programs[p]; gl.useProgram(host.current.program); },
      host_floats(name, p, n) {
        const at = host.current.at[name];
        if (!at) return;
        const v = host.floats(p, n);
        if (name === 0) gl.uniformMatrix4fv(at, false, v); else gl.uniform4fv(at, v);
      },
      host_mesh: (v, vn, i, n) => host.mesh(host.floats(v, vn), new Uint32Array(host.memory.buffer, i >>> 0, n >>> 0)),
      host_draw(first, count) {
        gl.bindVertexArray(host.solid);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, first * 4);
      },
      host_panels(p, n) {
        if (!host.flat) { host.flat = gl.createVertexArray(); host.list = gl.createBuffer(); }
        gl.bindBuffer(gl.ARRAY_BUFFER, host.list);
        gl.bufferData(gl.ARRAY_BUFFER, host.floats(p, n), gl.STREAM_DRAW);
      },
      host_draw_panels(first, count) {
        gl.bindVertexArray(host.flat);
        gl.bindBuffer(gl.ARRAY_BUFFER, host.list);
        for (const [at, size, offset] of PANEL) {
          gl.enableVertexAttribArray(at);
          gl.vertexAttribPointer(at, size, gl.FLOAT, false, 96, first * 96 + offset);
          gl.vertexAttribDivisor(at, 1);
        }
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      },
      host_texture(unit, id) {
        host.bound[unit] = id;
        gl.activeTexture(gl.TEXTURE0 + unit);
        // A surface cannot be read while it is being drawn.
        gl.bindTexture(gl.TEXTURE_2D, id === host.into ? host.blank : host.targets.get(id)?.texture ?? host.textures.get(id) ?? host.blank);
      },
      host_target: (id, w, h, kind) => host.target(id, w, h, kind),
      host_into(id) {
        const t = host.targets.get(id), before = host.into;
        host.into = id;
        host.bound.forEach((held, unit) => { if (held === id || held === before) host.imports.env.host_texture(unit, held); });
        gl.bindFramebuffer(gl.FRAMEBUFFER, t?.frame ?? null);
        gl.viewport(0, 0, t?.w ?? canvas.width, t?.h ?? canvas.height);
      },
      host_resolve(from, to) {
        const a = host.targets.get(from), b = host.targets.get(to);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a.frame);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b.frame);
        gl.blitFramebuffer(0, 0, a.w, a.h, 0, 0, b.w, b.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      },
      host_mips(id) {
        gl.activeTexture(gl.TEXTURE7);
        gl.bindTexture(gl.TEXTURE_2D, host.targets.get(id).texture);
        gl.generateMipmap(gl.TEXTURE_2D);
      },
      host_clear(r, g, b) { gl.depthMask(true); gl.clearColor(r, g, b, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
      host_mode(depth, write, blend) {
        (depth ? gl.enable : gl.disable).call(gl, gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(Boolean(write));
        (blend ? gl.enable : gl.disable).call(gl, gl.BLEND);
        gl.blendFunc(gl.ONE, blend === 2 ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
      },
      host_screen() { gl.bindVertexArray(host.nothing); gl.drawArrays(gl.TRIANGLES, 0, 3); },
      host_fetch: (kind, game, slot) => load.picture(kind, game, slot),
      host_tv: game => load.tv(game >>> 0)
    } };
  }

  text(p, n) { return new TextDecoder().decode(new Uint8Array(this.memory.buffer, p >>> 0, n >>> 0)); }
  floats(p, n) { return new Float32Array(this.memory.buffer, p >>> 0, n >>> 0); }

  program(vs, fs) {
    const gl = this.gl, program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const why = gl.getAttachedShaders(program).map(s => gl.getShaderInfoLog(s)).join("\n") + gl.getProgramInfoLog(program);
      throw new Error("A shader did not compile. " + why.slice(0, 900));
    }
    gl.useProgram(program);
    for (let i = 0; i < 3; i++) {
      const at = gl.getUniformLocation(program, "T" + i);
      if (at) gl.uniform1i(at, i);
    }
    this.programs.push({ program, at: UNIFORMS.map(name => gl.getUniformLocation(program, name)) });
    return this.programs.length - 1;
  }

  mesh(verts, index) {
    const gl = this.gl;
    this.solid = gl.createVertexArray();
    gl.bindVertexArray(this.solid);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    for (const [at, size, offset] of VERTEX) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, 64, offset);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }

  // Put a picture, canvas or raw pixels into a numbered texture.
  texture(id, w, h, pixels) {
    const gl = this.gl, old = this.textures.get(id);
    if (old && id) gl.deleteTexture(old);
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (pixels instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (this.sharp) gl.texParameterf(gl.TEXTURE_2D, this.sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    this.textures.set(id, texture);
    return texture;
  }

  // One video frame. No mipmaps: it changes too often.
  film(id, video) {
    const gl = this.gl;
    let texture = this.textures.get(id);
    gl.activeTexture(gl.TEXTURE7);
    if (!texture) {
      this.textures.set(id, texture = gl.createTexture());
      gl.bindTexture(gl.TEXTURE_2D, texture);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
  }

  target(id, w, h, kind) {
    const gl = this.gl, old = this.targets.get(id);
    if (old) {
      gl.deleteFramebuffer(old.frame);
      if (old.texture) gl.deleteTexture(old.texture);
      for (const b of old.buffers) gl.deleteRenderbuffer(b);
    }
    const t = { w, h, frame: gl.createFramebuffer(), texture: null, buffers: [] };
    const color = this.hdr ? gl.RGBA16F : gl.RGBA8, smooth = Boolean(kind & 2);
    const samples = smooth ? Math.min(4, gl.getParameter(gl.MAX_SAMPLES)) : 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.frame);
    const buffer = (format, point) => {
      const b = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, b);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, point, gl.RENDERBUFFER, b);
      t.buffers.push(b);
    };
    if (kind & 3 && !(kind & 4)) buffer(color, gl.COLOR_ATTACHMENT0);
    else {
      t.texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, t.texture);
      const levels = kind & 4 ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
      gl.texStorage2D(gl.TEXTURE_2D, levels, color, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, kind & 4 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.texture, 0);
    }
    if (kind & 1) buffer(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      // Some phones list half floats and then refuse to draw to them.
      if (this.hdr) { this.hdr = false; this.targets.set(id, t); return this.target(id, w, h, kind); }
      throw new Error("The graphics driver refused a drawing surface.");
    }
    this.targets.set(id, t);
  }
}
