import { memo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '@/hooks/use-theme';
import { formatPct } from '@/lib/format';
import type { MarginStatus, SimulatedRecipe } from '@/types/api';

function statusBarColor(status: MarginStatus, isDark: boolean): string {
  switch (status) {
    case 'SEHAT':
      return isDark ? '#7daa8d' : '#0d3521';
    case 'WASPADA':
      return isDark ? '#f0b45a' : '#b06d0a';
    case 'KRITIS':
    case 'RUGI':
      return isDark ? '#f39191' : '#c23b3b';
  }
}

interface ShockImpactChartProps {
  recipes: SimulatedRecipe[];
}

/**
 * Memoized grouped margin comparison chart calibrated to Botanical Bento light & dark tokens.
 * Keeps `isAnimationActive={false}` so rapid slider drags update at 60fps without jank.
 */
export const ShockImpactChart = memo(function ShockImpactChart({ recipes }: ShockImpactChartProps) {
  const { isDark } = useTheme();

  const chartData = recipes.map(r => ({
    shortName:
      r.recipe_name.length > 15 ? `${r.recipe_name.slice(0, 14).trimEnd()}…` : r.recipe_name,
    fullName: r.recipe_name,
    base_margin_pct: r.base_margin_pct,
    sim_margin_pct: r.sim_margin_pct,
    sim_status: r.sim_status,
  }));

  const gridStroke = isDark ? '#243029' : '#e3e7e4';
  const axisTick = isDark ? '#9ba69f' : '#646d67';
  const cursorFill = isDark ? 'rgba(125, 170, 141, 0.08)' : '#f5f6f5';
  const healthyLine = isDark ? '#7daa8d' : '#1d7347';
  const criticalLine = isDark ? '#f39191' : '#c23b3b';

  return (
    <div className="h-[270px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          barCategoryGap="22%"
          margin={{ top: 12, right: 76, left: 0, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
          <XAxis
            dataKey="shortName"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11.5, fill: axisTick, fontWeight: 500 }}
            interval={0}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tickFormatter={v => `${v}%`}
            tick={{ fontSize: 11.5, fill: axisTick }}
            domain={['auto', 'auto']}
          />
          <Tooltip
            cursor={{ fill: cursorFill }}
            labelFormatter={(_label, payload) => {
              const first = payload?.[0]?.payload as { fullName?: string } | undefined;
              return first?.fullName ?? '';
            }}
            formatter={(value, name) => [
              formatPct(Number(value)),
              name === 'base_margin_pct' ? 'Margin Normal' : 'Margin Simulasi',
            ]}
            contentStyle={{
              backgroundColor: isDark ? '#172019' : '#fdfdfc',
              borderColor: isDark ? '#243029' : '#e3e7e4',
              borderRadius: '14px',
              boxShadow: isDark
                ? '0 14px 30px -12px rgba(0,0,0,0.7)'
                : '0 8px 24px -10px rgba(19,26,21,0.18)',
              color: isDark ? '#e7eee9' : '#131a15',
              fontSize: '12.5px',
            }}
            itemStyle={{ color: isDark ? '#e7eee9' : '#131a15' }}
          />
          <Legend
            formatter={val => (val === 'base_margin_pct' ? 'Margin Normal' : 'Margin Simulasi')}
            wrapperStyle={{ fontSize: '12.5px', paddingTop: '6px', color: axisTick }}
          />
          <ReferenceLine
            y={30}
            stroke={healthyLine}
            strokeDasharray="4 4"
            label={{ value: 'Sehat 30%', position: 'right', fill: healthyLine, fontSize: 11 }}
          />
          <ReferenceLine
            y={15}
            stroke={criticalLine}
            strokeDasharray="4 4"
            label={{ value: 'Kritis 15%', position: 'right', fill: criticalLine, fontSize: 11 }}
          />
          <Bar
            dataKey="base_margin_pct"
            fill="#1d7347"
            radius={[9, 9, 0, 0]}
            maxBarSize={26}
            isAnimationActive={false}
          />
          <Bar
            dataKey="sim_margin_pct"
            fill="#b06d0a"
            radius={[9, 9, 0, 0]}
            maxBarSize={26}
            isAnimationActive={false}
          >
            {chartData.map((entry, idx) => (
              <Cell key={idx} fill={statusBarColor(entry.sim_status, isDark)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
});
