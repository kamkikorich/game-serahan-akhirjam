import { sunlight } from './sunlight.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SeededRandom } from '../core/prng.js';

export const staffMap = new THREE.TextureLoader().load('/staff.webp');
staffMap.colorSpace = THREE.SRGBColorSpace;
staffMap.anisotropy = 4;

// All surfaces share a single atlas and a single draw call per crowd.
// Rows contain faces, shirt fronts, shirt backs and a neutral material swatch.
export function officeWorker(infected, distant = false) {
  const parts = [],
    rng = new SeededRandom(infected ? 98 : 345);
  const skin = infected ? 0x948579 : 0xbb7957,
    dark = 0x1a1718,
    pants = 0x30333a;
  const segments = distant ? 5 : infected ? 8 : 16;
  const uvAt = (tile, u, v) => [(Number(infected) + u) * 0.5, 1 - ((tile + v) * 627) / 1945];
  function add(g, c, x = 0, y = 0, z = 0, tilt = 0, roll = 0, limb = 0, sample = null) {
    g.rotateX(tilt).rotateZ(roll).translate(x, y, z);
    const { position, uv } = g.attributes;
    const colors = new Float32Array(position.count * 3);
    const tint = new THREE.Color(c);
    for (let i = 0; i < position.count; i++) {
      tint.toArray(colors, i * 3);
      if (sample !== true) uv.setXY(i, ...(sample ? sample(uv.getX(i), uv.getY(i)) : [0.25, 0.016]));
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('limb', new THREE.BufferAttribute(new Float32Array(position.count).fill(limb), 1));
    parts.push(g);
  }
  // Cross sections from chin to crown or belt to collar. Cut UV seams at the sides.
  function surface(rows, n, back, paint, shape) {
    if (distant) {
      n = 4;
      rows = rows.filter((row, i) => i % 3 === 0 || i === rows.length - 1);
    }
    const pos = [],
      uv = [],
      index = [];
    rows.forEach(([y, w, d, z, v], j) => {
      for (let i = 0; i <= n; i++) {
        const angle = Math.PI * (i / n - 0.5 + (back ? 1 : 0));
        const x = Math.sin(angle),
          f = Math.cos(angle);
        pos.push(...shape(x * w, y, z + f * d, x, f, v));
        uv.push(...paint(x, v));
        const a = j * (n + 1) + i;
        if (i < n && j < rows.length - 1) index.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }
  const oval = (w, h, d) => new THREE.SphereGeometry(1, segments, infected ? 4 : 9).scale(w, h, d);
  const tube = (a, b, h, depth = 1) => new THREE.CylinderGeometry(a, b, h, segments).scale(1, 1, depth);
  const box = (...dims) => new THREE.BoxGeometry(...dims);
  const front = infected ? 0.17 : 0.035,
    lean = infected ? 0.29 : 0.06;
  const chest = [
    [0.87, 0.178, 0.122, 0, 0.988],
    [0.93, 0.18, 0.127, 0, 0.925],
    [0.97, 0.203, 0.141, 0, 0.85],
    [1.02, 0.193, 0.143, 0, 0.77],
    [1.12, 0.182, 0.137, 0, 0.62],
    [1.28, 0.21, 0.148, 0, 0.36],
    [1.37, 0.234, 0.139, 0, 0.2],
    [1.415, 0.24, 0.115, 0, 0.13],
    [1.45, 0.174, 0.1, 0, 0.066],
    [1.477, 0.083, 0.085, 0, 0.015],
  ];
  for (const back of [false, true]) {
    const shirt = surface(
      chest,
      infected ? 9 : 20,
      back,
      (x, v) => uvAt(back ? 2 : 1, 0.5 + x * (v > 0.84 ? 0.408 : 0.437), v),
      (x, y, z, t, f) => [x, y, z + (y - 0.87) * lean + 0.004 * Math.sin(48 * x + 12 * y) * f],
    );
    add(shirt, 0xffffff, 0, 0, 0, 0, 0, 0, true);
  }
  add(tube(0.17, 0.168, 0.089, 0.72), pants, 0, 0.84, 0);
  add(tube(0.072, 0.081, 0.17), 0xab988e, 0, 1.49, front + 0.025, lean, 0, 0, (u, v) =>
    uvAt(0, 0.26 + 0.07 * u, 0.49 + 0.14 * v),
  );
  add(tube(0.084, 0.098, 0.051, 0.9), 0xffffff, 0, 1.47, front + 0.003, lean, 0, 0, (u, v) =>
    uvAt(2, 0.28 + 0.32 * u, 0.04 + 0.05 * v),
  );
  const hz = front + (infected ? 0.135 : 0.053),
    hy = infected ? 1.62 : 1.639;
  const skull = [
    [-0.15, 0.032, 0.044, 0.062, 0.99],
    [-0.132, 0.071, 0.077, 0.033, 0.94],
    [-0.106, 0.094, 0.091, 0.02, 0.87],
    [-0.079, 0.104, 0.107, 0.009, 0.78],
    [-0.06, 0.106, 0.108, 0.006, 0.71],
    [-0.037, 0.111, 0.111, 0.003, 0.63],
    [-0.024, 0.115, 0.112, 0, 0.59],
    [-0.013, 0.117, 0.112, 0, 0.55],
    [0.008, 0.12, 0.107, 0, 0.48],
    [0.028, 0.119, 0.105, 0, 0.414],
    [0.052, 0.119, 0.114, 0, 0.33],
    [0.091, 0.115, 0.113, 0, 0.2],
    [0.127, 0.098, 0.091, 0, 0.08],
    [0.15, 0.061, 0.068, 0, 0.025],
    [0.16, 0.001, 0.001, 0, 0.01],
  ];
  const gauss = (x, y, w, h) => Math.exp(-((x / w) ** 2 + (y / h) ** 2));
  for (const back of [false, true]) {
    const face = surface(
      skull,
      infected ? 14 : 30,
      back,
      (x, v) =>
        back
          ? uvAt(0, 0.231 + 0.035 * x, 0.53 + v * 0.11)
          : uvAt(0, 0.5 + x * (v > 0.88 ? 0.232 : v > 0.75 ? 0.28 : 0.342), v),
      (x, y, z, t, f, v) => {
        if (!back) {
          z +=
            0.04 * gauss(x, v - 0.58, 0.021, 0.063) +
            0.019 * gauss(x, v - 0.47, 0.015, 0.142) -
            0.012 * gauss(Math.abs(x) - 0.052, v - 0.414, 0.033, 0.051) +
            0.009 * gauss(x, v - 0.754, 0.049, 0.038);
        }
        return [x, y, z];
      },
    );
    add(face, 0xffffff, 0, hy, hz, infected ? -0.14 : -0.025, 0, 0, true);
  }
  // Shaped hairline with swept locks and a tapered nape.
  const hairUV = (x, v) => [0.5 * (0.198 + 0.385 * (x * 0.5 + 0.5)), 1 - ((0.012 + v * 0.074) * 627) / 1945];
  const cut = infected ? 5 : 0;
  for (const back of [true, false]) {
    const rows = [
      [0.059, 0.122, 0.139, 0, 0.01],
      [0.106, 0.13, 0.148, 0, 0.32],
      [0.133, 0.122, 0.144, 0, 0.55],
      [0.162, 0.096, 0.116, 0, 0.77],
      [0.18, 0.058, 0.077, 0, 0.9],
      [0.19, 0.001, 0.001, 0, 0.99],
    ];
    const hair = surface(rows, infected ? 12 : 36, back, hairUV, (x, y, z, t, f, v) => {
      const edge = back ? -0.119 + 0.04 * (1 + f) : -0.049 + 0.091 * f;
      const wave = 0.008 * Math.sin(t * 7 + v * 2) + 0.003 * Math.sin(t * 34 + v * 8);
      return [x - 0.019 * v, y + edge * (1 - v) ** 3 + wave * (1 - v), z - 0.015 + wave * 0.25];
    });
    add(hair, 0xc8c3be, 0, hy, hz, 0, 0, cut, true);
  }
  add(oval(0.119, 0.123, 0.083), 0x897977, 0, hy + 0.045, hz - 0.081, 0, 0, cut, hairUV);
  // Tapered locks follow the curvature of the crown.
  const strands = distant ? 0 : infected ? 13 : 40;
  for (let i = 0; i < strands; i++) {
    const t = rng.range(-1, 1),
      fall = infected ? rng.range(0.04, 0.13) : rng.range(0.019, 0.053);
    const tint = rng.pick([0x281e18, 0x191413, 0x302622, 0x201b18]);
    const rows = [
      [0, 0.001, 0.001, 0, 0],
      [0.03, 0.006, 0.004, 0, 0.29],
      [0.07, 0.009, 0.006, 0, 0.62],
      [0.1, 0.001, 0.001, 0, 1],
    ];
    for (const back of [true, false]) {
      const lock = surface(
        rows,
        3,
        back,
        () => [0.25, 0.016],
        (x, y, z, tx, f, v) => {
          const u = t * 0.714 + (infected ? 0.1 : 0.5) * (v - 0.5);
          const a = Math.asin(u),
            b = (infected ? 0.31 : 0.56) - fall * 5 + v * 0.98;
          return [
            x + 0.13 * u,
            0.051 + 0.145 * Math.sin(b) * Math.cos(a),
            z - 0.009 + 0.153 * Math.cos(a) * Math.cos(b),
          ];
        },
      );
      add(lock, tint, 0, hy, hz, 0, 0, cut, true);
    }
  }
  if (infected && !distant) {
    for (const side of [-1, 1]) {
      const rim = new THREE.TorusGeometry(0.041, 0.0045, 4, 12).scale(1.14, 0.82, 1);
      add(rim, dark, side * 0.056, hy + 0.036, hz + 0.127, 0, -0.12, 6);
      add(box(0.006, 0.008, 0.125), dark, side * 0.108, hy + 0.035, hz + 0.059, 0, 0, 6);
    }
    add(box(0.033, 0.007, 0.008), dark, 0, hy + 0.038, hz + 0.127, 0, 0, 6);
  } else if (!infected) {
    // Shoulder strap conforms to the back, with a small leather document bag.
    const strap = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.17, 0.945, 0.074),
      new THREE.Vector3(-0.04, 1.153, 0.162),
      new THREE.Vector3(0.107, 1.322, 0.151),
      new THREE.Vector3(0.16, 1.4, 0.12),
      new THREE.Vector3(0.16, 1.455, 0.033),
      new THREE.Vector3(0.144, 1.422, -0.043),
      new THREE.Vector3(0.076, 1.31, -0.117),
      new THREE.Vector3(-0.046, 1.148, -0.126),
      new THREE.Vector3(-0.158, 1.006, -0.092),
      new THREE.Vector3(-0.19, 0.925, -0.056),
    ]);
    const band = new THREE.TubeGeometry(strap, 22, 0.023, 8, false);
    add(band, 0x492d1c);
    add(box(0.057, 0.067, 0.016), 0xb89555, 0.052, 1.272, -0.135, 0, -0.62);
    add(box(0.245, 0.254, 0.094), 0x573524, -0.149, 0.854, -0.134, 0, -0.11);
    add(box(0.254, 0.117, 0.021), 0x764b30, -0.14, 0.919, -0.19, 0, -0.11);
    add(box(0.031, 0.041, 0.02), 0xc4924a, -0.143, 0.872, -0.212, 0, -0.11);
  }
  const cloth = (u, v) => uvAt(2, 0.08 + 0.26 * u, 0.17 + v * 0.62);
  for (const s of [-1, 1]) {
    if (!distant)
      add(oval(0.018, 0.04, 0.024), 0xffffff, s * 0.117, hy - 0.006, hz - 0.009, 0, 0, 0, (u, v) =>
        uvAt(0, 0.05 + 0.079 * u, 0.434 + 0.206 * v),
      );
    add(tube(0.097, 0.076, 0.42), pants, s * 0.096, 0.652, 0, 0, 0, s);
    if (!distant) add(oval(0.077, 0.091, 0.078), pants, s * 0.096, 0.447, 0, 0, 0, s);
    add(tube(0.077, 0.063, 0.368), pants, s * 0.096, 0.265, -0.003, 0, 0, s);
    if (!distant) add(tube(0.071, 0.072, 0.056), 0x292c30, s * 0.096, 0.114, 0, 0.08, 0, s);
    add(oval(0.077, 0.076, 0.143), dark, s * 0.096, 0.075, 0.054, 0, 0, s);
    if (!distant) add(oval(0.079, 0.027, 0.149), 0x121011, s * 0.096, 0.032, 0.054, 0, 0, s);
    if (!infected) continue;
    const arm = s * 2,
      tilt = infected ? (s > 0 ? 1.4 : 1.02) : s > 0 ? 0.29 : 0.14;
    const sy = 1.365,
      sz = front - 0.008;
    const upper = (dist) => [
      s * (0.222 + dist * 0.147),
      sy - dist * Math.cos(tilt),
      sz + dist * Math.sin(tilt),
    ];
    const sleeveRows = [
      [-0.312, 0.081, 0.081, 0, 0.96],
      [-0.269, 0.083, 0.083, 0, 0.89],
      [-0.26, 0.074, 0.074, 0, 0.83],
      [-0.224, 0.085, 0.082, 0, 0.77],
      [-0.18, 0.078, 0.087, 0, 0.66],
      [-0.11, 0.087, 0.098, 0, 0.51],
      [-0.039, 0.086, 0.109, 0, 0.35],
      [0.024, 0.085, 0.1, 0, 0.22],
      [0.058, 0.067, 0.077, 0, 0.12],
      [0.079, 0.026, 0.04, 0, 0.01],
      [0.08, 0.001, 0.001, 0, 0.01],
    ];
    for (const back of [true, false]) {
      const sleeve = surface(
        sleeveRows,
        infected ? 6 : 13,
        back,
        (x, v) => cloth(0.5 + 0.48 * x, v),
        (x, y, z, t, f, v) => [x - s * (y * 0.18 + 0.022) + 0.003 * Math.cos(y * 91), y, z],
      );
      add(sleeve, 0xffffff, s * 0.23, sy, sz, -tilt, 0, arm, true);
    }
    const [ex, ey, ez] = upper(0.314),
      bend = infected ? tilt + 0.09 : s > 0 ? 1.39 : 0.44;
    const lower = (d) => [ex, ey - d * Math.cos(bend), ez + d * Math.sin(bend)];
    if (!distant) add(oval(0.061, 0.067, 0.061), skin, ex, ey, ez, 0, 0, arm);
    add(tube(0.064, 0.037, 0.247), 0xe7e3e0, ...lower(0.12), -bend, 0, arm, (u, v) =>
      uvAt(0, 0.21 + u * 0.086, 0.46 + v * 0.156),
    );
    add(oval(0.047, 0.077, 0.033), infected ? 0x998575 : skin, ...lower(0.291), -bend, 0, arm);
    if (!distant)
      for (let i = 0; i < 4; i++) {
        const [x, y, z] = lower(0.35);
        add(
          tube(0.011, 0.008, 0.076 - i * 0.005),
          skin,
          x + (i - 1.5) * 0.021,
          y,
          z,
          -bend + 0.37,
          s * (i - 2) * 0.065,
          arm,
        );
      }
    if (!distant)
      add(
        oval(0.019, 0.044, 0.018),
        skin,
        ex - s * 0.044,
        lower(0.305)[1],
        lower(0.305)[2] + 0.021,
        -bend + 0.49,
        0,
        arm,
      );
    if (!infected && s===-1) add(tube(0.049, 0.049, 0.042), 0x262423, ...lower(0.219), -bend, 0, arm);
  }
  return mergeGeometries(parts, false);
}
export function rigFigure(mesh, infected) {
  const pose = { time: { value: 0 }, stride: { value: 1 }, kick:{value:0}, chamber:{value:0}, twist:{value:0} };
  mesh.material.map = staffMap;
  mesh.material.roughness = 0.74;
  mesh.castShadow = true;
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  for (const material of [mesh.material, mesh.customDepthMaterial]) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, pose);
      if (material === mesh.material) sunlight(shader);
      shader.vertexShader =
        'attribute float workerId; attribute float limb; uniform float time, stride, kick, chamber, twist;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        if(abs(limb)<.5 && position.y>1.2){
          float breath=sin(time*.22)*smoothstep(1.2,1.6,position.y);
          transformed.y+=.005*breath;
          transformed.z+=.008*breath;
        }
        #ifdef USE_INSTANCING
        if(limb>4.5){
          float variation=mod(workerId,5.);
          if(limb<5.5){
            if(variation==1.) transformed.y-=.045;
            if(variation==2.) transformed.y+=.028;
          }else if(variation!=0. && variation!=3.) transformed=vec3(0.);
        }
        #endif
        if(abs(limb)>.5 && abs(limb)<3.){
          bool leg=abs(limb)<1.5;
          float phase=time;
          #ifdef USE_INSTANCING
            phase+=workerId*2.37;
          #endif
          float angle=sin(phase)*sign(limb)*stride*(leg?.46:-.19);
          if(leg && transformed.y<.44){float knee=max(0.,sign(limb)*cos(phase))*.66*stride;transformed.yz=mat2(cos(knee),sin(knee),-sin(knee),cos(knee))*(transformed.yz-vec2(.44,0.))+vec2(.44,0.);}
          #ifdef USE_INSTANCING
          if(!leg) angle+=sin(workerId*3.71+limb)*.34;
          #endif
          if(limb==1.){
            float bend=chamber*1.42;
            if(position.y<.44) transformed.yz=mat2(cos(bend),sin(bend),-sin(bend),cos(bend))*(transformed.yz-vec2(.44,0.))+vec2(.44,0.);
            angle-=1.65*kick+1.23*chamber;
          }
          vec2 pivot=leg?vec2(.86,0.):vec2(1.38,${infected ? '.17' : '.03'});
          float c=cos(angle),s=sin(angle);
          transformed.yz=mat2(c,s,-s,c)*(transformed.yz-pivot)+pivot;
        } else if(abs(limb)<.5){
          float turn=twist*smoothstep(.87,1.32,position.y);
          transformed.xz=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*transformed.xz;
        }`,
        );
    };
    material.customProgramCacheKey = () => 'clerk-' + infected;
  }
  return pose;
}
