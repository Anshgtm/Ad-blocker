"use client";

import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Grid, Lightformer, OrbitControls, TransformControls } from "@react-three/drei";
import { Leva, useControls } from "leva";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  useViewerStore,
  type CameraPreset,
  type LightingPreset,
} from "@/stores/viewer-store";

interface LoadedSceneProps {
  url: string;
  wireframe: boolean;
  transformMode: "off" | "translate" | "rotate" | "scale";
  onDraggingChange: (dragging: boolean) => void;
  onLoaded: (metrics: {
    polygonCount: number;
    vertexCount: number;
    dimensions: [number, number, number];
  }) => void;
  onLoadingChange: (loading: boolean) => void;
  onError: (message: string | null) => void;
}

const CAMERA_DIRECTIONS: Record<CameraPreset, [number, number, number]> = {
  isometric: [3.2, 2.2, 3.2],
  front: [0, 1.1, 4.2],
  back: [0, 1.1, -4.2],
  left: [-4.2, 1.1, 0],
  right: [4.2, 1.1, 0],
  top: [0, 4.8, 0.01],
};

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of materials) {
        if (!mat) continue;
        for (const value of Object.values(mat)) {
          if (value && typeof value === "object" && "isTexture" in value) {
            (value as THREE.Texture).dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

function LoadedGltfAsset({
  url,
  wireframe,
  transformMode,
  onDraggingChange,
  onLoaded,
  onLoadingChange,
  onError,
}: LoadedSceneProps) {
  const [sceneGroup, setSceneGroup] = useState<THREE.Group | null>(null);
  const originalWireframeRef = useRef<Map<THREE.Material, boolean>>(new Map());
  const objectRef = useRef<THREE.Group>(null);

  // Store callbacks in refs so the GLTF fetch effect ONLY re-runs when `url` changes.
  const onLoadedRef = useRef(onLoaded);
  const onLoadingChangeRef = useRef(onLoadingChange);
  const onErrorRef = useRef(onError);
  onLoadedRef.current = onLoaded;
  onLoadingChangeRef.current = onLoadingChange;
  onErrorRef.current = onError;

  useEffect(() => {
    let cancelled = false;
    let loadedRoot: THREE.Group | null = null;
    const loader = new GLTFLoader();

    onLoadingChangeRef.current(true);
    onErrorRef.current(null);

    loader.load(
      url,
      (gltf) => {
        if (cancelled) {
          disposeObject3D(gltf.scene);
          return;
        }

        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scale = 2.2 / maxDim;

        root.scale.setScalar(scale);
        root.position.set(
          -center.x * scale,
          -box.min.y * scale,
          -center.z * scale
        );

        let triangles = 0;
        let vertices = 0;
        const origMap = new Map<THREE.Material, boolean>();

        root.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            const geom = mesh.geometry;
            if (geom) {
              const posAttr = geom.getAttribute("position");
              if (posAttr) {
                vertices += posAttr.count;
                if (geom.index) {
                  triangles += Math.floor(geom.index.count / 3);
                } else {
                  triangles += Math.floor(posAttr.count / 3);
                }
              }
            }
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const mat of mats) {
              if (mat && "wireframe" in mat) {
                const stdMat = mat as THREE.MeshStandardMaterial;
                origMap.set(mat, Boolean(stdMat.wireframe));
              }
            }
          }
        });

        originalWireframeRef.current = origMap;
        loadedRoot = root;
        setSceneGroup(root);
        onLoadedRef.current({
          polygonCount: triangles,
          vertexCount: vertices,
          dimensions: [
            Number(size.x.toFixed(3)),
            Number(size.y.toFixed(3)),
            Number(size.z.toFixed(3)),
          ],
        });
        onLoadingChangeRef.current(false);
      },
      undefined,
      (err) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "Failed to load 3D model file";
        onErrorRef.current(message);
        onLoadingChangeRef.current(false);
      }
    );

    return () => {
      cancelled = true;
      if (loadedRoot) {
        disposeObject3D(loadedRoot);
      }
      setSceneGroup(null);
    };
  }, [url]);

  useEffect(() => {
    if (!sceneGroup) return;
    sceneGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          if (mat && "wireframe" in mat) {
            const stdMat = mat as THREE.MeshStandardMaterial;
            const original = originalWireframeRef.current.get(mat) ?? false;
            stdMat.wireframe = wireframe ? true : original;
            stdMat.needsUpdate = true;
          }
        }
      }
    });
  }, [sceneGroup, wireframe]);

  if (!sceneGroup) return null;

  const content = (
    <group ref={objectRef}>
      <primitive object={sceneGroup} />
    </group>
  );

  if (transformMode !== "off") {
    return (
      <TransformControls
        mode={transformMode}
        onMouseDown={() => onDraggingChange(true)}
        onMouseUp={() => onDraggingChange(false)}
      >
        {content}
      </TransformControls>
    );
  }

  return content;
}

