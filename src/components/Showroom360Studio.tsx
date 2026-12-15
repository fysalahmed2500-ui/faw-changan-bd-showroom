import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { ChevronDown, ChevronUp, Lightbulb, RotateCw } from 'lucide-react';
import { PAINT_FINISHES, formatBdt } from '../data/vehicles.ts';
import type { Language, PaintFinish, Vehicle } from '../types/showroom.ts';

interface Showroom360StudioProps {
  vehicle: Vehicle;
  selectedPaint: PaintFinish;
  onSelectPaint: (paint: PaintFinish) => void;
  lang: Language;
}

type CameraPresetId = 'hero' | 'side' | 'front' | 'rear' | 'top';

interface CameraPreset {
  id: CameraPresetId;
  labelEn: string;
  labelBn: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'hero', labelEn: '3/4 Hero', labelBn: '৩/৪ অ্যাঙ্গেল', position: [4.6, 1.85, 4.7], target: [0, 0.7, 0] },
  { id: 'side', labelEn: 'Side', labelBn: 'পাশ থেকে', position: [0, 1.25, 6.1], target: [0, 0.72, 0] },
  { id: 'front', labelEn: 'Front', labelBn: 'সামনে', position: [6.0, 1.35, 0], target: [0, 0.72, 0] },
  { id: 'rear', labelEn: 'Rear', labelBn: 'পেছনে', position: [-6.0, 1.4, 0], target: [0, 0.75, 0] },
  { id: 'top', labelEn: 'Top Aero', labelBn: 'ওপর থেকে', position: [1.8, 5.2, 3.2], target: [0, 0.55, 0] },
];

const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();

