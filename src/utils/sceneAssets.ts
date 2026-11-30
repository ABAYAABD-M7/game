import * as THREE from 'three';
import { FinishPalette, groundHeightAt } from './sceneMath';

export interface ProceduralTextureSet {
  tileColorMap: THREE.CanvasTexture;
  stoneBumpMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Courtyard geometric mosaic color map (SRGBColorSpace)
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 512;
  colorCanvas.height = 512;
  const ctx = colorCanvas.getContext('2d')!;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle radial sandstone warmth
  const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 256);
  grad.addColorStop(0, '#334155');
  grad.addColorStop(1, '#182234');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Octagonal & diamond Islamic geometric tile motif
  ctx.strokeStyle = 'rgba(212, 162, 58, 0.35)';
  ctx.lineWidth = 3;
  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      ctx.strokeRect(x + 2, y + 2, step - 4, step - 4);
      ctx.beginPath();
      ctx.moveTo(x + step / 2, y + 6);
      ctx.lineTo(x + step - 6, y + step / 2);
      ctx.lineTo(x + step / 2, y + step - 6);
      ctx.lineTo(x + 6, y + step / 2);
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tileColorMap = new THREE.CanvasTexture(colorCanvas);
  tileColorMap.colorSpace = THREE.SRGBColorSpace;
  tileColorMap.wrapS = THREE.RepeatWrapping;
  tileColorMap.wrapT = THREE.RepeatWrapping;
  tileColorMap.repeat.set(4, 4);
  tileColorMap.anisotropy = maxAnisotropy;

  // 2. Tileable micro-relief bump map (Linear NoColorSpace)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const px = (i * 73) % 256;
    const py = (i * 137) % 256;
    const shade = 100 + ((i * 29) % 56);
    bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bCtx.fillRect(px, py, 2, 2);
  }
  const stoneBumpMap = new THREE.CanvasTexture(bumpCanvas);
  stoneBumpMap.wrapS = THREE.RepeatWrapping;
  stoneBumpMap.wrapT = THREE.RepeatWrapping;
  stoneBumpMap.repeat.set(6, 6);
  stoneBumpMap.anisotropy = maxAnisotropy;

  // 3. Soft radial contact shadow disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  sGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  sGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.3)');
  sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);

  return { tileColorMap, stoneBumpMap, contactShadowMap };
}

export interface MonumentHandles {
  root: THREE.Group;
  chaliceGroup: THREE.Group;
  starRingGroup: THREE.Group;
  crystalGroup: THREE.Group;
  orbitalRingGroup: THREE.Group;
  primaryMetalMat: THREE.MeshPhysicalMaterial;
  accentMetalMat: THREE.MeshStandardMaterial;
  crystalMat: THREE.MeshPhysicalMaterial;
  emissiveMat: THREE.MeshStandardMaterial;
}

