/**
 * Live2D Cubism 模型管理器 — 加载/渲染/参数控制
 * Track A — Phase 5
 */
import eventBus from './eventBus.js';

// ─── Shaders ────────────────────────────────────────────────
const VERTEX_SHADER = `#version 300 es
precision highp float;
in vec2 a_position;
in vec2 a_uv;
uniform mat4 u_projection;
uniform mat4 u_modelMatrix;
out vec2 v_uv;
void main() {
  gl_Position = u_projection * u_modelMatrix * vec4(a_position, 0.0, 1.0);
  v_uv = a_uv;
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_texture;
uniform vec4 u_channelFlag;
uniform vec4 u_baseColor;
uniform vec4 u_multiplyColor;
uniform vec4 u_screenColor;
out vec4 fragColor;
void main() {
  vec4 tex = texture(u_texture, v_uv);
  // Multiply
  vec4 c = vec4(tex.rgb * u_multiplyColor.rgb, tex.a * u_multiplyColor.a);
  // Screen
  c = vec4(c.rgb + u_screenColor.rgb * (1.0 - c.rgb), c.a);
  // Base
  c = vec4(c.rgb * u_baseColor.rgb, c.a * u_baseColor.a);
  // Channel flag (for mask textures)
  c.rgb = mix(c.rgb, c.aaa, u_channelFlag.rgb);
  if (c.a < 0.01) discard;
  fragColor = c;
}`;

