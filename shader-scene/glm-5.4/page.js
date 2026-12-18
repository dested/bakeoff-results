// page.js -- the scaffolding around the shader.  It creates one full-screen
// triangle, compiles scene.glsl, and feeds it time, resolution, the pointer
// and last frame's memory texture.  Nothing visual happens here.
(async () => {
  const canvas = document.getElementById('c');
  const status = document.getElementById('s');
  const fail = (msg) => { status.textContent = msg; console.error(msg); };

  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return fail('WebGL2 is not available in this browser.');

  let src;
  try { src = await (await fetch('scene.glsl')).text(); }
  catch (e) { return fail('Could not load scene.glsl: ' + e); }

  const vsSrc = `#version 300 es
in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

  function compile(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader compile failed');
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, src));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { return fail('Shader error: ' + e.message); }

  // One big triangle covers the screen; no attributes other than position.
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const u = {
    res: gl.getUniformLocation(prog, 'uRes'),
    time: gl.getUniformLocation(prog, 'uTime'),
    ptr: gl.getUniformLocation(prog, 'uPtr'),
    prev: gl.getUniformLocation(prog, 'uPrev'),
  };

  // The memory texture: fog on the glass, plus the pointer history.  Half
  // float if the GPU allows rendering to it, else 8-bit (the shader keeps all
  // its stored numbers in 0..1 so both work; 8-bit just wipes less precisely).
  const floatOK = !!gl.getExtension('EXT_color_buffer_float');
  const fbo = gl.createFramebuffer();
  let colorTex = null, fogTex = [null, null], cur = 0, W = 0, H = 0;

  function makeTex(internal, format, type) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, W, H, 0, format, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (w === W && h === H) return;
    W = w; H = h;
    canvas.width = W; canvas.height = H;
    for (const t of [colorTex, ...fogTex]) if (t) gl.deleteTexture(t);
    colorTex = makeTex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    for (let i = 0; i < 2; i++) fogTex[i] = floatOK ? makeTex(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT) : makeTex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    // start fully fogged, pointer in the middle, time -1 (= no history)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    for (let i = 0; i < 2; i++) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fogTex[i], 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.clearColor(1, 0.5, 0.5, -0.5);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  }
  window.addEventListener('resize', resize);
  resize();

  // ---- pointer ----
  const ptr = { x: 0, y: 0, w: 0, justEntered: true };
  function setPtr(e) {
    const r = canvas.getBoundingClientRect();
    ptr.x = (e.clientX - r.left) * (W / r.width);
    ptr.y = (1 - (e.clientY - r.top) / r.height) * H;
  }
  canvas.addEventListener('pointerenter', (e) => { setPtr(e); ptr.w = 1; ptr.justEntered = true; });
  canvas.addEventListener('pointerdown', (e) => { setPtr(e); ptr.w = 1; ptr.justEntered = true; });
  canvas.addEventListener('pointermove', (e) => { setPtr(e); ptr.w = 1; });
  canvas.addEventListener('pointerleave', () => { ptr.w = 0; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---- audio (independent of the picture) ----
  let audio = null;
  try { audio = await import('./audio.js'); audio.startAudio(); } catch (e) { /* silence is fine */ }
  if (audio) window.__audio = () => audio.state();

  // ?t=<seconds> freezes the clock (handy for looking at one moment); the film (?film=1) runs live.
  const q = new URLSearchParams(location.search);
  const freeze = q.has('t') ? Number(q.get('t')) : null;
  const t0 = performance.now();
  let frames = 0;
  window.__frames = () => frames;
  window.__status = () => status.textContent || 'ok';
  function frame() {
    const t = freeze !== null && isFinite(freeze) ? freeze : (performance.now() - t0) / 1000;
    resize();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colorTex, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, fogTex[cur], 0);
    gl.viewport(0, 0, W, H);
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fogTex[1 - cur]);
    gl.uniform1i(u.prev, 0);
    gl.uniform2f(u.res, W, H);
    gl.uniform1f(u.time, t);
    gl.uniform4f(u.ptr, ptr.x, ptr.y, 0, ptr.w && !ptr.justEntered ? 1 : 0);
    ptr.justEntered = false;
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // copy the picture to the screen (a copy, not a shading pass)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    cur = 1 - cur;
    frames++;
    if (audio && audio.tickAudio) audio.tickAudio(t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
