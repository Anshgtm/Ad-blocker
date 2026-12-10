"use client";

import { motion, useReducedMotion } from "framer-motion";

interface RoutePreset {
  id: string;
  origin: { x: number; y: number };
  destination: { x: number; y: number; label: string };
  path: string;
}

const ROUTE_PRESETS: RoutePreset[] = [
  {
    id: "cyber-coupe",
    origin: { x: 754, y: 446 },
    destination: { x: 966, y: 632, label: "GLB · 640 TRIS" },
    path: "M 754 446 L 774 636 L 814 676 L 866 592 L 966 648 L 966 632",
  },
  {
    id: "orbital-core",
    origin: { x: 754, y: 446 },
    destination: { x: 1098, y: 404, label: "GLB · 2,088 TRIS" },
    path: "M 754 446 L 764 532 L 882 512 L 948 394 L 1098 422 L 1098 404",
  },
  {
    id: "arch-pavilion",
    origin: { x: 754, y: 446 },
    destination: { x: 1034, y: 536, label: "GLB · 168 TRIS" },
    path: "M 754 446 L 850 434 L 908 558 L 1034 552 L 1034 536",
  },
];

export interface HeroBlueprintCanvasProps {
  activeRouteIndex?: number;
  pulseKey?: number;
}

/**
 * Hero 55-inspired interactive vector blueprint & animated pipeline route canvas.
 * Renders a matte obsidian CAD/street-grid topology with a curved arterial corridor,
 * pulsing origin node, and an animated burnt-orange route drawing to the output node.
 */
