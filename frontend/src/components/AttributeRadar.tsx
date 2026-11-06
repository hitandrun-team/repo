import { ATTRIBUTE_LABELS } from "@/content/labels";
import { attributeKeys, focusAttributes, getAttribute, type Player } from "@/engine";
import radar from "./AttributeRadar.module.css";

const SIZE = 340;
const CENTER = SIZE / 2;
const RADIUS = 105;
const LABEL_AT = 1.24;
const RINGS = [0.2, 0.4, 0.6, 0.8, 1];

function pointAt(index: number, count: number, ratio: number): [number, number] {
  const angle = ((-90 + (index * 360) / count) * Math.PI) / 180;
  return [CENTER + Math.cos(angle) * RADIUS * ratio, CENTER + Math.sin(angle) * RADIUS * ratio];
}

const toPoints = (list: [number, number][]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

function anchorOf(x: number): "start" | "middle" | "end" {
  if (Math.abs(x - CENTER) < 1) return "middle";
  return x > CENTER ? "start" : "end";
}

// 능력치 육각형. 꼭짓점이 능력치 하나이고, 바깥쪽 끝이 100이다
export function AttributeRadar({ player }: { player: Player }) {
  const keys = attributeKeys(player);
  const focus = focusAttributes(player);
  const count = keys.length;
  const values = keys.map((key) => getAttribute(player, key));
  const summary = keys.map((key, index) => `${ATTRIBUTE_LABELS[key]} ${values[index]}`).join(", ");

  return (
    <svg className={radar.chart} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`능력치 육각형. ${summary}`}>
      {RINGS.map((ratio) => (
        <polygon key={ratio} className={radar.ring} points={toPoints(keys.map((_, index) => pointAt(index, count, ratio)))} />
      ))}
      {keys.map((key, index) => {
        const [x, y] = pointAt(index, count, 1);
        return <line key={key} className={radar.axis} x1={CENTER} y1={CENTER} x2={x} y2={y} />;
      })}
      <polygon className={radar.value} points={toPoints(values.map((value, index) => pointAt(index, count, value / 100)))} />
      {values.map((value, index) => {
        const [x, y] = pointAt(index, count, value / 100);
        return <circle key={keys[index]} className={radar.dot} cx={x} cy={y} r={3} />;
      })}
      {keys.map((key, index) => {
        const [x, y] = pointAt(index, count, LABEL_AT);
        return (
          <text key={key} className={radar.label} x={x} y={y - 2} textAnchor={anchorOf(x)}>
            {focus.includes(key) && <tspan className={radar.star}>★ </tspan>}
            {ATTRIBUTE_LABELS[key]}
            <tspan className={radar.number} x={x} dy={17}>
              {values[index]}
            </tspan>
          </text>
        );
      })}
    </svg>
  );
}
