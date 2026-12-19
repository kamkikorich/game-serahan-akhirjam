import * as THREE from 'three';
import { SeededRandom } from '../core/prng.js';

// Project the same bank of venetian blinds onto all receivers, including animated vertices.
export function sunlight(shader) {
  shader.vertexShader =
    'varying vec3 sunPoint;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      `
    #include <project_vertex>
    vec4 sunWorld=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      sunWorld=instanceMatrix*sunWorld;
    #endif
    sunPoint=(modelMatrix*sunWorld).xyz;
  `,
    );
  shader.fragmentShader =
    'varying vec3 sunPoint;\n' +
    shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `
    #include <lights_fragment_end>
    vec2 p=sunPoint.xz-sunPoint.y*vec2(1.65,-.84);
    float pane=mod(p.y+.51*p.x+1.1,8.0)-4.;
    float x=mod(p.x-.50*p.y+8.,11.)-5.5;
    float cutoff=1.-smoothstep(1.5,2.5,abs(pane));
    float stripe=sin(19.*pane+.18*sin(3.*x));
    float blinds=smoothstep(-.72,.19,stripe);
    float light=cutoff*(.14+.86*blinds)*(1.-smoothstep(3.7,5.5,abs(x)));
    reflectedLight.directDiffuse*=.155+light*1.6;
    reflectedLight.directSpecular*=.17+light*.35;
    reflectedLight.indirectDiffuse*=.85+.16*light;
  `,
    );
}

export function officeAir(scene) {
  const rng = new SeededRandom(431);
  const positions = [];
  for (let i = 0; i < 3400; i++) {
    const x = rng.range(-27, 27),
      y = rng.range(0.2, 3.9),
      z = rng.range(-17, 17);
    if (Math.abs(Math.sin(((z + 0.51 * x - 2.9) * Math.PI) / 8)) < 0.66) positions.push(x, y, z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const dust = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      size: 0.021,
      color: 0xffdb98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.52,
    }),
  );
  scene.add(dust);
  return dust;
}

// Soft ambient contact is visible even in areas outside the direct sun.
export function contactShadows(scene, capacity) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d'),
    gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, '#040201cc');
  gradient.addColorStop(0.45, '#04020180');
  gradient.addColorStop(1, '#04020100');
  c.fillStyle = gradient;
  c.fillRect(0, 0, 64, 64);
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.12, 0.84).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
    }),
    capacity,
  );
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  return mesh;
}
