import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { SynthesisConfidenceRadar } from "@/lib/reports/evidence-verdict";

/**
 * Hand-built SVG radar/spider chart — no charting library, consistent with
 * PublicationTimelineChart/StudyTypeBarChart. Premium-report Phase 3
 * (docs/assets/premium_report_visual_reference/07_SYNTHESIS_CONFIDENCE.png),
 * reduced to the 3 axes that are honestly derivable (see
 * buildSynthesisConfidenceRadar's doc comment for why "Wirksamkeit" was
 * dropped and "Übertragbarkeit" renamed).
 */

const SIZE = 220;
const CENTER = SIZE / 2;
const RADIUS = 68;
const LABEL_RADIUS = RADIUS + 18;
const GRID_RINGS = [0.25, 0.5, 0.75, 1];

interface Axis {
  key: keyof SynthesisConfidenceRadar;
  angleDeg: number;
  labelKey: "confidenceRadarConsistencyLabel" | "confidenceRadarPopulationCoverageLabel" | "confidenceRadarEvidenceBreadthLabel";
}

const AXES: Axis[] = [
  { key: "consistency", angleDeg: 0, labelKey: "confidenceRadarConsistencyLabel" },
  { key: "populationCoverage", angleDeg: 120, labelKey: "confidenceRadarPopulationCoverageLabel" },
  { key: "evidenceBreadth", angleDeg: 240, labelKey: "confidenceRadarEvidenceBreadthLabel" },
];

/** Angle convention: 0° = straight up, increasing clockwise — so 3 axes 120° apart land at top/lower-right/lower-left. */
function axisPoint(angleDeg: number, fraction: number, radius: number): { x: number; y: number } {
  const angleRad = (angleDeg * Math.PI) / 180;
  return {
    x: CENTER + radius * fraction * Math.sin(angleRad),
    y: CENTER - radius * fraction * Math.cos(angleRad),
  };
}

function textAnchorFor(x: number): "start" | "middle" | "end" {
  if (x > CENTER + 2) return "start";
  if (x < CENTER - 2) return "end";
  return "middle";
}

export function SynthesisConfidenceRadarChart({
  dict,
  data,
}: {
  dict: Dictionary;
  data: SynthesisConfidenceRadar;
}) {
  const p = dict.premiumReportPage;

  const dataPoints = AXES.map((axis) => axisPoint(axis.angleDeg, data[axis.key], RADIUS));
  const polygonPoints = dataPoints.map((point) => `${point.x},${point.y}`).join(" ");

  const summary = AXES.map(
    (axis) => `${p[axis.labelKey]}: ${Math.round(data[axis.key] * 100)}%`,
  ).join(", ");

  return (
    <div className="flex flex-col items-center gap-2 px-6">
      <p className="text-xs font-medium text-brand-neutral-600">{p.confidenceRadarCaption}</p>
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        width={SIZE}
        height={SIZE}
        role="img"
        aria-label={summary}
        className="overflow-visible"
      >
        {/* Grid rings */}
        {GRID_RINGS.map((ring) => (
          <polygon
            key={ring}
            points={AXES.map((axis) => {
              const point = axisPoint(axis.angleDeg, ring, RADIUS);
              return `${point.x},${point.y}`;
            }).join(" ")}
            fill="none"
            className="stroke-brand-neutral-200"
            strokeWidth={1}
          />
        ))}

        {/* Axis lines */}
        {AXES.map((axis) => {
          const point = axisPoint(axis.angleDeg, 1, RADIUS);
          return (
            <line
              key={axis.key}
              x1={CENTER}
              y1={CENTER}
              x2={point.x}
              y2={point.y}
              className="stroke-brand-neutral-200"
              strokeWidth={1}
            />
          );
        })}

        {/* Data polygon */}
        <polygon
          points={polygonPoints}
          className="fill-brand-teal-600/20 stroke-brand-teal-600"
          strokeWidth={2}
        />
        {dataPoints.map((point, index) => (
          <circle key={AXES[index].key} cx={point.x} cy={point.y} r={3} className="fill-brand-teal-600" />
        ))}

        {/* Axis labels + values */}
        {AXES.map((axis) => {
          const labelPoint = axisPoint(axis.angleDeg, 1, LABEL_RADIUS);
          const anchor = textAnchorFor(labelPoint.x);
          return (
            <text
              key={axis.key}
              x={labelPoint.x}
              y={labelPoint.y}
              textAnchor={anchor}
              className="fill-brand-neutral-950 text-[10px] font-medium"
            >
              <tspan x={labelPoint.x} dy="-0.3em">
                {p[axis.labelKey]}
              </tspan>
              <tspan x={labelPoint.x} dy="1.2em" className="fill-brand-teal-700">
                {Math.round(data[axis.key] * 100)}%
              </tspan>
            </text>
          );
        })}
      </svg>
    </div>
  );
}
