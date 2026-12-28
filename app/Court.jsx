const range = (n) => Array.from({ length: n }, (_, i) => i);
function point(x, y, z = 0) {
  return [46 + x * 14 + y * 17, 205 - x * 6.2 + y * 8.4 - z * 21].join(",");
}
function wall(x, y, dx, dy, h, n) {
  const p = (t, z) => point(x + t * dx, y + t * dy, z);
  return (
    <g stroke="#a0f8cc" strokeWidth=".7">
      <polygon
        points={[p(0, 0), p(1, 0), p(1, h), p(0, h)].join(" ")}
        fill="#52c59e"
        fillOpacity=".16"
      />
      {range(n + 1).map((i) => (
        <polyline
          key={i}
          points={p(i / n, 0) + " " + p(i / n, h)}
          strokeWidth="1.5"
        />
      ))}
      {range(n * 7).map((i) => (
        <polyline
          key={i}
          points={p(i / (n * 7), h - 1) + " " + p(i / (n * 7), h)}
          opacity=".42"
        />
      ))}
      {range(7).map((i) => (
        <polyline
          key={i}
          points={p(0, h - 1 + i / 7) + " " + p(1, h - 1 + i / 7)}
          opacity=".42"
        />
      ))}
    </g>
  );
}
export default function Court() {
  return (
    <svg className="court" viewBox="0 0 540 315" aria-hidden>
      <defs>
        <linearGradient id="turf" x1="0" y1="0" x2="1" y2=".5">
          <stop stopColor="#199e72" />
          <stop offset="1" stopColor="#077455" />
        </linearGradient>
        <radialGradient id="ball" cx=".3" cy=".2" r=".85">
          <stop stopColor="#f2ff91" />
          <stop offset=".6" stopColor="#c6fa38" />
          <stop offset="1" stopColor="#7cbd13" />
        </radialGradient>
        <pattern id="net" width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 4V0H4" stroke="#8ddab0" strokeWidth=".7" fill="none" />
        </pattern>
        <filter id="noise">
          <feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" />
        </filter>
      </defs>
      <g transform="translate(0 10)">
        <path
          d="M46 205L326 81 496 165V174L216 298 46 214Z"
          fill="#063f34"
          stroke="#58b590"
        />
        <path
          d="M46 205L326 81 496 165 216 289Z"
          fill="url(#turf)"
          stroke="#b7efbd"
          strokeWidth="2"
        />
        <g
          transform="matrix(14 -6.2 17 8.4 46 205)"
          fill="none"
          stroke="#e2ffda"
          strokeWidth=".115"
        >
          <path d="M3 0V10M17 0V10M3 5H17" />
          <rect width="20" height="10" filter="url(#noise)" opacity=".16" />
        </g>
        {wall(0, 0, 4, 0, 4, 2)}
        {wall(4, 0, 12, 0, 3, 6)}
        {wall(16, 0, 4, 0, 4, 2)}
        {wall(20, 0, 0, 10, 4, 5)}
        <path d="M186 143v-21l170 84v21z" fill="#04382d" />
        <path
          d="M186 143v-21l170 84v21z"
          fill="url(#net)"
          stroke="#dafbac"
          strokeWidth="1.5"
        />
        {wall(0, 0, 0, 10, 4, 5)}
        {wall(0, 10, 4, 0, 4, 2)}
        {wall(16, 10, 4, 0, 4, 2)}
        <path
          d="M138 202Q205 -25 387 139Q420 71 482 62"
          fill="none"
          stroke="#d9ff69"
          strokeDasharray="6 6"
          strokeWidth="2"
        />
        <ellipse cx="387" cy="139" rx="7" ry="3" fill="#d9ff69" />
        <g transform="translate(481 61) rotate(28)">
          <circle r="26" fill="url(#ball)" />
          <path
            d="M-15-21Q6 0-15 21M15-21Q-6 0 15 21"
            stroke="#fcffca"
            strokeWidth="3"
            fill="none"
          />
        </g>
      </g>
    </svg>
  );
}
