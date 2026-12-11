/**
 * Camionero e imperial clásicos, modelados a partir de videos de los mates
 * reales: calabaza forrada en cuero, con 4 costuras en relieve que bajan hasta
 * 4 patas de tiento (se cruzan en X por debajo) y virola de acero inoxidable.
 * El imperial suma la guarda de alpaca grabada con flores.
 *
 * Medidas reales (metros): camionero 11,8 cm de alto y 10 de ancho; imperial
 * 12 cm de alto y 11,3 de ancho.
 */
import * as THREE from 'three/webgpu';

import { canvasTexture, rng } from './models';

type Palette = {
  /** Color base del cuero. */
  base: string;
  /** Zonas estiradas y gastadas (más claras). */
  light: string;
  /** Pliegues, costuras y bordes (más oscuros). */
  dark: string;
  thread: string;
};

const PALETTES: Record<string, Palette> = {
  // Marrón rojizo claro del camionero del video, con zonas color suela
  marron: { base: '#7a3c1d', light: '#b8743a', dark: '#3f1c0d', thread: '#eadfc8' },
  // Chocolate casi negro, con un toque rojizo, del imperial del video
  chocolate: { base: '#2a1611', light: '#4b2a1f', dark: '#140a07', thread: '#d9c7b5' },
  negro: { base: '#1c1a19', light: '#34302d', dark: '#0c0b0b', thread: '#d2cabd' },
};

type Spec = {
  /** Perfil exterior del cuerpo: [radio, altura], de abajo hacia la boca. */
  outer: [number, number][];
  /** Ángulo de la primera pata (0 = de frente). */
  legPhase: number;
  /** Virola de acero: radio de la boca, radio de afuera, alto del borde y tope. */
  virola: { inner: number; outer: number; bottom: number; top: number };
  /** Guarda de alpaca grabada (imperial): desde y hasta qué altura. */
  guarda?: { from: number; to: number; r: number };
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
    legPhase: Math.PI / 4,
    virola: { inner: 0.0365, outer: 0.0497, bottom: 0.1122, top: 0.1178 },
    gloss: 0.55,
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
      [0.0546, 0.0645],
      [0.0516, 0.072],
      [0.0494, 0.0775],
      [0.0488, 0.085],
      [0.0488, 0.1],
      [0.0488, 0.112],
    ],
    legPhase: 0,
    virola: { inner: 0.0405, outer: 0.0518, bottom: 0.1055, top: 0.1198 },
    guarda: { from: 0.0775, to: 0.1058, r: 0.0503 },
    gloss: 0.8,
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

/** Cuero lustrado: base, paneles más claros donde se estira y pliegues oscuros. */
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
  // Panel claro en el medio de cada gajo, sobre todo en la panza
  for (let k = 0; k < 4; k++) {
    for (const off of [-1, 0, 1]) {
      const cx = ((k + 0.5) / 4 + off) * w;
      const g = ctx.createRadialGradient(cx, h * 0.62, 4, cx, h * 0.6, w * 0.13);
      g.addColorStop(0, p.light);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = g;
      ctx.fillRect(cx - w * 0.15, 0, w * 0.3, h);
    }
  }
  ctx.globalAlpha = 1;
  // Manchas del teñido a mano
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = r() > 0.5 ? p.light : p.dark;
    ctx.globalAlpha = 0.05 + r() * 0.12;
    ctx.beginPath();
    ctx.ellipse(r() * w, r() * h, 8 + r() * 50, 5 + r() * 26, r() * 3, 0, 7);
    ctx.fill();
  }
  // Más oscuro contra las costuras (u = k/4) y en los pliegues de abajo
  for (let k = 0; k <= 4; k++) {
    const cx = (k / 4) * w;
    const g = ctx.createLinearGradient(cx - w * 0.06, 0, cx + w * 0.06, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, p.dark);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = g;
    ctx.fillRect(cx - w * 0.06, 0, w * 0.12, h);
  }
  const v = ctx.createLinearGradient(0, 0, 0, h);
  v.addColorStop(0, p.dark);
  v.addColorStop(0.08, 'rgba(0,0,0,0)');
  v.addColorStop(0.82, 'rgba(0,0,0,0)');
  v.addColorStop(1, p.dark);
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
  // Poros finos
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,240,220,0.06)';
    ctx.fillRect(r() * w, r() * h, 1 + r(), 1 + r());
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
 * Guarda de alpaca: follaje grabado que cubre toda la banda (dos ramas que se
 * entrelazan, con hojas y rulos), relieve claro sobre fondo picado oscuro.
 */
