import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Language } from '../locales/translations';
import {
  CameraPreset,
  dampValue,
  FINISH_PALETTES,
  FinishPaletteId,
  OASIS_CAMERA_PRESETS,
} from '../utils/sceneMath';
import { buildOasisEnvironment, buildOasisMonument, createProceduralTextures, MonumentHandles } from '../utils/sceneAssets';
import { sfx } from '../utils/audio';
import { bgm } from '../utils/bgm';
import { ArrowLeft, ChevronDown, ChevronUp, Compass, Layers, Music, Pause, Play, Sparkles } from 'lucide-react';

interface ThreeDSceneProps {
  lang: Language;
  onExit: () => void;
  autostart?: boolean;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();

export const ThreeDScene: React.FC<ThreeDSceneProps> = ({ lang, onExit, autostart = false }) => {
  const isArabic = lang === 'ar';
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const [entered, setEntered] = useState<boolean>(() => {
    if (autostart) return true;
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('autostart') === '1';
    }
    return false;
  });
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPreset['id']>('overview');
  const [activeFinish, setActiveFinish] = useState<FinishPaletteId>('royal-gold');
  const [explodeFactor, setExplodeFactor] = useState<number>(0);
  const [orbitMotion, setOrbitMotion] = useState<boolean>(true);
  const [musicOn, setMusicOn] = useState<boolean>(() => bgm.getIsPlaying());