export function buildOasisMonument(
  palette: FinishPalette,
  isSoftwareGl: boolean,
  bumpMap: THREE.Texture
): MonumentHandles {
  const root = new THREE.Group();
  root.name = 'OasisMonument';

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x263144,
    roughness: 0.82,
    metalness: 0.08,
    bumpMap,
    bumpScale: 0.03,
  });

  const primaryMetalMat = new THREE.MeshPhysicalMaterial({
    color: palette.primaryHex,
    metalness: 0.92,
    roughness: 0.2,
    clearcoat: 0.45,
    clearcoatRoughness: 0.15,
    anisotropy: 0.75,
  });

  const accentMetalMat = new THREE.MeshStandardMaterial({
    color: palette.accentHex,
    metalness: 0.85,
    roughness: 0.28,
  });

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: palette.crystalHex,
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 1.0,
    ior: 1.85,
    thickness: 1.4,
    transmission: isSoftwareGl ? 0 : 0.9,
    transparent: true,
    opacity: isSoftwareGl ? 0.55 : 1.0,
  });

  const emissiveMat = new THREE.MeshStandardMaterial({
    color: palette.crystalHex,
    emissive: palette.crystalHex,
    emissiveIntensity: 1.6,
    roughness: 0.2,
    metalness: 0.1,
  });

  // Part 1 & 2: Stepped Octagonal Stone Plinth (grounded at y=0)
  const plinthBottom = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.55, 8), stoneMat);
  plinthBottom.position.y = 0.275;
  plinthBottom.castShadow = !isSoftwareGl;
  plinthBottom.receiveShadow = true;
  root.add(plinthBottom);

  const plinthMid = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.7, 0.55, 8), stoneMat);
  plinthMid.position.y = 0.825;
  plinthMid.castShadow = !isSoftwareGl;
  plinthMid.receiveShadow = true;
  root.add(plinthMid);

  // Part 3: Brass Trim Ring
  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.09, 12, 32), primaryMetalMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = 1.12;
  root.add(trimRing);

  // Part 4: Lathed Ceremonial Chalice Stem
  const chaliceGroup = new THREE.Group();
  const lathePoints = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(1.15, 0),
    new THREE.Vector2(0.85, 0.35),
    new THREE.Vector2(0.45, 0.95),
    new THREE.Vector2(0.38, 1.55),
    new THREE.Vector2(0.95, 2.15),
    new THREE.Vector2(1.28, 2.45),
    new THREE.Vector2(1.02, 2.45),
    new THREE.Vector2(0.01, 2.15),
  ];
  const chaliceGeo = new THREE.LatheGeometry(lathePoints, 28);
  chaliceGeo.computeVertexNormals();
  const chaliceMesh = new THREE.Mesh(chaliceGeo, primaryMetalMat);
  chaliceMesh.castShadow = !isSoftwareGl;
  chaliceGroup.position.y = 1.1;
  chaliceGroup.add(chaliceMesh);
  root.add(chaliceGroup);

  // Part 5: Extruded Beveled 8-Pointed Star Arch Halo
  const starRingGroup = new THREE.Group();
  const starShape = new THREE.Shape();
  const outerR = 2.05;
  const innerR = 1.45;
  const pointsCount = 16;
  for (let i = 0; i <= pointsCount; i++) {
    const angle = (i / pointsCount) * Math.PI * 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) starShape.moveTo(px, py);
    else starShape.lineTo(px, py);
  }
  const holePath = new THREE.Path();
  holePath.absarc(0, 0, 1.12, 0, Math.PI * 2, true);
  starShape.holes.push(holePath);

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  starGeo.center();
  const starMesh = new THREE.Mesh(starGeo, accentMetalMat);
  starMesh.castShadow = !isSoftwareGl;
  starRingGroup.position.y = 4.6;
  starRingGroup.add(starMesh);
  root.add(starRingGroup);

  // Part 6: Floating Crystal Core & Emissive Nucleus
  const crystalGroup = new THREE.Group();
  const crystalCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.78, 0), crystalMat);
  crystalCore.scale.set(0.85, 1.38, 0.85);
  crystalCore.renderOrder = 2;
  const innerSpark = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), emissiveMat);
  crystalGroup.add(crystalCore, innerSpark);
  crystalGroup.position.y = 4.6;
  root.add(crystalGroup);

  // Part 7: 4 Curved Tube Arms + Hanging Lantern Nodes
  const orbitalRingGroup = new THREE.Group();
  orbitalRingGroup.position.y = 3.2;

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dirX * 0.9, -0.6, dirZ * 0.9),
      new THREE.Vector3(dirX * 2.1, 0.25, dirZ * 2.1),
      new THREE.Vector3(dirX * 2.45, 1.15, dirZ * 2.45),
    ]);
    const armMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.065, 8, false), primaryMetalMat);
    orbitalRingGroup.add(armMesh);

    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.26, 6), accentMetalMat);
    lanternCap.position.set(dirX * 2.45, 1.24, dirZ * 2.45);
    orbitalRingGroup.add(lanternCap);

    const lanternGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.26, 6), emissiveMat);
    lanternGlow.position.set(dirX * 2.45, 0.98, dirZ * 2.45);
    orbitalRingGroup.add(lanternGlow);
  }
  root.add(orbitalRingGroup);

  return {
    root,
    chaliceGroup,
    starRingGroup,
    crystalGroup,
    orbitalRingGroup,
    primaryMetalMat,
    accentMetalMat,
    crystalMat,
    emissiveMat,
  };
}

export function buildArchPillar(
  primaryMat: THREE.Material,
  stoneMat: THREE.Material,
  emissiveMat: THREE.Material,
  isSoftwareGl: boolean
): THREE.Group {
  const pillar = new THREE.Group();

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.45, 8), stoneMat);
  base.position.y = 0.225;
  base.castShadow = !isSoftwareGl;
  base.receiveShadow = true;

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 3.4, 8), stoneMat);
  shaft.position.y = 2.15;
  shaft.castShadow = !isSoftwareGl;

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.06, 8, 16), primaryMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 3.85;

  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.75, 6), primaryMat);
  crown.position.y = 4.28;

  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), emissiveMat);
  beacon.position.y = 4.82;

  pillar.add(base, shaft, collar, crown, beacon);
  return pillar;
}

