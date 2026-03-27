"use client";

/** 05 · bar_chart — two series, six lines, one honest zero axis. */
export function LineMarginChart() {
  // both series are percentages, so they can share a scale
  const rows = [
    { name: "Atlas", margin: 34, growth: 6 },
    { name: "Vireo", margin: 29, growth: 11 },
    { name: "Onyx", margin: 12, growth: -3 },
    { name: "Halden", margin: 41, growth: 4 },
    { name: "Pyxis", margin: -6, growth: -14 },
    { name: "Corvid", margin: 22, growth: 2 },
  ];
  const AXIS_Y = 58;
  const PER_UNIT = 1.3;
  const GROUP = 50;
  const BAR = 13;

  const geo = (v: number) => {
    const h = Math.max(Math.abs(v) * PER_UNIT, 1);
    return {
      y: v >= 0 ? AXIS_Y - h : AXIS_Y,
      height: h,
      // a bar must always grow away from the zero line, in both directions
      origin: v >= 0 ? undefined : "top center",
    };
  };

  return (
    <div className="relative w-full">
      {/* x stretches to fill the card, y stays 1:1 (82px box, 82 units), so the
          six HTML labels below land exactly under the six 50-unit groups. */}
      <svg viewBox="0 0 300 82" className="h-[82px] w-full" preserveAspectRatio="none">
        {/* the zero line: the only reason a bar is allowed to go down */}
        <line
          x1="0"
          y1={AXIS_Y}
          x2="300"
          y2={AXIS_Y}
          stroke="hsl(var(--border))"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
          opacity="0.7"
        />
        {rows.map((r, i) => {
          const cx = i * GROUP + GROUP / 2;
          const m = geo(r.margin);
          const g = geo(r.growth);
          return (
            <g key={r.name}>
              <rect
                x={cx - BAR - 1.5}
                y={m.y}
                width={BAR}
                height={m.height}
                rx="1.5"
                fill={r.margin < 0 ? "hsl(var(--error))" : "hsl(var(--accent))"}
                className="chart-rise"
                style={{ animationDelay: `${i * 0.07}s`, transformOrigin: m.origin }}
              />
              <rect
                x={cx + 1.5}
                y={g.y}
                width={BAR}
                height={g.height}
                rx="1.5"
                fill={r.growth < 0 ? "hsl(var(--error))" : "hsl(var(--highlight))"}
                opacity="0.45"
                className="chart-rise"
                style={{ animationDelay: `${0.06 + i * 0.07}s`, transformOrigin: g.origin }}
              />
            </g>
          );
        })}
        {/* the line to shut down is marked, not mentioned */}
        <rect
          x={4 * GROUP + 9}
          y="79"
          width="32"
          height="1.6"
          rx="0.8"
          fill="hsl(var(--error))"
          className="chart-fade"
        />
      </svg>

      <div className="mt-1 grid grid-cols-6">
        {rows.map((r, i) => (
          <span
            key={r.name}
            className={`text-center font-mono-soft text-[7px] uppercase tracking-[0.06em] ${
              i === 4 ? "text-error" : "text-secondary/45"
            }`}
          >
            {r.name}
          </span>
        ))}
      </div>
    </div>
  );
}
