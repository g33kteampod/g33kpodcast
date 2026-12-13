// The same artwork is also the fallback on devices without WebGL.
(() => {
  const deck = document.querySelector('.deck');
  const disc = deck.querySelector('.vinyl');
  const image = disc.querySelector('img');
  const canvas = disc.querySelector('canvas');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const cruise = tau / 18;
  let motionLimited = reduced.matches;
  let running = !motionLimited;
  let velocity = running ? cruise : 0;
  let angle = 0;
  let pitch = 0, yaw = 0, targetPitch = 0, targetYaw = 0;
  let side = 0, turn = 0;
  let drag = null, dragged = false;
  let frame = 0, last = 0, visible = true;
  let draw;

  function createRenderer(gl) {
    // Two circular faces and a narrow rim. Each slice has two face triangles
    // and two edge triangles. The faces share the same texture.
    const slices = 192;
    const vertex = `#version 300 es
      uniform vec2 tilt;
      out vec2 local;
      out vec3 normal;
      flat out float face;
      void main() {
        int i = gl_VertexID % 12;
        float a = float(gl_VertexID / 12) * 6.2831853 / ${slices}.0;
        float b = a + 6.2831853 / ${slices}.0;
        float theta = (i == 2 || i == 5 || i == 7 || i == 10 || i == 11) ? b : a;
        vec2 radial = vec2(cos(theta), sin(theta));
        float z = (i < 3 || i == 6 || i == 7 || i == 10) ? 1.0 : -1.0;
        face = i < 6 ? z : 0.0;
        vec2 pos = (i == 0 || i == 3) ? vec2(0) : radial;
        local = vec2(pos.x * (face < 0.0 ? -1.0 : 1.0), pos.y);

        vec2 c = cos(tilt), s = sin(tilt);
        mat3 rx = mat3(1,0,0, 0,c.x,s.x, 0,-s.x,c.x);
        mat3 ry = mat3(c.y,0,-s.y, 0,1,0, s.y,0,c.y);
        vec3 p = rx * ry * vec3(pos, z * 0.012);
        normal = rx * ry * (face == 0.0 ? vec3(radial,0) : vec3(0,0,z));
        gl_Position = vec4(p.x * 0.9, -p.y * 0.9, -p.z * 0.5, 1.0 - p.z * 0.23);
      }`;
    const fragment = `#version 300 es
      precision highp float;
      uniform sampler2D artwork;
      uniform float angle;
      in vec2 local;
      in vec3 normal;
      flat in float face;
      out vec4 color;
      void main() {
        if (face == 0.0) {
          float sheen = max(0.0, dot(normal, vec3(-0.45,-0.65,0.6)));
          color = vec4(vec3(0.055 + sheen * 0.23),1);
          return;
        }
        float r = length(local);
        if (r < 0.019) discard;
        float c = cos(angle), s = sin(angle);
        vec2 uv = mat2(c,-s,s,c) * local;
        vec3 tex = texture(artwork, 0.5 + 0.5 * uv).rgb;
        if (r < 0.46) {
          // The reverse uses a paper label, ink numerals and the same print marks.
          if (face < 0.0) {
            float paper = smoothstep(0.52,0.83,tex.g);
            float red = smoothstep(0.38,0.8,tex.r);
            tex = mix(tex,vec3(1,0.965,0.89),red);
            tex = mix(tex,vec3(0.09,0.078,0.07),paper);
          }
          tex *= 0.97 - 0.13 * dot(normal.xy,vec2(0.8,1));
        } else {
          // Glancing reflections stay under the light as the pressing spins.
          vec2 light = normalize(vec2(-0.64,0.9) + 1.6 * normal.xy);
          float spec = abs(dot(local / r, light));
          float glint = pow(spec,21.0) + 0.5 * pow(spec,110.0);
          float groove = 0.88 + 0.12 * sin(r * 776.0);
          tex = tex * 0.80 + vec3(0.15,0.144,0.14) * glint * groove;
          if (r > 0.994) tex = vec3(0.045 + glint * 0.16);
        }
        color = vec4(tex,1);
      }`;

    const program = gl.createProgram();
    function attach(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, vertex);
    attach(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const rotation = gl.getUniformLocation(program, 'angle');
    const tilt = gl.getUniformLocation(program, 'tilt');
    return () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(rotation, angle);
      gl.uniform2f(tilt, pitch, yaw + turn);
      gl.drawArrays(gl.TRIANGLES, 0, slices * 12);
    };
  }

  function paint() {
    if (draw) draw();
    else {
      image.style.transform = `perspective(1000px) rotateX(${-pitch}rad) rotateY(${-yaw}rad) rotate(${angle}rad)`;
      image.style.filter = side ? 'grayscale(1)' : '';
    }
    disc.style.setProperty('--shift', `${yaw * 9}%`);
    disc.style.setProperty('--lift', `${Math.abs(pitch) * 9 + 3}%`);
  }

  function wake() {
    if (visible && !document.hidden && !frame) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    if (motionLimited !== reduced.matches) {
      motionLimited = reduced.matches;
      if (motionLimited) {
        targetPitch = targetYaw = velocity = 0;
        setRunning(false);
      }
    }
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    const damp = reduced.matches ? 1 : 1 - Math.exp(-12 * dt);
    pitch += (targetPitch - pitch) * damp;
    yaw += (targetYaw - yaw) * damp;
    turn += (side * Math.PI - turn) * (reduced.matches ? 1 : 1 - Math.exp(-7 * dt));
    if (!drag) {
      const target = running ? cruise : 0;
      velocity += (target - velocity) * (1 - Math.exp(-(running ? 2.8 : 9) * dt));
      angle = (angle + velocity * dt) % tau;
    }
    paint();
    const moving = Math.abs(pitch - targetPitch) + Math.abs(yaw - targetYaw)
      + Math.abs(side * Math.PI - turn) > 0.001;
    if (moving || (!drag && Math.abs(velocity) > 0.001) || (running && !drag)) wake();
    if (!frame) last = 0;
  }

  function setRunning(value) {
    running = value;
    const label = running ? 'Pausar el disco' : 'Girar el disco';
    disc.setAttribute('aria-label', label);
    wake();
  }

  function point(event) {
    const box = disc.getBoundingClientRect();
    const x = 2 * (event.clientX - box.left) / box.width - 1;
    const y = 2 * (event.clientY - box.top) / box.height - 1;
    if (!reduced.matches) {
      targetPitch = Math.max(-1, Math.min(1, y)) * 0.42;
      targetYaw = Math.max(-1, Math.min(1, x)) * -0.5;
    }
    wake();
    return { theta: Math.atan2(y, x), radius: Math.hypot(x, y) };
  }

  disc.onpointerdown = event => {
    if (drag || event.button !== 0 || !event.isPrimary) return;
    disc.setPointerCapture(event.pointerId);
    dragged = false;
    drag = { ...point(event), id: event.pointerId, time: event.timeStamp, x: event.clientX, y: event.clientY };
    velocity = 0;
  };
  disc.onpointermove = event => {
    if (!event.isPrimary) return;
    const pos = point(event);
    if (!drag || drag.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 4) dragged = true;
    const diff = pos.theta - drag.theta;
    const delta = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (dragged && Math.min(pos.radius, drag.radius) > 0.09) {
      angle += delta;
      const speed = 1000 * delta / Math.max(8, event.timeStamp - drag.time);
      velocity = Math.min(12, Math.max(-12, speed));
    }
    Object.assign(drag, pos, { time: event.timeStamp });
  };
  function level() {
    if (!drag) {
      targetPitch = targetYaw = 0;
      wake();
    }
  }
  disc.onpointerleave = level;
  disc.onlostpointercapture = event => {
    if (drag?.id !== event.pointerId) return;
    if (event.timeStamp - drag.time > 90 || reduced.matches) velocity = 0;
    drag = null;
    level();
  };
  disc.onclick = event => {
    if (!dragged || !event.detail) setRunning(!running);
    dragged = false;
  };
  function flip() {
    side = 1 - side;
    wake();
  }
  disc.ondblclick = flip;
  disc.onkeydown = event => {
    if (event.key.toLowerCase() === 'f' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
      flip();
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      angle += (event.key === 'ArrowLeft' ? -1 : 1) * Math.PI / 8;
      wake();
    }
  };
  reduced.addEventListener('change', wake);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  }).observe(disc);
  document.addEventListener('visibilitychange', wake);

  function init() {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' });
    if (gl) {
      try {
        draw = createRenderer(gl);
        deck.classList.add('rendered');
      } catch (error) {
        console.warn('Vinilo 3D', error);
      }
    }
    setRunning(running);
  }
  new ResizeObserver(([entry]) => {
    const size = Math.min(1440, Math.round(entry.contentRect.width * devicePixelRatio));
    canvas.width = canvas.height = size;
    wake();
  }).observe(canvas);
  canvas.onwebglcontextlost = event => {
    event.preventDefault();
    draw = null;
    deck.classList.remove('rendered');
    wake();
  };
  canvas.onwebglcontextrestored = init;
  if (image.complete) init();
  else image.onload = init;
})();
