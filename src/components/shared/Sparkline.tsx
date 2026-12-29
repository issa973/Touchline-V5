interface SparklineProps {
  values: number[];
  width?: number;
  height?: number;
  positive?: boolean;
  className?: string;
}

export function Sparkline({ values, width = 120, height = 32, positive = true, className = '' }: SparklineProps) {
  if (!values || values.length < 2) {
    return (
      <div className={`flex items-center text-[11px] font-mono text-zinc-500 ${className}`} style={{ width, height }}>
        —
      </div>
    );
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(0.1, max - min);
  const pad = 3;
  const pts = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (width - pad * 2);
    const y = height - pad - ((v - min) / range) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const stroke = positive ? '#10b981' : '#f43f5e';
  const fillPath = `M ${pad},${height - pad} L ${pts.join(' L ')} L ${width - pad},${height - pad} Z`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={`overflow-visible ${className}`}>
      <path d={fillPath} fill={stroke} fillOpacity="0.12" />
      <polyline points={pts.join(' ')} fill="none" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle
        cx={pts[pts.length - 1].split(',')[0]}
        cy={pts[pts.length - 1].split(',')[1]}
        r="2.5"
        fill={stroke}
      />
    </svg>
  );
}
