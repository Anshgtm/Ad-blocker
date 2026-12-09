import type { ModelFormat } from "@platform/shared-types";

export interface SampleAsset {
  id: string;
  title: string;
  category: string;
  promptExample: string;
  glbUrl: string;
  polygonsEstimate: number;
  pbrSummary: string;
  supportedFormats: ModelFormat[];
}

export const SAMPLE_GLB_ASSETS: SampleAsset[] = [
  {
    id: "cyber-coupe",
    title: "Futuristic Sports Coupe Concept",
    category: "Automotive Concept",
    promptExample:
      "A highly realistic futuristic sports car with metallic black paint, carbon fibre details, aggressive headlights, realistic wheels and studio lighting.",
    glbUrl: "/samples/cyber-coupe-concept.glb",
    polygonsEstimate: 640,
    pbrSummary: "Metallic clearcoat + emissive headlights (Sample GLB)",
    supportedFormats: ["glb"],
  },
  {
    id: "orbital-core",
    title: "Orbital Gimbal Core",
    category: "Hard-Surface Sci-Fi",
    promptExample:
      "Precision aerospace gyroscope core with brushed titanium gimbal rings and glowing emerald energy core.",
    glbUrl: "/samples/orbital-drone-core.glb",
    polygonsEstimate: 2088,
    pbrSummary: "Brushed titanium + emissive icosahedron core (Sample GLB)",
    supportedFormats: ["glb"],
  },
  {
    id: "arch-pavilion",
    title: "Modernist Bronze Pavilion",
    category: "Architecture",
    promptExample:
      "Minimalist architectural pavilion with stone plinth, brushed bronze pillars, and cantilevered dark steel roof.",
    glbUrl: "/samples/architectural-pavilion.glb",
    polygonsEstimate: 168,
    pbrSummary: "Matte stone + brushed bronze PBR (Sample GLB)",
    supportedFormats: ["glb"],
  },
];
