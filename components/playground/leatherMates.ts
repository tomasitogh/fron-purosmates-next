/**
 * Camionero e imperial clásicos, modelados a partir de videos de los mates
 * reales: calabaza forrada en cuero con una sola costura en relieve, de la
 * virola a una pata. Las 4 patas son aletas planas de cuero (las pinzas de
 * abajo, cosidas en V) que se cruzan por debajo, y la virola es de acero
 * inoxidable. El imperial suma la guarda de alpaca con acanto cincelado.
 *
 * Medidas reales (metros): camionero 11,8 cm de alto y 10 de ancho; imperial
 * 12 cm de alto y 11,3 de ancho.
 */
import * as THREE from 'three/webgpu';

import { canvasTexture, rng } from './models';

type Palette = {
  /** Color base del cuero. */
  base: string;
  /** Zonas gastadas del teñido a mano (más claras). */
  light: string;
  /** Sombras del teñido: arriba, abajo y en los pliegues. */
  dark: string;
  /** Aletas (patas) y cordones: el canto del cuero, lustrado. */
  fin: string;
  /** Tono de la parte de abajo (el camionero se aclara hacia las patas). */
  low: string;
  thread: string;
};

const PALETTES: Record<string, Palette> = {
  // Marrón rojizo (borravino clarito) con zonas color suela, como el del video
  marron: {
    base: '#6c2f17',
    light: '#a65c30',
    dark: '#36170a',
    fin: '#a5672f',
    low: '#a9622e',
    thread: '#ece3cf',
  },
  // Chocolate casi negro con un fondo bordó, muy lustrado
  chocolate: {
    base: '#2b1511',
    light: '#45231b',
    dark: '#140907',
    fin: '#3a1b14',
    low: '#120806',
    thread: '#bba487',
  },
  negro: {
    base: '#1c1a19',
    light: '#302c29',
    dark: '#0b0a0a',
    fin: '#24201e',
    low: '#0b0a0a',
    thread: '#cfc6b8',
  },
};

type Spec = {
  /** Perfil exterior del cuerpo: [radio, altura], de abajo hacia la boca. */
  outer: [number, number][];
  /** Ángulo de la costura (0 = de frente). Las patas van cada 90° desde ahí. */
  seamAngle: number;
  /** Virola de acero: radio de la boca, radio de afuera, alto del borde y tope. */
  virola: { inner: number; outer: number; bottom: number; top: number };
  /** Guarda de alpaca grabada (imperial): desde y hasta qué altura. */
  guarda?: { from: number; to: number; r: number };
  /**
   * Patas: altura donde la aleta se despega del cuerpo, cuánto se abre al
   * bajar hasta la mesa, su espesor y desde qué altura baja la pinza cosida.
   */
  fin: { top: number; flare: number; thick: number; dart: number };
  /** Altura de la panza sobre la mesa (las patas la levantan). */
  lift: number;
  /** Cuánto se hunde el cuero en cada pinza (los 4 gajos de abajo). */
  pinch: number;
  /** Metal de la boca: color y aspereza (acero en el camionero, alpaca en el imperial). */
  metal: { color: string; roughness: number };
  /** Brillo del cuero (capa lustrada). */
  gloss: number;
  seed: number;
};