  const explodeTargetRef = useRef<number>(0);
  const orbitMotionRef = useRef<boolean>(true);
  const cameraGoalRef = useRef<{ pos: THREE.Vector3; look: THREE.Vector3 } | null>(null);
  const monumentRef = useRef<MonumentHandles | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    document.body.dataset.state = entered ? 'playing' : 'title';
    return () => {
      delete document.body.dataset.state;
    };
  }, [entered]);

  // Keyboard shortcuts: Enter/Space on title screen, H to toggle dock, Esc to exit
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!entered && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        setEntered(true);
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        onExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entered, onExit]);

  // Update mutable refs when React controls change without tearing down WebGL
  useEffect(() => {
    explodeTargetRef.current = explodeFactor / 100;
    requestRenderRef.current?.();
  }, [explodeFactor]);

  useEffect(() => {
    orbitMotionRef.current = orbitMotion;
    requestRenderRef.current?.();
  }, [orbitMotion]);

  useEffect(() => {
    const palette = FINISH_PALETTES.find((f) => f.id === activeFinish) ?? FINISH_PALETTES[0];
    const m = monumentRef.current;
    if (m) {
      m.primaryMetalMat.color.setHex(palette.primaryHex);
      m.accentMetalMat.color.setHex(palette.accentHex);
      m.crystalMat.color.setHex(palette.crystalHex);
      m.emissiveMat.color.setHex(palette.crystalHex);
      m.emissiveMat.emissive.setHex(palette.crystalHex);
      requestRenderRef.current?.();
    }
  }, [activeFinish]);

  const selectCameraPreset = (preset: CameraPreset) => {
    sfx.playClick();
    setActivePreset(preset.id);
    _camTargetPos.set(...preset.position);
    _camTargetLook.set(...preset.target);
    cameraGoalRef.current = {
      pos: _camTargetPos.clone(),
      look: _camTargetLook.clone(),
    };
    requestRenderRef.current?.();
  };

  // Mount Three.js scene ONCE
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const horizonColor = 0x0f172a;
    scene.background = new THREE.Color(horizonColor);
    scene.fog = new THREE.FogExp2(horizonColor, 0.015);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.2, 200);
    camera.position.set(13, 8.5, 16);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Mandatory Studio Environment Reflections (all devices)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Balanced 3-point warm/cool lighting rig
    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x3b2a1a, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffdca8, 2.1);
    keyLight.position.set(14, 22, 12);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 55;
    keyLight.shadow.camera.left = -20;
    keyLight.shadow.camera.right = 20;
    keyLight.shadow.camera.top = 20;
    keyLight.shadow.camera.bottom = -20;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfb923c, 0.9);
    rimLight.position.set(-14, 9, -12);
    scene.add(rimLight);

    // Procedural Textures + Hero Monument + Desert Oasis Environment
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAniso);
    const initialPalette = FINISH_PALETTES[0];
    const monument = buildOasisMonument(initialPalette, isSoftwareGl, textures.stoneBumpMap);
    monumentRef.current = monument;
    scene.add(monument.root);

    buildOasisEnvironment(
      scene,
      textures,
      monument.primaryMetalMat,
      monument.emissiveMat,
      isSoftwareGl
    );

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 3.2, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 5;
    controls.maxDistance = 38;
    controls.maxPolarAngle = Math.PI * 0.47;

    controls.addEventListener('start', () => {
      // Cancel scripted preset move immediately when user drags
      cameraGoalRef.current = null;
    });

    let frameId = 0;
    let destroyed = false;
    let currentExplode = 0;
    let simTime = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (destroyed) return;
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

    const stepScene = (dt: number) => {
      const clampedDt = Math.min(dt, 0.05);
      if (orbitMotionRef.current) {
        simTime += clampedDt;
      }

      // Smooth exponential damping for exploded assembly layers
      currentExplode = dampValue(currentExplode, explodeTargetRef.current, 7, clampedDt);
      monument.chaliceGroup.position.y = 1.1 + currentExplode * 0.5;
      monument.orbitalRingGroup.position.y = 3.2 + currentExplode * 1.15;
      monument.starRingGroup.position.y = 4.6 + currentExplode * 1.9;
      monument.crystalGroup.position.y =
        4.6 + currentExplode * 2.7 + Math.sin(simTime * 1.9) * 0.14;

      if (orbitMotionRef.current) {
        monument.crystalGroup.rotation.y = simTime * 0.75;
        monument.starRingGroup.rotation.y = -simTime * 0.25;
        monument.orbitalRingGroup.rotation.y = simTime * 0.18;
      }

      // Smooth camera preset transitions
      const goal = cameraGoalRef.current;
      if (goal) {
        camera.position.x = dampValue(camera.position.x, goal.pos.x, 6, clampedDt);
        camera.position.y = dampValue(camera.position.y, goal.pos.y, 6, clampedDt);
        camera.position.z = dampValue(camera.position.z, goal.pos.z, 6, clampedDt);
        controls.target.x = dampValue(controls.target.x, goal.look.x, 6, clampedDt);
        controls.target.y = dampValue(controls.target.y, goal.look.y, 6, clampedDt);
        controls.target.z = dampValue(controls.target.z, goal.look.z, 6, clampedDt);

        if (
          camera.position.distanceTo(goal.pos) < 0.05 &&
          controls.target.distanceTo(goal.look) < 0.05
        ) {
          cameraGoalRef.current = null;
        }
      }

      controls.update();
    };

    const tick = () => {
      if (destroyed) return;
      const now = performance.now();
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      stepScene(dt);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    requestRenderRef.current = () => {
      // Loop handles updates continuously; ensures immediate response if needed
    };

    // Initial render & loop start
    tick();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      destroyed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      textures.tileColorMap.dispose();
      textures.stoneBumpMap.dispose();
      textures.contactShadowMap.dispose();
      envTarget.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950 select-none overflow-hidden"
      data-testid="three-oasis-stage"
    >
      {/* Isolated WebGL Mount Container */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {/* Title Screen Overlay before entering 3D Showcase */}
      {!entered && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-between p-6 sm:p-12 pointer-events-none">
          <div className="w-full flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onExit();
              }}
              className="pointer-events-auto px-4 py-2 rounded-xl bg-slate-900 text-slate-200 border border-slate-700 hover:border-amber-500 text-xs font-bold flex items-center gap-2 transition"
            >
              <ArrowLeft className="w-4 h-4 text-amber-500" />
              <span>{isArabic ? 'العودة للبوابة' : 'Back to Portal'}</span>
            </button>
          </div>

          <div className="max-w-xl text-center bg-slate-950/88 border border-amber-500/40 rounded-3xl p-8 shadow-2xl pointer-events-auto">
            <svg viewBox="0 0 64 64" className="w-14 h-14 mx-auto mb-4 text-amber-400" aria-hidden="true">
              <polygon
                points="32,4 40,20 58,20 44,32 50,52 32,40 14,52 20,32 6,20 24,20"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
              />
              <circle cx="32" cy="30" r="6" fill="#38bdf8" />
            </svg>
            <h2 className="text-2xl sm:text-4xl font-black text-white mb-2">
              {isArabic ? 'واحة النصب ثلاثية الأبعاد' : 'Oasis Sovereign 3D Sanctuary'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mb-6">
              {isArabic
                ? 'استعرض النصب الذهبي متعدد الأجزاء في بيئة ثلاثية الأبعاد مع إضاءة استوديو وتفكيك ميكانيكي سلس.'
                : 'Inspect the composite multi-part Arabian Monument in studio PBR lighting with damped camera views and exploded layers.'}
            </p>
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                sfx.playSuccess();
                setEntered(true);
              }}
              className="px-8 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm shadow-xl transition"
            >
              {isArabic ? 'دخول العرض ثلاثي الأبعاد' : 'Enter 3D Sanctuary'}
            </button>
          </div>

          <div className="text-xs text-slate-300 font-medium tracking-wide bg-slate-950/80 px-4 py-1.5 rounded-lg border border-slate-800">
            {isArabic
              ? 'اسحب للتدوير · عجلة الفأرة للتقريب · H لإخفاء الشريط'
              : 'Drag to Orbit · Scroll to Zoom · H Toggle Controls · Esc Exit'}
          </div>
        </div>
      )}

      {/* Active Playing / Inspection HUD (No backdrop-filter, no pulsating dots, <=15% bottom dock) */}
      {entered && (
        <div className="fixed inset-0 z-20 pointer-events-none">
          {/* Top-left compact badge + return */}
          <div className="fixed top-4 left-4 right-4 flex items-center justify-between">
            <div className="pointer-events-auto flex items-center gap-2.5 bg-slate-950/90 border border-slate-800 rounded-2xl px-3.5 py-2 shadow-xl">
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  onExit();
                }}
                aria-label={isArabic ? 'العودة للبوابة' : 'Back to Portal'}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold flex items-center gap-1.5 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
                <span>{isArabic ? 'البوابة' : 'Portal'}</span>
              </button>
              <div className="h-4 w-px bg-slate-800" />
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-400">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isArabic ? 'النصب الملكي 3D' : 'Sovereign 3D Monument'}</span>
              </div>
              <div className="h-4 w-px bg-slate-800" />
              <button
                type="button"
                onClick={() => {
                  bgm.setTrack('oasis');
                  const playing = bgm.toggle();
                  setMusicOn(playing);
                }}
                aria-label={musicOn ? (isArabic ? 'إيقاف الموسيقى' : 'Pause Music') : (isArabic ? 'تشغيل الموسيقى' : 'Play Music')}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                  musicOn
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
                <span>{musicOn ? (isArabic ? 'موسيقى مفعلة' : 'Music On') : (isArabic ? 'موسيقى' : 'Music')}</span>
              </button>
            </div>
          </div>

          {/* Collapsible Bottom Control Dock */}
          <div
            className={`fixed bottom-4 left-1/2 -translate-x-1/2 w-[min(920px,94vw)] flex flex-col items-center transition-transform duration-300 ${
              dockCollapsed ? 'translate-y-[calc(100%-36px)]' : 'translate-y-0'
            }`}
          >
            <button
              type="button"
              onClick={() => setDockCollapsed((v) => !v)}
              aria-expanded={!dockCollapsed}
              className="pointer-events-auto px-4 py-1.5 rounded-t-xl bg-slate-900 border border-b-0 border-slate-700 text-xs font-bold text-slate-200 hover:text-amber-400 flex items-center gap-1.5 shadow-lg"
            >
              {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>
                {dockCollapsed
                  ? isArabic
                    ? 'إظهار التحكم'
                    : 'Show Controls'
                  : isArabic
                  ? 'إخفاء التحكم'
                  : 'Hide Controls'}
              </span>
            </button>

            <div className="pointer-events-auto w-full bg-slate-950/92 border border-slate-800 rounded-2xl px-4 py-3 shadow-2xl flex flex-wrap items-center justify-between gap-3">
              {/* Camera View Presets */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <Compass className="w-4 h-4 text-amber-400 mr-1" />
                {OASIS_CAMERA_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => selectCameraPreset(preset)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                      activePreset === preset.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    {isArabic ? preset.labelAr : preset.labelEn}
                  </button>
                ))}
              </div>

              {/* Exploded View Slider */}
              <div className="flex items-center gap-2 min-w-[165px]">
                <Layers className="w-4 h-4 text-cyan-400 shrink-0" />
                <label htmlFor="explode-slider" className="text-[11px] font-bold text-slate-300 whitespace-nowrap">
                  {isArabic ? 'التفكيك' : 'Explode'}
                </label>
                <input
                  id="explode-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={explodeFactor}
                  onChange={(e) => setExplodeFactor(Number(e.target.value))}
                  className="w-24 accent-amber-500 cursor-pointer"
                />
              </div>

              {/* Material Finishes & Motion Toggle */}
              <div className="flex items-center gap-2">
                {FINISH_PALETTES.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      sfx.playClick();
                      setActiveFinish(f.id);
                    }}
                    aria-label={isArabic ? f.labelAr : f.labelEn}
                    title={isArabic ? f.labelAr : f.labelEn}
                    className={`w-6 h-6 rounded-full border-2 transition ${
                      activeFinish === f.id ? 'border-white scale-110' : 'border-slate-700 opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: f.swatchCss }}
                  />
                ))}

                <div className="h-4 w-px bg-slate-800 mx-1" />

                <button
                  type="button"
                  onClick={() => setOrbitMotion((v) => !v)}
                  aria-label={orbitMotion ? 'Pause Orbit' : 'Play Orbit'}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1"
                >
                  {orbitMotion ? <Pause className="w-3.5 h-3.5 text-amber-400" /> : <Play className="w-3.5 h-3.5 text-emerald-400" />}
                  <span>{orbitMotion ? (isArabic ? 'إيقاف' : 'Pause') : (isArabic ? 'تشغيل' : 'Spin')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
