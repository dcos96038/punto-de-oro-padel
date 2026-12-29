const holes = [3, 5, 7, 7, 7, 5, 3];

export default function Court({ size }) {
  return (
    <svg
      width={size}
      height={size && (size * 310) / 350}
      className="court"
      viewBox="0 0 350 310"
      aria-hidden="true"
    >
      <defs>
        <path
          id="paddle"
          d="M-13 134v-58C-13 54-76 29-76-35a76 76 0 0 1 152 0C76 29 13 54 13 76v58Z"
        />
      </defs>
      <g
        stroke="#101a33"
        strokeWidth="4"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <g transform="translate(190 158) rotate(31)">
          <use
            href="#paddle"
            stroke="#fff9e9"
            strokeWidth="23"
            fill="#fff9e9"
          />
          <use href="#paddle" fill="#ff603d" transform="translate(7 2)" />
          <use href="#paddle" fill="#fffbeb" />
          <path
            d="M-67-35a67 67 0 0 1 134 0C67 10 30 31 0 57-30 31-67 10-67-35Z"
            fill="#17694f"
          />
          <path
            d="M-66-26Q-49 9 0 22Q49 9 66-26Q63 11 0 58Q-63 11-66-26Z"
            fill="#e4f641"
          />
          <path d="M-57 4 0 31 57 4 0 59Z" fill="#ff623e" />
          {holes.map((n, row) =>
            Array.from({ length: n }, (_, col) => (
              <circle
                key={row * 7 + col}
                cx={(col - (n - 1) / 2) * 15}
                cy={row * 14 - 81}
                r="4.4"
                fill="#fff6da"
                strokeWidth="2.5"
              />
            )),
          )}
          <path d="M-15 78H15V138H-15Z" fill="#fff8db" />
          <path
            d="M-15 89 15 80M-15 102 15 93M-15 115 15 106M-15 128 15 119"
            strokeWidth="2"
          />
          <path d="M-17 71H17V81H-17ZM-18 133H18V143H-18Z" fill="#101a33" />
        </g>
        <g transform="translate(108 120) rotate(-22)">
          <path
            d="M-15-33Q47-48 137 1Q57-13 15 31Z"
            fill="#e9fa40"
            stroke="#fff9e9"
            strokeWidth="14"
          />
          <path d="M-15-33Q47-48 137 1Q57-13 15 31Z" fill="#e9fa40" />
          <path d="M32-19 85-13 34 3" fill="#ff623e" strokeWidth="3" />
          <circle r="45" fill="#e8f843" stroke="#fff9e9" strokeWidth="15" />
          <circle r="45" fill="#e8f843" />
          <path
            d="M-40 14Q-7 56 38 0Q32 32 6 39Q-25 44-40 14"
            fill="#b7d514"
            stroke="none"
          />
          <path
            d="M-29-33Q7 0-29 33M28-33Q-7 0 28 33"
            fill="none"
            stroke="#fffde8"
            strokeWidth="7"
          />
          <path d="M-48-31l-15-9M-36-47l-7-15M-56-13l-14-1" />
        </g>
        <path
          d="m287 172 6 17 17 6-17 6-6 17-6-17-17-6 17-6ZM67 201l4 12 12 4-12 4-4 12-4-12-12-4 12-4Z"
          fill="#fff9e9"
        />
      </g>
    </svg>
  );
}
