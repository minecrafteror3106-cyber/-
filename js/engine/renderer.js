// Custom WebGL 3D Tactical Shooter Renderer
// Includes Sky Dome, Directional + Hemisphere Lighting, Metallic Skin Speculars, Fog,
// Transparent FX/Billboards, and Depth-Separated First-Person Weapon Viewmodel Pass

import { Mat4, Vec3, anglesToDir, DEG2RAD } from './math3d.js';
import { TextureLibrary } from './textures.js';
import { buildQuadData, buildBoxData, buildCylinderData, buildSphereData } from './geometry.js';

const SKY_VS = `
attribute vec2 aPos;
varying vec2 vNDC;
void main() {
  vNDC = aPos;
  gl_Position = vec4(aPos, 0.9999, 1.0);
}
`;

const SKY_FS = `
precision mediump float;
varying vec2 vNDC;
uniform mat4 uInvProjViewRot;
uniform vec3 uSunDir;

void main() {
  vec4 worldDir4 = uInvProjViewRot * vec4(vNDC, 1.0, 1.0);
  vec3 dir = normalize(worldDir4.xyz / max(worldDir4.w, 0.0001));

  float y = clamp(dir.y, -0.2, 1.0);
  vec3 zenith = vec3(0.20, 0.48, 0.84);
  vec3 midSky = vec3(0.52, 0.74, 0.94);
  vec3 horizon = vec3(0.95, 0.84, 0.66);
  vec3 ground = vec3(0.72, 0.58, 0.42);

  vec3 col;
  if (y >= 0.0) {
    float t1 = pow(1.0 - y, 2.4);
    col = mix(zenith, midSky, clamp(1.0 - y * 1.2, 0.0, 1.0));
    col = mix(col, horizon, t1);
  } else {
    col = mix(horizon, ground, clamp(-y * 5.0, 0.0, 1.0));
  }

  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  col += vec3(1.0, 0.88, 0.62) * pow(sunDot, 16.0) * 0.38;
  col += vec3(1.0, 0.97, 0.86) * smoothstep(0.9965, 0.9992, sunDot) * 1.3;

  gl_FragColor = vec4(col, 1.0);
}
`;

const LIT_VS = `
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec2 aUV;
attribute vec3 aColor;

uniform mat4 uMVP;
uniform mat4 uModel;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUV;
varying vec3 vColor;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNormal);
  vUV = aUV;
  vColor = aColor;
  gl_Position = uMVP * vec4(aPos, 1.0);
}
`;