const FRAGMENT_SHADER_PREMULT = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_texture;
uniform vec4 u_channelFlag;
uniform vec4 u_baseColor;
uniform vec4 u_multiplyColor;
uniform vec4 u_screenColor;
out vec4 fragColor;
void main() {
  vec4 tex = texture(u_texture, v_uv);
  vec4 c = vec4(tex.rgb * u_multiplyColor.rgb, tex.a * u_multiplyColor.a);
  c = vec4(c.rgb + u_screenColor.rgb * (1.0 - c.rgb), c.a);
  c = vec4(c.rgb * u_baseColor.rgb, c.a * u_baseColor.a);
  c.rgb = mix(c.rgb, c.aaa, u_channelFlag.rgb);
  // Premultiplied alpha
  c.rgb *= c.a;
  if (c.a < 0.01) discard;
  fragColor = c;
}`;

// ─── Constants ──────────────────────────────────────────────
const DRAWABLE_NORMAL = 0;
const DRAWABLE_BLEND = 1;
const DRAWABLE_MASK = 2;

// ─── WebGL helpers ──────────────────────────────────────────
function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('[l2d] shader error:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl, vertSrc, fragSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error('[l2d] link error:', gl.getProgramInfoLog(prog));
    return null;
  }
  return prog;
}

// ─── State ──────────────────────────────────────────────────
let _gl = null;
let _canvas = null;
let _programNormal = null;
let _programPremult = null;
let _model = null;
let _texture = null;
let _animId = null;
let _destroyed = false;
let _paramMap = {};       // id → index
let _partMap = {};        // id → index
let _paramValues = null;  // Float32Array view
let _partOpacities = null;
let _modelMatrix = null;
let _projection = null;

// Model paths
const MODEL_BASE = '/static/pet/model/';
let _modelHomeDir = '';

// ─── Texture ────────────────────────────────────────────────
function loadTexture(gl, url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindTexture(gl.TEXTURE_2D, null);
      resolve(tex);
    };
    img.onerror = () => reject(new Error(`Failed to load texture: ${url}`));
    img.src = url;
  });
}

// ─── Matrix helpers ─────────────────────────────────────────
function identity() {
  return new Float32Array([
    1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1
  ]);
}

function ortho(l, r, b, t, n, f) {
  const m = new Float32Array(16);
  m[0] = 2/(r-l); m[1]=0; m[2]=0; m[3]=0;
  m[4]=0; m[5]=2/(t-b); m[6]=0; m[7]=0;
  m[8]=0; m[9]=0; m[10]=-2/(f-n); m[11]=0;
  m[12]=-(r+l)/(r-l); m[13]=-(t+b)/(t-b); m[14]=-(f+n)/(f-n); m[15]=1;
  return m;
}

function scaleMat(m, sx, sy) {
  m[0] *= sx; m[5] *= sy;
}

function translateMat(m, tx, ty) {
  m[12] += m[0] * tx + m[4] * ty;
  m[13] += m[1] * tx + m[5] * ty;
}

// ─── Rendering ──────────────────────────────────────────────
function renderFrame() {
  if (_destroyed || !_model || !_gl) return;

  const gl = _gl;
  const w = _canvas.width;
  const h = _canvas.height;

  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

  gl.enable(gl.BLEND);

  const drawCount = _model.getDrawableCount();
  const renderOrders = _model.getDrawableRenderOrders();
  const constFlags = _model.getDrawableConstantFlags ? _model.getDrawableConstantFlags() : new Uint8Array(drawCount);
  const drawableMasks = _model.getDrawableMasks();
  const drawableOpacities = _model.getDrawableOpacities();

  // Build sorted draw list by render order
  const drawList = [];
  for (let i = 0; i < drawCount; i++) {
    drawList.push({ index: i, order: renderOrders[i] });
  }
  drawList.sort((a, b) => a.order - b.order);

  // Setup vertex buffers for each drawable (cached)
  const vertCache = new Map();

  for (const { index } of drawList) {
    const opacity = drawableOpacities[index];
    if (opacity <= 0.001) continue;

    const flag = constFlags[index];
    const isDoubleSided = (flag & 1) !== 0;
    const isInvertedMask = (flag & 4) !== 0;
    const isBlendAdd = (flag & 8) !== 0;
    const isBlendMult = (flag & 16) !== 0;
    const blendMode = (flag & 2) !== 0 ? DRAWABLE_BLEND :
                      isInvertedMask ? DRAWABLE_MASK : DRAWABLE_NORMAL;

    // Mask handling (simplified)
    const maskCount = drawableMasks ? drawableMasks[index] : 0;
    // Skip complex masks for now — the model's drawables are ordered correctly
    // for direct rendering in most Cubism 3 models

    // Select program
    const isPremult = blendMode === DRAWABLE_BLEND || blendMode === DRAWABLE_MASK;
    const prog = isPremult ? _programPremult : _programNormal;
    gl.useProgram(prog);

    // Uniforms
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'u_projection'), false, _projection);
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'u_modelMatrix'), false, _modelMatrix);
    gl.uniform4fv(gl.getUniformLocation(prog, 'u_baseColor'), new Float32Array([1,1,1,opacity]));
    gl.uniform4fv(gl.getUniformLocation(prog, 'u_multiplyColor'), new Float32Array([1,1,1,1]));
    gl.uniform4fv(gl.getUniformLocation(prog, 'u_screenColor'), new Float32Array([0,0,0,0]));
    gl.uniform4fv(gl.getUniformLocation(prog, 'u_channelFlag'), new Float32Array([0,0,0,1]));

    // Blend
    if (!isDoubleSided) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
    if (isPremult) {
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    } else {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    // Texture
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, _texture);
    gl.uniform1i(gl.getUniformLocation(prog, 'u_texture'), 0);

    // Get or create buffer
    let buf = vertCache.get(index);
    if (!buf) {
      const positions = _model.getDrawableVertexPositions(index);
      const uvs = _model.getDrawableVertexUvs(index);
      const indices = _model.getDrawableIndices(index);

      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);
      const posLoc = gl.getAttribLocation(prog, 'a_position');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      const uvBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);
      const uvLoc = gl.getAttribLocation(prog, 'a_uv');
      gl.enableVertexAttribArray(uvLoc);
      gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 0, 0);

      const idxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

      buf = { vao, indexCount: indices.length };
      vertCache.set(index, buf);
    }

    gl.bindVertexArray(buf.vao);
    gl.drawElements(gl.TRIANGLES, buf.indexCount, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
  }

  // Cleanup cached buffers each frame (they change when model updates)
  for (const [idx, buf] of vertCache) {
    const vao = buf.vao;
    gl.deleteVertexArray(vao);
  }
}

function loop() {
  if (_destroyed || !_model) return;
  _model.update();
  renderFrame();
  _animId = requestAnimationFrame(loop);
}

// ─── Public API ─────────────────────────────────────────────

/** 初始化模型 */
export async function init(canvas) {
  _canvas = canvas;
  _destroyed = false;

  // WebGL 2 context
  _gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
  });
  if (!_gl) {
    console.error('[l2d] WebGL 2 not available');
    return false;
  }

  const gl = _gl;

  // Compile shaders
  _programNormal = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
  _programPremult = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER_PREMULT);
  if (!_programNormal || !_programPremult) return false;

  // Load model
  try {
    const modelJsonRes = await fetch(MODEL_BASE + 'cat.model3.json');
    const modelJson = await modelJsonRes.json();
    _modelHomeDir = MODEL_BASE;

    const mocPath = _modelHomeDir + modelJson.FileReferences.Moc;
    const mocRes = await fetch(mocPath);
    const mocBuf = await mocRes.arrayBuffer();

    if (typeof Live2DCubismCore === 'undefined') {
      console.error('[l2d] Live2DCubismCore not loaded. Ensure live2dcubismcore.js is loaded before l2dManager.js');
      return false;
    }

    const moc = Live2DCubismCore.Moc.fromMoc(mocBuf);
    if (!moc) { console.error('[l2d] failed to create Moc'); return false; }

    _model = Live2DCubismCore.Model.fromMoc(moc);
    if (!_model) { console.error('[l2d] failed to create Model'); return false; }

    // Build param name → index map
    _paramMap = {};
    _paramValues = _model.getParameterValues();
    const paramCount = _model.getParameterCount();
    const paramIds = _model.getParameterIds();
    for (let i = 0; i < paramCount; i++) {
      _paramMap[paramIds[i]] = i;
    }

    // Build part name → index map
    _partMap = {};
    const partCount = _model.getPartCount();
    const partIds = _model.getPartIds();
    _partOpacities = _model.getPartOpacities();
    for (let i = 0; i < partCount; i++) {
      _partMap[partIds[i]] = i;
    }

    // Load texture
    const texPath = _modelHomeDir + modelJson.FileReferences.Textures[0];
    _texture = await loadTexture(gl, texPath);

    // Setup matrices
    _modelMatrix = identity();
    // Scale to fit canvas, center the model
    const cmw = canvas.clientWidth || 280;
    const cmh = canvas.clientHeight || 400;
    canvas.width = cmw;
    canvas.height = cmh;
    // Orthographic projection: left/right mapped to pixel coords
    _projection = ortho(0, cmw, cmh, 0, -100, 100);
    // Scale model: typical Cubism model is ~2 units wide at pixel scale 1
    const scl = cmw / 2.8;
    scaleMat(_modelMatrix, scl, scl);
    // Center
    translateMat(_modelMatrix, cmw / 2, cmh * 0.7);

    // Set default params
    setParam('ParamAngleX', 0);
    setParam('ParamAngleY', 0);
    setParam('ParamAngleZ', 0);
    setParam('ParamBodyAngleX', 0);
    setParam('ParamBodyAngleY', 0);
    setParam('ParamBodyAngleZ', 0);
    setParam('ParamEyeLOpen', 1);
    setParam('ParamEyeROpen', 1);

    // Start render loop
    loop();
    eventBus.emit('l2d:ready', {});
    return true;
  } catch (e) {
    console.error('[l2d] init error:', e);
    return false;
  }
}

export function destroy() {
  _destroyed = true;
  if (_animId) { cancelAnimationFrame(_animId); _animId = null; }
  if (_model) { _model.release(); _model = null; }
  if (_texture && _gl) { _gl.deleteTexture(_texture); _texture = null; }
  if (_programNormal && _gl) { _gl.deleteProgram(_programNormal); _programNormal = null; }
  if (_programPremult && _gl) { _gl.deleteProgram(_programPremult); _programPremult = null; }
  _gl = null;
  _canvas = null;
  _paramMap = {};
  _partMap = {};
  eventBus.emit('l2d:destroyed', {});
}

/** 获取参数当前值 */
export function getParam(id) {
  const idx = _paramMap[id];
  if (idx === undefined) return 0;
  return _paramValues ? _paramValues[idx] : 0;
}

/** 设置参数值 */
export function setParam(id, value) {
  const idx = _paramMap[id];
  if (idx !== undefined && _paramValues) {
    _paramValues[idx] = value;
  }
}

/** 获取 Part 不透明度 */
export function getPartOpacity(id) {
  const idx = _partMap[id];
  if (idx === undefined) return 0;
  return _partOpacities ? _partOpacities[idx] : 0;
}

/** 设置 Part 不透明度 */
export function setPartOpacity(id, opacity) {
  const idx = _partMap[id];
  if (idx !== undefined && _partOpacities) {
    _partOpacities[idx] = Math.max(0, Math.min(1, opacity));
  }
}

/** 获取模型缩放值 */
export function setScale(s) {
  if (_modelMatrix) {
    const cmw = _canvas.clientWidth || _canvas.width || 280;
    _modelMatrix[0] = s;
    _modelMatrix[5] = s;
  }
}

/** 平移模型 */
export function setTranslate(tx, ty) {
  if (_modelMatrix) {
    const cmw = _canvas.clientWidth || _canvas.width || 280;
    const cmh = _canvas.clientHeight || _canvas.height || 400;
    _modelMatrix[12] = cmw / 2 + tx;
    _modelMatrix[13] = cmh * 0.7 + ty;
  }
}

/** 获取所有参数 ID 列表 */
export function getParamIds() {
  return Object.keys(_paramMap);
}

/** 获取所有 Part ID 列表 */
export function getPartIds() {
  return Object.keys(_partMap);
}
