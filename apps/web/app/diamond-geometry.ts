type Point = [number, number, number];
type Triangle = [Point, Point, Point];
const subtract = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normalize = (a: Point): Point => { const length = Math.hypot(...a); return a.map(n => n / length) as Point; };
const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A closed brilliant-cut mesh, positioned as real CSS 3D triangular planes. */
export function diamondFacets() {
  const sides = 12;
  const ring = (radius: number, y: number): Point[] => Array.from({ length: sides }, (_, i) => [Math.cos(i * Math.PI * 2 / sides) * radius, y + .21, Math.sin(i * Math.PI * 2 / sides) * radius]);
  const table = ring(.42, .58), crown = ring(.9, .18), girdle = ring(.9, .1);
  const triangles: Triangle[] = [];
  for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides;
    triangles.push([[0, .79, 0], table[n], table[i]], [table[i], table[n], crown[i]], [table[n], crown[n], crown[i]], [crown[i], crown[n], girdle[i]], [crown[n], girdle[n], girdle[i]], [girdle[i], girdle[n], [0, -.79, 0]]);
  }
  return triangles.map(([a, c, b]) => {
    // CSS uses a downward Y axis; reverse the winding after reflecting it.
    const toCss = (p: Point): Point => [p[0] * 180, -p[1] * 180, p[2] * 180];
    const origin = toCss(a), second = toCss(b), third = toCss(c);
    const ab = subtract(second, origin), ac = subtract(third, origin);
    const u = normalize(ab), cx = dot(ac, u);
    const v = normalize(ac.map((n, axis) => n - cx * u[axis]) as Point);
    const normal = cross(u, v);
    const height = dot(ac, v), length = Math.hypot(...ab);
    const minX = Math.min(0, cx), width = Math.max(length, cx) - minX;
    const position = origin.map((n, axis) => n + minX * u[axis]);
    const matrix = [...u, 0, ...v, 0, ...normal, 0, ...position, 1];
    const light = Math.max(0, dot(normal, normalize([-.4, -.8, 1])));
    const round = (n: number) => Number(n.toFixed(6));
    return {
      width, height,
      transform: `matrix3d(${matrix.map(round).join(',')})`,
      clipPath: `polygon(${round(-minX / width * 100)}% 0%,${round((length - minX) / width * 100)}% 0%,${round((cx - minX) / width * 100)}% 100%)`,
      light: `${Math.round(22 + light * 70)}%`,
    };
  });
}
