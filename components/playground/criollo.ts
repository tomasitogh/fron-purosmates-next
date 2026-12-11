/**
 * Mate criollo, hecho a partir de un video del mate real (medidas incluidas):
 * calabaza en forma de pera con la boca abierta en campana, apoyada dentro de
 * un anillo de cuero crudo cosido con una tira trenzada.
 *
 * Medidas reales: 11 cm de alto con la base, 11 cm de boca y 8,5 cm de cuerpo.
 * Unidades en metros, como el resto de la escena.
 */
import * as THREE from 'three/webgpu';

import { canvasTexture, rng } from './models';

/** Grosor de la pared de la calabaza. */
const WALL = 0.004;

/** Perfil exterior de la calabaza: [radio, altura], de la base a la boca. */
const OUTER: [number, number][] = [
  [0.0, 0.0015],
  [0.014, 0.0025],
  [0.027, 0.0075],
  [0.036, 0.016],
  [0.0415, 0.027],
  [0.0428, 0.037],
  [0.0418, 0.047],
  [0.0388, 0.057],
  [0.035, 0.066],
  [0.0328, 0.074],
  [0.0316, 0.082],
  [0.0318, 0.088],
  [0.0335, 0.0925],
  [0.0375, 0.0965],
  [0.0435, 0.0998],
  [0.0498, 0.1027],
  [0.0538, 0.1052],
  [0.0556, 0.1072],
];

/** Anillo de cuero: radio interior, grosor y alto. */
const RING = { r: 0.0433, thick: 0.0017, h: 0.043 };
/** Ángulo (alrededor del mate) donde está el solapado cosido del cuero. */
const SEAM = -0.85;
/** Ancho (en radianes) de la solapa de cuero que se monta encima. */
const FLAP = 0.42;

/** Irregularidad de la calabaza: ninguna es perfectamente redonda. */
function wobble(geo: THREE.BufferGeometry, top: number) {
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const phi = Math.atan2(x, z);
    const k = 1 + 0.022 * Math.sin(2 * phi + 0.7) + 0.012 * Math.sin(3 * phi + 2.1);
    // La boca, cortada a mano, sube y baja un poquito
    const lift = y > top - 0.008 ? 0.0009 * Math.sin(2 * phi + 1.3) : 0;
    p.setXYZ(i, x * k, y + lift, z * k);
  }
  return geo;
}

/**
 * UV del cuero por altura: el torno reparte la textura a lo largo de todo el
 * perfil (abajo, afuera, arriba y adentro) y la pared de afuera quedaría con
 * una franjita estirada.
 */
function uvByHeight(geo: THREE.BufferGeometry, h: number) {
  const p = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setY(i, p.getY(i) / h);
  return geo;
}

/** Calabaza por fuera: naranja tostada, más oscura en la cintura, con manchas y poros. */
function paintGourd(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // Arriba del canvas = boca (v = 1)
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#94683f');
  g.addColorStop(0.1, '#7d5131');
  g.addColorStop(0.3, '#6a4228');
  g.addColorStop(0.48, '#7a4722');
  g.addColorStop(0.66, '#9c5520');
  g.addColorStop(0.86, '#a85e20');
  g.addColorStop(1, '#8a4c1c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const r = rng(811);
  // Moteado oscuro, más marcado en la panza
  for (let i = 0; i < 260; i++) {
    const y = h * (0.25 + r() * 0.75);
    ctx.fillStyle = `rgba(${50 + r() * 30},${28 + r() * 15},${10},${0.08 + r() * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(r() * w, y, 4 + r() * 26, 3 + r() * 14, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Zonas más claras y anaranjadas
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(214,140,62,${0.06 + r() * 0.12})`;
    ctx.beginPath();
    ctx.ellipse(r() * w, h * (0.45 + r() * 0.5), 20 + r() * 60, 10 + r() * 30, r() * 3, 0, 7);
    ctx.fill();
  }
  // Velo grisáceo en la cintura
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = `rgba(120,110,100,${0.05 + r() * 0.08})`;
    ctx.beginPath();
    ctx.ellipse(r() * w, h * (0.22 + r() * 0.3), 30 + r() * 70, 10 + r() * 25, 0, 0, 7);
    ctx.fill();
  }
  // Poros y pintitas
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = `rgba(40,22,8,${0.2 + r() * 0.4})`;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 1.6, 1 + r() * 1.6);
  }
  // Raspones blanquecinos
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = `rgba(235,225,205,${0.12 + r() * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(r() * w, h * (0.3 + r() * 0.6), 2 + r() * 7, 1 + r() * 4, r() * 3, 0, 7);
    ctx.fill();
  }
}

/** Rugosidad de la calabaza: zonas más lisas que brillan con la luz. */
function paintGourdRoughness(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = 'rgb(130,130,130)';
  ctx.fillRect(0, 0, w, h);
  const r = rng(823);
  for (let i = 0; i < 120; i++) {
    const v = r() > 0.5 ? 70 + r() * 30 : 160 + r() * 40;
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.beginPath();
    ctx.ellipse(r() * w, r() * h, 10 + r() * 50, 6 + r() * 25, r() * 3, 0, 7);
    ctx.fill();
  }
}

/** Calabaza por dentro: clara y grisácea en la campana, casi negra en el fondo. */
function paintInside(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#a99a7c');
  g.addColorStop(0.16, '#8f8166');
  g.addColorStop(0.28, '#5a4c3a');
  g.addColorStop(0.4, '#2a2018');
  g.addColorStop(1, '#170f09');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const r = rng(845);
  // Manchas de uso (yerba, agua) en la campana
  for (let i = 0; i < 1800; i++) {
    const v = r() > 0.55 ? 200 : 60;
    ctx.fillStyle = `rgba(${v},${v * 0.92},${v * 0.8},${0.03 + r() * 0.06})`;
    ctx.beginPath();
    ctx.arc(r() * w, h * r() * 0.42, 2 + r() * 7, 0, 7);
    ctx.fill();
  }
  // Pintitas oscuras
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(35,25,15,${0.2 + r() * 0.4})`;
    ctx.fillRect(r() * w, h * r() * 0.45, 0.6 + r(), 0.6 + r());
  }
}