export function buildOasisEnvironment(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  primaryMetalMat: THREE.Material,
  emissiveMat: THREE.Material,
  isSoftwareGl: boolean
) {
  // 1. Continuous Desert Terrain extending beyond courtyard (radius 95m)
  const terrainGeo = new THREE.PlaneGeometry(180, 180, 48, 48);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, groundHeightAt(x, z));
  }
  terrainGeo.computeVertexNormals();

  const sandMat = new THREE.MeshStandardMaterial({
    color: 0x3b2f26,
    roughness: 0.92,
    metalness: 0.02,
    bumpMap: textures.stoneBumpMap,
    bumpScale: 0.04,
  });
  const terrain = new THREE.Mesh(terrainGeo, sandMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 2. Central Geometric Courtyard Disc (offset +0.02 above terrain)
  const courtyardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.tileColorMap,
    bumpMap: textures.stoneBumpMap,
    bumpScale: 0.025,
    roughness: 0.65,
    metalness: 0.12,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const courtyard = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 9.2, 0.08, 32), courtyardMat);
  courtyard.position.y = 0.04;
  courtyard.receiveShadow = true;
  scene.add(courtyard);

  // Contact shadow disc under central monument
  const shadowDiscMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const heroShadow = new THREE.Mesh(new THREE.CircleGeometry(4.6, 24), shadowDiscMat);
  heroShadow.rotation.x = -Math.PI / 2;
  heroShadow.position.y = 0.09;
  scene.add(heroShadow);

  // 3. Six Perimeter Courtyard Pillars
  const pillarStoneMat = new THREE.MeshStandardMaterial({
    color: 0x2a3548,
    roughness: 0.78,
    metalness: 0.08,
    bumpMap: textures.stoneBumpMap,
    bumpScale: 0.02,
  });

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const px = Math.cos(angle) * 7.4;
    const pz = Math.sin(angle) * 7.4;
    const pillar = buildArchPillar(primaryMetalMat, pillarStoneMat, emissiveMat, isSoftwareGl);
    pillar.position.set(px, 0.08, pz);
    pillar.lookAt(0, 0.08, 0);
    scene.add(pillar);

    const pShadow = new THREE.Mesh(new THREE.CircleGeometry(1.0, 16), shadowDiscMat);
    pShadow.rotation.x = -Math.PI / 2;
    pShadow.position.set(px, 0.095, pz);
    scene.add(pShadow);
  }

  // 4. Instanced Sandstone Boulders & Oasis Palm Silhouettes
  const rockCount = 34;
  const rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.05,
    bumpMap: textures.stoneBumpMap,
    bumpScale: 0.05,
  });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  const baseColor = new THREE.Color();

  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2 + (i % 3) * 0.12;
    const dist = 12.5 + ((i * 19) % 24);
    const rx = Math.cos(angle) * dist;
    const rz = Math.sin(angle) * dist;
    const ry = groundHeightAt(rx, rz);
    const scale = 0.75 + ((i * 13) % 10) * 0.08;

    dummy.position.set(rx, ry + scale * 0.45, rz);
    dummy.rotation.set((i % 5) * 0.4, angle, (i % 3) * 0.3);
    dummy.scale.set(scale * 1.25, scale * 0.85, scale);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);

    const tint = 0.85 + ((i * 7) % 10) * 0.025;
    baseColor.setRGB(0.36 * tint, 0.28 * tint, 0.21 * tint);
    rocks.setColorAt(i, baseColor);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  scene.add(rocks);

  // Instanced Stylized Oasis Palms (24 trunks + 24 crowns)
  const palmCount = 24;
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 4.6, 7);
  trunkGeo.translate(0, 2.3, 0); // Bottom-center pivot
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmCount);

  const canopyGeo = new THREE.ConeGeometry(1.9, 1.35, 7);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, palmCount);

  for (let i = 0; i < palmCount; i++) {
    const angle = (i / palmCount) * Math.PI * 2 + 0.15;
    const dist = 14 + ((i * 11) % 18);
    const px = Math.cos(angle) * dist;
    const pz = Math.sin(angle) * dist;
    const py = groundHeightAt(px, pz);
    const scale = 0.85 + ((i * 7) % 7) * 0.05;

    dummy.position.set(px, py, pz);
    dummy.rotation.set(0.05 * Math.sin(i), angle, 0.05 * Math.cos(i));
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, py + 4.4 * scale, pz);
    dummy.scale.set(scale * 1.1, scale, scale * 1.1);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);

    const gShift = 0.85 + ((i * 5) % 8) * 0.03;
    baseColor.setRGB(0.14 * gShift, 0.42 * gShift, 0.24 * gShift);
    canopies.setColorAt(i, baseColor);
  }
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  scene.add(trunks, canopies);
}
