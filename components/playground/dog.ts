/**
 * La perrita de la casa (Cala): mestiza de galgo, negra, con la pechera blanca,
 * la mano izquierda y los dedos de atrás blancos, hocico canoso, orejas a medio
 * doblar y collar rosa con chapita violeta. Da vueltas, se sienta y se echa en
 * su almohadón. Todo por código, en low poly (caras planas) y con animación.
 */
import * as THREE from 'three/webgpu';

import { canvasTexture, rng, std } from './models';

const WHITE = '#efece4';

// ─── Almohadón ──────────────────────────────────────────────────────────────

function cushionTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#3d5d93';
    ctx.fillRect(0, 0, w, h);
    const r = rng(77);
    // Rayas horizontales pintadas a mano
    ctx.strokeStyle = 'rgba(210,225,245,0.75)';
    ctx.lineCap = 'round';
    for (let y = 30; y < h * 0.62; y += 26) {
      ctx.lineWidth = 3 + r() * 3;
      ctx.beginPath();
      ctx.moveTo(10 + r() * 30, y + r() * 4);
      ctx.lineTo(w * 0.55 + r() * 40, y + r() * 4);
      ctx.stroke();
    }
    // Franja vertical doble
    ctx.lineWidth = 4;
    for (const x of [w * 0.62, w * 0.66]) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    // Rayitas cortas en el resto
    for (let y = 18; y < h; y += 22) {
      for (let x = w * 0.7; x < w; x += 30) {
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + r() * 6, y);
        ctx.lineTo(x + 12 + r() * 6, y);
        ctx.stroke();
      }
    }
    for (let y = h * 0.66; y < h; y += 24) {
      for (let x = 14; x < w * 0.58; x += 34) {
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + r() * 6, y);
        ctx.lineTo(x + 14 + r() * 6, y);
        ctx.stroke();
      }
    }
  });
}

/** Almohadón azul con rayas blancas y una mantita amarilla en un costado. */
export function buildDogBed() {
  const g = new THREE.Group();
  const W = 0.95;
  const D = 0.7;
  const H = 0.13;
  // Almohadón mullido: caja con las esquinas y la parte de arriba redondeadas
  const geo = new THREE.BoxGeometry(W, H, D, 24, 6, 18);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const ex = Math.abs(x) / (W / 2);
    const ez = Math.abs(z) / (D / 2);
    const edge = Math.max(ex, ez);
    // Se infla al centro y se baja en los bordes
    const puff = y > 0 ? (1 - Math.pow(edge, 4)) * 0.035 : 0;
    const pinch = y > 0 ? Math.pow(edge, 6) * 0.03 : 0;
    p.setXYZ(i, x * (1 - pinch * 0.4), y + puff - pinch, z * (1 - pinch * 0.4));
  }
  geo.translate(0, H / 2, 0);
  geo.computeVertexNormals();
  const bed = new THREE.Mesh(geo, std('#ffffff', { map: cushionTexture(), roughness: 0.95 }));
  g.add(bed);
  // Mantita arrugada en la esquina de atrás
  const blanket = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 20, 12),
    std('#d9cf8a', { roughness: 1 })
  );
  blanket.scale.set(1.3, 0.35, 0.8);
  blanket.position.set(W * 0.3, H + 0.03, -D * 0.28);
  g.add(blanket);
  return { group: g, top: H + 0.03 };
}

// ─── Perrita ────────────────────────────────────────────────────────────────
//
// Low poly: cada parte es un "loft" de secciones de pocos lados (caras planas)
// y el color va por cara, así las manchas blancas y el hocico canoso quedan
// recortados en facetas, como el resto del modelo.

type V3 = THREE.Vector3;
type Section = { c: V3; w: number; h: number };
type Paint = (c: V3, n: V3) => string;

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Sección a partir del borde de arriba y de abajo (eje y) en una posición z. */
const sec = (z: number, top: number, bot: number, w: number, x = 0): Section => ({
  c: v3(x, (top + bot) / 2, z),
  w,
  h: (top - bot) / 2,
});