const SPECS = {
  camionero: {
    outer: [
      [0.0, 0.0055],
      [0.017, 0.0068],
      [0.0318, 0.0128],
      [0.0422, 0.0225],
      [0.0475, 0.035],
      [0.0485, 0.047],
      [0.047, 0.06],
      [0.0442, 0.073],
      [0.0418, 0.086],
      [0.0414, 0.097],
      [0.0432, 0.106],
      [0.0458, 0.112],
      [0.0466, 0.115],
    ],
    seamAngle: -Math.PI / 4,
    virola: { inner: 0.0365, outer: 0.0497, bottom: 0.1122, top: 0.1178 },
    fin: { top: 0.042, flare: 0.0065, thick: 0.0055, dart: 0.052 },
    lift: 0.013,
    pinch: 0.085,
    metal: { color: '#9fa5a9', roughness: 0.3 },
    gloss: 0.5,
    seed: 301,
  },
  imperial: {
    outer: [
      [0.0, 0.0055],
      [0.02, 0.0072],
      [0.037, 0.0145],
      [0.0498, 0.0265],
      [0.0558, 0.041],
      [0.0566, 0.053],
      [0.0548, 0.0655],
      [0.0525, 0.0755],
      [0.0503, 0.0825],
      [0.049, 0.088],
      [0.0488, 0.1],
      [0.0488, 0.112],
    ],
    seamAngle: -Math.PI / 4,
    virola: { inner: 0.0408, outer: 0.0524, bottom: 0.1078, top: 0.12 },
    guarda: { from: 0.0862, to: 0.1082, r: 0.0516 },
    fin: { top: 0.036, flare: 0.0008, thick: 0.0055, dart: 0.048 },
    lift: 0.0095,
    pinch: 0.08,
    metal: { color: '#c9cacb', roughness: 0.34 },
    gloss: 0.9,
    seed: 401,
  },
} satisfies Record<string, Spec>;

export type LeatherMateStyle = keyof typeof SPECS;

/** Radio del perfil a una altura (interpolado). */
function radiusOf(pts: THREE.Vector2[], y: number) {
  for (let i = 1; i < pts.length; i++) {
    if (y <= pts[i].y) {
      const a = pts[i - 1];
      const b = pts[i];
      const t = (y - a.y) / Math.max(b.y - a.y, 1e-6);
      return a.x + (b.x - a.x) * Math.min(Math.max(t, 0), 1);
    }
  }
  return pts[pts.length - 1].x;
}

/**
 * Cuero teñido a mano y lustrado: nubes más claras donde se gastó el teñido,
 * sombra contra la virola y abajo, y un poco más oscuro junto a la costura
 * (u = 0, donde arranca el lathe).
 */
function paintLeather(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: Palette,
  seed: number
) {
  ctx.fillStyle = p.base;
  ctx.fillRect(0, 0, w, h);
  const r = rng(seed);
  // Nubes claras grandes (envejecido), más en la panza
  for (let i = 0; i < 18; i++) {
    const x = r() * w;
    const y = h * (0.3 + r() * 0.5);
    const rad = w * (0.08 + r() * 0.1);
    for (const off of [-w, 0, w]) {
      const g = ctx.createRadialGradient(x + off, y, 2, x + off, y, rad);
      g.addColorStop(0, p.light);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.14 + r() * 0.18;
      ctx.fillStyle = g;
      ctx.fillRect(x + off - rad, y - rad, rad * 2, rad * 2);
    }
  }
  // Manchas chicas del teñido
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = r() > 0.45 ? p.light : p.dark;
    ctx.globalAlpha = 0.02 + r() * 0.05;
    ctx.beginPath();
    ctx.ellipse(r() * w, r() * h, 4 + r() * 30, 3 + r() * 16, r() * 3, 0, 7);
    ctx.fill();
  }
  // Sombra arriba (contra la virola) y abajo (los gajos)
  const v = ctx.createLinearGradient(0, 0, 0, h);
  v.addColorStop(0, p.dark);
  v.addColorStop(0.18, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  // Abajo, hacia las patas, el tono del cuero cambia (más claro o más oscuro)
  const low = ctx.createLinearGradient(0, h * 0.55, 0, h);
  low.addColorStop(0, 'rgba(0,0,0,0)');
  low.addColorStop(1, p.low);
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = low;
  ctx.fillRect(0, h * 0.55, w, h * 0.45);
  // Junto a la costura
  for (const cx of [0, w]) {
    const g = ctx.createLinearGradient(cx - w * 0.04, 0, cx + w * 0.04, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, p.dark);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = g;
    ctx.fillRect(cx - w * 0.04, 0, w * 0.08, h);
  }
  ctx.globalAlpha = 1;
  // Poros finos
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.14)' : 'rgba(255,240,220,0.05)';
    ctx.fillRect(r() * w, r() * h, 1 + r(), 1 + r());
  }
}

