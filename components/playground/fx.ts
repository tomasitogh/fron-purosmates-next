/**
 * Efectos visuales del playground: la yerba dentro del mate (relieve + textura
 * pintada según la marca), el punto suave que usan las partículas y el vapor.
 * Todo por código, sin archivos que descargar.
 */
import {
  abs,
  dot as tslDot,
  float,
  mix,
  normalView,
  positionViewDirection,
  pow,
  sin,
  time,
  uv,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

import type { YerbaBrand } from './catalog';
import { canvasTexture, rng } from './models';

// ─── Yerba dentro del mate ──────────────────────────────────────────────────

type YerbaLook = {
  base: string;
  flecks: string[];
  /** Cantidad de palitos claros a la vista. */
  sticks: number;
  /** Trocitos de hierbas de otro verde (yerbas compuestas). */
  herbs?: string[];
};

const CON_PALO: YerbaLook = {
  base: '#8f9550',
  flecks: ['#7c8440', '#9aa25a', '#6f7a3a', '#a8ad62', '#858c45', '#b4b56e'],
  sticks: 620,
};
const SIN_PALO: YerbaLook = {
  base: '#84933f',
  flecks: ['#74862f', '#93a34a', '#667a2c', '#9fae55', '#7d8f38'],
  sticks: 70,
};
const BARBACUA: YerbaLook = {
  base: '#87804a',
  flecks: ['#7a6f3c', '#958c54', '#6c6434', '#a39a60', '#7f7a40', '#5f5a30'],
  sticks: 430,
};
const COMPUESTA: YerbaLook = {
  ...CON_PALO,
  sticks: 420,
  herbs: ['#4f7d3a', '#6b9a4a', '#3f6b35', '#86a85a'],
};

/** Cómo se ve cada yerba (ver "Referencia" en docs/PLAYGROUND.md). */
const LOOKS: Record<YerbaBrand, YerbaLook> = {
  donomar: CON_PALO,
  playadito: CON_PALO,
  rosamonte: CON_PALO,
  cosmico: CON_PALO,
  baldo: SIN_PALO,
  taragui: SIN_PALO,
  kalena: SIN_PALO,
  lamerced: BARBACUA,
  solylluvia: BARBACUA,
  cbse: COMPUESTA,
  pipore: COMPUESTA,
};

const yerbaCache = new Map<YerbaLook, THREE.Texture>();

/** Textura de la yerba vista desde arriba: hojita triturada, polvo y palitos. */
export function yerbaTexture(brand: YerbaBrand) {
  const look = LOOKS[brand];
  const cached = yerbaCache.get(look);
  if (cached) return cached;
  const tex = canvasTexture(512, 512, (ctx, w, h) => {
    const r = rng(31 + look.sticks);
    ctx.fillStyle = look.base;
    ctx.fillRect(0, 0, w, h);
    // Hojitas trituradas de distintos tamaños
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = look.flecks[Math.floor(r() * look.flecks.length)];
      ctx.globalAlpha = 0.55 + r() * 0.45;
      ctx.beginPath();
      ctx.ellipse(r() * w, r() * h, 1.5 + r() * 4.5, 1 + r() * 2.5, r() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const c of look.herbs ?? []) {
      for (let i = 0; i < 260; i++) {
        ctx.fillStyle = c;
        ctx.globalAlpha = 0.7 + r() * 0.3;
        ctx.beginPath();
        ctx.ellipse(r() * w, r() * h, 3 + r() * 5, 1.5 + r() * 2.5, r() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Sombritas entre las hojas: le dan profundidad
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = '#2f3a16';
      ctx.globalAlpha = 0.1 + r() * 0.22;
      ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2);
    }
    // Palitos amarillo pálido
    ctx.lineCap = 'round';
    for (let i = 0; i < look.sticks; i++) {
      const x = r() * w;
      const y = r() * h;
      const a = r() * Math.PI;
      const len = 5 + r() * 15;
      ctx.strokeStyle = ['#d9cf9a', '#cfc08a', '#e3dbb0', '#c4b57c'][Math.floor(r() * 4)];
      ctx.globalAlpha = 0.75 + r() * 0.25;
      ctx.lineWidth = 1.4 + r() * 2.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
    // Polvo fino
    for (let i = 0; i < 7000; i++) {
      ctx.fillStyle = r() > 0.5 ? '#c9cc8a' : '#4f5a24';
      ctx.globalAlpha = 0.25 + r() * 0.3;
      ctx.fillRect(r() * w, r() * h, 1, 1);
    }
    ctx.globalAlpha = 1;
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  yerbaCache.set(look, tex);
  return tex;
}

/** Tinte de la yerba seca (deja la textura tal cual) y mojada (verde musgo). */
export const YERBA_TINT_DRY = new THREE.Color('#ffffff');
export const YERBA_TINT_WET = new THREE.Color('#84ad72');

/**
 * Superficie de la yerba: un disco de radio 1 con relieve granulado. Trae un
 * "morph target" con la montañita: del lado -X la yerba se amontona y del lado
 * +X queda el hueco donde se echa el agua y va la bombilla. El motor mezcla
 * entre las dos formas con `morphTargetInfluences[0]` (0 = recién volcada).
 */
export function yerbaMoundGeometry() {
  const RINGS = 16;
  const SEGS = 56;
  const r = rng(77);
  const flat: number[] = [0, 0, 0];
  const mound: number[] = [0, 0, 0];
  const uv: number[] = [0.5, 0.5];
  const index: number[] = [];

  const grain = (x: number, z: number) =>
    Math.sin(x * 9.1 + z * 4.3) * 0.016 +
    Math.sin(x * 17.7 - z * 13.1 + 1.3) * 0.011 +
    Math.sin(z * 23.3 + x * 5.9 + 0.4) * 0.008;

  for (let i = 1; i <= RINGS; i++) {
    const rad = i / RINGS;
    // Contra la pared del mate no hay relieve: así no asoma por fuera
    const edge = 1 - Math.pow(rad, 5);
    for (let j = 0; j < SEGS; j++) {
      const a = (j / SEGS) * Math.PI * 2;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      const bump = (grain(x, z) + (r() - 0.5) * 0.03) * edge;
      flat.push(x, bump + 0.05 * edge, z);
      // Como en un mate cebado de verdad: la montañita alta contra el fondo
      // (−X) y del lado de quien toma (+X) un pozo hondo y ancho, donde se ve
      // la pared del mate y donde cae el agua. El pozo llega hasta la pared
      // (solo se suaviza un poco ahí); la montaña sí se apaga contra el borde.
      // La mitad del fondo entera es montaña (de pared a pared, hasta la boca)
      // y baja en pendiente hacia el pozo de la mitad de adelante.
      const sx = Math.min(1, Math.max(0, (x + 0.25) / 0.75));
      const hill = 0.62 * (1 - sx * sx * (3 - 2 * sx));
      const hole = 0.72 * Math.exp(-((x - 0.6) ** 2 + 0.9 * z * z) / 0.2);
      const holeEdge = 1 - 0.45 * Math.pow(rad, 6);
      // La montaña sube pegada a la pared del fondo (no se apaga contra ella)
      const hillEdge = 1 - 0.5 * Math.pow(rad, 6);
      mound.push(x, bump * 1.4 + hill * hillEdge - hole * holeEdge, z);
      uv.push(x * 0.5 + 0.5, z * 0.5 + 0.5);
    }
  }
  // Abanico central + anillos
  for (let j = 0; j < SEGS; j++) index.push(0, 1 + ((j + 1) % SEGS), 1 + j);
  for (let i = 0; i < RINGS - 1; i++) {
    for (let j = 0; j < SEGS; j++) {
      const a = 1 + i * SEGS + j;
      const b = 1 + i * SEGS + ((j + 1) % SEGS);
      const c = a + SEGS;
      const d = b + SEGS;
      index.push(a, b, c, b, d, c);
    }
  }

  const build = (pos: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  const geo = build(flat);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  // Forma base (disco unitario) para `shapeYerba`: x, z y las dos alturas
  const n = flat.length / 3;
  const base = {
    x: new Float32Array(n),
    z: new Float32Array(n),
    flat: new Float32Array(n),
    mound: new Float32Array(n),
  };
  for (let i = 0; i < n; i++) {
    base.x[i] = flat[i * 3];
    base.z[i] = flat[i * 3 + 2];
    base.flat[i] = flat[i * 3 + 1];
    base.mound[i] = mound[i * 3 + 1];
  }
  geo.userData.yerba = base;
  return geo;
}

type YerbaBase = { x: Float32Array; z: Float32Array; flat: Float32Array; mound: Float32Array };

/** Cómo está la yerba dentro del mate (todo en metros, en el marco del hueco). */
export type YerbaShape = {
  /** Altura de la yerba en el centro. */
  level: number;
  /** Inclinación (rad): negativa sube el fondo (−X) y baja el lado del hueco (+X). */
  slope: number;
  /** 0 = superficie pareja, 1 = montañita formada. */
  formed: number;
  /** Escala de alturas del relieve. */
  relief: number;
  /** Radio interior del mate a una altura. */
  radiusAt: (y: number) => number;
  /** Altura máxima (la boca del mate). */
  top: number;
};

/**
 * Acomoda la superficie de la yerba al mate: cada punto queda a su altura
 * (nivel + relieve + inclinación) y se estira hasta la pared del mate a esa
 * altura. Así la montañita llena también mates que se abren hacia la boca
 * (el criollo, con su campana) y nunca pasa la boca.
 */
export function shapeYerba(geo: THREE.BufferGeometry, shape: YerbaShape) {
  const base = geo.userData.yerba as YerbaBase;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const tilt = Math.tan(shape.slope);
  const maxY = shape.top - 0.003;
  for (let i = 0; i < base.x.length; i++) {
    const h = base.flat[i] + (base.mound[i] - base.flat[i]) * shape.formed;
    const lift = shape.level + h * shape.relief;
    // El radio depende de la altura y la altura (por la inclinación) del radio:
    // dos pasadas alcanzan para que quede pegado a la pared
    let r = shape.radiusAt(shape.level);
    let y = lift;
    for (let k = 0; k < 2; k++) {
      y = Math.min(maxY, lift + base.x[i] * r * tilt);
      r = shape.radiusAt(y) * 0.97;
    }
    pos.setXYZ(i, base.x[i] * r, y, base.z[i] * r);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

// ─── Partículas ─────────────────────────────────────────────────────────────

let dot: THREE.Texture | null = null;

/** Punto redondo con borde suave (para que las partículas no sean cuadraditos). */
export function softDotTexture() {
  if (dot) return dot;
  dot = canvasTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  return dot;
}

// ─── Vapor ──────────────────────────────────────────────────────────────────

type Puff = { sprite: THREE.Sprite; mat: THREE.SpriteMaterial; life: number; max: number };

/** Vaporcito del agua caliente: unas pocas nubes que suben, crecen y se apagan. */
export class Steam {
  readonly group = new THREE.Group();
  private puffs: Puff[] = [];
  private acc = 0;

  constructor(count = 18) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: softDotTexture(),
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.puffs.push({ sprite, mat, life: 0, max: 0 });
    }
  }

  /** Emite vapor desde `at` (mundo) a razón de `rate` nubes por segundo. */
  emit(at: THREE.Vector3, radius: number, rate: number, dt: number) {
    this.acc += rate * dt;
    while (this.acc >= 1) {
      this.acc -= 1;
      const p = this.puffs.find((q) => !q.sprite.visible);
      if (!p) return;
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * radius;
      p.sprite.position.set(at.x + Math.cos(a) * d, at.y, at.z + Math.sin(a) * d);
      p.sprite.material.rotation = Math.random() * Math.PI;
      p.life = 0;
      p.max = 1.5 + Math.random() * 1.1;
      p.sprite.visible = true;
    }
  }

  update(dt: number) {
    for (const p of this.puffs) {
      if (!p.sprite.visible) continue;
      p.life += dt;
      const t = p.life / p.max;
      if (t >= 1) {
        p.sprite.visible = false;
        continue;
      }
      p.sprite.position.y += (0.075 - 0.04 * t) * dt;
      p.sprite.position.x += Math.sin(p.life * 2.1 + p.max * 9) * 0.006 * dt;
      p.sprite.scale.setScalar(0.018 + 0.07 * t);
      p.mat.opacity = 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - t * 0.4);
    }
  }

  clear() {
    for (const p of this.puffs) p.sprite.visible = false;
  }
}

// ─── Agua del mate ──────────────────────────────────────────────────────────

let mateWater: THREE.Texture | null = null;

/**
 * Agua dentro del mate vista desde arriba: verdosa y translúcida (se adivina la
 * yerba debajo) con la espumita que se junta contra el borde al cebar.
 */
export function mateWaterTexture() {
  if (mateWater) return mateWater;
  mateWater = canvasTexture(256, 256, (ctx, w, h) => {
    const r = rng(53);
    const c = w / 2;
    ctx.clearRect(0, 0, w, h);
    // Agua: oliva oscuro, y el borde se desvanece para fundirse con la yerba mojada
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, 'rgba(70,84,30,0.62)');
    g.addColorStop(0.8, 'rgba(84,96,36,0.7)');
    g.addColorStop(1, 'rgba(84,96,36,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Espuma: burbujas crema, tupidas en un anillo y algunas sueltas en el medio
    for (let i = 0; i < 560; i++) {
      const ring = r() < 0.78;
      const rad = (ring ? 0.5 + r() * 0.36 : r() * 0.5) * c;
      const a = r() * Math.PI * 2;
      const x = c + Math.cos(a) * rad;
      const y = c + Math.sin(a) * rad;
      const s = 1.5 + r() * (ring ? 5.5 : 3);
      ctx.beginPath();
      ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(206,210,150,${0.16 + r() * 0.28})`;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgba(232,232,190,${0.4 + r() * 0.4})`;
      ctx.stroke();
    }
  });
  return mateWater;
}

// ─── Chorro de agua ─────────────────────────────────────────────────────────

const G = 9.8;
/** Anillos a lo largo del chorro y vértices por anillo. */
const RINGS = 40;
const SIDES = 10;

/**
 * El chorro que sale del pico del termo. Es un tubo que sigue el tiro
 * parabólico real del agua: sale del pico con la dirección del pico y una
 * velocidad de vertido tranquila, cae con la gravedad y se afina al acelerar
 * (el caudal es constante: si el agua va más rápido, el chorro es más fino).
 *
 * Al empezar a cebar el frente del agua cae desde el pico (no aparece entero de
 * golpe) y al soltar, la cola se despega y termina de caer en el mate.
 *
 * El material es agua: transparente en el centro y más opaco en los bordes
 * (Fresnel), con el reflejo de la ventana y ondas que bajan por el chorro.
 */
export class WaterStream {
  readonly mesh: THREE.Mesh;
  private pos: Float32Array;
  private geo: THREE.BufferGeometry;
  /** Tiro actual: salida, velocidad inicial y tiempo de vuelo hasta el agua. */
  private from = new THREE.Vector3();
  private v0 = new THREE.Vector3();
  private flight = 0.1;
  /** Fracción del tiro ya cubierta por el frente y por la cola (0..1). */
  private head = 0;
  private tail = 0;
  private flowing = false;
  private t = 0;
  /** Dónde pega el agua (para salpicar). `null` si todavía no llegó. */
  impact: THREE.Vector3 | null = null;

  constructor(private radius = 0.0034) {
    const verts = RINGS * SIDES;
    this.pos = new Float32Array(verts * 3);
    const uvs = new Float32Array(verts * 2);
    const idx: number[] = [];
    for (let i = 0; i < RINGS; i++) {
      for (let j = 0; j < SIDES; j++) {
        uvs.set([j / SIDES, i / (RINGS - 1)], (i * SIDES + j) * 2);
        if (i < RINGS - 1) {
          const a = i * SIDES + j;
          const b = i * SIDES + ((j + 1) % SIDES);
          idx.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
        }
      }
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geo.setIndex(idx);

    const mat = new THREE.MeshPhysicalNodeMaterial({
      color: '#eef7ff',
      roughness: 0.04,
      metalness: 0,
      ior: 1.33,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    // Fresnel: mirando de frente el agua casi no se ve; en los bordes refleja
    const facing = abs(tslDot(normalView, positionViewDirection));
    const fresnel = pow(float(1).sub(facing), 2.2);
    // Ondas que bajan por el chorro (v crece hacia abajo)
    const ripple = sin(uv().y.mul(90).sub(time.mul(32)))
      .mul(0.5)
      .add(0.5);
    mat.opacityNode = mix(float(0.22), float(0.92), fresnel).add(ripple.mul(0.08));
    mat.emissiveNode = mix(float(0), float(0.12), ripple).mul(fresnel);
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 2;
  }

  /**
   * Arma el tiro para que el agua salga de `spout` en la dirección `dir` (eje
   * del pico) y caiga justo en `target`. Devuelve la velocidad de salida que
   * lo logra, o `null` si con esa dirección no se puede llegar.
   */
  static aim(spout: THREE.Vector3, dir: THREE.Vector3, target: THREE.Vector3) {
    const h = new THREE.Vector2(target.x - spout.x, target.z - spout.z);
    const d = h.length();
    const hd = Math.hypot(dir.x, dir.z);
    if (d < 1e-4 || hd < 1e-3) return null;
    // Con velocidad s en la dirección del pico: x(t) = s·hd·t, y(t) = s·dy·t − g t²/2
    const tan = dir.y / hd;
    const dy = target.y - spout.y;
    const denom = 2 * (d * tan - dy);
    if (denom <= 0) return null;
    const sh = Math.sqrt((G * d * d) / denom);
    // Se apunta al objetivo en horizontal (el termo puede no estar alineado)
    return new THREE.Vector3((h.x / d) * sh, tan * sh, (h.y / d) * sh);
  }

  /** Llamar cada frame mientras el termo vierte. */
  pour(spout: THREE.Vector3, v0: THREE.Vector3, target: THREE.Vector3) {
    if (!this.flowing) {
      // Empieza un chorro nuevo: el frente sale del pico
      if (this.tail >= 1 || !this.mesh.visible) this.head = 0;
      this.tail = 0;
      this.flowing = true;
    }
    this.from.copy(spout);
    this.v0.copy(v0);
    const hs = Math.hypot(v0.x, v0.z);
    this.flight = Math.hypot(target.x - spout.x, target.z - spout.z) / Math.max(hs, 1e-3);
  }

  /** Cortar el chorro: la cola sigue cayendo con la última trayectoria. */
  stop() {
    this.flowing = false;
  }

  clear() {
    this.flowing = false;
    this.head = 0;
    this.tail = 1;
    this.mesh.visible = false;
    this.impact = null;
  }

  private at(t: number, out: THREE.Vector3) {
    return out.set(
      this.from.x + this.v0.x * t,
      this.from.y + this.v0.y * t - 0.5 * G * t * t,
      this.from.z + this.v0.z * t
    );
  }

  update(dt: number) {
    this.t += dt;
    const step = dt / Math.max(this.flight, 0.02);
    if (this.flowing) this.head = Math.min(1, this.head + step);
    else if (this.head > 0) this.tail = Math.min(1, this.tail + step);
    const visible = this.head > 0 && this.tail < 1;
    this.mesh.visible = visible;
    this.impact = visible && this.head >= 1 ? this.at(this.flight, new THREE.Vector3()) : null;
    if (!visible) return;

    const p = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const n = new THREE.Vector3();
    const b = new THREE.Vector3();
    const ref = new THREE.Vector3(0, 0, 1);
    const speed0 = this.v0.length();
    for (let i = 0; i < RINGS; i++) {
      const f = this.tail + (this.head - this.tail) * (i / (RINGS - 1));
      const t = f * this.flight;
      this.at(t, p);
      tangent.set(this.v0.x, this.v0.y - G * t, this.v0.z);
      const speed = tangent.length();
      tangent.normalize();
      // Marco perpendicular al chorro (estable: el chorro nunca es horizontal en z)
      n.crossVectors(tangent, ref);
      if (n.lengthSq() < 1e-6) n.set(1, 0, 0);
      n.normalize();
      b.crossVectors(tangent, n).normalize();
      // Caudal constante → r ∝ 1/√v. Más un temblor que baja con el agua.
      let r = this.radius * Math.sqrt(speed0 / Math.max(speed, 1e-3));
      r *= 1 + 0.12 * Math.sin(t * 160 - this.t * 30) + 0.05 * Math.sin(t * 410 + this.t * 11);
      // Punta redondeada en el frente y en la cola mientras caen
      if (i === RINGS - 1 && this.head < 1) r *= 0.4;
      if (i === 0 && this.tail > 0) r *= 0.4;
      for (let j = 0; j < SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2;
        const c = Math.cos(a) * r;
        const s = Math.sin(a) * r;
        this.pos.set(
          [p.x + n.x * c + b.x * s, p.y + n.y * c + b.y * s, p.z + n.z * c + b.z * s],
          (i * SIDES + j) * 3
        );
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}
