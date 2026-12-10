import * as THREE from 'three';
import { COOLER_ICE_RADIUS } from '../config/coolerConfig';
import { TILE_SIZE } from '../config/gameConfig';

export function buildCoolerProps() {
  const root = new THREE.Group();
  const ice = new THREE.Group();
  const frost = new THREE.Mesh(
    new THREE.CircleGeometry(COOLER_ICE_RADIUS * TILE_SIZE, 20),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, depthWrite: false })
  );
  frost.rotation.x = -Math.PI / 2;
  frost.position.y = 0.035;
  ice.add(frost);
  const iceMaterial = new THREE.MeshStandardMaterial({ color: 0xa5f3fc, roughness: 0.24, emissive: 0x164e63 });
  const cubes = [-0.34, 0, 0.34].map((z, index) => {
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.22), iceMaterial);
    cube.position.set(index % 2 === 0 ? 0.14 : -0.18, 0.1, z);
    cube.rotation.y = index * 0.48;
    ice.add(cube);
    return cube;
  });

  const barricade = new THREE.Group();
  const crateMaterial = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.8 });
  const crates = [0, -0.47, 0.47].map((z) => {
    const crate = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.4), crateMaterial);
    box.position.y = 0.18;
    box.castShadow = true;
    crate.add(box);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.045, 0.41),
      new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.85 })
    );
    stripe.position.y = 0.21;
    crate.add(stripe);
    crate.position.z = z;
    barricade.add(crate);
    return crate;
  });

  root.add(ice, barricade);
  return { root, ice, cubes, barricade, crates };
}
