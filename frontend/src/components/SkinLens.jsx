// Gambar kecil "kulit di bawah lensa", satu pola untuk tiap kondisi.
const dots = (list, r, props) => list.map(([x, y, s = r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={s} {...props} />);

const ART = {
  acne: (
    <>
      {dots([[36, 38, 11], [62, 56, 9], [40, 68, 6]], 8, { fill: "#d4564f" })}
      {dots([[36, 37, 3.5], [62, 55, 3]], 3, { fill: "#ffe9b8" })}
    </>
  ),
  dry: (
    <g fill="none" stroke="#fbe6d6" strokeWidth="2.5" strokeLinejoin="round">
      <path d="M50 8 44 30 58 46 46 64 52 92M44 30 20 36 10 52M58 46 80 38 92 44M46 64 24 72 18 86M46 64 70 70 82 84" />
    </g>
  ),
  dull: (
    <>
      <rect width="100" height="100" fill="#9b8274" opacity=".75" />
      {dots([[32, 40, 13], [64, 34, 8], [58, 68, 16], [30, 72, 6]], 8, { fill: "#6f5446", opacity: 0.55 })}
    </>
  ),
  sensitive: (
    <>
      {dots([[34, 52, 26], [68, 50, 24]], 20, { fill: "#e0564f", opacity: 0.45 })}
      <path d="M22 34q8-9 16 0t16 0 16 0M30 72q7-8 14 0t14 0 14 0" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  pores: dots(
    [[28, 30], [50, 24], [72, 32], [20, 50], [40, 45], [62, 47], [82, 52], [30, 66], [52, 68], [72, 70], [44, 84], [63, 86]],
    4.5, { fill: "#6d3a29", stroke: "#f0c3a6", strokeWidth: 2 }
  ),
  oily: (
    <g fill="#fff">
      <ellipse cx="36" cy="32" rx="18" ry="10" opacity=".55" transform="rotate(-30 36 32)" />
      <path d="M62 44c8 11 12 17 12 23a12 12 0 0 1-24 0c0-6 4-12 12-23Z" opacity=".9" />
      <path d="M30 58c5 7 7 10 7 14a7 7 0 0 1-14 0c0-4 2-7 7-14Z" opacity=".75" />
    </g>
  ),
  aging: (
    <g fill="none" stroke="#7a3f2a" strokeWidth="2.8" strokeLinecap="round">
      <path d="M14 34q36-14 72 0M10 50q40-14 80 0M16 66q34-12 68 0M28 80q22-7 44 0" />
    </g>
  ),
};

export default function SkinLens({ type }) {
  return (
    <span className="skin-lens" aria-hidden="true">
      <svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#cf9674" />{ART[type]}</svg>
    </span>
  );
}
