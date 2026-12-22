import { BufferAttribute, BufferGeometry, Vector3 } from "three";

/** A soft tube with round ends that can be bent into a new shape every frame: sleeves, legs, brows and the loose curl. */
export class Tube extends BufferGeometry {
  private readonly rings: number;
  private readonly at = new Vector3(); private readonly t = new Vector3(); private readonly n = new Vector3(); private readonly b = new Vector3(); private readonly d = new Vector3();
  private readonly CAP = 5;
  constructor(private readonly length = 18, private readonly sides = 18) {
    super();
    this.rings = length + 1 + this.CAP * 2;
    this.setAttribute("position", new BufferAttribute(new Float32Array(this.rings * (sides + 1) * 3), 3));
    this.setAttribute("normal", new BufferAttribute(new Float32Array(this.rings * (sides + 1) * 3), 3));
    const index: number[] = [];
    for (let i = 0; i < this.rings - 1; i++)
      for (let j = 0; j < sides; j++) {
        const a = i * (sides + 1) + j, b = a + sides + 1;
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    this.setIndex(index);
  }
  /** `along(t, out)` gives the middle of the tube for t from 0 to 1, `radius(t)` how thick it is there. */
  bend(along: (t: number, out: Vector3) => Vector3, radius: (t: number) => number): this {
    const { at, t, n, b, d, sides, length, CAP } = this, p = this.getAttribute("position") as BufferAttribute, m = this.getAttribute("normal") as BufferAttribute;
    let k = 0, first = true;
    for (let i = 0; i < this.rings; i++) {
      // The rounded ends: rings that shrink to a point past each end of the line.
      const cap = i < CAP ? (CAP - i) / CAP : i > length + CAP ? (i - length - CAP) / CAP : 0, s = Math.min(1, Math.max(0, (i - CAP) / length)), way = i < CAP ? -1 : 1, bow = (cap * Math.PI) / 2;
      along(Math.min(1, s + 0.01), t).sub(along(Math.max(0, s - 0.01), at)).normalize();
      along(s, at);
      // Carry the ring's orientation along, so the tube never twists.
      if (first) n.set(0, 0, 1);
      first = false;
      n.addScaledVector(t, -n.dot(t)).normalize();
      b.crossVectors(t, n);
      const r = radius(s), rr = r * Math.cos(bow);
      at.addScaledVector(t, way * r * Math.sin(bow));
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        d.set(0, 0, 0).addScaledVector(n, Math.cos(a)).addScaledVector(b, Math.sin(a));
        p.setXYZ(k, at.x + d.x * rr, at.y + d.y * rr, at.z + d.z * rr);
        d.multiplyScalar(Math.cos(bow)).addScaledVector(t, way * Math.sin(bow));
        m.setXYZ(k++, d.x, d.y, d.z);
      }
    }
    p.needsUpdate = m.needsUpdate = true;
    return this;
  }
}

/** A point on a smooth line through others. */
export function follow(points: Vector3[]) {
  const last = points.length - 1;
  return (t: number, out: Vector3) => {
    const x = Math.min(last - 1e-6, Math.max(0, t * last)), i = Math.floor(x), u = x - i, a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(last, i + 2)];
    const h = (p: number, q: number, r: number, s: number) => 0.5 * (2 * q + (r - p) * u + (2 * p - 5 * q + 4 * r - s) * u * u + (3 * q - p - 3 * r + s) * u * u * u);
    return out.set(h(a.x, b.x, c.x, d.x), h(a.y, b.y, c.y, d.y), h(a.z, b.z, c.z, d.z));
  };
}