function CameraRig({
  preset,
  resetNonce,
  autoRotate,
  controlsEnabled,
  enableZoom,
}: {
  preset: CameraPreset;
  resetNonce: number;
  autoRotate: boolean;
  controlsEnabled: boolean;
  enableZoom: boolean;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);

  useEffect(() => {
    const targetPos = CAMERA_DIRECTIONS[preset] ?? CAMERA_DIRECTIONS.isometric;
    camera.position.set(...targetPos);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0.75, 0);
      controlsRef.current.update();
    }
  }, [camera, preset, resetNonce]);

  useFrame(() => {
    if (controlsRef.current && autoRotate && controlsEnabled) {
      controlsRef.current.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={controlsEnabled}
      enableZoom={enableZoom}
      enableDamping
      dampingFactor={0.08}
      autoRotate={autoRotate}
      autoRotateSpeed={1.2}
      minDistance={1.1}
      maxDistance={12}
      target={[0, 0.75, 0]}
    />
  );
}

function LightingRig({
  preset,
  intensityMultiplier,
}: {
  preset: LightingPreset;
  intensityMultiplier: number;
}) {
  const palette = useMemo(() => {
    switch (preset) {
      case "warehouse":
        return {
          ambient: 0.45,
          keyColor: "#e2e8f0",
          keyIntensity: 2.2,
          fillColor: "#94a3b8",
          fillIntensity: 0.9,
          envIntensity: 0.9,
          ringColor: "#cbd5e1",
        };
      case "sunset":
        return {
          ambient: 0.35,
          keyColor: "#fb923c",
          keyIntensity: 2.3,
          fillColor: "#60a5fa",
          fillIntensity: 0.85,
          envIntensity: 0.85,
          ringColor: "#fdba74",
        };
      case "night":
        return {
          ambient: 0.2,
          keyColor: "#34d399",
          keyIntensity: 1.7,
          fillColor: "#818cf8",
          fillIntensity: 1.1,
          envIntensity: 0.6,
          ringColor: "#10b981",
        };
      case "neutral":
        return {
          ambient: 0.65,
          keyColor: "#ffffff",
          keyIntensity: 1.6,
          fillColor: "#e4e4e7",
          fillIntensity: 1.0,
          envIntensity: 0.75,
          ringColor: "#ffffff",
        };
      case "studio":
      default:
        return {
          ambient: 0.4,
          keyColor: "#ffffff",
          keyIntensity: 2.1,
          fillColor: "#a7f3d0",
          fillIntensity: 0.7,
          envIntensity: 1.0,
          ringColor: "#f4f4f5",
        };
    }
  }, [preset]);

  return (
    <>
      <ambientLight intensity={palette.ambient * intensityMultiplier} />
      <directionalLight
        position={[4, 6, 4]}
        intensity={palette.keyIntensity * intensityMultiplier}
        color={palette.keyColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight
        position={[-4, 3, -3]}
        intensity={palette.fillIntensity * intensityMultiplier}
        color={palette.fillColor}
      />
      <Environment
        resolution={128}
        frames={1}
        environmentIntensity={palette.envIntensity * intensityMultiplier}
      >
        <Lightformer
          form="rect"
          intensity={2.2}
          color={palette.ringColor}
          scale={[8, 4, 1]}
          position={[0, 5, 2]}
          rotation={[Math.PI / 2.5, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.3}
          color={palette.fillColor}
          scale={[6, 3, 1]}
          position={[-5, 2, -2]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.1}
          color={palette.keyColor}
          scale={5}
          position={[5, 3, -4]}
          rotation={[0, -Math.PI / 3, 0]}
        />
      </Environment>
    </>
  );
}

function LevaDebugBridge({
  onChangeValues,
}: {
  onChangeValues: (exposure: number, lightIntensity: number) => void;
}) {
  const { wireframe, showGrid, autoRotate, setWireframe, setShowGrid, setAutoRotate } =
    useViewerStore();

  const controls = useControls("Scene Debug", {
    exposure: { value: 1.05, min: 0.4, max: 2.0, step: 0.05 },
    lightIntensity: { value: 1.0, min: 0.2, max: 2.5, step: 0.1 },
    wireframeOverlay: {
      value: wireframe,
      onChange: (val: boolean) => setWireframe(val),
    },
    stageGrid: {
      value: showGrid,
      onChange: (val: boolean) => setShowGrid(val),
    },
    autoSpin: {
      value: autoRotate,
      onChange: (val: boolean) => setAutoRotate(val),
    },
  });

  useEffect(() => {
    onChangeValues(controls.exposure, controls.lightIntensity);
  }, [controls.exposure, controls.lightIntensity, onChangeValues]);

  return null;
}

export interface ModelViewportInnerProps {
  modelUrl: string;
  onLoadingStateChange?: (loading: boolean) => void;
  onErrorChange?: (error: string | null) => void;
  compact?: boolean;
}

export function ModelViewportInner({
  modelUrl,
  onLoadingStateChange,
  onErrorChange,
  compact = false,
}: ModelViewportInnerProps) {
  const {
    wireframe,
    showGrid,
    autoRotate,
    lightingPreset,
    backgroundColor,
    cameraPreset,
    cameraResetNonce,
    transformMode,
    showLeva,
    setLiveMetrics,
  } = useViewerStore();

  const [isDraggingGizmo, setIsDraggingGizmo] = useState(false);
  const [exposure, setExposure] = useState(1.05);
  const [lightIntensity, setLightIntensity] = useState(1.0);

  const handleDebugChange = useMemo(
    () => (exp: number, light: number) => {
      setExposure(exp);
      setLightIntensity(light);
    },
    []
  );

  return (
    <div className="relative flex-1 w-full h-full min-h-[320px]">
      {showLeva && !compact && (
        <>
          <Leva collapsed={false} />
          <LevaDebugBridge onChangeValues={handleDebugChange} />
        </>
      )}
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: CAMERA_DIRECTIONS.isometric, fov: 42, near: 0.05, far: 100 }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: showLeva && !compact ? exposure : 1.05,
        }}
      >
        <color attach="background" args={[backgroundColor]} />
        <LightingRig
          preset={lightingPreset}
          intensityMultiplier={showLeva && !compact ? lightIntensity : 1.0}
        />

        {showGrid && (
          <Grid
            position={[0, -0.002, 0]}
            args={[14, 14]}
            cellSize={0.5}
            cellThickness={0.6}
            cellColor="#27272a"
            sectionSize={2.0}
            sectionThickness={1}
            sectionColor="#3f3f46"
            fadeDistance={14}
            fadeStrength={1.2}
          />
        )}

        <LoadedGltfAsset
          url={modelUrl}
          wireframe={wireframe}
          transformMode={compact ? "off" : transformMode}
          onDraggingChange={setIsDraggingGizmo}
          onLoaded={setLiveMetrics}
          onLoadingChange={(loading) => onLoadingStateChange?.(loading)}
          onError={(err) => onErrorChange?.(err)}
        />

        <CameraRig
          preset={cameraPreset}
          resetNonce={cameraResetNonce}
          autoRotate={autoRotate}
          controlsEnabled={!isDraggingGizmo}
          enableZoom={!compact}
        />
      </Canvas>
    </div>
  );
}
