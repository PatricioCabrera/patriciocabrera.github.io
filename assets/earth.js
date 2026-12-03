// La Tierra de la portada, dibujada en WebGL con un solo shader.
// Texturas: assets/earth/day.webp (NASA, dominio público) y assets/earth/aux.webp,
// que empaqueta en sus canales R = luces de noche (NASA), G = nubes
// (Solar System Scope, CC BY 4.0) y B = máscara de océanos (derivada del mapa de día).
// Si WebGL no está disponible, queda la Tierra hecha con CSS.

(() => {
  const host = document.querySelector(".earth");
  if (!host) return;

  const canvas = document.createElement("canvas");
  canvas.className = "earth-gl";
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true });
  if (!gl) return;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  const vert = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() { vUv = aPos; gl_Position = vec4(aPos, 0.0, 1.0); }
  `;

  const frag = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uDay;
    uniform sampler2D uAux;
    uniform float uSpin;     // rotación de la superficie, en radianes
    uniform float uCloud;    // las nubes se mueven un poco más rápido
    uniform float uR;        // radio del disco dentro del canvas
    uniform vec3 uSun;
    uniform mat3 uView;      // inclinación del eje y latitud de la cámara

    const float PI = 3.14159265;

    vec2 lonlat(vec3 n, float offset) {
      float lon = atan(n.x, n.z) + offset;
      float lat = asin(clamp(n.y, -1.0, 1.0));
      return vec2(fract(lon / (2.0 * PI) + 0.5), 0.5 - lat / PI);
    }

    void main() {
      vec2 p = vUv / uR;
      float d2 = dot(p, p);
      vec3 sun = normalize(uSun);
      vec3 col = vec3(0.0);
      float alpha = 0.0;

      if (d2 <= 1.0) {
        vec3 nView = vec3(p, sqrt(1.0 - d2));        // normal en el espacio de la cámara
        vec3 n = uView * nView;                       // normal en el espacio del planeta

        vec3 day = texture2D(uDay, lonlat(n, uSpin)).rgb;
        vec3 aux = texture2D(uAux, lonlat(n, uSpin)).rgb;
        float clouds = smoothstep(0.18, 0.95, texture2D(uAux, lonlat(n, uCloud)).g) * 0.88;
        // Sombra de las nubes: la misma capa, corrida hacia el lado opuesto al sol
        float shadow = smoothstep(0.18, 0.95, texture2D(uAux, lonlat(normalize(n - (uView * sun) * 0.012), uCloud)).g);

        float ndl = dot(nView, sun);
        float lit = smoothstep(-0.08, 0.32, ndl);
        float twilight = exp(-pow((ndl - 0.04) * 11.0, 2.0));

        // Superficie: color lineal, un poco más saturado, con la sombra de las nubes
        vec3 ground = pow(day, vec3(2.0)) * 1.25;
        ground *= 1.0 - shadow * 0.45;

        // Océanos: brillo especular del sol y un leve fresnel
        vec3 view = vec3(0.0, 0.0, 1.0);
        vec3 h = normalize(sun + view);
        float ocean = aux.b * (1.0 - clouds);
        float spec = pow(max(dot(nView, h), 0.0), 70.0) * 1.6 + pow(max(dot(nView, h), 0.0), 12.0) * 0.12;
        vec3 surface = ground * lit + vec3(1.0, 0.93, 0.82) * spec * ocean * lit;

        // Nubes iluminadas, con un borde cálido en el atardecer
        vec3 cloudCol = mix(vec3(1.0), vec3(1.0, 0.72, 0.5), twilight * 0.6);
        surface = mix(surface, cloudCol * (lit * 0.9 + 0.01), clouds);

        // Luces de las ciudades del lado de noche
        float night = 1.0 - smoothstep(-0.22, 0.06, ndl);
        vec3 lights = vec3(1.0, 0.7, 0.36) * pow(smoothstep(0.42, 0.95, aux.r), 1.4) * 1.6 * night * (1.0 - clouds * 0.9);
        surface += lights;

        // Atmósfera vista desde arriba: más gruesa hacia el borde (dispersión de Rayleigh)
        float rim = pow(1.0 - nView.z, 2.4);
        vec3 sky = vec3(0.32, 0.58, 1.0);
        surface = mix(surface, sky * (lit * 1.1 + 0.03), rim * 0.75);
        surface += vec3(1.0, 0.5, 0.25) * twilight * rim * 0.18;

        // Tono fílmico y gamma, sobre el color sin premultiplicar
        surface = vec3(1.0) - exp(-surface * 1.35);
        surface = pow(surface, vec3(1.0 / 2.2));

        // Antialias del borde
        float edge = 1.0 - smoothstep(1.0 - 3.0 / (uR * 1100.0), 1.0, sqrt(d2));
        col = surface * edge;
        alpha = edge;
      }

      // Halo atmosférico fuera del disco, más brillante del lado del sol
      float r = sqrt(d2);
      float dist = max(r - 1.0, 0.0);
      vec2 dir = r > 0.0 ? p / r : vec2(0.0);
      float side = clamp(dot(dir, normalize(sun.xy)) * 0.5 + 0.5, 0.0, 1.0);
      float glow = exp(-dist * 24.0) * (0.1 + 0.85 * pow(side, 1.6)) * smoothstep(0.97, 1.0, r);
      glow = clamp(glow, 0.0, 1.0);
      vec3 haloCol = vec3(0.42, 0.68, 1.0);
      // "over": el disco encima del halo, todo premultiplicado
      col = col + haloCol * glow * (1.0 - alpha);
      alpha = alpha + glow * (1.0 - alpha);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, vert));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) {
    console.warn("earth: WebGL no disponible", err);
    return;
  }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const u = (name) => gl.getUniformLocation(prog, name);
  const uSpin = u("uSpin"), uCloud = u("uCloud"), uR = u("uR"), uSun = u("uSun"), uView = u("uView");

  // Cámara: un poco hacia el sur (para ver el Cono Sur) y el eje inclinado 23,4°.
  function viewMatrix(tilt, lat) {
    const ct = Math.cos(tilt), st = Math.sin(tilt), cl = Math.cos(lat), sl = Math.sin(lat);
    // Rz(tilt) * Rx(lat), en orden de columnas para WebGL
    const rz = [ct, st, 0, -st, ct, 0, 0, 0, 1];
    const rx = [1, 0, 0, 0, cl, sl, 0, -sl, cl];
    const m = new Array(9).fill(0);
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++)
      for (let k = 0; k < 3; k++) m[c * 3 + r] += rz[k * 3 + r] * rx[c * 3 + k];
    return new Float32Array(m);
  }
  gl.uniformMatrix3fv(uView, false, viewMatrix(-0.41, 0.42));
  gl.uniform3f(uSun, 0.72, 0.42, 0.55);

  // Canvas un 28% más grande que la Tierra, para que entre el halo
  const PAD = 1.28;
  gl.uniform1f(uR, 1 / PAD);

  function texture(unit, src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        resolve(t);
      };
      img.onerror = reject;
      img.src = src;
    });
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = Math.round(host.offsetWidth * PAD * dpr);
    if (canvas.width !== size) { canvas.width = size; canvas.height = size; }
    gl.viewport(0, 0, size, size);
  }

  // Longitud inicial: Sudamérica mirando a la cámara
  const START = -1.05;
  let running = false, visible = false, t0 = performance.now();

  function draw(now) {
    const t = reduce.matches ? 0 : (now - t0) / 1000;
    gl.uniform1f(uSpin, START - t * 0.045);
    gl.uniform1f(uCloud, START - t * 0.052);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function loop(now) {
    if (!visible) { running = false; return; }
    draw(now);
    if (reduce.matches) { running = false; return; }
    requestAnimationFrame(loop);
  }

  function start() {
    if (running || !visible) return;
    running = true;
    requestAnimationFrame(loop);
  }

  Promise.all([texture(0, "/assets/earth/day.webp"), texture(1, "/assets/earth/aux.webp")]).then(() => {
    gl.uniform1i(u("uDay"), 0);
    gl.uniform1i(u("uAux"), 1);
    host.appendChild(canvas);
    host.classList.add("gl");
    resize();
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      start();
    }).observe(host.closest(".voyage"));
    window.addEventListener("resize", () => { resize(); draw(performance.now()); });
    reduce.addEventListener?.("change", start);
  }).catch((err) => console.warn("earth: no se pudieron cargar las texturas", err));
})();
