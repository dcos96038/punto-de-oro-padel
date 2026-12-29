import {
  Crown,
  Flame,
  PawPrint,
  Target,
  Swords,
  Spade,
  Handshake,
  CalendarCheck,
  Star,
  LockKeyhole,
} from "lucide-react";
import { tiers } from "./league";

const marks = {
  king: Crown,
  fire: Flame,
  beast: PawPrint,
  perfect: Target,
  giant: Swords,
  wild: Spade,
  duo: Handshake,
  loyal: CalendarCheck,
  legend: Star,
};
const metals = [
  ["#9b5126", "#d98045", "#ffd39a", "#8a3527"],
  ["#526888", "#90a8c9", "#e6f4ff", "#334d90"],
  ["#bd6909", "#ffb612", "#fff18a", "#ac292e"],
  ["#007e77", "#40cfb3", "#d2fff4", "#00585e"],
  ["#4945b7", "#57cfff", "#e3fcff", "#45278e"],
];
export function AwardCup({ level, award }) {
  const [dark, mid, light, ribbon] = metals[level < 0 ? 1 : level];
  const Mark = level < 0 ? LockKeyhole : (marks[award] ?? Star);
  return (
    <svg className="awardCup" viewBox="0 0 140 130" aria-hidden="true">
      <ellipse cx="70" cy="120" rx="38" ry="5" fill="#192341" opacity=".1" />
      <g stroke="#18223c" strokeWidth="3" strokeLinejoin="round">
        {[false, true].map((right) => (
          <g
            key={String(right)}
            transform={right ? "translate(140 0) scale(-1 1)" : undefined}
          >
            {level >= 3 && (
              <path fill={mid} d="M36 78Q9 65 5 34L18 44L11 22L41 42Z" />
            )}
            <path
              fill={mid}
              fillRule="evenodd"
              d="M46 24H16Q8 67 54 72L50 61Q24 58 25 33H46ZM26 33L46 33L50 61Q24 58 26 33Z"
            />
            <path
              fill="none"
              stroke={light}
              strokeWidth="3"
              d="M37 28H20Q18 53 40 63"
            />
          </g>
        ))}
        <path fill={mid} d="M61 65H79Q76 90 93 97H47Q64 90 61 65Z" />
        <path fill={dark} d="M33 20H107Q105 73 70 78Q35 73 33 20Z" />
        <path
          stroke="none"
          fill={mid}
          d="M37 23H100Q93 66 66 73Q41 66 37 23Z"
        />
        <path stroke="none" fill={light} d="M41 23H55L62 68Q44 55 41 23Z" />
        <path stroke="none" fill={light} opacity=".55" d="M86 22H96L77 56Z" />
        <rect x="29" y="14" width="82" height="12" rx="5" fill={mid} />
        <path stroke={light} strokeLinecap="round" d="M34 18H103" />
        <path fill="#222d4e" d="M45 96H95L102 116H38Z" />
        <rect x="36" y="111" width="68" height="8" rx="3" fill={mid} />
        <circle cx="70" cy="48" r="19" fill={light} stroke={dark} />
        <circle cx="70" cy="48" r="15" fill="#1a2644" stroke="none" />
        <path
          fill={ribbon}
          d="M29 81L5 86L14 96L8 109L39 102L36 90H104L101 102L132 109L126 96L135 86L111 81Z"
        />
        <path fill={ribbon} d="M24 76Q70 65 116 76V99Q70 88 24 99Z" />
        <path
          fill="none"
          stroke="#fff"
          opacity=".35"
          strokeWidth="1.5"
          d="M28 79Q70 69 112 79"
        />
      </g>
      <Mark
        x="59"
        y="37"
        width="22"
        height="22"
        color={light}
        strokeWidth="2.5"
      />
      <text
        x="70"
        y="89"
        fontFamily="Anton,sans-serif"
        textAnchor="middle"
        fontSize="14"
        letterSpacing="1"
        fill="white"
      >
        {level < 0 ? "BLOQUEADA" : tiers[level].name.toUpperCase()}
      </text>
      {level >= 1 && (
        <path
          fill={mid}
          stroke={dark}
          strokeWidth="1"
          d="M118 4L121 13L130 16L121 19L118 28L115 19L106 16L115 13Z"
        />
      )}
      {level >= 2 && (
        <path
          fill={light}
          stroke={dark}
          strokeWidth="1"
          d="M20 4L22 10L28 12L22 14L20 20L18 14L12 12L18 10Z"
        />
      )}
      {level === 4 && (
        <g stroke="#282054" strokeWidth="2">
          <path fill="#86eaff" d="M54 11L62 2H78L86 11L70 26Z" />
          <path fill="white" d="M62 11L70 2L78 11L70 26Z" />
          <path d="M54 11H86" />
        </g>
      )}
    </svg>
  );
}
