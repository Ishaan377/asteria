import {
  type Texture, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, type ColorRepresentation, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, HemisphereLight, LatheGeometry, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, type Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer, Matrix4,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { curl, type Rig } from "./actor";
import { arm, BODY_DEPTH, C, chestZ, CURLS, faceZ, FINGERS, HEAD_DEPTH, HIP, NECK, sample, SKULL, TORSO } from "./build";
import { EYE, MOUTH_Y, paintEye, paintMouth } from "./face";
import { follow, Tube } from "./tube";

const rad = (d: number) => (d * Math.PI) / 180;
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const EYE_PIXELS = 256, MOUTH = { w: 256, h: 176, scale: 3.2 };

/** The view: the same box the flat drawing fills, so one can stand in for the other without moving. */
const VIEW = { middle: 251, height: 538, fov: 20 };

/** The solid version of him, built from balls and tubes in code: no model file to load. */
export class Solid {
  private readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(VIEW.fov, 1, 200, 4000);
  private readonly rubbish: { dispose(): void }[] = [];
  /** A plain studio, only ever seen as a faint shine. */
  private room: Texture | null = null;
  private readonly stage = new Group(); private readonly all = new Group(); private readonly body = new Group(); private readonly head = new Group(); private readonly glasses = new Group(); private readonly tuft = new Group(); private readonly pencil = new Group(); private readonly sign = new Group();
  private readonly legs: Tube[] = []; private readonly brows: { tube: Tube; side: -1 | 1 }[] = [];
  private readonly arms = {} as Record<"a" | "b", { sleeve: Tube; cuff: Tube; hand: Group; fingers: Group[]; thumb: Group; skin: MeshStandardMaterial }>;
  private readonly eyes: { c: CanvasRenderingContext2D; map: CanvasTexture; key: string }[] = [];
  private readonly lips: { c: CanvasRenderingContext2D; map: CanvasTexture; key: string };
  private readonly curlTube = new Tube(26, 14); private readonly dot: Mesh; private readonly cheeks: MeshStandardMaterial; private readonly shade: Mesh;

  constructor(canvas: HTMLCanvasElement, lost: () => void) {
    this.gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    this.gl.outputColorSpace = SRGBColorSpace;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = PCFShadowMap;
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost(); });
    this.light();

    const skin = this.matt(C.skin, 0.62), hair = this.matt(C.hair, 0.7), hairDark = this.matt(C.hairDark, 0.75), top = this.matt(C.top, 0.82), topDark = this.matt(C.topDark, 0.82), frame = this.matt(C.frame, 0.3, 0.5), bag = this.matt(C.bag, 0.6), bagDark = this.matt(C.bagDark, 0.65);

    this.scene.add(this.stage);
    this.stage.add(this.all);
    this.all.add(this.body);

    // Legs, odd socks and shoes.
    for (const s of [-1, 1] as const) {
      const leg = this.keep(new Tube(8, 18));
      this.legs.push(leg);
      this.put(leg, this.matt(C.trouser, 0.85), this.all);
      this.put(new CylinderGeometry(10.5, 10.5, 26, 24), this.matt(s < 0 ? C.sockA : C.sockB, 0.85), this.all, 24 * s, 27, 0);
      const shoe = new Group(), upper = new SphereGeometry(20, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), sole = new CylinderGeometry(20.6, 20.6, 7, 36);
      upper.scale(1, 0.88, 1.42).translate(0, 5, 9);
      sole.scale(1, 1, 1.42).translate(0, 3.5, 9);
      this.put(upper, this.matt(C.shoe, 0.55), shoe);
      this.put(sole, this.matt(C.sole, 0.7), shoe);
      shoe.position.set(25 * s, 0, 2);
      shoe.rotation.y = rad(27 * s);
      this.all.add(shoe);
    }
    this.put(this.keep(new Tube(30, 8)).bend(follow([V(30, 24, 18), V(41, 25, 24), V(47, 15, 32), V(41, 6, 38), V(50, 2.5, 42), V(60, 3, 38), V(70, 2.5, 44)]), () => 2.2), this.matt(C.sole, 0.7), this.all);

    // Jumper, collar and hem.
    const outline = sample(TORSO, 16).map(([x, y]) => new Vector2(Math.max(0.01, x), y - HIP)), torso = new LatheGeometry(outline, 64);
    torso.scale(1, 1, BODY_DEPTH);
    this.put(torso, top, this.body);
    const hem = new LatheGeometry(sample(TORSO, 16).filter(([x, y]) => x > 40 && y < 89).map(([x, y]) => new Vector2(x + 0.9, y - HIP)), 64);
    hem.scale(1, 1, BODY_DEPTH);
    this.put(hem, topDark, this.body);
    const collar = new TorusGeometry(37, 11.5, 18, 48);
    collar.rotateX(Math.PI / 2).scale(1, 1, 0.92).translate(0, 193 - HIP, 0);
    this.put(collar, topDark, this.body);

    // Backpack: straps lying on his chest, and the bag itself behind.
    for (const s of [-1, 1] as const) {
      // Over the shoulder, down his chest and away under his arm. Each point says which way is out of his body there.
      const on = (x: number, y: number) => { const z = chestZ(x, y), n = V(x, 0, z / BODY_DEPTH ** 2).normalize(); return { p: V((x + n.x * 1.6) * s, y - HIP, z + n.z * 1.6), n: n.setX(n.x * s) }; };
      const line = [{ p: V(37 * s, 196 - HIP, -30), n: V(0, 0.6, -0.8) }, { p: V(38 * s, 205 - HIP, -4), n: V(0, 1, 0) }, { p: V(40 * s, 195 - HIP, 25), n: V(0.15 * s, 0.6, 0.8) }, on(44, 172), on(50, 146), on(62, 114), { p: V(76 * s, 98 - HIP, 2), n: V(s, 0, 0.1) }];
      this.put(this.strap(line.map((l) => l.p), line.map((l) => l.n), 7.6, 3.2), bag, this.body);
    }
    this.put(new RoundedBoxGeometry(150, 104, 62, 5, 26), bagDark, this.body, 0, 138 - HIP, -76);
    this.put(new RoundedBoxGeometry(108, 48, 22, 4, 10), bag, this.body, 0, 118 - HIP, -108);

    for (const s of ["a", "b"] as const) this.arms[s] = this.makeArm(s);

    // Head: everything on it is placed by its height above the ground, less the neck.
    this.head.position.set(0, NECK - HIP, 0);
    this.body.add(this.head);
    const skull = new LatheGeometry(sample(SKULL, 26).map(([x, y]) => new Vector2(Math.max(0.01, x), y - NECK)), 72);
    skull.scale(1, 1, HEAD_DEPTH);
    this.put(skull, skin, this.head);
    for (const s of [-1, 1] as const) {
      this.put(new SphereGeometry(17, 28, 20).scale(0.8, 1, 0.62), skin, this.head, 96 * s, 258 - NECK, -2);
      this.put(new SphereGeometry(8.4, 20, 14).scale(0.6, 1, 0.5), this.matt(C.skinDark, 0.8), this.head, 101 * s, 258 - NECK, 5.5, false);
    }
    this.put(new SphereGeometry(9.4, 24, 18).scale(1, 0.84, 0.8), this.matt(C.skinDark, 0.6), this.head, 0, 240 - NECK, faceZ(0, 240) + 3);
    this.cheeks = this.matt(C.cheek, 0.8);
    this.cheeks.transparent = true;
    for (const s of [-1, 1]) this.put(this.decal(66 * s, 223, 14, 11, true, 0.7), this.cheeks, this.head, 0, 0, 0, false);
    this.lips = this.picture(MOUTH.w, MOUTH.h);
    const mouth = new MeshBasicMaterial({ map: this.lips.map, transparent: true }); // Painted on, so shade never greys his teeth.
    this.rubbish.push(mouth);
    this.put(this.decal(0, MOUTH_Y, MOUTH.w / 2 / MOUTH.scale, MOUTH.h / 2 / MOUTH.scale, false, 1), mouth, this.head, 0, 0, 0, false);

    this.makeGlasses(frame);
    for (const side of [-1, 1] as const) {
      const tube = this.keep(new Tube(8, 12));
      this.brows.push({ tube, side });
      this.put(tube, hairDark, this.head, 0, 0, 0, false);
    }
    this.makeHair(hair, hairDark);

    const stick = (g: BufferGeometry, m: MeshStandardMaterial, y: number) => this.put(g, m, this.pencil, 0, y, 0);
    stick(new CylinderGeometry(6, 6, 70, 6).rotateY(0.5), bag, 17);
    stick(new CylinderGeometry(6.3, 6.3, 9, 24), this.matt(C.sole, 0.35, 0.7), 56);
    stick(new CylinderGeometry(6, 6, 6, 24), this.matt(C.sockA, 0.8), 63);
    stick(new SphereGeometry(6, 20, 12), this.matt(C.sockA, 0.8), 66);
    this.pencil.position.set(80, 352 - NECK, 26);
    this.head.add(this.pencil);

    this.put(this.curlTube, hair, this.tuft);
    this.dot = this.put(new SphereGeometry(1, 20, 14), hair, this.tuft);
    this.tuft.position.set(4, 421 - NECK, 8);
    this.head.add(this.tuft);

    const star = new Shape();
    star.moveTo(0, 25).quadraticCurveTo(3.4, 3.4, 25, 0).quadraticCurveTo(3.4, -3.4, 0, -29).quadraticCurveTo(-3.4, -3.4, -25, 0).quadraticCurveTo(-3.4, 3.4, 0, 25);
    this.put(new ExtrudeGeometry(star, { depth: 5, bevelEnabled: true, bevelSize: 3.4, bevelThickness: 3.4, bevelSegments: 4, curveSegments: 12 }).translate(0, 0, -2.5), this.matt(C.bag, 0.4), this.sign);
    this.all.add(this.sign);

    // The ground: a soft round shadow, and the real one cast on it.
    const blob = this.picture(128, 128), g = blob.c.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, "rgba(13,17,48,.34)");
    g.addColorStop(0.55, "rgba(13,17,48,.16)");
    g.addColorStop(1, "rgba(13,17,48,0)");
    blob.c.fillStyle = g;
    blob.c.fillRect(0, 0, 128, 128);
    blob.map.needsUpdate = true;
    const floor = new MeshBasicMaterial({ map: blob.map, transparent: true, depthWrite: false });
    this.rubbish.push(floor);
    this.shade = this.put(new PlaneGeometry(230, 150).rotateX(-Math.PI / 2), floor, this.stage, 0, 0.4, 0, false);
  }

  /* ---------- Making things ---------- */

  private keep<T extends { dispose(): void }>(x: T): T {
    this.rubbish.push(x);
    return x;
  }
  /** A plain, soft surface in one flat colour. */
  private matt(color: ColorRepresentation, roughness = 0.8, shine = 0.14) {
    return this.keep(new MeshStandardMaterial({ color, roughness, envMap: this.room, envMapIntensity: shine }));
  }
  private put(g: BufferGeometry, m: MeshStandardMaterial | MeshBasicMaterial, to: Object3D, x = 0, y = 0, z = 0, casts = true): Mesh {
    const mesh = new Mesh(this.keep(g), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // Tubes move their points without telling anyone.
    to.add(mesh);
    return mesh;
  }
  private picture(w: number, h: number) {
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }), map = this.keep(new CanvasTexture(canvas));
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    return { c: canvas.getContext("2d")!, map, key: "" };
  }
  private light() {
    const pm = new PMREMGenerator(this.gl), room = pm.fromScene(new RoomEnvironment(), 0.04);
    this.room = room.texture;
    this.rubbish.push(room);
    pm.dispose();
    this.scene.add(new HemisphereLight("#fffaf5", "#dcc3e6", 1.95));
    const key = new DirectionalLight("#fff4e6", 1.5), rim = new DirectionalLight("#a9b0ff", 1.3);
    key.position.set(-260, 620, 560);
    key.target.position.set(0, 210, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 5;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 1.4;
    Object.assign(key.shadow.camera, { left: -260, right: 260, top: 300, bottom: -260, near: 200, far: 1500 });
    rim.position.set(420, 380, -420);
    this.scene.add(key, key.target, rim);
  }
  /** A patch laid on his face: a disc for a cheek, a rectangle for the mouth. */
  private decal(cx: number, cy: number, w: number, h: number, round: boolean, lift: number) {
    const g = round ? new CircleGeometry(1, 40, 0, Math.PI * 2) : new PlaneGeometry(2, 2, 26, 18), full = round ? new PlaneGeometry(2, 2, 22, 18) : g, p = full.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      let u = p.getX(i), v = p.getY(i);
      // A square grid squeezed into a circle, so the disc has points enough to follow the curve of the face.
      if (round) [u, v] = [u * Math.sqrt(1 - (v * v) / 2), v * Math.sqrt(1 - (u * u) / 2)];
      const x = cx + u * w, y = cy + v * h;
      p.setXYZ(i, x, y - NECK, faceZ(x, y) + lift);
    }
    if (round) g.dispose();
    full.computeVertexNormals();
    return full;
  }
  /** A flat band that follows a line round his body. */
  private strap(points: Vector3[], normals: Vector3[], half: number, thick: number) {
    const at = follow(points), face = follow(normals), n = 48, pos: number[] = [], index: number[] = [], p = V(0, 0, 0), q = V(0, 0, 0), side = V(0, 0, 0), out = V(0, 0, 0), ring = 14;
    for (let i = 0; i <= n; i++) {
      at(i / n, p);
      q.copy(at(Math.min(1, i / n + 0.01), V(0, 0, 0))).sub(at(Math.max(0, i / n - 0.01), V(0, 0, 0))).normalize();
      face(i / n, out);
      out.addScaledVector(q, -out.dot(q)).normalize();
      side.crossVectors(q, out).normalize();
      for (let j = 0; j < ring; j++) {
        const a = (j / ring) * Math.PI * 2, x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.45 * half, y = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.45 * thick;
        pos.push(p.x + side.x * x + out.x * y, p.y + side.y * x + out.y * y, p.z + side.z * x + out.z * y);
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < ring; j++) { const a = i * ring + j, b = i * ring + ((j + 1) % ring); index.push(a, a + ring, b, a + ring, b + ring, b); }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }
  private makeArm(s: "a" | "b") {
    const skin = this.matt(C.skin, 0.62), hand = new Group(), sleeve = this.keep(new Tube(20, 30)), cuff = this.keep(new Tube(5, 30)), flip = s === "a" ? 1 : -1;
    this.put(sleeve, this.matt(C.sleeve, 0.82), this.body);
    this.put(cuff, this.matt(C.topDark, 0.82), this.body);
    this.put(new SphereGeometry(15.5, 28, 20).scale(1, 1, 0.78), skin, hand, 0, 11, 0);
    const finger = (r: number) => {
      const g = new Group();
      this.put(new CylinderGeometry(r, r, 1, 16, 1, true).translate(0, 0.5, 0), skin, g);
      this.put(new SphereGeometry(r, 16, 12), skin, g);
      hand.add(g);
      return g;
    };
    const fingers = FINGERS.map((f) => { const g = finger(5.5); g.position.set(f.x * flip, 14, 0); return g; }), thumb = finger(5.4);
    thumb.position.set(9 * flip, 7, 3);
    this.body.add(hand);
    return { sleeve, cuff, hand, fingers, thumb, skin };
  }
  private makeGlasses(frame: MeshStandardMaterial) {
    const depth = faceZ(EYE.apart, EYE.y) + 9;
    for (const s of [-1, 1] as const) {
      const eye = this.picture(EYE_PIXELS, EYE_PIXELS), one = new Group();
      this.eyes.push(eye);
      // A lens is a shallow dome, so the light slides over it as he turns.
      const dome = new PlaneGeometry(2, 2, 20, 20), q = dome.getAttribute("position") as BufferAttribute, uv = dome.getAttribute("uv") as BufferAttribute;
      for (let i = 0; i < q.count; i++) {
        let u = q.getX(i), v = q.getY(i);
        [u, v] = [u * Math.sqrt(1 - (v * v) / 2), v * Math.sqrt(1 - (u * u) / 2)];
        q.setXYZ(i, u * (EYE.rx + 2), v * (EYE.rx + 2), 6.5 * (1 - u * u - v * v));
        uv.setXY(i, 0.5 + u / 2, 0.5 + v / 2);
      }
      dome.computeVertexNormals();
      const glass = this.keep(new MeshStandardMaterial({ map: eye.map, roughness: 0.15, envMap: this.room, envMapIntensity: 0.4 }));
      this.put(dome, glass, one, 0, 0, 0, false);
      this.put(new TorusGeometry(EYE.rx + 3.5, 4.6, 18, 56), frame, one, 0, 0, 1);
      one.position.set(EYE.apart * s, EYE.y - NECK, depth);
      one.rotation.y = rad(13 * s);
      this.glasses.add(one);
      this.put(this.keep(new Tube(12, 12)).bend(follow([V(71 * s, 271 - NECK, depth - 8), V(88 * s, 274 - NECK, depth - 38), V(99 * s, 277 - NECK, 4)]), () => 3.6), frame, this.glasses);
    }
    const tape = this.put(new RoundedBoxGeometry(17, 13, 11, 3, 3), this.matt("#ffffff", 0.7), this.glasses, 0, 268 - NECK, depth + 6);
    tape.rotation.z = rad(8);
    this.head.add(this.glasses);
  }
  private makeHair(front: MeshStandardMaterial, back: MeshStandardMaterial) {
    const ball = (x: number, y: number, z: number, r: number) => new SphereGeometry(r, 26, 18).translate(x, y - NECK, z), near: BufferGeometry[] = [], far: BufferGeometry[] = [];
    for (const [x, y, r] of CURLS.main) near.push(ball(x, y, 16, r), ball(x * 0.92, y - 4, -30, r * 1.04));
    for (const [x, y, r] of CURLS.fringe) near.push(ball(x, y, faceZ(x, y) - 2, r));
    near.push(ball(78, 345, 44, 19));
    near.push(new SphereGeometry(86, 40, 28).scale(1, 0.56, 0.86).translate(0, 357 - NECK, -14));
    for (const [x, y, r] of CURLS.back.slice(0, 4)) far.push(ball(x, y, -14, r), ball(x * 0.9, y - 12, -48, r * 1.1));
    for (const [x, y, z, r] of [[-52, 356, -64, 36], [0, 366, -72, 40], [50, 354, -66, 37], [-66, 314, -66, 36], [-24, 318, -84, 38], [24, 318, -84, 38], [66, 314, -66, 36], [-62, 272, -58, 32], [-22, 270, -76, 35], [22, 270, -76, 35], [62, 272, -58, 32], [-34, 238, -56, 27], [4, 234, -62, 29], [40, 238, -54, 27]]) far.push(ball(x, y, z, r));
    this.put(mergeGeometries(near), front, this.head);
    this.put(mergeGeometries(far), back, this.head);
    [...near, ...far].forEach((g) => g.dispose());
  }

  /* ---------- Posing ---------- */

  apply(r: Rig) {
    const squash = r.squash, hip = HIP - 22 * squash, wide = 1 + 0.12 * squash - 0.012 * r.breath, tall = 1 - 0.13 * squash + 0.012 * r.breath, up = r.shrug * 0.7 + r.breath * 1.4;
    this.all.position.y = r.y;
    this.legs.forEach((leg, i) => {
      const s = i ? 1 : -1, a = V(24 * s, 36, 0), b = V(r.x * 0.9 + 21 * s, hip + 8, 0), k = V((a.x + b.x) / 2 + s * (HIP - hip) * 1.1, (a.y + b.y) / 2, (HIP - hip) * 1.2);
      leg.bend((t, out) => out.set(0, 0, 0).addScaledVector(a, (1 - t) ** 2).addScaledVector(k, 2 * t * (1 - t)).addScaledVector(b, t * t), () => 13.4);
    });
    this.body.position.set(r.x, hip, 0);
    this.body.rotation.set(0, rad(r.twist * 1.3), -rad(r.lean), "ZYX");
    this.body.scale.set(wide, tall, wide);
    this.shade.scale.setScalar(Math.max(0.6, 1 - r.y * 0.01));

    for (const s of ["a", "b"] as const) this.poseArm(s, r, up * 0.8);

    this.head.position.set(0, NECK - HIP + up, 0);
    this.head.rotation.set(-rad(r.nod * 0.9), rad(r.yaw * 1.05), -rad(r.tilt), "ZYX");
    this.glasses.position.set(0, -r.slip, r.slip * 0.5);
    this.pencil.rotation.set(rad(14), 0, -rad(38 - r.tuft * 0.16));
    this.tuft.rotation.z = -rad(r.tuft);
    const k = curl(r);
    this.curlTube.bend(follow(k.points.map(([x, y]) => V(x, y, 0))), () => 7.8);
    this.dot.scale.setScalar(Math.max(0.001, k.dot));

    this.brows.forEach(({ tube, side }) => {
      const lift = side < 0 ? r.browA : r.browB, a = -rad(side < 0 ? r.slantA : r.slantB), y = 311 + lift * 0.75, cos = Math.cos(a), sin = Math.sin(a);
      tube.bend(follow([[-13, -2.5], [-5, 2.2], [5, 2.2], [13, -2.5]].map(([u, v]) => { const x = EYE.apart * side + u * cos - v * sin, h = y + u * sin + v * cos; return V(x, h - NECK, faceZ(x, Math.min(h, 330)) + 7); })), () => 4.3);
    });
    this.cheeks.opacity = Math.min(1, Math.max(0, r.blush * 1.1));

    this.eyes.forEach((e, i) => {
      const lid = i ? r.lidB : r.lidA, key = [lid, r.joy, r.lookX, r.lookY, r.pupil].map((v) => v.toFixed(2)).join();
      if (key === e.key) return;
      e.key = key;
      paintEye(e.c, EYE_PIXELS, lid, r.joy, r, C.ink, C.skinDark);
      e.map.needsUpdate = true;
    });
    const key = [r.open, r.wide, r.smile, r.wobble].map((v) => v.toFixed(2)).join();
    if (key !== this.lips.key) {
      this.lips.key = key;
      paintMouth(this.lips.c, MOUTH.w, MOUTH.h, MOUTH.scale, r, { line: C.ink, hole: C.mouth, tongue: C.tongue });
      this.lips.map.needsUpdate = true;
    }
    this.sign.visible = r.sign === "star" && r.mark > 0.02;
    this.sign.position.set(70, 440 + 10 * r.mark, 40);
    this.sign.rotation.set(0, (1 - r.mark) * 5 + rad(r.tuft), 0);
    this.sign.scale.setScalar(Math.max(0.01, r.mark));
    this.stage.rotation.y = rad(-5);
    this.gl.render(this.scene, this.camera);
  }
  private readonly m = new Matrix4(); private readonly q = new Quaternion();
  private poseArm(s: "a" | "b", r: Rig, lift: number) {
    const a = arm(r, s, lift), it = this.arms[s], S = V(a.from.x, a.from.y - HIP, a.from.z), K = V(a.pull.x, a.pull.y - HIP, a.pull.z), H = V(a.to.x, a.to.y - HIP, a.to.z);
    // An arm folded over his chest goes round it: past the shoulder, no part of a sleeve may dip inside the jumper.
    const on = (t: number, out: Vector3) => {
      out.set(0, 0, 0).addScaledVector(S, (1 - t) ** 2).addScaledVector(K, 2 * t * (1 - t)).addScaledVector(H, t * t);
      const free = smooth(0.1, 0.42, t), front = chestZ(out.x, out.y + HIP) + 12.5;
      if (free > 0 && out.y + HIP < 197 && out.z < front) out.z += (front - out.z) * free;
      return out;
    };
    it.sleeve.bend((t, out) => on(t * 0.82, out), (t) => 14.5 + 0.8 * t);
    it.cuff.bend((t, out) => on(0.79 + t * 0.075, out), () => 17);
    const along = on(0.98, V(0, 0, 0)).sub(on(0.86, V(0, 0, 0))).normalize(), palm = V(0, 0, 1).addScaledVector(along, -along.z).normalize(), across = V(0, 0, 0).crossVectors(along, palm);
    it.hand.position.copy(on(0.9, V(0, 0, 0)));
    it.hand.quaternion.setFromRotationMatrix(this.m.makeBasis(across, along, palm)).multiply(this.q.setFromAxisAngle(V(0, 0, 1), -rad(s === "a" ? r.aTurn : r.bTurn)));
    const open = Math.min(1.15, Math.max(0, s === "a" ? r.aSpread : r.bSpread)), point = Math.min(1.15, Math.max(0, s === "a" ? r.aPoint : r.bPoint)), flip = s === "a" ? 1 : -1;
    const reach = (g: Group, length: number, angle: number) => {
      g.rotation.z = -rad(angle) * flip;
      (g.children[0] as Mesh).scale.y = Math.max(0.01, length);
      g.children[1].position.y = length;
    };
    FINGERS.forEach((f, i) => reach(it.fingers[i], f.l * open + (i === 1 ? 26 * point : 0), f.a * open));
    reach(it.thumb, 8 + 5 * open, 48 + 12 * open);
  }

  size(w: number, h: number) {
    if (w < 2 || h < 2) return;
    this.gl.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.gl.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Fit the same box as the drawing, whichever way the space is cut.
    const tall = Math.max(VIEW.height, 344 / this.camera.aspect), far = tall / 2 / Math.tan(rad(VIEW.fov / 2));
    this.camera.position.set(0, VIEW.middle + 60, far);
    this.camera.lookAt(0, VIEW.middle, 0);
    this.camera.updateProjectionMatrix();
  }
  dispose() {
    for (const r of this.rubbish) r.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}
