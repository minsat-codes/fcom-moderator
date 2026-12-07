// Simple SVG bar chart (revenue) with an orders line – no chart library needed.
export default function Chart({ data }) {
  const W = 640, H = 220, P = 30;
  const maxRev = Math.max(1, ...data.map((d) => d.revenue));
  const maxOrd = Math.max(4, ...data.map((d) => d.orders));
  const bw = (W - P * 2) / data.length;
  const pts = data.map((d, i) => `${P + i * bw + bw / 2},${H - P - (d.orders / maxOrd) * (H - P * 2)}`).join(" ");
  const showEvery = Math.ceil(data.length / 10);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart">
      <defs>
        <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22d3ee" /><stop offset="100%" stopColor="#8b5cf6" stopOpacity=".5" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <line key={f} x1={P} x2={W - P} y1={H - P - f * (H - P * 2)} y2={H - P - f * (H - P * 2)} className="grid" />
      ))}
      {data.map((d, i) => {
        const h = (d.revenue / maxRev) * (H - P * 2);
        return (
          <g key={d.date}>
            <rect x={P + i * bw + bw * 0.18} y={H - P - h} width={bw * 0.64} height={Math.max(h, 1)} rx="5" fill="url(#barGrad)">
              <title>{`${d.label}: ৳${d.revenue} · ${d.orders} orders`}</title>
            </rect>
            {i % showEvery === 0 && <text x={P + i * bw + bw / 2} y={H - 8} className="axis">{d.label}</text>}
          </g>
        );
      })}
      <polyline points={pts} className="line" />
      {data.map((d, i) => <circle key={i} cx={P + i * bw + bw / 2} cy={H - P - (d.orders / maxOrd) * (H - P * 2)} r="3.5" className="dotc" />)}
    </svg>
  );
}
