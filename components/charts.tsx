'use client'

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { cn } from '@/lib/utils'

export interface SeriesDef {
  key: string
  label: string
  color: string
}

export interface TrendDatum {
  label: string
  [key: string]: string | number | null
}

export function TrendChart({
  data,
  series,
  height = 210,
  yMin = 0,
  yMax,
  showDots = false,
  area = true,
  className,
  valueSuffix = '',
}: {
  data: TrendDatum[]
  series: SeriesDef[]
  height?: number
  yMin?: number
  yMax?: number
  showDots?: boolean
  area?: boolean
  className?: string
  valueSuffix?: string
}) {
  const config: ChartConfig = Object.fromEntries(
    series.map((s) => [s.key, { label: s.label, color: s.color }]),
  )
  return (
    <ChartContainer config={config} className={cn('aspect-auto w-full', className)} style={{ height }}>
      {area ? (
        <AreaChart data={data} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={`var(--color-${s.key})`} stopOpacity={0.28} />
                <stop offset="95%" stopColor={`var(--color-${s.key})`} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 4" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={14} interval="preserveStartEnd" />
          <YAxis tickLine={false} axisLine={false} width={42} domain={[yMin, yMax ?? 'auto']} allowDecimals={false} />
          <ChartTooltip
            content={<ChartTooltipContent />}
            formatter={(value, name) => {
              const label = series.find((s) => s.key === String(name))?.label ?? String(name)
              const numeric = typeof value === 'number' ? Math.round(value * 10) / 10 : value
              return [`${numeric ?? '—'}${valueSuffix}`, label]
            }}
          />
          {series.map((s) => (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              stroke={`var(--color-${s.key})`}
              strokeWidth={2.2}
              fill={`url(#fill-${s.key})`}
              dot={showDots ? { r: 2.5, strokeWidth: 0, fill: `var(--color-${s.key})` } : false}
              activeDot={{ r: 4 }}
              connectNulls
            />
          ))}
        </AreaChart>
      ) : (
        <LineChart data={data} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 4" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={14} interval="preserveStartEnd" />
          <YAxis tickLine={false} axisLine={false} width={42} domain={[yMin, yMax ?? 'auto']} allowDecimals={false} />
          <ChartTooltip
            content={<ChartTooltipContent />}
            formatter={(value, name) => {
              const label = series.find((s) => s.key === String(name))?.label ?? String(name)
              const numeric = typeof value === 'number' ? Math.round(value * 10) / 10 : value
              return [`${numeric ?? '—'}${valueSuffix}`, label]
            }}
          />
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              stroke={`var(--color-${s.key})`}
              strokeWidth={2.2}
              dot={showDots ? { r: 2.5, strokeWidth: 0, fill: `var(--color-${s.key})` } : false}
              activeDot={{ r: 4 }}
              connectNulls
            />
          ))}
        </LineChart>
      )}
    </ChartContainer>
  )
}

export function BarSeries({
  data,
  dataKey = 'value',
  nameKey = 'label',
  label = 'Value',
  color = 'var(--sage)',
  colors,
  height = 200,
  domainMax,
  suffix = '',
  className,
}: {
  data: { label: string; value: number }[]
  dataKey?: string
  nameKey?: string
  label?: string
  color?: string
  colors?: string[]
  height?: number
  domainMax?: number
  suffix?: string
  className?: string
}) {
  const config: ChartConfig = { value: { label, color } }
  return (
    <ChartContainer config={config} className={cn('aspect-auto w-full', className)} style={{ height }}>
      <BarChart data={data} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 4" />
        <XAxis dataKey={nameKey} tickLine={false} axisLine={false} tickMargin={8} interval={0} tick={{ fontSize: 11 }} />
        <YAxis tickLine={false} axisLine={false} width={40} domain={[0, domainMax ?? 'auto']} allowDecimals={false} />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
          content={<ChartTooltipContent />}
          formatter={(value) => [`${typeof value === 'number' ? Math.round(value * 10) / 10 : value}${suffix}`, label]}
        />
        <Bar dataKey={dataKey} radius={[6, 6, 2, 2]} maxBarSize={44}>
          {data.map((_, index) => (
            <Cell key={index} fill={colors?.[index % colors.length] ?? color} />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}

export function ComparisonChart({
  groups,
  colors = ['var(--terracotta)', 'var(--sage)'],
  height = 190,
  suffix = '',
}: {
  groups: { label: string; avg: number; count: number }[]
  colors?: string[]
  height?: number
  suffix?: string
}) {
  const config: ChartConfig = { avg: { label: 'Average severity', color: colors[0] } }
  return (
    <ChartContainer config={config} className="aspect-auto w-full" style={{ height }}>
      <BarChart data={groups} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 4" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} tick={{ fontSize: 11 }} />
        <YAxis tickLine={false} axisLine={false} width={40} domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
          content={<ChartTooltipContent />}
          formatter={(value, _name, _item, index) => {
            const group = groups[typeof index === 'number' ? index : 0]
            return [`${typeof value === 'number' ? Math.round(value * 10) / 10 : value}${suffix} · ${group?.count ?? 0} days`, group?.label ?? '']
          }}
        />
        <Bar dataKey="avg" radius={[8, 8, 2, 2]} maxBarSize={64}>
          {groups.map((_, index) => (
            <Cell key={index} fill={colors[index % colors.length]} />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}
