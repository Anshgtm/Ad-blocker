import { create } from "zustand";

export type LightingPreset = "studio" | "warehouse" | "sunset" | "night" | "neutral";
export type CameraPreset = "isometric" | "front" | "back" | "left" | "right" | "top";
export type TransformGizmoMode = "off" | "translate" | "rotate" | "scale";

export interface LiveMeshMetrics {
  polygonCount: number;
  vertexCount: number;
  dimensions: [number, number, number];
}

interface ViewerState {
  wireframe: boolean;
  showGrid: boolean;
  autoRotate: boolean;
  lightingPreset: LightingPreset;
  backgroundColor: string;
  cameraPreset: CameraPreset;
  cameraResetNonce: number;
  transformMode: TransformGizmoMode;
  showLeva: boolean;
  liveMetrics: LiveMeshMetrics | null;
  setWireframe: (value: boolean) => void;
  setShowGrid: (value: boolean) => void;
  setAutoRotate: (value: boolean) => void;
  setLightingPreset: (preset: LightingPreset) => void;
  setBackgroundColor: (color: string) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  triggerCameraReset: () => void;
  setTransformMode: (mode: TransformGizmoMode) => void;
  setShowLeva: (value: boolean) => void;
  setLiveMetrics: (metrics: LiveMeshMetrics | null) => void;
}

export const useViewerStore = create<ViewerState>((set) => ({
  wireframe: false,
  showGrid: true,
  autoRotate: false,
  lightingPreset: "studio",
  backgroundColor: "#101110",
  cameraPreset: "isometric",
  cameraResetNonce: 0,
  transformMode: "off",
  showLeva: false,
  liveMetrics: null,
  setWireframe: (wireframe) => set({ wireframe }),
  setShowGrid: (showGrid) => set({ showGrid }),
  setAutoRotate: (autoRotate) => set({ autoRotate }),
  setLightingPreset: (lightingPreset) => set({ lightingPreset }),
  setBackgroundColor: (backgroundColor) => set({ backgroundColor }),
  setCameraPreset: (cameraPreset) =>
    set((state) => ({ cameraPreset, cameraResetNonce: state.cameraResetNonce + 1 })),
  triggerCameraReset: () =>
    set((state) => ({
      cameraPreset: "isometric",
      cameraResetNonce: state.cameraResetNonce + 1,
    })),
  setTransformMode: (transformMode) => set({ transformMode }),
  setShowLeva: (showLeva) => set({ showLeva }),
  setLiveMetrics: (liveMetrics) => set({ liveMetrics }),
}));