function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildProceduralVehicle(
  vehicle: Vehicle,
  paintMat: THREE.MeshPhysicalMaterial,
  headlightMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const carGroup = new THREE.Group();
  const { length, width, height, roofSlope, groundClearance } = vehicle.bodyRatio;

  // Normalize car dimensions around ~4.4m visual length for consistent framing
  const scaleFactor = 4.4 / 4.65;
  const L = length * scaleFactor;
  const W = width * scaleFactor;
  const H = height * scaleFactor;
  const clearance = groundClearance * scaleFactor;
  const halfL = L / 2;
  const halfW = W / 2;

  const isSedan = vehicle.bodyStyle === 'Sedan';
  const beltH = clearance + (isSedan ? 0.62 : 0.78);
  const roofH = clearance + H * 0.94;
  const wheelRadius = isSedan ? 0.31 : 0.37;
  const wheelWidth = 0.24;
  const frontAxleX = halfL * 0.63;
  const rearAxleX = -halfL * 0.63;

  // 1. Primary Sculpted Lower Chassis Profile (ExtrudeGeometry with smooth bevels)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-halfL + 0.08, clearance + 0.08);
  bodyShape.lineTo(halfL - 0.14, clearance + 0.04);
  bodyShape.quadraticCurveTo(halfL + 0.04, clearance + 0.12, halfL, beltH - 0.12);
  bodyShape.lineTo(halfL - 0.1, beltH);
  // Hood line
  bodyShape.lineTo(halfL * 0.42, beltH + 0.06);
  // Windshield to roof
  bodyShape.lineTo(halfL * 0.14, roofH);
  // Roofline to rear deck
  bodyShape.lineTo(-halfL * (0.48 - roofSlope * 0.25), roofH - 0.03);
  if (isSedan) {
    bodyShape.lineTo(-halfL * 0.72, beltH + 0.05);
    bodyShape.lineTo(-halfL + 0.04, beltH - 0.03);
  } else {
    bodyShape.lineTo(-halfL + 0.12, beltH + 0.06);
    bodyShape.lineTo(-halfL, beltH - 0.12);
  }
  bodyShape.lineTo(-halfL + 0.02, clearance + 0.12);
  bodyShape.closePath();

  const bodyExtrude = new THREE.ExtrudeGeometry(bodyShape, {
    depth: W - 0.16,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 4,
    curveSegments: 16,
  });
  bodyExtrude.center();
  // Extrude is along Z; align center on Y above ground
  const bodyBox = new THREE.Box3().setFromBufferAttribute(
    bodyExtrude.attributes.position as THREE.BufferAttribute,
  );
  const bodyCenterY = (bodyBox.min.y + bodyBox.max.y) / 2;
  const bodyMesh = new THREE.Mesh(bodyExtrude, paintMat);
  bodyMesh.position.y = clearance + (roofH - clearance) / 2 - bodyCenterY * 0.02;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  carGroup.add(bodyMesh);

  // 2. Dark Matte Lower Rocker Sill & Diffuser Skirt (distinct roughness >= 0.45 delta)
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x181b20,
    roughness: 0.72,
    metalness: 0.15,
  });
  const sillGeo = new THREE.BoxGeometry(L * 0.96, 0.14, W * 0.94);
  const sillMesh = new THREE.Mesh(sillGeo, trimMat);
  sillMesh.position.set(0, clearance + 0.07, 0);
  sillMesh.castShadow = true;
  carGroup.add(sillMesh);

  // 3. Tinted Panoramic Cabin Glass Canopy
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x101820,
    metalness: 0.1,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.4,
  });
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(halfL * 0.37, beltH - 0.02);
  cabinShape.lineTo(halfL * 0.13, roofH - 0.03);
  cabinShape.lineTo(-halfL * (0.45 - roofSlope * 0.22), roofH - 0.05);
  cabinShape.lineTo(-halfL * (isSedan ? 0.68 : 0.84), beltH);
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: W - 0.24,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  cabinGeo.translate(0, 0, -(W - 0.24) / 2);
  const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
  cabinMesh.position.y = 0.01;
  carGroup.add(cabinMesh);

  // 4. Chrome / Brushed Aluminum Beltline & Grille Trim
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe2ea,
    metalness: 0.94,
    roughness: 0.14,
    clearcoat: 0.6,
  });

  // Parametric Front Grille Fascia
  const grilleGeo = new THREE.BoxGeometry(0.12, isSedan ? 0.28 : 0.42, W * 0.62);
  const grilleMat = new THREE.MeshStandardMaterial({
    color: 0x111418,
    metalness: 0.65,
    roughness: 0.38,
  });
  const grilleMesh = new THREE.Mesh(grilleGeo, grilleMat);
  grilleMesh.position.set(halfL + 0.01, clearance + (isSedan ? 0.34 : 0.44), 0);
  carGroup.add(grilleMesh);

  const grilleFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, isSedan ? 0.31 : 0.45, W * 0.66),
    chromeMat,
  );
  grilleFrame.position.set(halfL - 0.01, clearance + (isSedan ? 0.34 : 0.44), 0);
  carGroup.add(grilleFrame);

  // 5. LED Headlamps & DRL Signature (toggleable)
  const headGeo = new THREE.BoxGeometry(0.16, 0.065, 0.34);
  [-1, 1].forEach((side) => {
    const headlamp = new THREE.Mesh(headGeo, headlightMat);
    headlamp.position.set(halfL - 0.04, beltH - 0.1, side * (halfW - 0.25));
    headlamp.rotation.y = side * -0.18;
    carGroup.add(headlamp);
  });

  // 6. Full-Width Rear LED Tail Lightbar
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, W * 0.84), tailMat);
  tailBar.position.set(-halfL + 0.01, beltH - 0.06, 0);
  carGroup.add(tailBar);

  // 7. Side Mirrors (Left & Right)
  const mirrorGeo = new THREE.BoxGeometry(0.16, 0.09, 0.18);
  [-1, 1].forEach((side) => {
    const mirror = new THREE.Mesh(mirrorGeo, paintMat);
    mirror.position.set(halfL * 0.25, beltH + 0.04, side * (halfW + 0.06));
    mirror.castShadow = true;
    carGroup.add(mirror);
  });

  // 8. Dual Exhaust Diffuser Tips
  const exhaustGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.14, 16);
  exhaustGeo.rotateZ(Math.PI / 2);
  [-1, 1].forEach((side) => {
    const tip = new THREE.Mesh(exhaustGeo, chromeMat);
    tip.position.set(-halfL - 0.02, clearance + 0.09, side * (halfW * 0.56));
    carGroup.add(tip);
  });

  // 9. Four Multi-Part Wheels (Tire + Machined Alloy Rim + Brake Caliper + Fender Arch)
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.85,
    metalness: 0.05,
  });
  const alloyMat = new THREE.MeshPhysicalMaterial({
    color: 0xd0d6de,
    metalness: 0.92,
    roughness: 0.18,
    clearcoat: 0.5,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.35,
    metalness: 0.4,
  });

  const wheelPositions: Array<[number, number]> = [
    [frontAxleX, halfW - 0.06],
    [frontAxleX, -(halfW - 0.06)],
    [rearAxleX, halfW - 0.06],
    [rearAxleX, -(halfW - 0.06)],
  ];

  const tireGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 32);
  tireGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.68, wheelRadius * 0.68, wheelWidth + 0.012, 24);
  rimGeo.rotateX(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(wheelRadius * 1.24, 0.042, wheelWidth + 0.02);
  const caliperGeo = new THREE.BoxGeometry(wheelRadius * 0.42, wheelRadius * 0.52, 0.12);
  const archGeo = new THREE.TorusGeometry(wheelRadius + 0.055, 0.042, 10, 24, Math.PI);

  wheelPositions.forEach(([wx, wz]) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, wheelRadius, wz);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    wheelGroup.add(tire);

    const rim = new THREE.Mesh(rimGeo, alloyMat);
    wheelGroup.add(rim);

    // 5-spoke star pattern
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, alloyMat);
      spoke.rotation.z = (s * Math.PI) / 5;
      wheelGroup.add(spoke);
    }

    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(-wheelRadius * 0.25, 0.04, wz > 0 ? 0.02 : -0.02);
    wheelGroup.add(caliper);

    carGroup.add(wheelGroup);

    // Wheel arch cladding mounted above each wheel
    const arch = new THREE.Mesh(archGeo, trimMat);
    arch.position.set(wx, wheelRadius, wz + (wz > 0 ? 0.07 : -0.07));
    carGroup.add(arch);
  });

  return carGroup;
}