/** Cuero crudo: crema, con manchas de uso amarillentas y bordes más oscuros. */
function paintRawhide(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#e6d9b2';
  ctx.fillRect(0, 0, w, h);
  const r = rng(861);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(${170 + r() * 30},${130 + r() * 30},${60 + r() * 20},${0.06 + r() * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(r() * w, r() * h, 10 + r() * 60, 6 + r() * 30, r() * 3, 0, 7);
    ctx.fill();
  }
  // Moteado fino del cuero (sin vetas: no es madera)
  for (let i = 0; i < 2500; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(255,250,232,0.14)' : 'rgba(150,115,60,0.1)';
    ctx.beginPath();
    ctx.arc(r() * w, r() * h, 1 + r() * 3, 0, 7);
    ctx.fill();
  }
  // Pintitas y raspones
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(90,65,35,${0.15 + r() * 0.35})`;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
  // Cantos más gastados y oscuros
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(120,90,50,0.45)');
  g.addColorStop(0.08, 'rgba(120,90,50,0)');
  g.addColorStop(0.9, 'rgba(120,90,50,0)');
  g.addColorStop(1, 'rgba(110,80,45,0.5)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function buildCriollo() {
  const g = new THREE.Group();

  // ── Calabaza ──
  const curve = new THREE.SplineCurve(OUTER.map(([x, y]) => new THREE.Vector2(x, y)));
  const outer = curve.getSpacedPoints(72);
  // Pared de adentro: el perfil corrido hacia adentro, perpendicular a la pared
  const inner: THREE.Vector2[] = [];
  for (let i = 0; i < outer.length; i++) {
    const p = outer[i];
    const a = outer[Math.max(0, i - 1)];
    const b = outer[Math.min(outer.length - 1, i + 1)];
    const t = b.clone().sub(a).normalize();
    const n = new THREE.Vector2(t.y, -t.x);
    const q = p.clone().addScaledVector(n, -WALL);
    if (q.x > 0.004 && q.y > 0.0075) inner.push(q);
  }
  // Sin vueltas atrás en altura (el motor busca el radio por altura)
  const cavity: THREE.Vector2[] = [];
  for (const q of inner) if (!cavity.length || q.y > cavity[cavity.length - 1].y) cavity.push(q);
  cavity.unshift(new THREE.Vector2(0, cavity[0].y));

  const lipOut = outer[outer.length - 1];
  const lipIn = cavity[cavity.length - 1];
  const top = Math.max(lipOut.y, lipIn.y) + 0.0008;

  const bodyTex = canvasTexture(1024, 512, paintGourd);
  const roughTex = canvasTexture(512, 256, paintGourdRoughness);
  roughTex.colorSpace = THREE.NoColorSpace;
  // Calabaza encerada: base satinada y una capa de brillo encima
  const gourdMat = new THREE.MeshPhysicalMaterial({
    map: bodyTex,
    roughnessMap: roughTex,
    roughness: 0.62,
    bumpMap: bodyTex,
    bumpScale: 0.35,
    clearcoat: 0.55,
    clearcoatRoughness: 0.32,
  });
  const body = new THREE.Mesh(wobble(new THREE.LatheGeometry(outer, 96), top), gourdMat);
  g.add(body);

  const insideMat = new THREE.MeshStandardMaterial({
    map: canvasTexture(512, 512, paintInside),
    roughness: 0.9,
    side: THREE.BackSide,
  });
  g.add(new THREE.Mesh(wobble(new THREE.LatheGeometry(cavity, 96), top), insideMat));

  // Canto de la boca: el corte de la calabaza, redondeado
  const mid = lipOut.clone().add(lipIn).multiplyScalar(0.5);
  const half = lipOut.distanceTo(lipIn) / 2;
  const dir = lipOut.clone().sub(lipIn).normalize();
  const up = new THREE.Vector2(-dir.y, dir.x);
  if (up.y < 0) up.negate();
  const lip: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    lip.push(
      mid
        .clone()
        .addScaledVector(dir, -Math.cos(a) * half)
        .addScaledVector(up, Math.sin(a) * half * 0.7)
    );
  }
  g.add(
    new THREE.Mesh(
      wobble(new THREE.LatheGeometry(lip, 96), top),
      new THREE.MeshStandardMaterial({ color: '#b6a482', roughness: 0.85, side: THREE.DoubleSide })
    )
  );

  // ── Anillo de cuero crudo ──
  const hideTex = canvasTexture(1024, 256, paintRawhide);
  const hideMat = new THREE.MeshStandardMaterial({
    map: hideTex,
    bumpMap: hideTex,
    bumpScale: 0.6,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const ro = RING.r + RING.thick;
  const ringProfile = [
    new THREE.Vector2(RING.r, 0.0004),
    new THREE.Vector2(ro, 0.0004),
    new THREE.Vector2(ro + 0.0002, RING.h - 0.0012),
    new THREE.Vector2(ro - 0.0002, RING.h),
    new THREE.Vector2(RING.r + 0.0003, RING.h),
    new THREE.Vector2(RING.r, RING.h - 0.0012),
    new THREE.Vector2(RING.r, 0.0004),
  ];
  g.add(new THREE.Mesh(uvByHeight(new THREE.LatheGeometry(ringProfile, 96), RING.h), hideMat));

  // Solapa: la punta del cuero que se monta encima, con el canto a la vista
  const ft = 0.0014;
  const flapProfile = [
    new THREE.Vector2(ro, 0.0008),
    new THREE.Vector2(ro + ft, 0.0008),
    new THREE.Vector2(ro + ft, RING.h - 0.0015),
    new THREE.Vector2(ro + ft * 0.5, RING.h - 0.0004),
    new THREE.Vector2(ro, RING.h - 0.0004),
  ];
  g.add(
    new THREE.Mesh(
      uvByHeight(new THREE.LatheGeometry(flapProfile, 16, SEAM, FLAP), RING.h),
      hideMat
    )
  );
  // Canto vertical de la solapa
  const edgeA = SEAM + FLAP;
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.0007, RING.h - 0.0012, ft), hideMat).rotateY(
    edgeA + Math.PI / 2
  );
  edge.position.set(Math.sin(edgeA) * (ro + ft / 2), RING.h / 2, Math.cos(edgeA) * (ro + ft / 2));
  g.add(edge);

  // Costura: tira de cuero trenzada en espiga a lo largo del canto de la solapa
  const braidMat = new THREE.MeshStandardMaterial({ color: '#d9caa2', roughness: 0.7 });
  const stitchGeo = new THREE.CapsuleGeometry(0.0008, 0.0034, 3, 8);
  stitchGeo.scale(1, 1, 0.6);
  const rows: number[] = [];
  for (let y = 0.0035; y < RING.h - 0.003; y += 0.0026) rows.push(y);
  const braid = new THREE.InstancedMesh(stitchGeo, braidMat, rows.length * 2);
  const rb = ro + ft + 0.0004;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3(1, 1, 1);
  const pos = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);
  let k = 0;
  for (const y of rows) {
    for (const side of [-1, 1]) {
      // Dos hileras de puntadas inclinadas, una a cada lado del canto
      const a = edgeA - 0.035 + side * 0.022;
      pos.set(Math.sin(a) * rb, y, Math.cos(a) * rb);
      q.setFromAxisAngle(yAxis, a).multiply(
        new THREE.Quaternion().setFromAxisAngle(zAxis, side * 0.75)
      );
      braid.setMatrixAt(k++, m.compose(pos, q, s));
    }
  }
  braid.instanceMatrix.needsUpdate = true;
  g.add(braid);

  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return { group: g, profile: cavity, top, setColor: (_id: string) => undefined };
}
