"use client";

import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface HistoryPoint {
  date: string;
  lp: number;
}

interface PlayerChartProps {
  data: HistoryPoint[];
  color?: string;
}

interface PlayerTooltipProps {
  active?: boolean;
  payload?: Array<{ value?: number }>;
  label?: string;
}

function CustomPlayerTooltip({ active, payload, label }: PlayerTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const val = payload[0]?.value;
  if (typeof val !== 'number') return null;

  return (
    <div className="bg-[#0B0E14]/95 border border-white/[0.10] rounded-lg px-3 py-2 shadow-xl">
      <p className="text-[11px] font-medium text-slate-400">{label}</p>
      <p className="text-xs font-semibold text-slate-100 tabular-nums mt-0.5">
        {Math.round(val)} LP abs.
      </p>
    </div>
  );
}

const PlayerChart = React.memo(function PlayerChart({ data, color = '#D4AF5A' }: PlayerChartProps) {
  return (
    <div className="h-48 w-full mt-3 bg-[#10141D] p-3.5 rounded-xl border border-white/[0.08]">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 520, height: 192 }}>
        <LineChart data={data} margin={{ top: 6, right: 16, bottom: 4, left: 0 }}>
          <CartesianGrid strokeDasharray="3 4" stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis
            dataKey="date"
            stroke="#64748B"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
          />
          <YAxis
            stroke="#94A3B8"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            domain={['dataMin - 50', 'dataMax + 50']}
            width={48}
          />
          <Tooltip
            content={<CustomPlayerTooltip />}
            cursor={{ stroke: 'rgba(255,255,255,0.14)', strokeWidth: 1 }}
          />
          <Line
            type="monotone"
            dataKey="lp"
            stroke={color}
            strokeWidth={2.5}
            dot={{ r: 3.5, strokeWidth: 1.5, stroke: '#090B10' }}
            activeDot={{ r: 5.5, strokeWidth: 2, stroke: '#090B10' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
});

export default PlayerChart;
