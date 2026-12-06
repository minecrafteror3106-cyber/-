// Procedural High-Detail Texture Generator for Sandstone Map, FX, and Weapon Skins
import { SKIN_THEMES } from '../config/skins.js';

function makeCanvas(w = 256, h = 256) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext('2d') };
}

function seededNoise(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function addGrain(ctx, w, h, amount = 14, seed = 42) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const rnd = seededNoise(seed);
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * amount * 2;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

function uploadCanvasTexture(gl, canvas, repeat = true) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.generateMipmap(gl.TEXTURE_2D);

  if (repeat) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const ext = gl.getExtension('EXT_texture_filter_anisotropic') ||
              gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
  if (ext) {
    const maxAniso = gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4;
    gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, maxAniso));
  }
  return tex;
}

export class TextureLibrary {
  constructor(gl) {
    this.gl = gl;
    this.textures = {};
    this.skinCache = {};
    this.initCoreTextures();
  }

  initCoreTextures() {
    const gl = this.gl;

    // 1. White fallback
    {
      const { canvas, ctx } = makeCanvas(8, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 8, 8);
      this.textures.white = uploadCanvasTexture(gl, canvas, true);
    }

    // 2. Sandstone Brick Wall
    {
      const { canvas, ctx } = makeCanvas(256, 256);
      const rnd = seededNoise(101);
      ctx.fillStyle = '#c8a675';
      ctx.fillRect(0, 0, 256, 256);

      const rows = 8;
      const rowH = 256 / rows;
      for (let r = 0; r < rows; r++) {
        const cols = 4;
        const colW = 256 / cols;
        const offset = (r % 2) * (colW * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * colW + offset;
          const y = r * rowH;
          const shade = Math.floor((rnd() - 0.5) * 26);
          ctx.fillStyle = `rgb(${214 + shade}, ${178 + shade}, ${126 + Math.floor(shade * 0.8)})`;
          ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

          // Highlight top edge, shadow bottom edge
          ctx.fillStyle = 'rgba(255,245,220,0.22)';
          ctx.fillRect(x + 2, y + 2, colW - 4, 2);
          ctx.fillStyle = 'rgba(70,48,25,0.28)';
          ctx.fillRect(x + 2, y + rowH - 4, colW - 4, 2);
        }
      }
      addGrain(ctx, 256, 256, 12, 102);
      this.textures.sandstone_brick = uploadCanvasTexture(gl, canvas, true);
    }

    // 3. Sandstone Stucco Plaster Wall (authentic warm Standoff Sandstone look)
    {
      const { canvas, ctx } = makeCanvas(256, 256);
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, '#ead4b0');
      grad.addColorStop(0.75, '#dfc092');
      grad.addColorStop(1, '#bfa074');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);

      const rnd = seededNoise(205);
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(165,125,78,0.12)' : 'rgba(255,244,225,0.14)';
        ctx.beginPath();
        ctx.arc(rnd() * 256, rnd() * 256, 8 + rnd() * 34, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle lower trim band
      ctx.fillStyle = 'rgba(115, 84, 52, 0.35)';
      ctx.fillRect(0, 232, 256, 24);
      addGrain(ctx, 256, 256, 10, 206);
      this.textures.sandstone_plaster = uploadCanvasTexture(gl, canvas, true);
    }

    // 4. Courtyard Sandstone Tiles Floor
    {
      const { canvas, ctx } = makeCanvas(256, 256);
      ctx.fillStyle = '#a98e68';
      ctx.fillRect(0, 0, 256, 256);
      const rnd = seededNoise(303);
      const grid = 4;
      const sz = 256 / grid;
      for (let y = 0; y < grid; y++) {
        for (let x = 0; x < grid; x++) {
          const v = Math.floor((rnd() - 0.5) * 20);
          ctx.fillStyle = `rgb(${206 + v}, ${179 + v}, ${138 + v})`;
          ctx.fillRect(x * sz + 2, y * sz + 2, sz - 4, sz - 4);
        }
      }
      addGrain(ctx, 256, 256, 14, 304);
      this.textures.sandstone_floor = uploadCanvasTexture(gl, canvas, true);
    }