/**
 * Mapa de normales a partir de un dibujo en escala de grises (blanco = alto).
 * Se suaviza un poco antes, para que el relieve tenga los cantos redondeados
 * del cincelado y no escalones.
 */
function normalTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  strength: number
) {
  const src = document.createElement('canvas');
  src.width = w;
  src.height = h;
  const sctx = src.getContext('2d');
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  if (!sctx || !octx) return null;
  draw(sctx, w, h);
  octx.filter = 'blur(1.6px)';
  octx.drawImage(src, 0, 0);
  octx.filter = 'none';
  const hd = octx.getImageData(0, 0, w, h).data;
  const img = octx.createImageData(w, h);
  const H = (x: number, y: number) =>
    hd[(Math.min(h - 1, Math.max(0, y)) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      img.data[i] = (-dx * inv * 0.5 + 0.5) * 255;
      // El canvas crece hacia abajo y la textura hacia arriba
      img.data[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
      img.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(out);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Metal usado: cepillado fino alrededor y alguna mancha de agua y yerba. */
function paintWornMetal(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  const r = rng(17);
  for (let i = 0; i < 900; i++) {
    const y = r() * h;
    ctx.strokeStyle = `rgba(120,120,120,${0.04 + r() * 0.06})`;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(r() * w, y);
    ctx.lineTo(r() * w, y + (r() - 0.5) * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * w;
    const y = r() * h;
    const rad = 6 + r() * 26;
    const g = ctx.createRadialGradient(x, y, 1, x, y, rad);
    g.addColorStop(0, `rgba(110,104,90,${0.12 + r() * 0.18})`);
    g.addColorStop(1, 'rgba(110,104,90,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
}

/** Interior de calabaza: oscuro, verdoso y manchado por la yerba. */
function paintInside(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#5b4a33');
  g.addColorStop(0.25, '#3d3222');
  g.addColorStop(1, '#1a140d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const r = rng(77);
  for (let i = 0; i < 900; i++) {
    const v = r() > 0.6 ? 140 : 25;
    ctx.fillStyle = `rgba(${v},${v * 0.95},${v * 0.7},${0.04 + r() * 0.08})`;
    ctx.beginPath();
    ctx.arc(r() * w, r() * h, 1 + r() * 6, 0, 7);
    ctx.fill();
  }
}

/**
 * Guarda de alpaca: follaje de acanto cincelado (hojas grandes dentadas con
 * nervaduras, tallos que se enroscan en espiral) y abajo una hilera de
 * puntitos entre dos filetes. Plata clara en relieve, contorno y fondo picado
 * más oscuros (el canvas también hace de mapa de relieve).
 */
/**
 * Guarda cincelada. Con `height` dibuja el mismo dibujo como mapa de alturas
 * (fondo hundido, hojas y tallos en relieve, el cincelado como surcos) para
 * sacar de ahí el mapa de normales.
 */
function paintGuarda(ctx: CanvasRenderingContext2D, w: number, h: number, height = false) {
  const r = rng(91);
  // Fondo: plata picada, más oscura (queda hundida y se oxida)
  ctx.fillStyle = height ? '#1a1a1a' : '#6e6d69';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) {
    ctx.fillStyle = height
      ? r() > 0.5
        ? '#000000'
        : '#2e2e2e'
      : r() > 0.5
        ? 'rgba(50,47,40,0.4)'
        : 'rgba(200,196,186,0.25)';
    ctx.fillRect(r() * w, r() * h * 0.84, 1.4, 1.4);
  }
  const relief = height ? '#ffffff' : '#e9e9e7';
  const line = height ? '#7a7a7a' : 'rgba(48,45,38,0.9)';
  const bandH = h * 0.82;

  /** Hoja de acanto: lanceolada, con dientes, nervio central y estrías. */
  const leaf = (x: number, y: number, len: number, wid: number, rot: number, bend: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const pts: [number, number][] = [];
    const N = 28;
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i <= N; i++) {
        const t = side > 0 ? i / N : 1 - i / N;
        const env = Math.sin(Math.PI * Math.pow(t, 0.8)) * wid;
        const tooth = i % 4 < 2 ? 1 : 0.62;
        const cy = bend * t * t * len;
        pts.push([t * len, cy + side * env * tooth]);
      }
    }
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fillStyle = relief;
    ctx.fill();
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Nervio central y estrías
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const px = t * len;
      const py = bend * t * t * len;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.lineWidth = 0.9;
    for (let i = 2; i < 12; i++) {
      const t = i / 13;
      const px = t * len;
      const py = bend * t * t * len;
      const env = Math.sin(Math.PI * Math.pow(t, 0.8)) * wid * 0.75;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + len * 0.05, py + side * env);
        ctx.stroke();
      }
    }
    ctx.restore();
  };
  /** Tallo que termina en espiral. */
  const curl = (x: number, y: number, rad: number, turns: number, dir: number) => {
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const ang = dir * t * turns * Math.PI * 2;
      const rr = rad * (1 - t * 0.85);
      const px = x + Math.cos(ang) * rr;
      const py = y + Math.sin(ang) * rr;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.strokeStyle = relief;
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  };

  // Tallo principal ondulado de punta a punta (va abajo de las hojas)
  const reps = 8;
  const seg = w / reps;
  const stemY = (x: number) => bandH * 0.5 + Math.sin((x / seg) * Math.PI * 2) * bandH * 0.2;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 3) {
    if (x) ctx.lineTo(x, stemY(x));
    else ctx.moveTo(x, stemY(x));
  }
  ctx.strokeStyle = relief;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = line;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  for (let k = 0; k < reps; k++) {
    const x0 = k * seg;
    // Rulos en los huecos de arriba y de abajo
    curl(x0 + seg * 0.72, bandH * 0.24, bandH * 0.15, 1.5, 1);
    curl(x0 + seg * 0.22, bandH * 0.78, bandH * 0.14, 1.5, -1);
    // Dos hojas grandes de acanto por onda, una hacia arriba y otra hacia abajo
    leaf(x0 + seg * 0.02, stemY(x0 + seg * 0.02), seg * 0.52, bandH * 0.36, -0.5, -0.18);
    leaf(x0 + seg * 0.5, stemY(x0 + seg * 0.5), seg * 0.52, bandH * 0.36, 0.5, 0.18);
    // Hojas medianas que llenan
    leaf(x0 + seg * 0.28, stemY(x0 + seg * 0.28), seg * 0.34, bandH * 0.22, 1.05 + r() * 0.2, 0.25);
    leaf(
      x0 + seg * 0.78,
      stemY(x0 + seg * 0.78),
      seg * 0.34,
      bandH * 0.22,
      -1.05 - r() * 0.2,
      -0.25
    );
    leaf(x0 + seg * 0.12, stemY(x0 + seg * 0.12), seg * 0.24, bandH * 0.16, 2.2, 0.2);
    leaf(x0 + seg * 0.62, stemY(x0 + seg * 0.62), seg * 0.24, bandH * 0.16, -2.2, -0.2);
    leaf(x0 + seg * 0.36, bandH * 0.12, seg * 0.26, bandH * 0.13, 0.12, 0.15);
    leaf(x0 + seg * 0.86, bandH * 0.88, seg * 0.26, bandH * 0.13, -0.12, -0.15);
  }

  // Borde de abajo: filete, hilera de puntitos y filete
  ctx.fillStyle = height ? '#8a8a8a' : '#c9c9c6';
  ctx.fillRect(0, h * 0.84, w, h * 0.16);
  ctx.fillStyle = height ? '#ffffff' : line;
  ctx.fillRect(0, h * 0.845, w, height ? 3 : 1.5);
  ctx.fillRect(0, h * 0.975, w, height ? 3 : 1.5);
  const dot = h * 0.036;
  for (let x = dot; x < w; x += dot * 2.7) {
    ctx.beginPath();
    ctx.arc(x, h * 0.91, dot, 0, Math.PI * 2);
    ctx.fillStyle = relief;
    ctx.fill();
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/**
 * Tira plana de cuero a lo largo de una curva (patas). `lateral` es el ancho:
 * perpendicular al plano donde vive la curva, así la tira no se retuerce.
 */
function strapGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  lateral: THREE.Vector3,
  w: number,
  t: number
) {
  const SEGS = 40;
  const RING = 12;
  const pos: number[] = [];
  const index: number[] = [];
  const n = new THREE.Vector3();
  for (let i = 0; i <= SEGS; i++) {
    const p = curve.getPoint(i / SEGS);
    const tan = curve.getTangent(i / SEGS);
    n.crossVectors(lateral, tan).normalize();
    for (let j = 0; j < RING; j++) {
      const a = (j / RING) * Math.PI * 2;
      // Sección rectangular con cantos redondeados
      const c = Math.cos(a);
      const s = Math.sin(a);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 0.35) * (w / 2);
      const y = Math.sign(s) * Math.pow(Math.abs(s), 0.35) * (t / 2);
      pos.push(
        p.x + lateral.x * x + n.x * y,
        p.y + lateral.y * x + n.y * y,
        p.z + lateral.z * x + n.z * y
      );
    }
  }
  for (let i = 0; i < SEGS; i++) {
    for (let j = 0; j < RING; j++) {
      const a = i * RING + j;
      const b = i * RING + ((j + 1) % RING);
      index.push(a, a + RING, b, b, a + RING, b + RING);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

export function buildLeatherMate(style: LeatherMateStyle, colorId: string) {
  const spec: Spec = SPECS[style];
  const g = new THREE.Group();
  // El perfil se mide desde la panza: lo subimos para que apoye sobre las patas
  const y0 = spec.outer[0][1];
  const yT = spec.outer[spec.outer.length - 1][1];
  const curve = new THREE.SplineCurve(
    spec.outer.map(
      ([x, y]) => new THREE.Vector2(x, spec.lift + ((y - y0) * (yT - spec.lift)) / (yT - y0))
    )
  );
  const outer = curve.getSpacedPoints(64);
  const rb = (y: number) => radiusOf(outer, y);
  const { virola } = spec;
  const top = virola.top;
  /** Hundimiento de las pinzas: 1 en la panza, menos cerca de cada pata. */
  const pinchAt = (a: number, y: number) => {
    const Q = Math.PI / 2;
    const m = (((a - spec.seamAngle) % Q) + Q) % Q;
    // Distancia angular a la pata más cercana
    const near = Math.exp(-Math.pow(Math.min(m, Q - m) / 0.2, 2));
    const t = Math.min(1, Math.max(0, (spec.fin.dart - y) / (spec.fin.dart - 0.012)));
    return 1 - spec.pinch * near * t * t * (3 - 2 * t);
  };
  /** Radio del cuero a una altura y un ángulo (con los gajos de abajo). */
  const bodyR = (a: number, y: number) => rb(y) * pinchAt(a, y);

  // ── Cuero ──
  let palette = PALETTES[colorId] ?? PALETTES.negro;
  const leatherTex = () =>
    canvasTexture(1024, 512, (ctx, w, h) => paintLeather(ctx, w, h, palette, spec.seed));
  const leatherMat = new THREE.MeshPhysicalMaterial({
    map: leatherTex(),
    roughness: 0.55,
    clearcoat: spec.gloss,
    clearcoatRoughness: 0.28,
  });
  // Cordones y aletas: cuero doblado, de canto lustrado
  const finMat = new THREE.MeshPhysicalMaterial({
    color: palette.fin,
    roughness: 0.5,
    clearcoat: spec.gloss * 0.8,
    clearcoatRoughness: 0.3,
  });
  // Cordón de la costura: el mismo cuero, doblado y más oscuro
  const leatherEdgeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(palette.base).lerp(new THREE.Color(palette.dark), 0.35),
    roughness: 0.5,
    clearcoat: spec.gloss,
    clearcoatRoughness: 0.28,
  });
  const threadMat = new THREE.MeshStandardMaterial({ color: palette.thread, roughness: 0.8 });
  // El lathe arranca en la costura, así su unión queda escondida abajo del cordón
  const bodyGeo = new THREE.LatheGeometry(outer, 128, spec.seamAngle);
  const bp = bodyGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bp.count; i++) {
    const k = pinchAt(Math.atan2(bp.getX(i), bp.getZ(i)), bp.getY(i));
    bp.setXYZ(i, bp.getX(i) * k, bp.getY(i), bp.getZ(i) * k);
  }
  bodyGeo.computeVertexNormals();
  g.add(new THREE.Mesh(bodyGeo, leatherMat));

  // ── Interior de calabaza (lo que se ve por la boca) ──
  const cavity: THREE.Vector2[] = [];
  const floorY = spec.lift + 0.009;
  for (let i = 0; i <= 40; i++) {
    const y = floorY + ((top - 0.001 - floorY) * i) / 40;
    let r = Math.max(0.004, rb(y) - 0.0065);
    // Un poco por dentro del labio de la virola (si coinciden, se pisan al dibujarse)
    if (y > virola.bottom - 0.004) r = Math.min(r, virola.inner - 0.0007);
    r = Math.min(r, virola.inner + (virola.bottom - y) * 0.5);
    cavity.push(new THREE.Vector2(r, y));
  }
  cavity.unshift(new THREE.Vector2(0, floorY));
  g.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(cavity, 64),
      new THREE.MeshStandardMaterial({
        map: canvasTexture(256, 256, paintInside),
        roughness: 0.9,
        side: THREE.BackSide,
      })
    )
  );

  // ── Virola de acero inoxidable (lisa y brillante) ──
  const steel = new THREE.MeshStandardMaterial({
    map: canvasTexture(512, 128, paintWornMetal),
    color: spec.metal.color,
    metalness: 1,
    roughness: spec.metal.roughness,
    side: THREE.DoubleSide,
  });
  // Perfil: labio interno apenas redondeado, la boca casi plana (cae un pelo
  // hacia afuera) y el canto exterior bien redondeado, como chapa doblada.
  const vr: THREE.Vector2[] = [];
  const arc = (cx: number, cy: number, rad: number, a0: number, a1: number, n: number) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      vr.push(new THREE.Vector2(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad));
    }
  };
  const ri = 0.0009;
  const ro = Math.min(0.0026, (top - virola.bottom) * 0.45);
  vr.push(new THREE.Vector2(virola.inner, top - 0.01));
  arc(virola.inner + ri, top - ri, ri, Math.PI, Math.PI / 2, 6);
  // La boca baja 0,3 mm hacia afuera (el pulido la deja levemente abombada)
  const lipDrop = 0.0003;
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const x = virola.inner + ri + (virola.outer - ro - virola.inner - ri) * t;
    vr.push(new THREE.Vector2(x, top - lipDrop * t * t));
  }
  arc(virola.outer - ro, top - lipDrop - ro, ro, Math.PI / 2, 0, 12);
  vr.push(new THREE.Vector2(virola.outer, virola.bottom + 0.0007));
  arc(virola.outer - 0.0007, virola.bottom + 0.0007, 0.0007, 0, -Math.PI / 2, 4);
  vr.push(new THREE.Vector2(rb(virola.bottom) - 0.001, virola.bottom));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(vr, 128), steel));

  // ── Guarda de alpaca grabada (imperial) ──
  if (spec.guarda) {
    const { from, to, r } = spec.guarda;
    // Proporción de la banda (alto 2,2 cm, vuelta de ~32 cm)
    const tex = canvasTexture(3072, 224, (ctx, w, h) => paintGuarda(ctx, w, h));
    const normals = normalTexture(3072, 224, (ctx, w, h) => paintGuarda(ctx, w, h, true), 9);
    const alpaca = new THREE.MeshStandardMaterial({
      map: tex,
      color: '#ecedee',
      metalness: 0.9,
      roughness: 0.3,
      side: THREE.DoubleSide,
    });
    if (normals) {
      alpaca.normalMap = normals;
      alpaca.normalScale.set(1.2, 1.2);
    }
    const band = [
      [rb(from) - 0.001, from],
      [r + 0.0006, from],
      [r + 0.0009, from + 0.0012],
      [r + 0.0003, to],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const geo = new THREE.LatheGeometry(band, 128);
    // La textura va por altura (no repartida por todo el perfil)
    const p = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) uv.setY(i, (p.getY(i) - from) / (to - from));
    g.add(new THREE.Mesh(geo, alpaca));
  }

  // ── Costura, pinzas y patas ──
  // Una sola costura en relieve baja de la virola hasta una pata. Las 4 patas
  // son aletas planas de cuero (la pinza de abajo, doblada hacia afuera) que se
  // juntan por debajo en cruz; arriba de cada aleta, la pinza cosida en V.
  const stitchGeo = new THREE.CapsuleGeometry(0.00042, 0.0019, 2, 6);
  const stitches: THREE.Matrix4[] = [];
  const yAxis = new THREE.Vector3(0, 1, 0);
  /** Una puntada sobre la superficie, orientada según la costura. */
  const stitch = (at: THREE.Vector3, along: THREE.Vector3) => {
    const q = new THREE.Quaternion().setFromUnitVectors(yAxis, along.clone().normalize());
    stitches.push(new THREE.Matrix4().compose(at, q, new THREE.Vector3(1, 1, 1)));
  };
  const onBody = (a: number, y: number, lift = 0) => {
    const r = bodyR(a, y) + lift;
    return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
  };
  const circ = (a: number) => new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
  const { fin } = spec;
  /** Cordón en relieve sobre el cuero, entre dos alturas. */
  const ridge = (
    a: number,
    from: number,
    to: number,
    height: number,
    thick: number,
    taper: boolean
  ) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const y = from + ((to - from) * i) / 20;
      // Se va afinando hacia la punta de la pinza
      const k = taper ? Math.min(1, (from - y) / 0.012 + 0.25) : 1;
      pts.push(onBody(a, y, (height * k) / 2 - 0.0004));
    }
    g.add(
      new THREE.Mesh(
        strapGeometry(new THREE.CatmullRomCurve3(pts), circ(a), thick, height),
        leatherEdgeMat
      )
    );
  };
  /** Pespunte paralelo a una línea del cuerpo, a cierta distancia de costado. */
  const stitchLine = (a: number, from: number, to: number, off: (y: number) => number) => {
    const len = Math.abs(to - from) * 1.15;
    const n = Math.max(2, Math.round(len / 0.0052));
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        // Los dos lados van alternados, como el pespunte a mano
        const t = (i + (side > 0 ? 0.5 : 0)) / n;
        const y = from + (to - from) * t;
        const ang = a + (side * off(y)) / Math.max(bodyR(a, y), 0.004);
        const at = onBody(ang, y, 0.0004);
        const next = onBody(ang, y + (to - from) * 0.01, 0.0004);
        stitch(at, next.sub(at));
      }
    }
  };
  for (let k = 0; k < 4; k++) {
    const a = spec.seamAngle + (k * Math.PI) / 2;
    if (k === 0) {
      // La costura entera: cordón de la virola a la aleta, pespunte a los lados
      const seamTop = (spec.guarda?.from ?? virola.bottom) - 0.0008;
      ridge(a, seamTop, fin.top + 0.006, 0.0028, 0.0024, false);
      stitchLine(a, seamTop - 0.003, fin.top + 0.006, () => 0.0026);
    } else {
      // Pinza: el cordón nace fino y crece hasta la aleta
      ridge(a, fin.dart, fin.top + 0.006, 0.0022, 0.0022, true);
      stitchLine(a, fin.dart, fin.top + 0.006, (y) => {
        const t = Math.min(1, Math.max(0, (fin.dart - y) / (fin.dart - fin.top)));
        return 0.0012 + 0.0019 * Math.sqrt(t);
      });
    }
    // Pespunte a los dos lados del pie de la aleta, pegado al cuerpo
    stitchLine(a, fin.top + 0.006, 0.014, () => fin.thick / 2 + 0.0014);

    // Aleta: placa de cuero en el plano vertical que pasa por el centro. Asoma
    // del cuerpo un poco más arriba, y desde ahí su canto sigue la línea del
    // mate hacia abajo, casi recto, hasta la suela: no se mete abajo de la panza.
    const leg = new THREE.Group();
    leg.rotation.y = a - Math.PI / 2;
    const SOLE = 0.004;
    const rib = 0.0022;
    const rOut = bodyR(a, fin.top) + rib;
    const edge: [number, number][] = [];
    const yStart = fin.top + 0.009;
    for (let i = 0; i <= 30; i++) {
      const y = yStart - ((yStart - SOLE) * i) / 30;
      const down = Math.min(1, Math.max(0, (fin.top - y) / (fin.top - SOLE)));
      // Arriba de fin.top el canto apenas sobresale (nace como cordón)
      const rise = Math.min(1, Math.max(0, (yStart - y) / (yStart - fin.top)));
      const x = Math.max(bodyR(a, y) + rib * rise, rOut + fin.flare * down * down);
      edge.push([x, y]);
    }
    const inner: [number, number][] = [];
    for (let i = 0; i <= 30; i++) {
      const y = yStart - ((yStart - outer[0].y) * i) / 30;
      inner.push([Math.max(0, bodyR(a, y) - 0.002), y]);
    }
    const shape = new THREE.Shape();
    shape.moveTo(inner[0][0], inner[0][1]);
    for (const [x, y] of edge) shape.lineTo(x, y);
    shape.lineTo(0, SOLE);
    for (let i = inner.length - 1; i >= 0; i--) shape.lineTo(inner[i][0], inner[i][1]);
    const finGeo = new THREE.ExtrudeGeometry(shape, {
      depth: fin.thick - 0.0012,
      bevelEnabled: true,
      bevelThickness: 0.0006,
      bevelSize: 0.0007,
      bevelSegments: 2,
      curveSegments: 8,
    });
    finGeo.translate(0, 0, -(fin.thick - 0.0012) / 2);
    leg.add(new THREE.Mesh(finGeo, finMat));

    // Suela: tira chata de cuero apoyada en la mesa; las 4 forman la cruz
    const reach = edge[edge.length - 1][0] + 0.0004 + fin.flare * 0.25;
    const sw = fin.thick + 0.0035;
    const sole = new THREE.Shape();
    sole.moveTo(-0.002, -sw / 2);
    sole.lineTo(reach - sw / 2, -sw / 2);
    sole.absarc(reach - sw / 2, 0, sw / 2, -Math.PI / 2, Math.PI / 2, false);
    sole.lineTo(-0.002, sw / 2);
    sole.closePath();
    const soleGeo = new THREE.ExtrudeGeometry(sole, {
      depth: SOLE - 0.001,
      bevelEnabled: true,
      bevelThickness: 0.0005,
      bevelSize: 0.0006,
      bevelSegments: 2,
      curveSegments: 10,
    });
    const soleMesh = new THREE.Mesh(soleGeo, finMat);
    // El extrude va en +z: lo acostamos para que crezca hacia arriba
    soleMesh.rotation.x = -Math.PI / 2;
    soleMesh.position.y = 0.0005;
    leg.add(soleMesh);
    g.add(leg);
  }
  const stitchMesh = new THREE.InstancedMesh(stitchGeo, threadMat, stitches.length);
  stitches.forEach((m, i) => stitchMesh.setMatrixAt(i, m));
  stitchMesh.instanceMatrix.needsUpdate = true;
  g.add(stitchMesh);

  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  /** Cambia el color del cuero sin reconstruir el mate. */
  const setColor = (id: string) => {
    const next = PALETTES[id];
    if (!next || next === palette) return;
    palette = next;
    const old = leatherMat.map;
    leatherMat.map = leatherTex();
    leatherMat.needsUpdate = true;
    old?.dispose();
    finMat.color.set(palette.fin);
    leatherEdgeMat.color.set(palette.base).lerp(new THREE.Color(palette.dark), 0.35);
    threadMat.color.set(palette.thread);
  };

  return { group: g, profile: cavity, top, setColor };
}
