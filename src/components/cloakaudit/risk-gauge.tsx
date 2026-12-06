"use client";

import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function RiskScoreGauge({
  score,
  grade,
}: {
  score: number;
  grade: string;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const data = [
    { name: "Risk", value: clamped },
    { name: "Safe", value: 100 - clamped },
  ];

  const color =
    clamped <= 15
      ? "#10b981"
      : clamped <= 34
        ? "#22d3ee"
        : clamped <= 59
          ? "#f59e0b"
          : clamped <= 79
            ? "#f97316"
            : "#f43f5e";

  return (
    <div className="relative h-44 w-44 mx-auto flex items-center justify-center">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            innerRadius={58}
            outerRadius={76}
            startAngle={215}
            endAngle={-35}
            stroke="none"
            cornerRadius={6}
            isAnimationActive={false}
          >
            <Cell fill={color} />
            <Cell fill="#27272a" />
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-3xl font-bold tracking-tight text-zinc-50 font-mono">
          {clamped}
        </span>
        <span className="text-[11px] uppercase tracking-wider text-zinc-400">
          Risk / 100
        </span>
        <span
          className="mt-1 rounded px-2 py-0.5 text-xs font-semibold"
          style={{ backgroundColor: `${color}22`, color }}
        >
          Grade {grade}
        </span>
      </div>
    </div>
  );
}

export function ConsentComparisonChart({
  preConsentCount,
  postRejectCount,
  postAcceptCount,
}: {
  preConsentCount: number;
  postRejectCount: number;
  postAcceptCount: number;
}) {
  const chartData = [
    { name: "Pre-Consent", trackers: preConsentCount, fill: "#f43f5e" },
    { name: "Post-Reject", trackers: postRejectCount, fill: "#f59e0b" },
    { name: "Post-Accept", trackers: postAcceptCount, fill: "#38bdf8" },
  ];

  return (
    <div className="h-44 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
        >
          <XAxis
            dataKey="name"
            stroke="#71717a"
            fontSize={12}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="#71717a"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            contentStyle={{
              backgroundColor: "#09090b",
              borderColor: "#27272a",
              borderRadius: "8px",
              color: "#f4f4f5",
              fontSize: "12px",
            }}
          />
          <Bar dataKey="trackers" radius={[6, 6, 0, 0]} isAnimationActive={false}>
            {chartData.map((entry) => (
              <Cell key={entry.name} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
