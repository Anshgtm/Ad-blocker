import { create } from "zustand";
import type {
  AiProviderId,
  GenerationQuality,
  GenerationType,
  ModelFormat,
} from "@platform/shared-types";

interface WorkspaceState {
  mode: GenerationType;
  provider: AiProviderId;
  quality: GenerationQuality;
  outputFormat: ModelFormat;
  removeBackground: boolean;
  activeGenerationId: string | null;
  previewUrl: string | null;
  previewTitle: string;
  previewIsSample: boolean;
  setMode: (mode: GenerationType) => void;
  setProvider: (provider: AiProviderId) => void;
  setQuality: (quality: GenerationQuality) => void;
  setOutputFormat: (format: ModelFormat) => void;
  setRemoveBackground: (value: boolean) => void;
  setActiveGenerationId: (id: string | null) => void;
  setPreviewModel: (opts: { url: string | null; title: string; isSample: boolean }) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  mode: "text-to-3d",
  provider: "txt2img-flux-trellis2",
  quality: "standard",
  outputFormat: "glb",
  removeBackground: true,
  activeGenerationId: null,
  previewUrl: null,
  previewTitle: "Empty Viewport",
  previewIsSample: false,
  setMode: (mode) =>
    set({
      mode,
      provider: mode === "text-to-3d" ? "txt2img-flux-trellis2" : "trellis2",
    }),
  setProvider: (provider) => set({ provider }),
  setQuality: (quality) => set({ quality }),
  setOutputFormat: (outputFormat) => set({ outputFormat }),
  setRemoveBackground: (removeBackground) => set({ removeBackground }),
  setActiveGenerationId: (activeGenerationId) => set({ activeGenerationId }),
  setPreviewModel: ({ url, title, isSample }) =>
    set({ previewUrl: url, previewTitle: title, previewIsSample: isSample }),
}));