const LIT_FS = `
precision mediump float;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUV;
varying vec3 vColor;

uniform sampler2D uTex;
uniform vec3 uTint;
uniform float uAlpha;
uniform float uMetallic;
uniform float uEmissive;
uniform float uUnlit;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uFogColor;
uniform float uFogDensity;

void main() {
  vec4 texel = texture2D(uTex, vUV);
  float alpha = texel.a * uAlpha;
  if (alpha < 0.02) discard;

  vec3 base = texel.rgb * vColor * uTint;

  if (uUnlit > 0.5) {
    gl_FragColor = vec4(base * (1.0 + uEmissive), alpha);
    return;
  }

  vec3 N = normalize(vNormal);
  vec3 L = normalize(uSunDir);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 H = normalize(L + V);

  float ndotl = max(dot(N, L), 0.0);

  // Warm desert sun + sky hemisphere + warm sand bounce
  vec3 skyAmb = mix(vec3(0.46, 0.39, 0.31), vec3(0.56, 0.65, 0.78), N.y * 0.5 + 0.5);
  vec3 sunCol = vec3(1.06, 0.96, 0.82);

  float shininess = mix(18.0, 92.0, uMetallic);
  float spec = pow(max(dot(N, H), 0.0), shininess) * mix(0.08, 0.85, uMetallic);

  vec3 lit = base * (skyAmb * 0.72 + sunCol * ndotl * 0.78)
           + sunCol * spec
           + base * uEmissive;

  // Atmospheric desert haze
  float dist = length(uCamPos - vWorldPos);
  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  lit = mix(lit, uFogColor, clamp(fogFactor, 0.0, 0.78));

  gl_FragColor = vec4(lit, alpha);
}
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error('Shader compile error: ' + log);
  }
  return s;
}

function linkProgram(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error('Program link error: ' + gl.getProgramInfoLog(p));
  }
  return p;
}

function invertMat4(out, m) {
  const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
  const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
  const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
  const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];

  const b00 = a00 * a11 - a01 * a10;
  const b01 = a00 * a12 - a02 * a10;
  const b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11;
  const b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30;
  const b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31;
  const b10 = a21 * a33 - a23 * a31;
  const b11 = a22 * a33 - a23 * a32;

  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!det) return Mat4.identity(out);
  det = 1.0 / det;

  out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
  out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
  out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
  out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
  out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
  out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
  out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
  out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
  out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return out;
}

export class Renderer3D {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      depth: true,
      powerPreference: 'high-performance'
    });
    if (!gl) {
      throw new Error('WebGL не поддерживается на этом устройстве');
    }
    this.gl = gl;

    // Support 32-bit indices when available
    this.uintExt = gl.getExtension('OES_element_index_uint');

    this.texLib = new TextureLibrary(gl);
    this.sunDir = Vec3.normalize({ x: 0.48, y: 0.78, z: 0.39 });
    this.fogColor = [0.92, 0.82, 0.66];
    this.fogDensity = 0.0082;
    this.renderScale = 1.0;

    this.projMatrix = Mat4.create();
    this.viewMatrix = Mat4.create();
    this.vpMatrix = Mat4.create();
    this.mvpMatrix = Mat4.create();
    this.identityMatrix = Mat4.create();

    this.initPrograms();
    this.initSharedPrimitives();
    this.resize();
  }

  initPrograms() {
    const gl = this.gl;

    // Sky program
    this.skyProg = linkProgram(gl, SKY_VS, SKY_FS);
    this.skyLocs = {
      aPos: gl.getAttribLocation(this.skyProg, 'aPos'),
      uInvProjViewRot: gl.getUniformLocation(this.skyProg, 'uInvProjViewRot'),
      uSunDir: gl.getUniformLocation(this.skyProg, 'uSunDir')
    };
    this.skyQuadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyQuadBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    // Main Lit program
    this.litProg = linkProgram(gl, LIT_VS, LIT_FS);
    this.litLocs = {
      aPos: gl.getAttribLocation(this.litProg, 'aPos'),
      aNormal: gl.getAttribLocation(this.litProg, 'aNormal'),
      aUV: gl.getAttribLocation(this.litProg, 'aUV'),
      aColor: gl.getAttribLocation(this.litProg, 'aColor'),
      uMVP: gl.getUniformLocation(this.litProg, 'uMVP'),
      uModel: gl.getUniformLocation(this.litProg, 'uModel'),
      uTex: gl.getUniformLocation(this.litProg, 'uTex'),
      uTint: gl.getUniformLocation(this.litProg, 'uTint'),
      uAlpha: gl.getUniformLocation(this.litProg, 'uAlpha'),
      uMetallic: gl.getUniformLocation(this.litProg, 'uMetallic'),
      uEmissive: gl.getUniformLocation(this.litProg, 'uEmissive'),
      uUnlit: gl.getUniformLocation(this.litProg, 'uUnlit'),
      uCamPos: gl.getUniformLocation(this.litProg, 'uCamPos'),
      uSunDir: gl.getUniformLocation(this.litProg, 'uSunDir'),
      uFogColor: gl.getUniformLocation(this.litProg, 'uFogColor'),
      uFogDensity: gl.getUniformLocation(this.litProg, 'uFogDensity')
    };
  }

  initSharedPrimitives() {
    this.unitBox = this.uploadGeometry(buildBoxData(1, 1, 1));
    this.unitSphere = this.uploadGeometry(buildSphereData(0.5, 10, 12));
    this.unitCylinder = this.uploadGeometry(buildCylinderData(0.5, 0.5, 1, 12));
    this.unitQuadXY = this.uploadGeometry(buildQuadData(1, 1, 'xy'));
    this.unitQuadXZ = this.uploadGeometry(buildQuadData(1, 1, 'xz'));
  }

  uploadGeometry(geo) {
    const gl = this.gl;
    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.positions), gl.STATIC_DRAW);

    const normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.normals), gl.STATIC_DRAW);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.uvs), gl.STATIC_DRAW);

    const colBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.colors), gl.STATIC_DRAW);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    const useUint32 = this.uintExt && geo.positions.length / 3 > 65535;
    const indexArray = useUint32 ? new Uint32Array(geo.indices) : new Uint16Array(geo.indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indexArray, gl.STATIC_DRAW);

    return {
      posBuf,
      normBuf,
      uvBuf,
      colBuf,
      idxBuf,
      indexCount: geo.indices.length,
      indexType: useUint32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT
    };
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * this.renderScale;
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  renderSky(projMatrix, viewMatrix) {
    const gl = this.gl;
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);

    gl.useProgram(this.skyProg);

    // Strip translation from viewMatrix
    const viewRot = Mat4.create();
    viewRot.set(viewMatrix);
    viewRot[12] = 0;
    viewRot[13] = 0;
    viewRot[14] = 0;

    const pvRot = Mat4.create();
    Mat4.multiply(pvRot, projMatrix, viewRot);
    const invPV = Mat4.create();
    invertMat4(invPV, pvRot);

    gl.uniformMatrix4fv(this.skyLocs.uInvProjViewRot, false, invPV);
    gl.uniform3f(this.skyLocs.uSunDir, this.sunDir.x, this.sunDir.y, this.sunDir.z);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyQuadBuf);
    gl.enableVertexAttribArray(this.skyLocs.aPos);
    gl.vertexAttribPointer(this.skyLocs.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.disableVertexAttribArray(this.skyLocs.aPos);

    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
  }

  bindLitProgram(camPos, fogEnabled = true) {
    const gl = this.gl;
    gl.useProgram(this.litProg);
    gl.uniform3f(this.litLocs.uCamPos, camPos.x, camPos.y, camPos.z);
    gl.uniform3f(this.litLocs.uSunDir, this.sunDir.x, this.sunDir.y, this.sunDir.z);
    gl.uniform3f(this.litLocs.uFogColor, this.fogColor[0], this.fogColor[1], this.fogColor[2]);
    gl.uniform1f(this.litLocs.uFogDensity, fogEnabled ? this.fogDensity : 0.0);
    gl.uniform1i(this.litLocs.uTex, 0);
  }

  drawMesh(gpuMesh, modelMatrix, vpMatrix, mat = {}) {
    if (!gpuMesh || gpuMesh.indexCount === 0) return;
    const gl = this.gl;
    const locs = this.litLocs;

    Mat4.multiply(this.mvpMatrix, vpMatrix, modelMatrix);
    gl.uniformMatrix4fv(locs.uMVP, false, this.mvpMatrix);
    gl.uniformMatrix4fv(locs.uModel, false, modelMatrix);

    const tint = mat.color || [1, 1, 1];
    gl.uniform3f(locs.uTint, tint[0], tint[1], tint[2]);
    gl.uniform1f(locs.uAlpha, mat.alpha ?? 1.0);
    gl.uniform1f(locs.uMetallic, mat.metallic ?? 0.15);
    gl.uniform1f(locs.uEmissive, mat.emissive ?? 0.0);
    gl.uniform1f(locs.uUnlit, mat.unlit ? 1.0 : 0.0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, mat.texture || this.texLib.textures.white);

    gl.bindBuffer(gl.ARRAY_BUFFER, gpuMesh.posBuf);
    gl.enableVertexAttribArray(locs.aPos);
    gl.vertexAttribPointer(locs.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, gpuMesh.normBuf);
    gl.enableVertexAttribArray(locs.aNormal);
    gl.vertexAttribPointer(locs.aNormal, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, gpuMesh.uvBuf);
    gl.enableVertexAttribArray(locs.aUV);
    gl.vertexAttribPointer(locs.aUV, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, gpuMesh.colBuf);
    gl.enableVertexAttribArray(locs.aColor);
    gl.vertexAttribPointer(locs.aColor, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gpuMesh.idxBuf);
    gl.drawElements(gl.TRIANGLES, gpuMesh.indexCount, gpuMesh.indexType, 0);
  }

  drawSceneNode(node, vpMatrix) {
    if (!node || !node.visible) return;
    if (node.mesh) {
      this.drawMesh(node.mesh, node.worldMatrix, vpMatrix, node.material || {});
    }
    for (let i = 0; i < node.children.length; i++) {
      this.drawSceneNode(node.children[i], vpMatrix);
    }
  }

  /**
   * Complete frame render for the tactical shooter
   */
  renderFrame(scene) {
    this.resize();
    const gl = this.gl;
    const aspect = this.canvas.width / Math.max(1, this.canvas.height);

    // 1. Camera Matrices
    const fovRad = (scene.camera.fov || 75) * DEG2RAD;
    Mat4.perspective(this.projMatrix, fovRad, aspect, 0.08, 220.0);

    const eye = scene.camera.pos;
    const forward = anglesToDir(scene.camera.yaw, scene.camera.pitch);
    const center = Vec3.add(eye, forward);
    Mat4.lookAt(this.viewMatrix, eye, center, { x: 0, y: 1, z: 0 });
    if (scene.camera.roll) {
      const rollM = Mat4.create();
      Mat4.rotateZ(rollM, rollM, scene.camera.roll);
      Mat4.multiply(this.viewMatrix, rollM, this.viewMatrix);
    }
    Mat4.multiply(this.vpMatrix, this.projMatrix, this.viewMatrix);

    gl.clearDepth(1.0);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    // 2. Sky Dome
    this.renderSky(this.projMatrix, this.viewMatrix);

    // 3. Opaque World Geometry & Characters
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    this.bindLitProgram(eye, true);

    if (scene.staticBatches) {
      for (let i = 0; i < scene.staticBatches.length; i++) {
        const batch = scene.staticBatches[i];
        this.drawMesh(batch.mesh, this.identityMatrix, this.vpMatrix, batch.material);
      }
    }

    if (scene.opaqueNodes) {
      for (let i = 0; i < scene.opaqueNodes.length; i++) {
        const n = scene.opaqueNodes[i];
        n.updateWorldMatrix(null);
        this.drawSceneNode(n, this.vpMatrix);
      }
    }

    // 4. Transparent FX Pass (shadows, decals, tracers, particles, smoke clouds)
    if (scene.transparentItems && scene.transparentItems.length > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);

      const m = Mat4.create();
      for (let i = 0; i < scene.transparentItems.length; i++) {
        const fx = scene.transparentItems[i];
        if (!fx.visible) continue;

        if (fx.billboard) {
          Mat4.identity(m);
          Mat4.translate(m, m, fx.pos);
          Mat4.rotateY(m, m, scene.camera.yaw);
          Mat4.rotateX(m, m, scene.camera.pitch);
          if (fx.spin) Mat4.rotateZ(m, m, fx.spin);
          Mat4.scale(m, m, { x: fx.size, y: fx.size, z: fx.size });
          this.drawMesh(this.unitQuadXY, m, this.vpMatrix, fx.material);
        } else if (fx.matrix) {
          this.drawMesh(fx.mesh || this.unitQuadXY, fx.matrix, this.vpMatrix, fx.material);
        } else if (fx.node) {
          fx.node.updateWorldMatrix(null);
          this.drawSceneNode(fx.node, this.vpMatrix);
        }
      }

      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
    }

    // 5. First-Person 3D Weapon Viewmodel Pass (depth-cleared so gun never clips walls!)
    if (scene.viewmodelNode && scene.viewmodelNode.visible) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const vmProj = Mat4.create();
      Mat4.perspective(vmProj, 56 * DEG2RAD, aspect, 0.02, 12.0);
      // Viewmodel is rendered in camera-local space (camera at origin looking down -Z)
      this.bindLitProgram({ x: 0, y: 0, z: 0 }, false);
      // Rotate sun direction into view space so gun shading reacts realistically as you turn!
      const vsSunX =
        this.viewMatrix[0] * this.sunDir.x +
        this.viewMatrix[4] * this.sunDir.y +
        this.viewMatrix[8] * this.sunDir.z;
      const vsSunY =
        this.viewMatrix[1] * this.sunDir.x +
        this.viewMatrix[5] * this.sunDir.y +
        this.viewMatrix[9] * this.sunDir.z;
      const vsSunZ =
        this.viewMatrix[2] * this.sunDir.x +
        this.viewMatrix[6] * this.sunDir.y +
        this.viewMatrix[10] * this.sunDir.z;
      const sunLen = Math.hypot(vsSunX, vsSunY, vsSunZ) || 1;
      gl.uniform3f(
        this.litLocs.uSunDir,
        vsSunX / sunLen,
        Math.max(0.25, vsSunY / sunLen),
        vsSunZ / sunLen
      );

      scene.viewmodelNode.updateWorldMatrix(null);
      this.drawSceneNode(scene.viewmodelNode, vmProj);

      // Viewmodel muzzle flash (additive/alpha)
      if (scene.viewmodelFlash && scene.viewmodelFlash.visible) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.depthMask(false);
        gl.disable(gl.CULL_FACE);
        scene.viewmodelFlash.updateWorldMatrix(null);
        this.drawSceneNode(scene.viewmodelFlash, vmProj);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.enable(gl.CULL_FACE);
      }
    }
  }
}