function paintGuarda(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // Fondo picado (lo hundido del grabado)
  ctx.fillStyle = '#4b4944';
  ctx.fillRect(0, 0, w, h);
  const r = rng(91);
  for (let i = 0; i < 14000; i++) {
    const v = r() > 0.5 ? 60 : 150;
    ctx.fillStyle = `rgba(${v},${v},${v - 6},0.35)`;
    ctx.fillRect(r() * w, r() * h, 1.5, 1.5);
  }
  const relief = '#e4e3de';
  const edge = 'rgba(38,37,33,0.85)';
  // Filetes lisos arriba y abajo
  ctx.fillStyle = relief;
  ctx.fillRect(0, 0, w, h * 0.07);
  ctx.fillRect(0, h * 0.93, w, h * 0.07);
  const waves = 10;
  const seg = w / waves;
  const stem = (phase: number) => (x: number) =>
    h * 0.5 + Math.sin((x / w) * waves * Math.PI * 2 + phase) * h * 0.3;
  /** Hoja alargada en relieve, con nervadura. */
  const leaf = (x: number, y: number, len: number, wid: number, rot: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-len / 2, 0);
    ctx.quadraticCurveTo(0, -wid, len / 2, 0);
    ctx.quadraticCurveTo(0, wid, -len / 2, 0);
    ctx.fillStyle = relief;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-len / 2, 0);
    ctx.lineTo(len / 2.4, 0);
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  };
  // Hileras de hojitas contra los filetes, para que el grabado llene la banda
  for (const [y, dir] of [
    [h * 0.15, 1],
    [h * 0.85, -1],
  ] as const) {
    for (let x = seg * 0.1; x < w; x += seg * 0.2) {
      leaf(x, y, seg * 0.16, h * 0.06, dir * (0.5 + r() * 0.3));
    }
  }
  for (const phase of [0, Math.PI]) {
    const yAt = stem(phase);
    // Tallo
    ctx.strokeStyle = relief;
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 3) {
      if (x === 0) ctx.moveTo(x, yAt(x));
      else ctx.lineTo(x, yAt(x));
    }
    ctx.stroke();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Hojas y rulos a lo largo del tallo
    for (let k = 0; k < waves; k++) {
      for (let j = 0; j < 4; j++) {
        const x = (k + (j + 0.5) / 4) * seg;
        const y = yAt(x);
        const slope = Math.atan2(yAt(x + 2) - yAt(x - 2), 4);
        const side = j % 2 === 0 ? -1 : 1;
        leaf(
          x + Math.cos(slope + side * 0.9) * seg * 0.09,
          y + Math.sin(slope + side * 0.9) * seg * 0.09,
          seg * (0.28 + r() * 0.06),
          h * 0.1,
          slope + side * (0.7 + r() * 0.4)
        );
      }
      // Rulo en la cresta de cada onda
      const cx = (k + 0.25) * seg + (phase ? seg / 2 : 0);
      const cy = yAt(cx);
      const up = Math.sin((cx / w) * waves * Math.PI * 2 + phase) > 0 ? 1 : -1;
      ctx.strokeStyle = relief;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy - up * h * 0.13, h * 0.07, 0, Math.PI * 1.7);
      ctx.stroke();
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  // Brillo suave del metal arriba y abajo
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0.18)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.06)');
  g.addColorStop(1, 'rgba(255,255,255,0.12)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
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
  const curve = new THREE.SplineCurve(spec.outer.map(([x, y]) => new THREE.Vector2(x, y)));
  const outer = curve.getSpacedPoints(64);
  const rb = (y: number) => radiusOf(outer, y);
  /** Altura de la panza por debajo, a una distancia del centro. */
  const under = (d: number) => {
    for (let i = 1; i < outer.length; i++) {
      if (outer[i].x >= d) {
        const a = outer[i - 1];
        const b = outer[i];
        return a.y + ((b.y - a.y) * (d - a.x)) / Math.max(b.x - a.x, 1e-6);
      }
    }
    return outer[0].y;
  };
  const { virola } = spec;
  const top = virola.top;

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
  const strapMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(palette.base).lerp(new THREE.Color(palette.dark), 0.35),
    roughness: 0.5,
    clearcoat: spec.gloss * 0.8,
    clearcoatRoughness: 0.3,
  });
  const threadMat = new THREE.MeshStandardMaterial({ color: palette.thread, roughness: 0.8 });
  g.add(new THREE.Mesh(new THREE.LatheGeometry(outer, 96), leatherMat));

  // ── Interior de calabaza (lo que se ve por la boca) ──
  const cavity: THREE.Vector2[] = [];
  const floorY = spec.outer[0][1] + 0.009;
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
    color: '#b4b8bc',
    metalness: 1,
    roughness: 0.24,
    side: THREE.DoubleSide,
  });
  const vr = [
    [virola.inner, top - 0.01],
    [virola.inner, top - 0.0005],
    [virola.inner + 0.0005, top],
    [virola.outer - 0.0006, top],
    [virola.outer, top - 0.0006],
    [virola.outer, virola.bottom + 0.0006],
    [virola.outer - 0.0008, virola.bottom],
    [rb(virola.bottom) - 0.001, virola.bottom],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(vr, 96), steel));

  // ── Guarda de alpaca grabada (imperial) ──
  if (spec.guarda) {
    const { from, to, r } = spec.guarda;
    const tex = canvasTexture(2048, 256, paintGuarda);
    const alpaca = new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: tex,
      bumpScale: 1.6,
      color: '#f2f2ee',
      metalness: 1,
      roughness: 0.3,
      side: THREE.DoubleSide,
    });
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

  // ── Costuras, patas y pespuntes ──
  const stitchGeo = new THREE.CapsuleGeometry(0.0004, 0.0017, 2, 6);
  const stitches: THREE.Matrix4[] = [];
  const yAxis = new THREE.Vector3(0, 1, 0);
  /** Una puntada sobre la superficie, orientada según la costura. */
  const stitch = (at: THREE.Vector3, along: THREE.Vector3) => {
    const q = new THREE.Quaternion().setFromUnitVectors(yAxis, along.clone().normalize());
    stitches.push(new THREE.Matrix4().compose(at, q, new THREE.Vector3(1, 1, 1)));
  };
  const onBody = (a: number, y: number, lift = 0) => {
    const r = rb(y) + lift;
    return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
  };
  const seamTop = (spec.guarda?.from ?? virola.bottom) - 0.001;
  const legRoot = 0.04;
  for (let k = 0; k < 4; k++) {
    const a = spec.legPhase + (k * Math.PI) / 2;
    const radial = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const lateral = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));

    // Costura en relieve: dos bordes de cuero que se juntan, de la virola a la pata
    const seamPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const y = seamTop + ((legRoot - seamTop) * i) / 16;
      seamPts.push(onBody(a, y, 0.0006));
    }
    const seam = new THREE.CatmullRomCurve3(seamPts);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(seam, 48, 0.0021, 8), strapMat));
    // Pespunte a los dos lados: puntadas de ~2 mm cada ~4,5 mm
    const nSeam = Math.round(seam.getLength() / 0.0045);
    for (let i = 1; i < nSeam; i++) {
      const t = i / nSeam;
      const pt = seam.getPoint(t);
      const tan = seam.getTangent(t);
      for (const side of [-1, 1]) {
        const off = lateral.clone().multiplyScalar(side * 0.0032);
        const at = pt.clone().add(off);
        const r = rb(at.y) + 0.0005;
        const h = Math.hypot(at.x, at.z);
        at.x *= r / h;
        at.z *= r / h;
        stitch(at, tan);
      }
    }

    // Pata: tira pegada al cuerpo hasta abajo, una puntita que asoma y apoya en
    // la mesa, y por debajo se cruza con las otras (pegada a la calabaza)
    const foot = rb(0.012) + 0.0065;
    const legPts = [
      [rb(legRoot) + 0.0012, legRoot],
      [rb(0.028) + 0.0016, 0.028],
      [rb(0.018) + 0.0022, 0.018],
      [rb(0.011) + 0.0042, 0.0085],
      [foot, 0.0028],
      [foot - 0.006, 0.0024],
      [0.026, under(0.026) - 0.0018],
      [0.013, under(0.013) - 0.0018],
      [0.0, under(0) - 0.0018],
    ].map(([d, y]) => radial.clone().multiplyScalar(d).setY(y));
    const legCurve = new THREE.CatmullRomCurve3(legPts);
    g.add(new THREE.Mesh(strapGeometry(legCurve, lateral, 0.0095, 0.0042), strapMat));
    // Pespunte por el borde de la pata (la parte que se ve de costado)
    for (let i = 1; i < 6; i++) {
      const t = (i / 6) * 0.42;
      const pt = legCurve.getPoint(t);
      const tan = legCurve.getTangent(t);
      for (const side of [-1, 1]) {
        stitch(pt.clone().addScaledVector(lateral, side * 0.0049), tan);
      }
    }

    // Pespunte curvo entre esta pata y la siguiente (borde del cuero de abajo)
    const u: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const y = 0.036 - Math.sin(t * Math.PI) * 0.016;
      u.push(onBody(a + t * (Math.PI / 2), y, 0.0004));
    }
    const uc = new THREE.CatmullRomCurve3(u);
    const nU = Math.round(uc.getLength() / 0.0045);
    for (let i = 2; i < nU - 1; i++) {
      const t = i / nU;
      stitch(uc.getPoint(t), uc.getTangent(t));
    }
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
    strapMat.color.set(palette.base).lerp(new THREE.Color(palette.dark), 0.35);
    threadMat.color.set(palette.thread);
  };

  return { group: g, profile: cavity, top, setColor };
}
