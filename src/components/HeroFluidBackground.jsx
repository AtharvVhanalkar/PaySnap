/*
 * GPU "Stable Fluids" WebGL simulation adapted from Pavel Dobryakov's
 * WebGL-Fluid-Simulation:
 * https://github.com/PavelDoGreat/WebGL-Fluid-Simulation
 *
 * MIT License
 *
 * Copyright (c) 2017 Pavel Dobryakov
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

import React, { useEffect, useRef } from 'react';

const CONFIG = {
  SIM_RESOLUTION: 128,
  DYE_RESOLUTION: 1024,
  DENSITY_DISSIPATION: 1.5,
  VELOCITY_DISSIPATION: 0.6,
  PRESSURE: 0.8,
  PRESSURE_ITERATIONS: 20,
  CURL: 30,
  SPLAT_RADIUS: 0.25,
  SPLAT_FORCE: 6000,
  BACK_COLOR: { r: 11, g: 10, b: 9 }, // #0B0A09
};

// Fire & cold multi-color ink palette (cold blues/teal colliding with fire red/orange/amber)
const DYE_PALETTE = [
  { r: 56 / 255, g: 189 / 255, b: 248 / 255 },  // Ice blue (#38BDF8)
  { r: 37 / 255, g: 99 / 255, b: 235 / 255 },   // Deep cold blue (#2563EB)
  { r: 82 / 255, g: 209 / 255, b: 191 / 255 },  // Cold teal (#52D1BF)
  { r: 239 / 255, g: 68 / 255, b: 68 / 255 },   // Fire red (#EF4444)
  { r: 249 / 255, g: 115 / 255, b: 22 / 255 },  // Fire orange (#F97316)
  { r: 251 / 255, g: 191 / 255, b: 36 / 255 },  // Ember amber (#FBBF24)
];

function getPaletteColor(intensity = 0.3, phase = Math.random() * DYE_PALETTE.length) {
  const len = DYE_PALETTE.length;
  const wrapped = ((phase % len) + len) % len;
  const i0 = Math.floor(wrapped);
  const i1 = (i0 + 1) % len;
  // Avoid muddy gray midpoints when crossing between the cold (0-2) and fire (3-5) families
  const crossesFamily = (i0 < 3 && i1 >= 3) || (i0 >= 3 && i1 < 3);
  const t = crossesFamily ? (wrapped - i0 < 0.5 ? 0 : 1) : wrapped - i0;
  const a = DYE_PALETTE[i0];
  const b = DYE_PALETTE[i1];
  return {
    r: (a.r + (b.r - a.r) * t) * intensity,
    g: (a.g + (b.g - a.g) * t) * intensity,
    b: (a.b + (b.b - a.b) * t) * intensity,
  };
}

function getWebGLContext(canvas) {
  const params = {
    alpha: false,
    depth: false,
    stencil: false,
    antialias: false,
    preserveDrawingBuffer: false,
  };

  let gl = canvas.getContext('webgl2', params);
  const isWebGL2 = Boolean(gl);
  if (!isWebGL2) {
    gl = canvas.getContext('webgl', params) || canvas.getContext('experimental-webgl', params);
  }
  if (!gl) return null;

  let halfFloat;
  let supportLinearFiltering;
  if (isWebGL2) {
    gl.getExtension('EXT_color_buffer_float');
    supportLinearFiltering = gl.getExtension('OES_texture_float_linear');
  } else {
    halfFloat = gl.getExtension('OES_texture_half_float');
    supportLinearFiltering = gl.getExtension('OES_texture_half_float_linear');
  }

  const halfFloatTexType = isWebGL2 ? gl.HALF_FLOAT : halfFloat?.HALF_FLOAT_OES;
  if (!halfFloatTexType) return null;

  let formatRGBA;
  let formatRG;
  let formatR;

  if (isWebGL2) {
    formatRGBA = getSupportedFormat(gl, gl.RGBA16F, gl.RGBA, halfFloatTexType);
    formatRG = getSupportedFormat(gl, gl.RG16F, gl.RG, halfFloatTexType);
    formatR = getSupportedFormat(gl, gl.R16F, gl.RED, halfFloatTexType);
  } else {
    formatRGBA = getSupportedFormat(gl, gl.RGBA, gl.RGBA, halfFloatTexType);
    formatRG = getSupportedFormat(gl, gl.RGBA, gl.RGBA, halfFloatTexType);
    formatR = getSupportedFormat(gl, gl.RGBA, gl.RGBA, halfFloatTexType);
  }

  if (!formatRGBA || !formatRG || !formatR) return null;

  gl.clearColor(0.0, 0.0, 0.0, 1.0);

  return {
    gl,
    ext: {
      formatRGBA,
      formatRG,
      formatR,
      halfFloatTexType,
      supportLinearFiltering: Boolean(supportLinearFiltering),
    },
  };
}

function getSupportedFormat(gl, internalFormat, format, type) {
  if (!supportRenderTextureFormat(gl, internalFormat, format, type)) {
    switch (internalFormat) {
      case gl.R16F:
        return getSupportedFormat(gl, gl.RG16F, gl.RG, type);
      case gl.RG16F:
        return getSupportedFormat(gl, gl.RGBA16F, gl.RGBA, type);
      default:
        return null;
    }
  }
  return { internalFormat, format };
}

function supportRenderTextureFormat(gl, internalFormat, format, type) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, 4, 4, 0, format, type, null);

  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(fbo);
  gl.deleteTexture(texture);

  return status === gl.FRAMEBUFFER_COMPLETE;
}

function addKeywords(source, keywords) {
  if (!keywords || keywords.length === 0) return source;
  let keywordsString = '';
  for (let i = 0; i < keywords.length; i++) {
    keywordsString += `#define ${keywords[i]}\n`;
  }
  return keywordsString + source;
}

function compileShader(gl, type, source, keywords) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, addKeywords(source, keywords));
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('Fluid shader compile error:', gl.getShaderInfoLog(shader));
  }
  return shader;
}

function createProgram(gl, vertexShader, fragmentShader) {
  const program = gl.createProgram();
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.bindAttribLocation(program, 0, 'aPosition');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Fluid program link error:', gl.getProgramInfoLog(program));
  }
  return program;
}

function getUniforms(gl, program) {
  const uniforms = {};
  const uniformCount = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < uniformCount; i++) {
    const info = gl.getActiveUniform(program, i);
    if (info) {
      uniforms[info.name] = gl.getUniformLocation(program, info.name);
    }
  }
  return uniforms;
}

class Program {
  constructor(gl, vertexShader, fragmentShader) {
    this.gl = gl;
    this.program = createProgram(gl, vertexShader, fragmentShader);
    this.uniforms = getUniforms(gl, this.program);
  }

  bind() {
    this.gl.useProgram(this.program);
  }

  dispose() {
    this.gl.deleteProgram(this.program);
  }
}

const BASE_VERTEX_SHADER = `
  precision highp float;

  attribute vec2 aPosition;
  varying vec2 vUv;
  varying vec2 vL;
  varying vec2 vR;
  varying vec2 vT;
  varying vec2 vB;
  uniform vec2 texelSize;

  void main () {
    vUv = aPosition * 0.5 + 0.5;
    vL = vUv - vec2(texelSize.x, 0.0);
    vR = vUv + vec2(texelSize.x, 0.0);
    vT = vUv + vec2(0.0, texelSize.y);
    vB = vUv - vec2(0.0, texelSize.y);
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

const CLEAR_SHADER = `
  precision mediump float;
  precision mediump sampler2D;

  varying highp vec2 vUv;
  uniform sampler2D uTexture;
  uniform float value;

  void main () {
    gl_FragColor = value * texture2D(uTexture, vUv);
  }
`;

// Composites dye density smoothly over near-black (#0B0A09) without bloom or blowout.
// Saturation-preserving roll-off keeps fire and cold ink swirls rich instead of clipping white.
const DISPLAY_SHADER = `
  precision highp float;
  precision highp sampler2D;

  varying vec2 vUv;
  uniform sampler2D uTexture;
  uniform vec3 uBackColor;

  void main () {
    vec3 c = max(texture2D(uTexture, vUv).rgb, vec3(0.0));
    float peak = max(c.r, max(c.g, c.b));
    float alpha = 1.0 - exp(-peak * 1.15);
    vec3 hue = peak > 0.0001 ? (c / peak) : vec3(0.0);
    vec3 color = mix(uBackColor, hue * 0.88, alpha * 0.86);
    gl_FragColor = vec4(color, 1.0);
  }
`;

const SPLAT_SHADER = `
  precision highp float;
  precision highp sampler2D;

  varying vec2 vUv;
  uniform sampler2D uTarget;
  uniform float aspectRatio;
  uniform vec3 color;
  uniform vec2 point;
  uniform float radius;

  void main () {
    vec2 p = vUv - point.xy;
    p.x *= aspectRatio;
    vec3 splat = exp(-dot(p, p) / radius) * color;
    vec3 base = texture2D(uTarget, vUv).xyz;
    gl_FragColor = vec4(base + splat, 1.0);
  }
`;

const ADVECTION_SHADER = `
  precision highp float;
  precision highp sampler2D;

  varying vec2 vUv;
  uniform sampler2D uVelocity;
  uniform sampler2D uSource;
  uniform vec2 texelSize;
  uniform vec2 dyeTexelSize;
  uniform float dt;
  uniform float dissipation;

  vec4 bilerp (sampler2D sam, vec2 uv, vec2 tsize) {
    vec2 st = uv / tsize - 0.5;
    vec2 iuv = floor(st);
    vec2 fuv = fract(st);

    vec4 a = texture2D(sam, (iuv + vec2(0.5, 0.5)) * tsize);
    vec4 b = texture2D(sam, (iuv + vec2(1.5, 0.5)) * tsize);
    vec4 c = texture2D(sam, (iuv + vec2(0.5, 1.5)) * tsize);
    vec4 d = texture2D(sam, (iuv + vec2(1.5, 1.5)) * tsize);

    return mix(mix(a, b, fuv.x), mix(c, d, fuv.x), fuv.y);
  }

  void main () {
    #ifdef MANUAL_FILTERING
      vec2 coord = vUv - dt * bilerp(uVelocity, vUv, texelSize).xy * texelSize;
      vec4 result = bilerp(uSource, coord, dyeTexelSize);
    #else
      vec2 coord = vUv - dt * texture2D(uVelocity, vUv).xy * texelSize;
      vec4 result = texture2D(uSource, coord);
    #endif
    float decay = 1.0 + dissipation * dt;
    gl_FragColor = result / decay;
  }
`;

const DIVERGENCE_SHADER = `
  precision mediump float;
  precision mediump sampler2D;

  varying highp vec2 vUv;
  varying highp vec2 vL;
  varying highp vec2 vR;
  varying highp vec2 vT;
  varying highp vec2 vB;
  uniform sampler2D uVelocity;

  void main () {
    float L = texture2D(uVelocity, vL).x;
    float R = texture2D(uVelocity, vR).x;
    float T = texture2D(uVelocity, vT).y;
    float B = texture2D(uVelocity, vB).y;

    vec2 C = texture2D(uVelocity, vUv).xy;
    if (vL.x < 0.0) { L = -C.x; }
    if (vR.x > 1.0) { R = -C.x; }
    if (vT.y > 1.0) { T = -C.y; }
    if (vB.y < 0.0) { B = -C.y; }

    float div = 0.5 * (R - L + T - B);
    gl_FragColor = vec4(div, 0.0, 0.0, 1.0);
  }
`;

const CURL_SHADER = `
  precision mediump float;
  precision mediump sampler2D;

  varying highp vec2 vUv;
  varying highp vec2 vL;
  varying highp vec2 vR;
  varying highp vec2 vT;
  varying highp vec2 vB;
  uniform sampler2D uVelocity;

  void main () {
    float L = texture2D(uVelocity, vL).y;
    float R = texture2D(uVelocity, vR).y;
    float T = texture2D(uVelocity, vT).x;
    float B = texture2D(uVelocity, vB).x;
    float vorticity = R - L - T + B;
    gl_FragColor = vec4(0.5 * vorticity, 0.0, 0.0, 1.0);
  }
`;

const VORTICITY_SHADER = `
  precision highp float;
  precision highp sampler2D;

  varying vec2 vUv;
  varying vec2 vL;
  varying vec2 vR;
  varying vec2 vT;
  varying vec2 vB;
  uniform sampler2D uVelocity;
  uniform sampler2D uCurl;
  uniform float curl;
  uniform float dt;

  void main () {
    float L = texture2D(uCurl, vL).x;
    float R = texture2D(uCurl, vR).x;
    float T = texture2D(uCurl, vT).x;
    float B = texture2D(uCurl, vB).x;
    float C = texture2D(uCurl, vUv).x;

    vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
    force /= length(force) + 0.0001;
    force *= curl * C;
    force.y *= -1.0;

    vec2 velocity = texture2D(uVelocity, vUv).xy;
    velocity += force * dt;
    velocity = min(max(velocity, -1000.0), 1000.0);
    gl_FragColor = vec4(velocity, 0.0, 1.0);
  }
`;

const PRESSURE_SHADER = `
  precision mediump float;
  precision mediump sampler2D;

  varying highp vec2 vUv;
  varying highp vec2 vL;
  varying highp vec2 vR;
  varying highp vec2 vT;
  varying highp vec2 vB;
  uniform sampler2D uPressure;
  uniform sampler2D uDivergence;

  void main () {
    float L = texture2D(uPressure, vL).x;
    float R = texture2D(uPressure, vR).x;
    float T = texture2D(uPressure, vT).x;
    float B = texture2D(uPressure, vB).x;
    float divergence = texture2D(uDivergence, vUv).x;
    float pressure = (L + R + B + T - divergence) * 0.25;
    gl_FragColor = vec4(pressure, 0.0, 0.0, 1.0);
  }
`;

const GRADIENT_SUBTRACT_SHADER = `
  precision mediump float;
  precision mediump sampler2D;

  varying highp vec2 vUv;
  varying highp vec2 vL;
  varying highp vec2 vR;
  varying highp vec2 vT;
  varying highp vec2 vB;
  uniform sampler2D uPressure;
  uniform sampler2D uVelocity;

  void main () {
    float L = texture2D(uPressure, vL).x;
    float R = texture2D(uPressure, vR).x;
    float T = texture2D(uPressure, vT).x;
    float B = texture2D(uPressure, vB).x;
    vec2 velocity = texture2D(uVelocity, vUv).xy;
    velocity.xy -= vec2(R - L, T - B);
    gl_FragColor = vec4(velocity, 0.0, 1.0);
  }
`;

export default function HeroFluidBackground({ containerRef }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef?.current || canvas?.parentElement;
    if (!canvas || !container) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cleanupSimulation = null;

    const start = () => {
      if (cleanupSimulation) return;
      if (reducedMotionQuery.matches) return;

      const context = getWebGLContext(canvas);
      if (!context) return;

      const { gl, ext } = context;
      const dyeResolution = ext.supportLinearFiltering
        ? CONFIG.DYE_RESOLUTION
        : Math.min(CONFIG.DYE_RESOLUTION, 512);

      // Fullscreen quad geometry
      const vertexBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]),
        gl.STATIC_DRAW
      );

      const indexBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.bufferData(
        gl.ELEMENT_ARRAY_BUFFER,
        new Uint16Array([0, 1, 2, 0, 2, 3]),
        gl.STATIC_DRAW
      );

      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(0);

      const blit = (target, clear = false) => {
        if (target == null) {
          gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        } else {
          gl.viewport(0, 0, target.width, target.height);
          gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
        }
        if (clear) {
          gl.clear(gl.COLOR_BUFFER_BIT);
        }
        gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
      };

      // Compile shaders & programs
      const baseVertexShader = compileShader(gl, gl.VERTEX_SHADER, BASE_VERTEX_SHADER);
      const clearShader = compileShader(gl, gl.FRAGMENT_SHADER, CLEAR_SHADER);
      const displayShader = compileShader(gl, gl.FRAGMENT_SHADER, DISPLAY_SHADER);
      const splatShader = compileShader(gl, gl.FRAGMENT_SHADER, SPLAT_SHADER);
      const advectionShader = compileShader(
        gl,
        gl.FRAGMENT_SHADER,
        ADVECTION_SHADER,
        ext.supportLinearFiltering ? null : ['MANUAL_FILTERING']
      );
      const divergenceShader = compileShader(gl, gl.FRAGMENT_SHADER, DIVERGENCE_SHADER);
      const curlShader = compileShader(gl, gl.FRAGMENT_SHADER, CURL_SHADER);
      const vorticityShader = compileShader(gl, gl.FRAGMENT_SHADER, VORTICITY_SHADER);
      const pressureShader = compileShader(gl, gl.FRAGMENT_SHADER, PRESSURE_SHADER);
      const gradientSubtractShader = compileShader(gl, gl.FRAGMENT_SHADER, GRADIENT_SUBTRACT_SHADER);

      const clearProgram = new Program(gl, baseVertexShader, clearShader);
      const displayProgram = new Program(gl, baseVertexShader, displayShader);
      const splatProgram = new Program(gl, baseVertexShader, splatShader);
      const advectionProgram = new Program(gl, baseVertexShader, advectionShader);
      const divergenceProgram = new Program(gl, baseVertexShader, divergenceShader);
      const curlProgram = new Program(gl, baseVertexShader, curlShader);
      const vorticityProgram = new Program(gl, baseVertexShader, vorticityShader);
      const pressureProgram = new Program(gl, baseVertexShader, pressureShader);
      const gradientSubtractProgram = new Program(gl, baseVertexShader, gradientSubtractShader);

      const createFBO = (w, h, internalFormat, format, type, param) => {
        gl.activeTexture(gl.TEXTURE0);
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, param);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, param);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, null);

        const fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        gl.viewport(0, 0, w, h);
        gl.clear(gl.COLOR_BUFFER_BIT);

        return {
          texture,
          fbo,
          width: w,
          height: h,
          texelSizeX: 1.0 / w,
          texelSizeY: 1.0 / h,
          attach(id) {
            gl.activeTexture(gl.TEXTURE0 + id);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            return id;
          },
          dispose() {
            gl.deleteFramebuffer(fbo);
            gl.deleteTexture(texture);
          },
        };
      };

      const createDoubleFBO = (w, h, internalFormat, format, type, param) => {
        let fbo1 = createFBO(w, h, internalFormat, format, type, param);
        let fbo2 = createFBO(w, h, internalFormat, format, type, param);
        return {
          width: w,
          height: h,
          texelSizeX: fbo1.texelSizeX,
          texelSizeY: fbo1.texelSizeY,
          get read() {
            return fbo1;
          },
          set read(value) {
            fbo1 = value;
          },
          get write() {
            return fbo2;
          },
          set write(value) {
            fbo2 = value;
          },
          swap() {
            const temp = fbo1;
            fbo1 = fbo2;
            fbo2 = temp;
          },
          dispose() {
            fbo1.dispose();
            fbo2.dispose();
          },
        };
      };

      const getResolution = (resolution) => {
        const width = Math.max(1, gl.drawingBufferWidth);
        const height = Math.max(1, gl.drawingBufferHeight);
        let aspectRatio = width / height;
        if (aspectRatio < 1) aspectRatio = 1.0 / aspectRatio;
        const min = Math.round(resolution);
        const max = Math.round(resolution * aspectRatio);
        if (width > height) {
          return { width: max, height: min };
        }
        return { width: min, height: max };
      };

      let dye = null;
      let velocity = null;
      let divergence = null;
      let curl = null;
      let pressure = null;

      const disposeFramebuffers = () => {
        dye?.dispose();
        velocity?.dispose();
        divergence?.dispose();
        curl?.dispose();
        pressure?.dispose();
        dye = null;
        velocity = null;
        divergence = null;
        curl = null;
        pressure = null;
      };

      const resizeCanvas = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.max(1, Math.floor(container.clientWidth * dpr));
        const height = Math.max(1, Math.floor(container.clientHeight * dpr));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
          return true;
        }
        return false;
      };

      const initFramebuffers = () => {
        const simRes = getResolution(CONFIG.SIM_RESOLUTION);
        const dyeRes = getResolution(dyeResolution);

        const texType = ext.halfFloatTexType;
        const rgba = ext.formatRGBA;
        const rg = ext.formatRG;
        const r = ext.formatR;
        const filtering = ext.supportLinearFiltering ? gl.LINEAR : gl.NEAREST;

        disposeFramebuffers();

        dye = createDoubleFBO(dyeRes.width, dyeRes.height, rgba.internalFormat, rgba.format, texType, filtering);
        velocity = createDoubleFBO(simRes.width, simRes.height, rg.internalFormat, rg.format, texType, filtering);
        divergence = createFBO(simRes.width, simRes.height, r.internalFormat, r.format, texType, gl.NEAREST);
        curl = createFBO(simRes.width, simRes.height, r.internalFormat, r.format, texType, gl.NEAREST);
        pressure = createDoubleFBO(simRes.width, simRes.height, r.internalFormat, r.format, texType, gl.NEAREST);
      };

      resizeCanvas();
      initFramebuffers();

      const correctRadius = (radius) => {
        const aspectRatio = canvas.width / canvas.height;
        if (aspectRatio > 1) return radius * aspectRatio;
        return radius;
      };

      const correctDeltaX = (delta) => {
        const aspectRatio = canvas.width / canvas.height;
        if (aspectRatio < 1) return delta * aspectRatio;
        return delta;
      };

      const correctDeltaY = (delta) => {
        const aspectRatio = canvas.width / canvas.height;
        if (aspectRatio > 1) return delta / aspectRatio;
        return delta;
      };

      const splat = (x, y, dx, dy, color, radiusScale = 1.0) => {
        splatProgram.bind();
        gl.uniform1i(splatProgram.uniforms.uTarget, velocity.read.attach(0));
        gl.uniform1f(splatProgram.uniforms.aspectRatio, canvas.width / canvas.height);
        gl.uniform2f(splatProgram.uniforms.point, x, y);
        gl.uniform3f(splatProgram.uniforms.color, dx, dy, 0.0);
        gl.uniform1f(
          splatProgram.uniforms.radius,
          correctRadius((CONFIG.SPLAT_RADIUS / 100.0) * radiusScale)
        );
        blit(velocity.write);
        velocity.swap();

        gl.uniform1i(splatProgram.uniforms.uTarget, dye.read.attach(0));
        gl.uniform3f(splatProgram.uniforms.color, color.r, color.g, color.b);
        blit(dye.write);
        dye.swap();
      };

      const injectGentleIntroSplashes = () => {
        // Gentle opposing cold (ice blue / deep blue / teal) and fire (red / orange / amber)
        // plumes curling inward so the multi-color effect is visible before the cursor moves.
        const splashes = [
          { x: 0.2, y: 0.58, dx: 270, dy: 130, phase: 0.0, intensity: 0.9, radiusScale: 1.45 },   // Ice blue
          { x: 0.8, y: 0.44, dx: -260, dy: 120, phase: 3.0, intensity: 0.9, radiusScale: 1.45 },  // Fire red
          { x: 0.34, y: 0.28, dx: 185, dy: 215, phase: 1.0, intensity: 0.78, radiusScale: 1.3 },  // Deep cold blue
          { x: 0.66, y: 0.72, dx: -195, dy: -165, phase: 4.0, intensity: 0.8, radiusScale: 1.32 }, // Fire orange
          { x: 0.48, y: 0.52, dx: 110, dy: -110, phase: 2.0, intensity: 0.62, radiusScale: 1.3 }, // Cold teal
          { x: 0.56, y: 0.38, dx: -105, dy: 125, phase: 5.0, intensity: 0.6, radiusScale: 1.25 }, // Ember amber
        ];
        for (const s of splashes) {
          splat(s.x, s.y, s.dx, s.dy, getPaletteColor(s.intensity, s.phase), s.radiusScale);
        }
      };

      // Track pointer state on the hero section (canvas itself is pointer-events: none)
      const pointer = {
        texcoordX: 0,
        texcoordY: 0,
        prevTexcoordX: 0,
        prevTexcoordY: 0,
        deltaX: 0,
        deltaY: 0,
        moved: false,
        initialized: false,
        color: getPaletteColor(0.36, 0),
        colorPhase: 0,
      };

      const updatePointerMove = (clientX, clientY) => {
        const rect = container.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const posX = (clientX - rect.left) / rect.width;
        const posY = 1.0 - (clientY - rect.top) / rect.height;

        if (!pointer.initialized) {
          pointer.texcoordX = posX;
          pointer.texcoordY = posY;
          pointer.prevTexcoordX = posX;
          pointer.prevTexcoordY = posY;
          pointer.deltaX = 0;
          pointer.deltaY = 0;
          pointer.initialized = true;
          return;
        }

        pointer.prevTexcoordX = pointer.texcoordX;
        pointer.prevTexcoordY = pointer.texcoordY;
        pointer.texcoordX = posX;
        pointer.texcoordY = posY;
        pointer.deltaX = correctDeltaX(pointer.texcoordX - pointer.prevTexcoordX);
        pointer.deltaY = correctDeltaY(pointer.texcoordY - pointer.prevTexcoordY);
        pointer.moved = Math.abs(pointer.deltaX) > 0 || Math.abs(pointer.deltaY) > 0;
      };

      const handlePointerMove = (e) => {
        updatePointerMove(e.clientX, e.clientY);
      };

      const handlePointerLeave = () => {
        pointer.initialized = false;
        pointer.moved = false;
        pointer.deltaX = 0;
        pointer.deltaY = 0;
      };

      const handlePointerDown = (e) => {
        const rect = container.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const posX = (e.clientX - rect.left) / rect.width;
        const posY = 1.0 - (e.clientY - rect.top) / rect.height;
        const angle = Math.random() * Math.PI * 2;
        const speed = 180 + Math.random() * 140;
        splat(
          posX,
          posY,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          getPaletteColor(0.65, pointer.colorPhase + 2.5),
          1.15
        );
      };

      const handleTouchMove = (e) => {
        const touch = e.touches[0];
        if (touch) updatePointerMove(touch.clientX, touch.clientY);
      };

      const handleTouchEnd = () => {
        pointer.initialized = false;
        pointer.moved = false;
      };

      const step = (dt) => {
        gl.disable(gl.BLEND);

        // 1. Curl
        curlProgram.bind();
        gl.uniform2f(curlProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
        gl.uniform1i(curlProgram.uniforms.uVelocity, velocity.read.attach(0));
        blit(curl);

        // 2. Vorticity confinement
        vorticityProgram.bind();
        gl.uniform2f(vorticityProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
        gl.uniform1i(vorticityProgram.uniforms.uVelocity, velocity.read.attach(0));
        gl.uniform1i(vorticityProgram.uniforms.uCurl, curl.attach(1));
        gl.uniform1f(vorticityProgram.uniforms.curl, CONFIG.CURL);
        gl.uniform1f(vorticityProgram.uniforms.dt, dt);
        blit(velocity.write);
        velocity.swap();

        // 3. Divergence
        divergenceProgram.bind();
        gl.uniform2f(divergenceProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
        gl.uniform1i(divergenceProgram.uniforms.uVelocity, velocity.read.attach(0));
        blit(divergence);

        // 4. Clear / damp previous pressure
        clearProgram.bind();
        gl.uniform1i(clearProgram.uniforms.uTexture, pressure.read.attach(0));
        gl.uniform1f(clearProgram.uniforms.value, CONFIG.PRESSURE);
        blit(pressure.write);
        pressure.swap();

        // 5. Pressure Jacobi iterations
        pressureProgram.bind();
        gl.uniform2f(pressureProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
        gl.uniform1i(pressureProgram.uniforms.uDivergence, divergence.attach(0));
        for (let i = 0; i < CONFIG.PRESSURE_ITERATIONS; i++) {
          gl.uniform1i(pressureProgram.uniforms.uPressure, pressure.read.attach(1));
          blit(pressure.write);
          pressure.swap();
        }

        // 6. Gradient subtract
        gradientSubtractProgram.bind();
        gl.uniform2f(
          gradientSubtractProgram.uniforms.texelSize,
          velocity.texelSizeX,
          velocity.texelSizeY
        );
        gl.uniform1i(gradientSubtractProgram.uniforms.uPressure, pressure.read.attach(0));
        gl.uniform1i(gradientSubtractProgram.uniforms.uVelocity, velocity.read.attach(1));
        blit(velocity.write);
        velocity.swap();

        // 7. Advect velocity
        advectionProgram.bind();
        gl.uniform2f(advectionProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
        if (!ext.supportLinearFiltering) {
          gl.uniform2f(
            advectionProgram.uniforms.dyeTexelSize,
            velocity.texelSizeX,
            velocity.texelSizeY
          );
        }
        const velocityId = velocity.read.attach(0);
        gl.uniform1i(advectionProgram.uniforms.uVelocity, velocityId);
        gl.uniform1i(advectionProgram.uniforms.uSource, velocityId);
        gl.uniform1f(advectionProgram.uniforms.dt, dt);
        gl.uniform1f(advectionProgram.uniforms.dissipation, CONFIG.VELOCITY_DISSIPATION);
        blit(velocity.write);
        velocity.swap();

        // 8. Advect dye
        if (!ext.supportLinearFiltering) {
          gl.uniform2f(advectionProgram.uniforms.dyeTexelSize, dye.texelSizeX, dye.texelSizeY);
        }
        gl.uniform1i(advectionProgram.uniforms.uVelocity, velocity.read.attach(0));
        gl.uniform1i(advectionProgram.uniforms.uSource, dye.read.attach(1));
        gl.uniform1f(advectionProgram.uniforms.dissipation, CONFIG.DENSITY_DISSIPATION);
        blit(dye.write);
        dye.swap();
      };

      const render = () => {
        displayProgram.bind();
        gl.uniform1i(displayProgram.uniforms.uTexture, dye.read.attach(0));
        gl.uniform3f(
          displayProgram.uniforms.uBackColor,
          CONFIG.BACK_COLOR.r / 255,
          CONFIG.BACK_COLOR.g / 255,
          CONFIG.BACK_COLOR.b / 255
        );
        blit(null);
      };

      let rafId = null;
      let isInView = true;
      let isContextLost = false;
      let lastUpdateTime = performance.now();
      let elapsedIntro = 0;
      let delayedSplashFired = false;

      injectGentleIntroSplashes();

      const update = (now) => {
        rafId = null;
        if (!isInView || document.hidden || isContextLost) return;

        const dt = Math.min((now - lastUpdateTime) / 1000, 0.016666);
        lastUpdateTime = now;

        // One soft follow-up collision of fire and cold plumes shortly after load
        elapsedIntro += dt;
        if (!delayedSplashFired && elapsedIntro > 0.65) {
          delayedSplashFired = true;
          splat(0.18, 0.34, 225, 145, getPaletteColor(0.66, 0.2), 1.35);  // Ice blue
          splat(0.82, 0.66, -215, -135, getPaletteColor(0.64, 3.4), 1.32); // Fire red/orange
        }

        // Smoothly cycle through cold blues/teal and fire red/orange/amber over time
        pointer.colorPhase = (pointer.colorPhase + dt * 0.9) % DYE_PALETTE.length;
        pointer.color = getPaletteColor(0.38, pointer.colorPhase);

        if (resizeCanvas()) {
          initFramebuffers();
        }

        if (pointer.moved) {
          pointer.moved = false;
          const dx = pointer.deltaX * CONFIG.SPLAT_FORCE;
          const dy = pointer.deltaY * CONFIG.SPLAT_FORCE;
          splat(pointer.texcoordX, pointer.texcoordY, dx, dy, pointer.color);
        }

        step(dt);
        render();

        rafId = requestAnimationFrame(update);
      };

      const ensureRunning = () => {
        if (rafId == null && isInView && !document.hidden && !isContextLost) {
          lastUpdateTime = performance.now();
          rafId = requestAnimationFrame(update);
        }
      };

      const stopLoop = () => {
        if (rafId != null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      };

      const intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isInView = Boolean(entry?.isIntersecting);
          if (isInView) {
            ensureRunning();
          } else {
            stopLoop();
          }
        },
        { threshold: 0.01 }
      );
      intersectionObserver.observe(container);

      const resizeObserver = new ResizeObserver(() => {
        if (resizeCanvas()) {
          initFramebuffers();
          if (isInView && !document.hidden && !isContextLost) {
            render();
          }
        }
      });
      resizeObserver.observe(container);

      const handleVisibilityChange = () => {
        if (document.hidden) {
          stopLoop();
        } else {
          ensureRunning();
        }
      };

      const handleContextLost = (e) => {
        e.preventDefault();
        isContextLost = true;
        stopLoop();
      };

      const handleContextRestored = () => {
        cleanupSimulation?.();
        start();
      };

      container.addEventListener('pointermove', handlePointerMove, { passive: true });
      container.addEventListener('pointerleave', handlePointerLeave, { passive: true });
      container.addEventListener('pointerdown', handlePointerDown, { passive: true });
      container.addEventListener('touchmove', handleTouchMove, { passive: true });
      container.addEventListener('touchend', handleTouchEnd, { passive: true });
      document.addEventListener('visibilitychange', handleVisibilityChange);
      canvas.addEventListener('webglcontextlost', handleContextLost);
      canvas.addEventListener('webglcontextrestored', handleContextRestored);

      ensureRunning();

      cleanupSimulation = () => {
        stopLoop();
        intersectionObserver.disconnect();
        resizeObserver.disconnect();
        container.removeEventListener('pointermove', handlePointerMove);
        container.removeEventListener('pointerleave', handlePointerLeave);
        container.removeEventListener('pointerdown', handlePointerDown);
        container.removeEventListener('touchmove', handleTouchMove);
        container.removeEventListener('touchend', handleTouchEnd);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        canvas.removeEventListener('webglcontextrestored', handleContextRestored);

        disposeFramebuffers();
        clearProgram.dispose();
        displayProgram.dispose();
        splatProgram.dispose();
        advectionProgram.dispose();
        divergenceProgram.dispose();
        curlProgram.dispose();
        vorticityProgram.dispose();
        pressureProgram.dispose();
        gradientSubtractProgram.dispose();
        gl.deleteShader(baseVertexShader);
        gl.deleteShader(clearShader);
        gl.deleteShader(displayShader);
        gl.deleteShader(splatShader);
        gl.deleteShader(advectionShader);
        gl.deleteShader(divergenceShader);
        gl.deleteShader(curlShader);
        gl.deleteShader(vorticityShader);
        gl.deleteShader(pressureShader);
        gl.deleteShader(gradientSubtractShader);
        gl.deleteBuffer(vertexBuffer);
        gl.deleteBuffer(indexBuffer);
        cleanupSimulation = null;
      };
    };

    const handleMotionPreference = (e) => {
      if (e.matches) {
        cleanupSimulation?.();
      } else {
        start();
      }
    };

    start();

    if (reducedMotionQuery.addEventListener) {
      reducedMotionQuery.addEventListener('change', handleMotionPreference);
    } else {
      reducedMotionQuery.addListener(handleMotionPreference);
    }

    return () => {
      if (reducedMotionQuery.removeEventListener) {
        reducedMotionQuery.removeEventListener('change', handleMotionPreference);
      } else {
        reducedMotionQuery.removeListener(handleMotionPreference);
      }
      cleanupSimulation?.();
    };
  }, [containerRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: 0 }}
    />
  );
}