    // 5. Alley Cobblestone / Paved Floor
    {
      const { canvas, ctx } = makeCanvas(256, 256);
      ctx.fillStyle = '#8b7a65';
      ctx.fillRect(0, 0, 256, 256);
      const rnd = seededNoise(404);
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const ox = (r % 2) * 16;
          const v = Math.floor((rnd() - 0.5) * 24);
          ctx.fillStyle = `rgb(${156 + v}, ${140 + v}, ${118 + v})`;
          ctx.fillRect(((c * 32 + ox) % 256) + 2, r * 32 + 2, 28, 28);
        }
      }
      addGrain(ctx, 256, 256, 13, 405);
      this.textures.alley_stone = uploadCanvasTexture(gl, canvas, true);
    }

    // 6. Tactical Wooden Crate
    {
      const { canvas, ctx } = makeCanvas(256, 256);
      ctx.fillStyle = '#9c6f3e';
      ctx.fillRect(0, 0, 256, 256);

      // Horizontal planks
      const rnd = seededNoise(505);
      for (let i = 0; i < 6; i++) {
        const y = i * (256 / 6);
        const v = Math.floor((rnd() - 0.5) * 22);
        ctx.fillStyle = `rgb(${164 + v}, ${116 + v}, ${65 + v})`;
        ctx.fillRect(0, y + 1, 256, 256 / 6 - 2);
        ctx.fillStyle = '#4a3118';
        ctx.fillRect(0, y, 256, 2);
      }

      // Diagonal brace
      ctx.strokeStyle = '#7b5329';
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.moveTo(20, 20);
      ctx.lineTo(236, 236);
      ctx.stroke();

      ctx.strokeStyle = '#4a3118';
      ctx.lineWidth = 3;
      ctx.strokeRect(18, 18, 220, 220);

      // Outer border frame
      ctx.lineWidth = 22;
      ctx.strokeStyle = '#754e26';
      ctx.strokeRect(11, 11, 234, 234);

      // Corner metal brackets
      ctx.fillStyle = '#33383e';
      const corners = [[0, 0], [228, 0], [0, 228], [228, 228]];
      for (const [cx, cy] of corners) {
        ctx.fillRect(cx, cy, 28, 28);
      }

      // Stencil mark
      ctx.fillStyle = 'rgba(30,22,14,0.55)';
      ctx.font = 'bold 22px monospace';
      ctx.fillText('SO2-TAC', 78, 136);

      addGrain(ctx, 256, 256, 11, 506);
      this.textures.wood_crate = uploadCanvasTexture(gl, canvas, false);
    }

    // 7. Shipping Containers (Blue & Terracotta/Rust)
    const buildContainer = (baseRgb, darkRgb, seed) => {
      const { canvas, ctx } = makeCanvas(256, 256);
      ctx.fillStyle = baseRgb;
      ctx.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 16) {
        ctx.fillStyle = (x / 16) % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.16)';
        ctx.fillRect(x, 14, 8, 228);
      }
      ctx.strokeStyle = darkRgb;
      ctx.lineWidth = 16;
      ctx.strokeRect(8, 8, 240, 240);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('CARGO 07', 24, 44);
      addGrain(ctx, 256, 256, 10, seed);
      return uploadCanvasTexture(gl, canvas, true);
    };
    this.textures.container_blue = buildContainer('#2b5986', '#1c3b59', 601);
    this.textures.container_rust = buildContainer('#8f3f2b', '#5e271a', 602);

    // 8. Concrete / Pillars / Stairs
    {
      const { canvas, ctx } = makeCanvas(256, 256);
      ctx.fillStyle = '#9aa0a6';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(60,65,70,0.3)';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, 248, 248);
      addGrain(ctx, 256, 256, 15, 701);
      this.textures.concrete = uploadCanvasTexture(gl, canvas, true);
    }

    // 9. Bomb Site Hazard Zone Floor
    {
      const { canvas, ctx } = makeCanvas(256, 256);
      ctx.fillStyle = '#b99c72';
      ctx.fillRect(0, 0, 256, 256);

      // Hazard border stripes
      ctx.save();
      ctx.strokeStyle = '#e63946';
      ctx.lineWidth = 16;
      ctx.strokeRect(10, 10, 236, 236);

      ctx.strokeStyle = '#ffb703';
      ctx.setLineDash([18, 14]);
      ctx.lineWidth = 8;
      ctx.strokeRect(24, 24, 208, 208);
      ctx.restore();

      // Target cross in center
      ctx.strokeStyle = 'rgba(220, 45, 45, 0.72)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(128, 128, 46, 0, Math.PI * 2);
      ctx.moveTo(64, 128); ctx.lineTo(192, 128);
      ctx.moveTo(128, 64); ctx.lineTo(128, 192);
      ctx.stroke();

      addGrain(ctx, 256, 256, 10, 801);
      this.textures.bombsite_floor = uploadCanvasTexture(gl, canvas, false);
    }

    // 10. Site A & Site B Signs
    const buildSiteSign = (letter, bg) => {
      const { canvas, ctx } = makeCanvas(256, 256);
      ctx.fillStyle = '#dfd0b4';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = bg;
      ctx.fillRect(18, 18, 220, 220);
      ctx.strokeStyle = '#1d1e22';
      ctx.lineWidth = 8;
      ctx.strokeRect(18, 18, 220, 220);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 155px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(letter, 128, 138);
      addGrain(ctx, 256, 256, 8, 850);
      return uploadCanvasTexture(gl, canvas, false);
    };
    this.textures.sign_a = buildSiteSign('A', '#d62828');
    this.textures.sign_b = buildSiteSign('B', '#e76f51');

    // 11. Soft Alpha Puff (for Smoke, Particles, Muzzle Glow)
    {
      const { canvas, ctx } = makeCanvas(128, 128);
      const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(245,245,245,0.72)');
      g.addColorStop(1, 'rgba(235,235,235,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      this.textures.soft_puff = uploadCanvasTexture(gl, canvas, false);
    }

    // 12. Shadow Blob under feet
    {
      const { canvas, ctx } = makeCanvas(128, 128);
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
      g.addColorStop(0, 'rgba(0,0,0,0.55)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.25)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      this.textures.shadow_blob = uploadCanvasTexture(gl, canvas, false);
    }

    // 13. Bullet Hole Decal
    {
      const { canvas, ctx } = makeCanvas(64, 64);
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 26);
      g.addColorStop(0, 'rgba(18,16,14,0.95)');
      g.addColorStop(0.35, 'rgba(55,48,40,0.75)');
      g.addColorStop(0.7, 'rgba(90,78,62,0.25)');
      g.addColorStop(1, 'rgba(90,78,62,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      this.textures.bullet_hole = uploadCanvasTexture(gl, canvas, false);
    }
  }

  /**
   * Generate or retrieve procedural Weapon Skin WebGL Texture
   */
  getSkinTexture(themeId = 'default') {
    if (this.skinCache[themeId]) return this.skinCache[themeId];

    const theme = SKIN_THEMES[themeId] || SKIN_THEMES.default;
    const { canvas, ctx } = makeCanvas(256, 256);
    const rnd = seededNoise(themeId.length * 997 + 17);

    // Base fill
    ctx.fillStyle = theme.baseColor;
    ctx.fillRect(0, 0, 256, 256);

    switch (theme.pattern) {
      case 'gold': {
        const g = ctx.createLinearGradient(0, 0, 256, 256);
        g.addColorStop(0, '#c89200');
        g.addColorStop(0.35, '#ffe169');
        g.addColorStop(0.55, '#f5b700');
        g.addColorStop(0.85, '#fff3b0');
        g.addColorStop(1, '#b68000');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = 'rgba(60, 42, 8, 0.35)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 14; i++) {
          ctx.beginPath();
          ctx.arc(rnd() * 256, rnd() * 256, 18 + rnd() * 44, 0, Math.PI * 1.4);
          ctx.stroke();
        }
        break;
      }
      case 'shards': {
        // Dragon Glass crystalline cyan shards on obsidian
        for (let i = 0; i < 28; i++) {
          ctx.fillStyle = i % 2 === 0 ? theme.accentColor : theme.trimColor;
          ctx.globalAlpha = 0.35 + rnd() * 0.55;
          ctx.beginPath();
          const x = rnd() * 256;
          const y = rnd() * 256;
          ctx.moveTo(x, y);
          ctx.lineTo(x + (rnd() - 0.5) * 95, y + (rnd() - 0.5) * 95);
          ctx.lineTo(x + (rnd() - 0.5) * 95, y + (rnd() - 0.5) * 95);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      }
      case 'filigree': {
        // Treasure Hunter emerald + gold + ruby
        const g = ctx.createLinearGradient(0, 0, 256, 256);
        g.addColorStop(0, '#0f3d39');
        g.addColorStop(1, '#1b6b63');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = theme.accentColor;
        ctx.lineWidth = 5;
        for (let i = 0; i < 18; i++) {
          ctx.beginPath();
          ctx.arc(rnd() * 256, rnd() * 256, 15 + rnd() * 38, 0, Math.PI * 1.6);
          ctx.stroke();
        }
        ctx.fillStyle = theme.trimColor;
        for (let i = 0; i < 10; i++) {
          ctx.beginPath();
          ctx.arc(rnd() * 256, rnd() * 256, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'stripes': {
        // Tiger stripes
        ctx.fillStyle = theme.accentColor;
        for (let i = -4; i < 14; i++) {
          ctx.beginPath();
          const y = i * 24;
          ctx.moveTo(0, y);
          ctx.bezierCurveTo(85, y + 28, 170, y - 22, 256, y + 18);
          ctx.lineTo(256, y + 28);
          ctx.bezierCurveTo(170, y - 10, 85, y + 40, 0, y + 10);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'carbon': {
        ctx.fillStyle = '#2b303a';
        for (let y = 0; y < 256; y += 8) {
          for (let x = 0; x < 256; x += 8) {
            if (((x + y) / 8) % 2 === 0) ctx.fillRect(x, y, 6, 6);
          }
        }
        ctx.fillStyle = theme.accentColor;
        ctx.fillRect(0, 96, 256, 26);
        ctx.fillRect(0, 132, 256, 8);
        break;
      }
      case 'runes': {
        // Necromancer arcane glow lines
        ctx.strokeStyle = theme.accentColor;
        ctx.lineWidth = 4;
        for (let i = 0; i < 16; i++) {
          ctx.beginPath();
          ctx.moveTo(rnd() * 256, rnd() * 256);
          ctx.lineTo(rnd() * 256, rnd() * 256);
          ctx.stroke();
        }
        ctx.strokeStyle = theme.trimColor;
        ctx.lineWidth = 3;
        ctx.strokeRect(24, 24, 208, 208);
        break;
      }
      case 'cyber': {
        // Genesis futuristic stripes
        ctx.fillStyle = theme.accentColor;
        ctx.beginPath();
        ctx.moveTo(0, 180);
        ctx.lineTo(256, 60);
        ctx.lineTo(256, 130);
        ctx.lineTo(0, 240);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = theme.trimColor;
        ctx.fillRect(0, 42, 256, 16);
        break;
      }
      case 'web': {
        // Crimson web
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3;
        const cx = 128, cy = 128;
        for (let a = 0; a < 12; a++) {
          const ang = (a / 12) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * 180, cy + Math.sin(ang) * 180);
          ctx.stroke();
        }
        for (let r = 24; r <= 144; r += 28) {
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }
      case 'camo': {
        for (let i = 0; i < 32; i++) {
          ctx.fillStyle = i % 2 === 0 ? theme.accentColor : theme.trimColor;
          ctx.beginPath();
          ctx.ellipse(rnd() * 256, rnd() * 256, 18 + rnd() * 36, 10 + rnd() * 20, rnd() * 3, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      default: {
        ctx.fillStyle = theme.accentColor;
        ctx.fillRect(0, 110, 256, 36);
        break;
      }
    }

    addGrain(ctx, 256, 256, 7, 909);
    const glTex = uploadCanvasTexture(this.gl, canvas, true);
    this.skinCache[themeId] = glTex;
    return glTex;
  }
}