export function HeroBlueprintCanvas({
  activeRouteIndex = 0,
  pulseKey = 0,
}: HeroBlueprintCanvasProps) {
  const prefersReducedMotion = useReducedMotion();
  const route = ROUTE_PRESETS[activeRouteIndex % ROUTE_PRESETS.length] ?? ROUTE_PRESETS[0]!;
  const animKey = `${route.id}-${pulseKey}`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-[#0B0B0C]"
    >
      <svg
        viewBox="0 0 1440 820"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full select-none"
        fill="none"
      >
        <defs>
          <radialGradient id="hero55-vignette" cx="58%" cy="50%" r="65%">
            <stop offset="0%" stopColor="#141416" stopOpacity="0.45" />
            <stop offset="60%" stopColor="#0B0B0C" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#0B0B0C" stopOpacity="0.98" />
          </radialGradient>

          <filter id="hero55-route-glow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle architectural CAD/street-grid blocks tilted like Hero 55 */}
        <g transform="rotate(-7 760 410)" stroke="rgba(255,255,255,0.055)" strokeWidth="1">
          {/* Vertical / cross streets */}
          {Array.from({ length: 18 }).map((_, i) => {
            const x = 140 + i * 78;
            return <line key={`v-${i}`} x1={x} y1={-120} x2={x - 65} y2={980} />;
          })}

          {/* Horizontal / avenue streets */}
          {Array.from({ length: 13 }).map((_, i) => {
            const y = -40 + i * 78;
            return <line key={`h-${i}`} x1={-80} y1={y} x2={1560} y2={y + 115} />;
          })}

          {/* Diagonal radial connector lines */}
          <line x1="744" y1="226" x2="360" y2="-40" stroke="rgba(255,255,255,0.08)" />
          <line x1="744" y1="226" x2="1120" y2="-60" stroke="rgba(255,255,255,0.08)" />
          <line x1="744" y1="226" x2="460" y2="860" stroke="rgba(255,255,255,0.07)" />
          <line x1="744" y1="226" x2="1280" y2="610" stroke="rgba(255,255,255,0.07)" />
        </g>

        {/* Secondary fine mesh subdivision blocks on the right */}
        <g stroke="rgba(255,255,255,0.035)" strokeWidth="1">
          <rect x="920" y="545" width="235" height="190" rx="10" fill="rgba(255,255,255,0.018)" />
          <rect x="1080" y="340" width="170" height="130" rx="8" fill="rgba(255,255,255,0.015)" />
          <path d="M 944 630 L 1110 596 L 1140 715 L 952 722 Z" fill="rgba(255,255,255,0.012)" />
        </g>

        {/* Curved arterial corridor (Hero 55 signature river / expressway curve) */}
        <g>
          <path
            d="M 1110 -40 C 1020 140, 880 185, 845 340 C 815 475, 795 620, 625 860"
            stroke="#151518"
            strokeWidth="52"
            strokeLinecap="round"
          />
          <path
            d="M 1110 -40 C 1020 140, 880 185, 845 340 C 815 475, 795 620, 625 860"
            stroke="rgba(255,255,255,0.09)"
            strokeWidth="52"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 1110 -40 C 1020 140, 880 185, 845 340 C 815 475, 795 620, 625 860"
            stroke="#0F0F11"
            strokeWidth="48"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 1110 -40 C 1020 140, 880 185, 845 340 C 815 475, 795 620, 625 860"
            stroke="rgba(255,255,255,0.04)"
            strokeWidth="1"
            strokeDasharray="6 10"
            strokeLinecap="round"
            fill="none"
          />
        </g>

        {/* Central hub roundabout */}
        <g>
          <circle cx="744" cy="226" r="22" fill="#131316" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
          <circle cx="744" cy="226" r="6" fill="rgba(255,255,255,0.16)" />
        </g>

        {/* Subtle technical pipeline labels along the blueprint */}
        <g
          fill="rgba(255,255,255,0.22)"
          fontSize="10"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          letterSpacing="0.08em"
        >
          <text x="776" y="290" transform="rotate(34 776 290)">
            FLUX.1 LATENT
          </text>
          <text x="955" y="138" transform="rotate(-38 955 138)">
            TRELLIS.2 CORE
          </text>
          <text x="992" y="692">
            {route.destination.label}
          </text>
        </g>

        {/* Dim route track underneath */}
        <path
          d={route.path}
          stroke="rgba(249, 115, 22, 0.16)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Animated orange route line drawing to destination node */}
        <motion.path
          key={animKey}
          d={route.path}
          stroke="#F97316"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#hero55-route-glow)"
          initial={prefersReducedMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0.5 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 1.35, ease: [0.22, 1, 0.36, 1] }}
        />

        {/* Origin node (pulsing white/dark beacon like Hero 55) */}
        <g>
          {!prefersReducedMotion && (
            <motion.circle
              cx={route.origin.x}
              cy={route.origin.y}
              r="14"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1"
              initial={{ scale: 0.7, opacity: 0.65 }}
              animate={{ scale: 1.55, opacity: 0 }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeOut" }}
            />
          )}
          <circle
            cx={route.origin.x}
            cy={route.origin.y}
            r="9"
            fill="#141417"
            stroke="rgba(255,255,255,0.85)"
            strokeWidth="1.5"
          />
          <circle cx={route.origin.x} cy={route.origin.y} r="3.5" fill="#FFFFFF" />
        </g>

        {/* Destination orange pin node */}
        <motion.g
          key={`pin-${animKey}`}
          initial={prefersReducedMotion ? { scale: 1, opacity: 1 } : { scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: prefersReducedMotion ? 0 : 1.05, duration: 0.35, ease: "easeOut" }}
        >
          <circle
            cx={route.destination.x}
            cy={route.destination.y + 12}
            r="16"
            fill="rgba(249, 115, 22, 0.14)"
          />
          <path
            d={`M ${route.destination.x} ${route.destination.y + 12} C ${route.destination.x - 9} ${route.destination.y + 2} ${route.destination.x - 10} ${route.destination.y - 6} ${route.destination.x} ${route.destination.y - 12} C ${route.destination.x + 10} ${route.destination.y - 6} ${route.destination.x + 9} ${route.destination.y + 2} ${route.destination.x} ${route.destination.y + 12} Z`}
            fill="#F97316"
          />
          <circle cx={route.destination.x} cy={route.destination.y - 2} r="3.2" fill="#0B0B0C" />
        </motion.g>

        {/* Edge vignette overlay */}
        <rect width="1440" height="820" fill="url(#hero55-vignette)" />
      </svg>

      {/* Left-side readability gradient mask so editorial typography always pops */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0B0B0C] via-[#0B0B0C]/75 to-transparent lg:via-[#0B0B0C]/45" />
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0B0B0C] to-transparent" />
    </div>
  );
}