/** Ruido fijo por posición (0..1), para bordes irregulares de las manchas. */
function hash(p: V3) {
  const s = Math.sin(p.x * 127.1 + p.y * 311.7 + p.z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Tubo facetado que pasa por los centros de `sections`. `w` es el semiancho
 * sobre el eje lateral y `h` la semialtura sobre el eje "arriba" de la sección.
 */
function loft(sections: Section[], sides = 8, twist = Math.PI / 8) {
  const pos: number[] = [];
  const idx: number[] = [];
  const n = sections.length;
  const up = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = sections[Math.max(0, i - 1)].c;
    const b = sections[Math.min(n - 1, i + 1)].c;
    const t = b.clone().sub(a).normalize();
    up.set(0, 1, 0);
    if (Math.abs(t.y) > 0.8) up.set(0, 0, 1);
    const u = up.clone().cross(t).normalize();
    const v = t.clone().cross(u).normalize();
    const { c, w, h } = sections[i];
    for (let k = 0; k < sides; k++) {
      const ang = (k / sides) * Math.PI * 2 + twist;
      const p = c
        .clone()
        .addScaledVector(u, Math.cos(ang) * w)
        .addScaledVector(v, Math.sin(ang) * h);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const a = i * sides + k;
      const b = i * sides + ((k + 1) % sides);
      const c = a + sides;
      const d = b + sides;
      idx.push(a, b, c, b, d, c);
    }
  }
  // Tapas
  const c0 = sections[0].c;
  const c1 = sections[n - 1].c;
  const s0 = pos.length / 3;
  pos.push(c0.x, c0.y, c0.z, c1.x, c1.y, c1.z);
  for (let k = 0; k < sides; k++) {
    const k1 = (k + 1) % sides;
    idx.push(s0, k1, k);
    idx.push(s0 + 1, (n - 1) * sides + k, (n - 1) * sides + k1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** Pasa la geometría a caras sueltas y pinta cada una según su centro. */
function painted(geo: THREE.BufferGeometry, paint: Paint) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  const p = g.attributes.position as THREE.BufferAttribute;
  const nrm = g.attributes.normal as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Vector3();
  const nn = new THREE.Vector3();
  const color = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    c.set(0, 0, 0);
    for (let j = 0; j < 3; j++) c.add(v3(p.getX(i + j), p.getY(i + j), p.getZ(i + j)));
    c.multiplyScalar(1 / 3);
    nn.set(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
    color.set(paint(c, nn)).convertSRGBToLinear();
    for (let j = 0; j < 3; j++) col.set([color.r, color.g, color.b], (i + j) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

const FUR = '#1c1c20';
const FUR_HI = '#2b2b31';
const GREY = '#8d8a83';

/** Negro con alguna faceta apenas más clara: el brillo del pelo corto. */
const furPaint: Paint = (c) => (hash(c) > 0.82 ? FUR_HI : FUR);

/** Hueso (la chapita con el nombre). */
function boneShape() {
  const s = new THREE.Shape();
  const W = 0.017;
  const H = 0.0075;
  const R = 0.0062;
  s.moveTo(-W, -H);
  s.lineTo(W, -H);
  s.absarc(W, -H + R * 0.2, R, -Math.PI / 2, Math.PI / 2, false);
  s.absarc(W, H - R * 0.2, R, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(-W, H);
  s.absarc(-W, H - R * 0.2, R, Math.PI / 2, (3 * Math.PI) / 2, false);
  s.absarc(-W, -H + R * 0.2, R, Math.PI / 2, (3 * Math.PI) / 2, false);
  return s;
}

type Leg = {
  hip: THREE.Group;
  knee: THREE.Group;
  hock: THREE.Group | null;
  phase: number;
  front: boolean;
  side: number;
};

export class Dog {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private neck = new THREE.Group();
  private head = new THREE.Group();
  private ears: THREE.Group[] = [];
  private tail: THREE.Group[] = [];
  private legs: Leg[] = [];
  private t = 0;
  private walk = 0;
  private lie = 0;
  private sit = 0;
  private lieT = 0;
  private target = new THREE.Vector3();
  private state: 'walk' | 'stand' | 'toBed' | 'lie' | 'sit' = 'stand';
  private timer = 1.5;
  private r = rng(5);

  constructor(
    private bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    private bed: { pos: THREE.Vector3; top: number; yaw: number },
    private avoid: (p: THREE.Vector3) => boolean
  ) {
    const fur = std('#ffffff', {
      vertexColors: true,
      flatShading: true,
      roughness: 0.5,
      metalness: 0.05,
    });
    const flat = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
      std(color, { flatShading: true, ...o });
    const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      return m;
    };
    const furMesh = (geo: THREE.BufferGeometry, paint: Paint = furPaint) =>
      mesh(painted(geo, paint), fur);

    // ── Tronco (eje z = adelante). Pecho hondo, cintura recogida, grupa redonda.
    const torso = loft(
      [
        sec(-0.315, 0.035, -0.015, 0.026),
        sec(-0.29, 0.062, -0.06, 0.056),
        sec(-0.22, 0.078, -0.098, 0.074),
        sec(-0.13, 0.07, -0.068, 0.07),
        sec(-0.03, 0.074, -0.085, 0.074),
        sec(0.07, 0.085, -0.16, 0.088),
        sec(0.16, 0.095, -0.19, 0.094),
        sec(0.215, 0.104, -0.172, 0.09),
        sec(0.255, 0.11, -0.13, 0.078),
        sec(0.285, 0.112, -0.07, 0.056),
      ],
      10
    );
    this.body.add(
      furMesh(torso, (c, n) => {
        // Pechera blanca: mancha vertical irregular entre las patas de adelante
        const wob = hash(v3(0, Math.round(c.y * 60), 0)) * 0.012;
        if (
          c.z > 0.22 &&
          n.z > 0.35 &&
          n.y > -0.6 &&
          Math.abs(c.x + 0.004) < 0.016 + wob &&
          c.y < -0.04 &&
          c.y > -0.16
        )
          return WHITE;
        // Manchita en la panza
        if (c.y < -0.08 && c.z > -0.02 && c.z < 0.06 && Math.abs(c.x) < 0.03) return '#e6e2d8';
        return furPaint(c, n);
      })
    );

    // ── Cuello: sale de la cruz hacia arriba y adelante
    this.neck.position.set(0, 0.06, 0.24);
    this.neck.rotation.x = 0.55;
    const neckGeo = loft(
      [
        { c: v3(0, -0.03, -0.01), w: 0.066, h: 0.085 },
        { c: v3(0, 0.05, 0), w: 0.058, h: 0.066 },
        { c: v3(0, 0.1, 0.003), w: 0.053, h: 0.057 },
        { c: v3(0, 0.14, -0.004), w: 0.05, h: 0.052 },
      ],
      8
    );
    this.neck.add(
      furMesh(neckGeo, (c, n) =>
        // La pechera sube un poco por adelante del cuello
        n.z > 0.6 && c.y < -0.02 && Math.abs(c.x) < 0.015 ? WHITE : furPaint(c, n)
      )
    );
    // Collar rosa ancho, de cinta, con ojalitos y la chapita violeta
    const collar = mesh(
      new THREE.CylinderGeometry(0.054, 0.057, 0.03, 10, 1, true),
      flat('#f0287f', { roughness: 0.75, side: THREE.DoubleSide })
    );
    collar.position.set(0, 0.1, 0.002);
    collar.rotation.x = 0.12;
    this.neck.add(collar);
    const metal = flat('#c9c9cf', { metalness: 0.8, roughness: 0.3 });
    for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) {
      const ojal = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 6), metal);
      ojal.rotation.z = Math.PI / 2;
      ojal.position.set(Math.sin(a + Math.PI / 2) * 0.057, 0.1, Math.cos(a + Math.PI / 2) * 0.057);
      ojal.lookAt(ojal.position.clone().multiplyScalar(3).setY(0.1));
      ojal.rotateX(Math.PI / 2);
      this.neck.add(ojal);
    }
    const ring = mesh(new THREE.TorusGeometry(0.007, 0.0018, 4, 8), metal);
    ring.position.set(0, 0.078, 0.062);
    this.neck.add(ring);
    const chapa = mesh(
      new THREE.ExtrudeGeometry(boneShape(), {
        depth: 0.003,
        bevelEnabled: false,
        curveSegments: 3,
      }),
      flat('#8f5bd6', { metalness: 0.55, roughness: 0.35 })
    );
    chapa.position.set(0, 0.061, 0.064);
    chapa.rotation.x = -0.15;
    this.neck.add(chapa);
    this.body.add(this.neck);

    // ── Cabeza: cráneo ancho y plano, stop suave, hocico largo y fino
    this.head.position.set(0, 0.17, 0.0);
    this.head.scale.setScalar(1.27);
    this.head.rotation.x = -0.3;
    const headGeo = loft(
      [
        sec(-0.06, 0.03, -0.02, 0.03),
        sec(-0.035, 0.056, -0.047, 0.051),
        sec(0.01, 0.062, -0.055, 0.057),
        sec(0.05, 0.05, -0.054, 0.048),
        sec(0.085, 0.028, -0.054, 0.038),
        sec(0.14, 0.018, -0.05, 0.032),
        sec(0.18, 0.011, -0.044, 0.027),
        sec(0.197, 0.003, -0.034, 0.02),
      ],
      8
    );
    this.head.add(
      furMesh(headGeo, (c, n) => {
        // Hocico y labios canosos (abajo y a los costados de la trompa)
        // Hocico y labios canosos: más gris hacia la punta y abajo
        const g = (c.z - 0.07) * 6 + (-0.012 - c.y) * 25 + hash(c) * 0.6;
        if (c.z > 0.07 && g > 1.1) return GREY;
        if (c.z > 0.05 && g > 0.6) return '#4a4946';
        return furPaint(c, n);
      })
    );
    const nose = mesh(
      new THREE.IcosahedronGeometry(0.021, 0),
      flat('#060606', { roughness: 0.25 })
    );
    nose.scale.set(1.05, 0.75, 0.8);
    nose.position.set(0, 0.0, 0.198);
    this.head.add(nose);
    const iris = flat('#b8621c', { roughness: 0.15 });
    const pupil = flat('#050505', { roughness: 0.1 });
    for (const s of [-1, 1]) {
      const e = mesh(new THREE.IcosahedronGeometry(0.0115, 0), iris);
      e.position.set(s * 0.031, 0.021, 0.064);
      e.scale.set(0.8, 0.9, 0.8);
      const p = mesh(new THREE.IcosahedronGeometry(0.0058, 0), pupil);
      p.position.set(s * 0.034, 0.021, 0.071);
      this.head.add(e, p);

      // Orejas semierguidas: la base parada y la punta doblada hacia adelante/afuera
      const ear = new THREE.Group();
      ear.position.set(s * 0.04, 0.042, -0.028);
      ear.scale.setScalar(1.2);
      ear.rotation.set(-0.3, s * 0.3, s * -0.75);
      const earMat = flat(FUR, { roughness: 0.55 });
      const innerMat = flat('#5e3d32', { roughness: 0.8, side: THREE.DoubleSide });
      const slab = (shape: THREE.Shape) =>
        new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: false }).translate(
          0,
          0,
          -0.003
        );
      // Base parada: trapecio corto
      const base = new THREE.Shape();
      base.moveTo(-0.03, 0);
      base.lineTo(0.028, 0);
      base.lineTo(0.024, 0.022);
      base.lineTo(-0.026, 0.024);
      base.closePath();
      const baseIn = new THREE.Shape();
      baseIn.moveTo(-0.018, 0.003);
      baseIn.lineTo(0.017, 0.003);
      baseIn.lineTo(0.015, 0.021);
      baseIn.lineTo(-0.016, 0.022);
      baseIn.closePath();
      const inner = mesh(new THREE.ShapeGeometry(baseIn), innerMat);
      inner.position.z = 0.0035;
      ear.add(mesh(slab(base), earMat), inner);
      // Solapa: se dobla hacia adelante y cae hacia afuera (oreja "rosa")
      const fold = new THREE.Group();
      fold.position.set(-0.001, 0.023, 0);
      fold.rotation.set(2.35, 0, s * 0.3);
      const flap = new THREE.Shape();
      flap.moveTo(-0.027, 0);
      flap.lineTo(0.025, 0);
      flap.lineTo(0.016, 0.034);
      flap.lineTo(0.002, 0.058);
      flap.lineTo(-0.014, 0.036);
      flap.closePath();
      fold.add(mesh(slab(flap), earMat));
      ear.add(fold);
      this.ears.push(ear);
      this.head.add(ear);
    }
    this.neck.add(this.head);

    // ── Cola larga y fina, en tres tramos, con punta negra
    let parent: THREE.Object3D = this.body;
    const tailLen = [0.125, 0.115, 0.1];
    const tailR = [0.017, 0.012, 0.008, 0.004];
    for (let i = 0; i < 3; i++) {
      const seg = new THREE.Group();
      seg.position.set(0, i === 0 ? 0.03 : tailLen[i - 1], i === 0 ? -0.3 : 0);
      const geo = loft(
        [
          { c: v3(0, 0, 0), w: tailR[i], h: tailR[i] },
          { c: v3(0, tailLen[i], 0), w: tailR[i + 1], h: tailR[i + 1] },
        ],
        6
      );
      seg.add(furMesh(geo));
      parent.add(seg);
      this.tail.push(seg);
      parent = seg;
    }

    // ── Patas. Izquierda de la perrita = +x (mira hacia +z).
    //    Blancas: la mano izquierda (media con pintitas) y los dedos de las de atrás.
    const toes =
      (white: number, speck: boolean): Paint =>
      (c, n) => {
        if (c.y < white) {
          if (speck && hash(c) > 0.78) return FUR;
          return WHITE;
        }
        return furPaint(c, n);
      };
    const foot = (paint: Paint) => {
      const geo = loft(
        [
          { c: v3(0, 0.013, -0.018), w: 0.017, h: 0.012 },
          { c: v3(0, 0.014, 0.008), w: 0.022, h: 0.015 },
          { c: v3(0, 0.01, 0.036), w: 0.018, h: 0.01 },
        ],
        6
      );
      return furMesh(geo, paint);
    };

    const frontLeg = (side: number, paint: Paint, phase: number) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.057, -0.02, 0.19);
      // Paleta + brazo: ancho arriba, se afina hacia el codo
      const upper = loft(
        [
          { c: v3(0, 0.05, 0.015), w: 0.03, h: 0.05 },
          { c: v3(0, -0.04, -0.005), w: 0.032, h: 0.042 },
          { c: v3(0, -0.15, -0.012), w: 0.022, h: 0.026 },
        ],
        8
      );
      hip.add(
        furMesh(upper, (c, n) =>
          // Manchita blanca en el codo izquierdo
          side > 0 && c.y < -0.12 && n.z < -0.3 ? '#e6e2d8' : furPaint(c, n)
        )
      );
      const knee = new THREE.Group();
      knee.position.set(0, -0.15, -0.012);
      const lower = loft(
        [
          { c: v3(0, 0.01, 0), w: 0.022, h: 0.024 },
          { c: v3(0, -0.12, 0.002), w: 0.017, h: 0.019 },
          { c: v3(0, -0.165, 0.008), w: 0.015, h: 0.016 },
          { c: v3(0, -0.2, 0.018), w: 0.017, h: 0.017 },
        ],
        6
      );
      knee.add(furMesh(lower, paint));
      const f = foot(paint);
      f.position.set(0, -0.21, 0.015);
      knee.add(f);
      hip.add(knee);
      this.body.add(hip);
      this.legs.push({ hip, knee, hock: null, phase, front: true, side });
    };

    const hindLeg = (side: number, paint: Paint, phase: number) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.055, -0.01, -0.22);
      // Muslo ancho, en diagonal hacia adelante
      const thigh = loft(
        [
          { c: v3(0, 0.06, -0.02), w: 0.04, h: 0.062 },
          { c: v3(0, -0.04, 0.02), w: 0.042, h: 0.062 },
          { c: v3(0, -0.15, 0.05), w: 0.022, h: 0.03 },
        ],
        8
      );
      hip.add(furMesh(thigh));
      const knee = new THREE.Group();
      knee.position.set(0, -0.15, 0.05);
      const shin = loft(
        [
          { c: v3(0, 0.01, 0.0), w: 0.022, h: 0.03 },
          { c: v3(0, -0.07, -0.035), w: 0.016, h: 0.022 },
          { c: v3(0, -0.135, -0.07), w: 0.012, h: 0.016 },
        ],
        6
      );
      knee.add(furMesh(shin));
      const hock = new THREE.Group();
      hock.position.set(0, -0.135, -0.07);
      const meta = loft(
        [
          { c: v3(0, 0.01, -0.004), w: 0.013, h: 0.018 },
          { c: v3(0, -0.07, 0.004), w: 0.012, h: 0.014 },
          { c: v3(0, -0.085, 0.01), w: 0.014, h: 0.015 },
        ],
        6
      );
      hock.add(furMesh(meta, paint));
      const f = foot(paint);
      f.position.set(0, -0.098, 0.006);
      hock.add(f);
      knee.add(hock);
      hip.add(knee);
      this.body.add(hip);
      this.legs.push({ hip, knee, hock, phase, front: false, side });
    };

    frontLeg(1, toes(-0.15, true), 0);
    frontLeg(-1, toes(-0.205, false), Math.PI);
    hindLeg(1, toes(-0.085, false), Math.PI + 0.6);
    hindLeg(-1, toes(-0.09, false), 0.6);

    this.group.add(this.body);
    this.group.position.copy(bed.pos);
    this.pickTarget();
  }

  private pickTarget() {
    const { minX, maxX, minZ, maxZ } = this.bounds;
    for (let k = 0; k < 20; k++) {
      this.target.set(minX + this.r() * (maxX - minX), 0, minZ + this.r() * (maxZ - minZ));
      if (!this.avoid(this.target)) return;
    }
  }

  update(dt: number) {
    this.t += dt;
    const pos = this.group.position;
    this.timer -= dt;

    if (this.state === 'lie' || this.state === 'sit') {
      this.lieT -= dt;
      if (this.lieT <= 0) {
        this.state = 'stand';
        this.timer = 1;
      }
    }
    const lieGoal = this.state === 'lie' ? 1 : 0;
    const sitGoal = this.state === 'sit' ? 1 : 0;
    this.lie += THREE.MathUtils.clamp(lieGoal - this.lie, -dt * 1.5, dt * 1.2);
    this.sit += THREE.MathUtils.clamp(sitGoal - this.sit, -dt * 2, dt * 1.6);

    let moving = false;
    if (this.state === 'walk' || this.state === 'toBed') {
      const goal = this.state === 'toBed' ? this.bed.pos : this.target;
      const to = new THREE.Vector3(goal.x - pos.x, 0, goal.z - pos.z);
      const dist = to.length();
      if (dist < 0.06) {
        if (this.state === 'toBed') {
          this.state = 'lie';
          this.lieT = 9 + this.r() * 8;
        } else {
          this.state = 'stand';
          this.timer = 1.5 + this.r() * 3;
        }
      } else {
        const want = Math.atan2(to.x, to.z);
        let d = want - this.group.rotation.y;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        this.group.rotation.y += THREE.MathUtils.clamp(d, -2.4 * dt, 2.4 * dt);
        const speed = Math.abs(d) > 1 ? 0.12 : 0.42;
        const step = Math.min(dist, speed * dt);
        const next = pos
          .clone()
          .add(
            new THREE.Vector3(
              Math.sin(this.group.rotation.y),
              0,
              Math.cos(this.group.rotation.y)
            ).multiplyScalar(step)
          );
        if (this.avoid(next) && this.state === 'walk') {
          this.pickTarget();
        } else {
          pos.copy(next);
          moving = true;
        }
      }
    } else if (this.state === 'stand' && this.timer <= 0) {
      const roll = this.r();
      if (roll < 0.25) {
        this.state = 'toBed';
      } else if (roll < 0.45) {
        // Se sienta un ratito a mirar
        this.state = 'sit';
        this.lieT = 4 + this.r() * 5;
      } else {
        this.state = 'walk';
        this.pickTarget();
      }
    }

    // Altura: sobre el almohadón cuando está cerca de él
    const onBed = Math.hypot(pos.x - this.bed.pos.x, pos.z - this.bed.pos.z) < 0.45;
    const baseY = onBed ? this.bed.top * Math.min(1, this.lie + 0.6) : 0;
    pos.y += (baseY - pos.y) * Math.min(1, dt * 6);

    // Ciclo de caminata
    this.walk += (moving ? 1 : 0) * dt * 9;
    const w = moving ? 1 : 0;
    const lie = this.lie;
    const sit = this.sit;
    const L = THREE.MathUtils.lerp;
    // Inclinación del cuerpo al sentarse (adelante arriba)
    const tilt = -0.75 * sit;
    for (const l of this.legs) {
      const ph = this.walk + l.phase;
      const swing = Math.sin(ph) * (l.front ? 0.42 : 0.38) * w;
      const lift = Math.max(0, -Math.cos(ph)) * w;
      let hip: number;
      let knee: number;
      let hock = 0;
      if (l.front) {
        hip = swing;
        knee = lift * 0.9;
        // Sentada: patas de adelante derechas (compensan la inclinación)
        hip = L(hip, 0.75, sit);
        knee = L(knee, 0, sit);
        // Echada: estiradas hacia adelante sobre el piso
        // Echada como esfinge: codos en el piso y antebrazos hacia adelante
        hip = L(hip, -0.05, lie);
        knee = L(knee, -1.5, lie);
      } else {
        hip = swing;
        knee = lift * 0.5;
        hock = -lift * 0.5;
        // Sentada: muslo hacia adelante, garrón y pie apoyados
        hip = L(hip, -0.3, sit);
        knee = L(knee, 2.0, sit);
        hock = L(hock, -0.9, sit);
        // Echada: plegadas al costado
        hip = L(hip, -1.25, lie);
        knee = L(knee, 2.55, lie);
        hock = L(hock, -1.25, lie);
      }
      l.hip.rotation.x = hip;
      l.hip.rotation.z = l.side * (l.front ? 0.04 * lie : 0.3 * sit) + (l.front ? 0 : 0.3 * lie);
      l.knee.rotation.x = knee;
      if (l.hock) l.hock.rotation.x = hock;
    }
    // Cuerpo: baja al echarse o sentarse; cabecea un poco al caminar
    const standY = 0.385 + Math.abs(Math.sin(this.walk)) * 0.008 * w;
    this.body.position.y = L(L(standY, 0.245, sit), 0.185, lie);
    this.body.position.z = 0;
    this.body.rotation.x = tilt;
    // Echada, la cadera se vuelca un poco hacia un costado
    this.body.rotation.z = -0.12 * lie;
    // Cuello y cabeza: al caminar adelante y más bajo; quieta, mira alrededor
    this.neck.rotation.x = L(0.55 + 0.25 * w, 0.75, lie) - tilt * 0.6;
    this.head.rotation.x = L(-0.3 + Math.sin(this.walk * 0.5) * 0.05 * w, -0.55, lie) - tilt * 0.35;
    this.head.rotation.y = Math.sin(this.t * 0.4) * 0.35 * (1 - w);
    this.head.rotation.z = Math.sin(this.t * 0.23) * 0.1 * (1 - w);
    // Orejas: se mueven solas de a ratos
    this.ears.forEach((e, i) => {
      e.rotation.x = -0.3 - Math.max(0, Math.sin(this.t * 0.9 + i * 2) - 0.85) * 2;
    });
    // Cola: cuelga con una curvita; al caminar se menea
    const wag = Math.sin(this.t * (moving ? 9 : 3.5)) * (moving ? 0.45 : 0.15);
    const [t0, t1, t2] = this.tail;
    // Echada o sentada, la cola queda apoyada en el piso y se curva al costado
    const rest = Math.max(lie, sit);
    t0.rotation.x = L(L(-2.75, -2.25, w), -2.3, rest);
    t0.rotation.z = L(wag, 0.3, rest);
    t1.rotation.x = L(0.2, 0.8, rest);
    t1.rotation.z = L(wag * 0.6, 0.35, rest);
    t2.rotation.x = L(0.35, -0.4, rest);
    t2.rotation.z = L(wag * 0.6, 0.35, rest);
  }
}
