import type { FoodItem, GroupId } from "./mealPlanTypes";

export function GroupIcon({ group, size = 44 }: { group: GroupId | "water"; size?: number }) {
  const tint = "#edf3fc";
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill={tint} />
      {group === "veg" && (
        <g>
          <path d="M28.6 15.6c1.8-.9 4.8 1.9 3.9 3.9-.2.5-.5.9-.9 1.3L17.4 35.1c-1 1-3.3-1.2-2.3-2.3l12.7-16.4c.2-.3.5-.6.8-.8z" fill="#f08a3c" />
          <path d="M22.8 26.6l2 2M20.2 29.2l1.6 1.6M25.4 24l1.6 1.6" stroke="#d26a22" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M30 16c1-3.5 3.6-4.8 6-4-.6 2.6-2.7 4.2-6 4z" fill="#2f9e62" />
          <path d="M30.6 16.6c3.2-1.4 5.9-.6 7 1.6-2.4 1.2-5 .6-7-1.6z" fill="#47b878" />
        </g>
      )}
      {group === "fruit" && (
        <g>
          <path d="M24 17.5c-3-2-9.5-1.2-9.5 6.5 0 5.6 3.8 10.5 6.6 10.5 1.4 0 1.8-.7 2.9-.7s1.5.7 2.9.7c2.8 0 6.6-4.9 6.6-10.5 0-7.7-6.5-8.5-9.5-6.5z" fill="#e0605a" />
          <path d="M18.4 21.5c.6-1.5 1.8-2.3 3-2.5" stroke="#fff" strokeOpacity=".6" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <path d="M24 17.8c0-2.4.6-4 1.8-5" stroke="#7a4b2a" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M25.4 14.6c1.2-2.4 3.8-3 5.6-2-1 2.2-3.2 2.9-5.6 2z" fill="#2f9e62" />
        </g>
      )}
      {group === "grains" && (
        <g>
          <path d="M24 37V15" stroke="#b98222" strokeWidth="1.6" strokeLinecap="round" />
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <ellipse cx="20.6" cy={30 - i * 4.6} rx="2.2" ry="3.6" transform={`rotate(-35 20.6 ${30 - i * 4.6})`} fill="#e3b04b" />
              <ellipse cx="27.4" cy={30 - i * 4.6} rx="2.2" ry="3.6" transform={`rotate(35 27.4 ${30 - i * 4.6})`} fill="#d39a2c" />
            </g>
          ))}
          <ellipse cx="24" cy="12.6" rx="2" ry="3.2" fill="#e3b04b" />
        </g>
      )}
      {group === "protein" && (
        <g>
          <path d="M11 24c4-6 11-7.5 17-4.5l6-4.5v18l-6-4.5c-6 3-13 1.5-17-4.5z" fill="#2f67c8" />
          <path d="M28 19.5c-1.6 2.8-1.6 6.2 0 9" stroke="#8fb0e6" strokeWidth="1.4" fill="none" />
          <circle cx="16.8" cy="22.6" r="1.4" fill="#fff" />
          <path d="M19.5 27.5c1.2.6 2.6.8 4 .5" stroke="#8fb0e6" strokeWidth="1.2" strokeLinecap="round" fill="none" />
        </g>
      )}
      {group === "dairy" && (
        <g>
          <path d="M14 18l3-5h8l3 5v18a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 0114 36z" fill="#fff" stroke="#8a6fd1" strokeWidth="1.6" />
          <path d="M14 18h14" stroke="#8a6fd1" strokeWidth="1.6" />
          <rect x="17" y="23" width="8" height="7" rx="1.5" fill="#cdbff2" />
          <path d="M30 24h7l-1 13h-5z" fill="#fff" stroke="#8a6fd1" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M30.4 28h6.2l-.7 8.6h-4.8z" fill="#efeafb" />
        </g>
      )}
      {group === "fats" && (
        <g>
          <path d="M22 11c4 5.5 7.5 10 7.5 14.5a7.5 7.5 0 01-15 0C14.5 21 18 16.5 22 11z" fill="#c9c24a" />
          <path d="M18.5 26.5a3.6 3.6 0 003 3.4" stroke="#fff" strokeOpacity=".7" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <ellipse cx="33" cy="32" rx="3.6" ry="4.6" transform="rotate(30 33 32)" fill="#7d8a2e" />
          <path d="M35 27.5c1.4-1.6 3-2 4.4-1.6" stroke="#5f6a22" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        </g>
      )}
      {group === "water" && (
        <g>
          <path d="M16 13h16l-2.2 23a1.8 1.8 0 01-1.8 1.6h-8a1.8 1.8 0 01-1.8-1.6z" fill="#fff" stroke="#3a9cc4" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M17.2 20.5h13.6l-1.6 15.3a1 1 0 01-1 .9h-8.4a1 1 0 01-1-.9z" fill="#9fd6ec" />
          <circle cx="21" cy="27" r="1.2" fill="#fff" opacity=".8" />
          <circle cx="26" cy="31" r="1" fill="#fff" opacity=".8" />
        </g>
      )}
    </svg>
  );
}

