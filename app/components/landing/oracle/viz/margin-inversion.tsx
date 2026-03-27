"use client";

/** 01 · Cost-to-serve inversion. The bar that goes left is the point. */
export function MarginInversionChart() {
  // net contribution €/mo, in thousands. Nordwind is the only negative.
  const rows = [
    { name: "Meridian", v: 8.4, from: 1, to: 1 },
    { name: "Kestrel", v: 6.1, from: 2, to: 4 },
    { name: "Nordwind", v: -2.1, from: 3, to: 31 },
    { name: "Aventine", v: 4.9, from: 4, to: 6 },
    { name: "Solstice", v: 3.7, from: 5, to: 9 },
  ];
  const max = 8.4;

  return (
    <div className="w-full space-y-[6px] self-start pt-1">
      {rows.map((r, i) => {
        const negative = r.v < 0;
        const width = (Math.abs(r.v) / max) * 46; // half-width, % of the track
        const inverted = r.to > r.from * 3;
        return (
          <div key={r.name} className="flex items-center gap-2">
            <span
              className={`w-[62px] shrink-0 truncate text-[9px] ${
                negative ? "font-medium text-primary" : "text-secondary/70"
              }`}
            >
              {r.name}
            </span>

            {/* Diverging track around a zero axis */}
            <div className="relative h-[7px] flex-1 rounded-full bg-background_alt/70">
              <span className="absolute left-1/2 top-[-2px] bottom-[-2px] w-px bg-border" />
              <span
                className="chart-bar absolute top-0 h-full rounded-full"
                style={{
                  ...(negative
                    ? { right: "50%", transformOrigin: "right center" }
                    : { left: "50%", transformOrigin: "left center" }),
                  width: `${width}%`,
                  animationDelay: `${i * 0.09}s`,
                  background: negative
                    ? "linear-gradient(270deg, hsl(var(--error)), hsl(var(--error) / 0.55))"
                    : "linear-gradient(90deg, hsl(var(--accent) / 0.55), hsl(var(--highlight)))",
                }}
              />
            </div>

            {/* The punchline: revenue rank vs. real-margin rank */}
            <span
              className={`w-[52px] shrink-0 text-right font-mono-soft text-[9px] ${
                inverted ? "text-error" : "text-secondary/55"
              }`}
            >
              #{r.from}
              {inverted ? " → " : " · "}
              {inverted ? `#${r.to}` : ""}
            </span>
          </div>
        );
      })}
    </div>
  );
}