export default function Showroom360Studio({
  vehicle,
  selectedPaint,
  onSelectPaint,
  lang,
}: Showroom360StudioProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('hero');
  const [autoRotate, setAutoRotate] = useState(true);
  const [headlightsOn, setHeadlightsOn] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const sceneRefs = useRef<{
    paintMat?: THREE.MeshPhysicalMaterial;
    headlightMat?: THREE.MeshStandardMaterial;
    carGroup?: THREE.Group;
    scene?: THREE.Scene;
    controls?: OrbitControls;
    camera?: THREE.PerspectiveCamera;
    requestRender?: () => void;
    transitionActive: boolean;
    autoRotate: boolean;
    isSoftwareGl: boolean;
    setVehicleModel?: (v: Vehicle) => void;
    setPreset?: (preset: CameraPreset) => void;
  }>({
    transitionActive: false,
    autoRotate: true,
    isSoftwareGl: false,
  });

  // Initialize Three.js WebGL Studio once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 520;

    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    const onContextRestored = () => {
      setWebglUnavailable(false);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111418);
    scene.fog = new THREE.FogExp2(0x111418, 0.042);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(4.6, 1.85, 4.7);

    // Three-point studio lighting + softboxes
    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.2);
    keyLight.position.set(6, 9, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.75);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 1.35);
    rimLight.position.set(-6, 4.5, -5);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const overheadSoftbox = new THREE.RectAreaLight(0xffffff, 4.2, 6, 2.4);
      overheadSoftbox.position.set(0, 4.6, 0);
      overheadSoftbox.lookAt(0, 0, 0);
      scene.add(overheadSoftbox);
    }

    // Grounded Showroom Floor & Turntable Disc (offset >= 0.02 on Y to prevent Z-fighting)
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x15191f,
      roughness: 0.42,
      metalness: 0.25,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(22, 48), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.04;
    floor.receiveShadow = true;
    scene.add(floor);

    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x1e242c,
      roughness: 0.28,
      metalness: 0.48,
    });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.3, 0.04, 64), plinthMat);
    plinth.position.y = -0.02;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const plinthRing = new THREE.Mesh(
      new THREE.RingGeometry(3.11, 3.16, 64),
      new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.32, side: THREE.DoubleSide }),
    );
    plinthRing.rotation.x = -Math.PI / 2;
    plinthRing.position.y = 0.005;
    scene.add(plinthRing);

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 3.2),
      new THREE.MeshBasicMaterial({
        map: createRadialShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.015;
    scene.add(shadowPlane);

    const paintMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(selectedPaint.hex),
      metalness: selectedPaint.metalness,
      roughness: selectedPaint.roughness,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.35,
    });

    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xffffff,
      emissiveIntensity: 2.0,
      roughness: 0.15,
    });

    let carGroup = buildProceduralVehicle(vehicle, paintMat, headlightMat);
    scene.add(carGroup);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 3.6;
    controls.maxDistance = 9.5;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.target.set(0, 0.7, 0);
    controls.autoRotate = !isSoftwareGl && !prefersReducedMotion;
    controls.autoRotateSpeed = 1.25;

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const now = performance.now();
        const delta = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;

        if (sceneRefs.current.transitionActive) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 6, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 6, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 6, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, 6, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, 6, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, 6, delta);
          if (camera.position.distanceTo(_targetCamPos) < 0.03) {
            sceneRefs.current.transitionActive = false;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (
            renderDirty ||
            sceneRefs.current.transitionActive ||
            (sceneRefs.current.autoRotate && !isSoftwareGl && !prefersReducedMotion)
          ) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    };

    controls.addEventListener('start', () => {
      sceneRefs.current.transitionActive = false;
    });
    controls.addEventListener('change', () => {
      requestRender();
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const setVehicleModel = (nextVehicle: Vehicle) => {
      scene.remove(carGroup);
      carGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          (child as THREE.Mesh).geometry.dispose();
        }
      });
      carGroup = buildProceduralVehicle(nextVehicle, paintMat, headlightMat);
      scene.add(carGroup);
      sceneRefs.current.carGroup = carGroup;
      requestRender();
    };

    const setPreset = (preset: CameraPreset) => {
      _targetCamPos.set(...preset.position);
      _targetLookAt.set(...preset.target);
      sceneRefs.current.transitionActive = true;
      requestRender();
    };

    sceneRefs.current = {
      paintMat,
      headlightMat,
      carGroup,
      scene,
      controls,
      camera,
      requestRender,
      transitionActive: false,
      autoRotate: !isSoftwareGl && !prefersReducedMotion,
      isSoftwareGl,
      setVehicleModel,
      setPreset,
    };

    setAutoRotate(!isSoftwareGl && !prefersReducedMotion);
    requestRender();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
      paintMat.dispose();
      headlightMat.dispose();
      renderer.dispose();
    };
    // Mount WebGL canvas once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update vehicle geometry when selected model changes
  useEffect(() => {
    sceneRefs.current.setVehicleModel?.(vehicle);
  }, [vehicle]);

  // Update car paint finish dynamically
  useEffect(() => {
    const { paintMat, requestRender } = sceneRefs.current;
    if (!paintMat) return;
    paintMat.color.set(selectedPaint.hex);
    paintMat.metalness = selectedPaint.metalness;
    paintMat.roughness = selectedPaint.roughness;
    paintMat.needsUpdate = true;
    requestRender?.();
  }, [selectedPaint]);

  // Update headlights
  useEffect(() => {
    const { headlightMat, requestRender } = sceneRefs.current;
    if (!headlightMat) return;
    headlightMat.emissiveIntensity = headlightsOn ? 2.1 : 0.15;
    headlightMat.needsUpdate = true;
    requestRender?.();
  }, [headlightsOn]);

  // Update auto-rotate
  useEffect(() => {
    const { controls, requestRender, isSoftwareGl } = sceneRefs.current;
    if (!controls) return;
    sceneRefs.current.autoRotate = autoRotate;
    controls.autoRotate = autoRotate && !isSoftwareGl;
    requestRender?.();
  }, [autoRotate]);

  const handlePresetClick = (preset: CameraPreset) => {
    setActivePreset(preset.id);
    sceneRefs.current.setPreset?.(preset);
  };

  return (
    <div className="relative w-full h-[480px] sm:h-[560px] rounded-xl overflow-hidden bg-[#111418] border border-white/10">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label={`${vehicle.brand} ${vehicle.model} 360 degree 3D viewport`}
      />

      {/* Graceful Static Fallback if WebGL unavailable */}
      {webglUnavailable && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#111418] p-6 text-center">
          <img
            src={vehicle.image}
            alt={`${vehicle.brand} ${vehicle.model}`}
            referrerPolicy="no-referrer"
            className="max-h-72 w-auto rounded-lg object-cover mb-4"
          />
          <p className="text-sm text-slate-300">
            {lang === 'bn'
              ? 'আপনার ডিভাইসে 3D ভিউ সাপোর্ট না থাকায় স্টুডিও প্রিভিউ দেখানো হচ্ছে।'
              : 'Showing high-resolution studio preview for this device.'}
          </p>
        </div>
      )}

      {/* Minimal Top-Left Vehicle Readout (solid rgba backing, no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 rounded-lg bg-[#111418]/90 border border-white/10 px-4 py-2.5">
        <p className="text-xs text-slate-400">
          {vehicle.brand} · {vehicle.bodyStyle} · {lang === 'bn' ? '৩৬০° ঘুরিয়ে দেখুন' : 'Drag 360°'}
        </p>
        <p className="text-base font-semibold text-white font-display">
          {vehicle.model}
        </p>
        <p className="text-sm font-mono tabular-nums text-[#34d399]">
          {formatBdt(vehicle.offerPriceBdt)}
        </p>
      </div>

      {/* Collapsible Bottom Control Dock (solid rgba backing, zero side-panel clutter) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(860px,calc(100%-24px))] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((prev) => !prev)}
          className="mb-1.5 inline-flex items-center gap-1.5 rounded-md bg-[#111418]/92 border border-white/15 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-[#1c2128] transition-colors whitespace-nowrap shrink-0"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'কন্ট্রোল দেখুন' : 'Show Controls'}
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'কন্ট্রোল লুকান' : 'Hide Controls'}
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="w-full rounded-xl bg-[#111418]/92 border border-white/15 px-4 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            {/* Paint Swatches */}
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1 lg:pb-0">
              <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">
                {lang === 'bn' ? 'রঙ:' : 'Paint:'}
              </span>
              <div className="flex items-center gap-2">
                {PAINT_FINISHES.map((paint) => {
                  const isActive = paint.id === selectedPaint.id;
                  return (
                    <button
                      key={paint.id}
                      type="button"
                      onClick={() => onSelectPaint(paint)}
                      title={lang === 'bn' ? paint.nameBn : paint.nameEn}
                      aria-label={paint.nameEn}
                      className={`w-7 h-7 rounded-full border-2 transition-transform shrink-0 ${
                        isActive
                          ? 'border-white scale-110'
                          : 'border-white/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: paint.hex }}
                    />
                  );
                })}
              </div>
              <span className="text-xs text-slate-200 whitespace-nowrap shrink-0 ml-1">
                {lang === 'bn' ? selectedPaint.nameBn : selectedPaint.nameEn}
              </span>
            </div>

            {/* Camera Angle Presets & Actions */}
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {CAMERA_PRESETS.map((preset) => {
                const isSelected = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handlePresetClick(preset)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#0B5D4B] text-white'
                        : 'bg-white/8 text-slate-300 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    {lang === 'bn' ? preset.labelBn : preset.labelEn}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setAutoRotate((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  autoRotate
                    ? 'bg-white text-[#111418]'
                    : 'bg-white/8 text-slate-300 hover:bg-white/15'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                360°
              </button>

              <button
                type="button"
                onClick={() => setHeadlightsOn((prev) => !prev)}
                aria-label="Toggle Headlights"
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  headlightsOn
                    ? 'bg-amber-400/20 text-amber-200 border border-amber-400/35'
                    : 'bg-white/8 text-slate-300 hover:bg-white/15'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                LED
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