export const PLATE_COLORS = {
  veg: "#6ba0ed", // site primary
  fruit: "#a9c8f5",
  grains: "#3f74c4",
  protein: "#070707", // site text colour
  side: "#6ba0ed",
};

export type PlatePart = "veg" | "fruit" | "grains" | "protein" | "side";

export function PlateIllustration({ highlight }: { highlight?: PlatePart | null }) {
  const c = PLATE_COLORS;
  const dim = (part: PlatePart) => (highlight && highlight !== part ? 0.25 : 1);
  const point = (deg: number, r = 78) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return `${(110 + r * Math.cos(rad)).toFixed(1)} ${(110 + r * Math.sin(rad)).toFixed(1)}`;
  };
  const wedge = (from: number, to: number) =>
    `M110 110L${point(from)}A78 78 0 ${to - from > 180 ? 1 : 0} 1 ${point(to)}Z`;

  return (
    <svg viewBox="0 0 300 220" width="100%" role="img" aria-label="Healthy plate">
      <ellipse cx="110" cy="204" rx="88" ry="8" fill="#070707" opacity=".06" />
      <circle cx="110" cy="110" r="96" fill="#fff" stroke="rgba(7,7,7,.08)" strokeWidth="2" />
      <circle cx="110" cy="110" r="84" fill="#f3f3f3" />
      <path d={wedge(180, 315)} fill={c.veg} opacity={dim("veg")} style={{ transition: "opacity .2s" }} />
      <path d={wedge(315, 360)} fill={c.fruit} opacity={dim("fruit")} style={{ transition: "opacity .2s" }} />
      <path d={wedge(0, 90)} fill={c.grains} opacity={dim("grains")} style={{ transition: "opacity .2s" }} />
      <path d={wedge(90, 180)} fill={c.protein} opacity={dim("protein")} style={{ transition: "opacity .2s" }} />
      <g stroke="#fff" strokeWidth="3">
        <path d={`M110 110L${point(0)}M110 110L${point(180)}M110 110L${point(90)}M110 110L${point(315)}`} />
      </g>
      <g opacity={dim("side")} style={{ transition: "opacity .2s" }}>
      <path d="M226 52h30l-4 52a3 3 0 01-3 2.8h-16a3 3 0 01-3-2.8z" fill="#fff" stroke={c.side} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M228 66h26l-2.9 37.5h-20.2z" fill="#f3f3f3" />
      <path d="M232 128h22l-3 52a3 3 0 01-3 2.8h-10a3 3 0 01-3-2.8z" fill="#fff" stroke={c.side} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M233.6 144h18.8l-2.2 36h-14.4z" fill="#a9c8f5" />
      <path d="M204 150c4 5.6 7 9.6 7 13.6a7 7 0 01-14 0c0-4 3-8 7-13.6z" fill={c.grains} />
      </g>
    </svg>
  );
}

export function FoodPic({ food, size = 44 }: { food: FoodItem; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.56 };
  if (food.emoji) {
    return (
      <span className="mp-foodpic" style={style} aria-hidden="true">
        {food.emoji}
      </span>
    );
  }
  return (
    <span className="mp-foodpic mp-foodpic-letter" style={{ ...style, fontSize: size * 0.42 }} aria-hidden="true">
      {food.name.en.charAt(0)}
    </span>
  );
}

export function Ring({
  value,
  max,
  size = 56,
  stroke = 5,
  children,
}: {
  value: number;
  max: number;
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <span className="mp-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e6e6e6" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={pct >= 1 ? "#070707" : "#6ba0ed"}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - pct)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dashoffset .45s ease, stroke .3s" }}
        />
      </svg>
      <span className="mp-ring-inner">{children}</span>
    </span>
  );
}
