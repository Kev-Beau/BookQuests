import { CLASSES, type FamilyId } from "@/data/classes";

// Five-axis radar of reading preference, pure SVG. One gold web shows the
// reader as they are: quiz answers with finished books folded in. An
// optional dashed overlay reveals the shape their naming answers alone
// would have given them, for before-and-after comparison.

const AXES: FamilyId[] = ["dreamer", "sleuth", "heartweaver", "sage", "cultivator"];

export default function RadarChart({
  quiz,
  combined,
  size = 210,
  showQuiz = false,
}: {
  quiz: Record<FamilyId, number>;
  combined: Record<FamilyId, number>;
  size?: number;
  showQuiz?: boolean;
}) {
  // Extra horizontal room so family labels never clip.
  const width = size + 72;
  const cx = width / 2;
  const cy = size / 2 + 4;
  const R = size / 2 - 36;
  const max = Math.max(1, ...AXES.map((a) => combined[a] ?? 0));

  function point(index: number, value: number): [number, number] {
    const angle = (Math.PI / 180) * (-90 + index * 72);
    const r = (Math.max(0, value) / max) * R;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  }

  function polygon(values: Record<FamilyId, number>): string {
    return AXES.map((axis, i) => point(i, values[axis] ?? 0).join(",")).join(" ");
  }

  const ring = (fraction: number) =>
    AXES.map((_, i) => point(i, max * fraction).join(",")).join(" ");

  return (
    <svg
      width={width}
      height={size}
      role="img"
      aria-label="Radar chart of reading preferences by family"
    >
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon
          key={f}
          points={ring(f)}
          fill="none"
          stroke="var(--line)"
          strokeWidth={1}
        />
      ))}
      {AXES.map((axis, i) => {
        const [x, y] = point(i, max);
        return (
          <line
            key={axis}
            x1={cx}
            y1={cy}
            x2={x}
            y2={y}
            stroke="var(--line)"
            strokeWidth={1}
          />
        );
      })}

      {showQuiz && (
        <polygon
          points={polygon(quiz)}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
      )}
      <polygon
        points={polygon(combined)}
        fill="rgba(169, 127, 47, 0.22)"
        stroke="var(--gold)"
        strokeWidth={2}
      />
      {AXES.map((axis, i) => {
        const [x, y] = point(i, combined[axis] ?? 0);
        return (
          <circle
            key={axis}
            cx={x}
            cy={y}
            r={3.5}
            fill="var(--gold)"
            stroke="var(--surface)"
            strokeWidth={1.5}
          />
        );
      })}

      {AXES.map((axis, i) => {
        const [x, y] = point(i, max * 1.16);
        const cos = (x - cx) / (R * 1.16);
        const anchor = cos > 0.3 ? "start" : cos < -0.3 ? "end" : "middle";
        const dy = y < cy - 10 ? y - 2 : y > cy + 10 ? y + 8 : y + 4;
        return (
          <text
            key={axis}
            x={x}
            y={dy}
            textAnchor={anchor}
            className="fill-muted"
            fontSize={10.5}
          >
            {CLASSES[axis].shortName}
          </text>
        );
      })}
    </svg>
  );
}
