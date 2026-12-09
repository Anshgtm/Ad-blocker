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
  draftPrompt: string;
  draftImageFile: File | null;
  draftImagePreviewUrl: string | null;
  activeGenerationId: string | null;
  previewUrl: string | null;
  previewTitle: string;
  previewIsSample: boolean;
  setMode: (mode: GenerationType) => void;
  setProvider: (provider: AiProviderId) => void;
  setQuality: (quality: GenerationQuality) => void;
  setOutputFormat: (format: ModelFormat) => void;
  setRemoveBackground: (value: boolean) => void;
  setDraftPrompt: (prompt: string) => void;
  setDraftImage: (file: File | null, previewUrl: string | null) => void;
  setActiveGenerationId: (id: string | null) => void;
  setPreviewModel: (opts: { url: string | null; title: string; isSample: boolean }) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  mode: "text-to-3d",
  provider: "txt2img-flux-trellis2",
  quality: "standard",
  outputFormat: "glb",
  removeBackground: true,
  draftPrompt:
    "A highly realistic futuristic sports car with metallic black paint, carbon fibre details, aggressive headlights, realistic wheels and studio lighting.",
  draftImageFile: null,
  draftImagePreviewUrl: null,
  activeGenerationId: null,
  previewUrl: "/samples/cyber-coupe-concept.glb",
  previewTitle: "Futuristic Sports Coupe Concept",
  previewIsSample: true,
  setMode: (mode) =>
    set({
      mode,
      provider: mode === "text-to-3d" ? "txt2img-flux-trellis2" : "trellis2",
    }),
  setProvider: (provider) => set({ provider }),
  setQuality: (quality) => set({ quality }),
  setOutputFormat: (outputFormat) => set({ outputFormat }),
  setRemoveBackground: (removeBackground) => set({ removeBackground }),
  setDraftPrompt: (draftPrompt) => set({ draftPrompt }),
  setDraftImage: (draftImageFile, draftImagePreviewUrl) =>
    set({ draftImageFile, draftImagePreviewUrl }),
  setActiveGenerationId: (activeGenerationId) => set({ activeGenerationId }),
  setPreviewModel: ({ url, title, isSample }) =>
    set({ previewUrl: url, previewTitle: title, previewIsSample: isSample }),
}));
