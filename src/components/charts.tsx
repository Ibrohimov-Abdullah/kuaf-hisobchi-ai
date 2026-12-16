"use client";
import { ResponsiveContainer, Sankey, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend, PieChart, Pie, Cell } from "recharts";
import { somShort, som, type Lang } from "@/lib/i18n";

interface SNode { name: string; color: string; kind: string }

function SankeyNode(props: { x: number; y: number; width: number; height: number; index: number; payload: SNode & { value: number }; containerWidth: number; lang: Lang }) {
  const { x, y, width, height, payload, containerWidth, lang } = props;
  const isRight = x + width + 6 > containerWidth - 160;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={3} fill={payload.color} fillOpacity={0.95} />
      {(
        <>
          <text x={isRight ? x - 8 : x + width + 8} y={y + height / 2 + (height > 14 ? -3 : 4)} textAnchor={isRight ? "end" : "start"} fontSize={12.5} fontWeight={600} fill="#0f172a">
            {payload.name}
          </text>
          {height > 14 && (
            <text x={isRight ? x - 8 : x + width + 8} y={y + height / 2 + 12} textAnchor={isRight ? "end" : "start"} fontSize={11.5} fill="#64748b">
              {somShort(payload.value, lang)}
            </text>
          )}
        </>
      )}
    </g>
  );
}

function SankeyLink(props: { sourceX: number; targetX: number; sourceY: number; targetY: number; sourceControlX: number; targetControlX: number; linkWidth: number; payload: { source: SNode; target: SNode } }) {
  const { sourceX, targetX, sourceY, targetY, sourceControlX, targetControlX, linkWidth, payload } = props;
  const color = payload.target.kind === "rest" ? "#10b981" : payload.source.kind === "source" ? payload.source.color : payload.source.color;
  return (
    <path
      d={`M${sourceX},${sourceY} C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`}
      fill="none"
      stroke={color}
      strokeOpacity={payload.target.kind === "rest" ? 0.28 : 0.18}
      strokeWidth={Math.max(1, linkWidth)}
      className="transition-[stroke-opacity] hover:[stroke-opacity:0.45]"
    />
  );
}

export function MoneyFlow({ data, lang, height = 460 }: { data: { nodes: SNode[]; links: { source: number; target: number; value: number }[] }; lang: Lang; height?: number }) {
  if (!data.links.length) return <div className="py-16 text-center text-muted">—</div>;
  return (
    <div className="-mx-2 overflow-x-auto">
      <div style={{ minWidth: 640, height }}>
        <ResponsiveContainer width="100%" height="100%">
          <Sankey
            data={data}
            nodeWidth={12}
            nodePadding={26}
            margin={{ top: 10, right: 150, bottom: 10, left: 10 }}
            iterations={64}
            node={(p: object) => <SankeyNode {...(p as Parameters<typeof SankeyNode>[0])} containerWidth={(p as { containerWidth?: number }).containerWidth ?? 900} lang={lang} />}
            link={(p: object) => <SankeyLink {...(p as Parameters<typeof SankeyLink>[0])} />}
          >
            <Tooltip
              formatter={(v) => som(Number(v), lang)}
              contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 13 }}
            />
          </Sankey>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function TrendChart({ data, lang, labels }: { data: { ym: string; income: number; expense: number }[]; lang: Lang; labels: { income: string; expense: string } }) {
  return (
    <div style={{ height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={4} margin={{ left: -10, right: 8, top: 8 }}>
          <CartesianGrid vertical={false} stroke="#eef2f6" />
          <XAxis dataKey="ym" tickLine={false} axisLine={false} fontSize={12} tickFormatter={(v: string) => v.slice(5) + "/" + v.slice(2, 4)} />
          <YAxis tickLine={false} axisLine={false} fontSize={11} tickFormatter={(v) => somShort(Number(v), lang).replace(/ (mln|M|млн)/, "")} />
          <Tooltip formatter={(v) => som(Number(v), lang)} cursor={{ fill: "#f1f5f9" }} contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 13 }} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="income" name={labels.income} fill="#0f766e" radius={[6, 6, 0, 0]} />
          <Bar dataKey="expense" name={labels.expense} fill="#f59e0b" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Donut({ data, lang, size = 140 }: { data: { name: string; value: number; color: string }[]; lang: Lang; size?: number }) {
  return (
    <div style={{ width: size, height: size }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={size * 0.32} outerRadius={size * 0.48} paddingAngle={2} stroke="none">
            {data.map((d, i) => <Cell key={i} fill={d.color} />)}
          </Pie>
          <Tooltip formatter={(v) => som(Number(v), lang)} contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
