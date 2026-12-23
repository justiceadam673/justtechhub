import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { type Block, chartShape, markShape, paymentShape, phoneShape, websiteShape } from "./shapes";

/** How the whole object leans in each scene, in radians. */
const POSES: [x: number, y: number][] = [
  [0.08, -0.5],
  [-0.12, -0.55],
  [-0.05, 0.5],
  [0.28, -0.6],
  [0.62, -0.62],
];

interface Target {
  position: Float32Array;
  size: Float32Array;
  color: Float32Array;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** Always the same scatter, so the scene looks identical on every visit. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/**
 * One set of blocks that builds everything on the page. `setScene(1.5)` is halfway between the second
 * and third shapes. Given `opening`, it builds that shape instead and then turns it into the logo.
 */
export class BlockScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  private group = new THREE.Group();
  private mesh: THREE.InstancedMesh;
  private targets: Target[];
  private altPayment: Target;
  private count: number;
  private chaos: Float32Array;
  private axis: Float32Array;
  private delay: Float32Array;
  private pushed: Float32Array;
  private sceneAt = 0;
  private planMix = 0;
  private planGoal = 0;
  private intro = 0;
  private pointer = new THREE.Vector2(9, 9);
  private lean = new THREE.Vector2();
  private pointerActive = false;
  private frame = 0;
  private last = 0;
  private clock = 0;
  private running = false;
  private observer: ResizeObserver;
  private wide = true;

  constructor(
    private canvas: HTMLCanvasElement,
    private still: boolean,
    opening?: Block[],
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.NoToneMapping;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    const key = new THREE.DirectionalLight("#ffffff", 1.75);
    key.position.set(-7, 9, 6);
    const rim = new THREE.DirectionalLight("#8fa2ff", 1.6);
    rim.position.set(7, -3, -4);
    this.scene.add(key, rim, this.group);

    const shapes = opening
      ? [opening, markShape()]
      : [markShape(), websiteShape(), phoneShape(), chartShape(), paymentShape([70, 30])];
    const end = shapes.length - 1;
    const alt = opening ? shapes[end] : paymentShape([50, 30, 20]);
    this.count = Math.max(...shapes.map((s) => s.length), alt.length) + 40;
    const n = this.count;
    const random = seeded(7);

    this.chaos = new Float32Array(n * 3);
    this.axis = new Float32Array(n * 3);
    this.delay = new Float32Array(n);
    this.pushed = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
      v.toArray(this.axis, i * 3);
      const r = 5 + random() * 9;
      this.chaos.set([v.x * r * 1.5, v.y * r, v.z * r * 0.7], i * 3);
      this.delay[i] = random() * 0.45;
    }
    this.targets = shapes.map((s) => this.toTarget(s, random));
    // Both plans keep the same block order, so switching slides blocks across instead of shuffling them.
    const order = seeded(99);
    this.targets[end] = this.toTarget(shapes[end], order);
    this.altPayment = this.toTarget(alt, seeded(99));

    const geometry = new RoundedBoxGeometry(1, 1, 1, 2, 0.12);
    const material = new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.02 });
    this.mesh = new THREE.InstancedMesh(geometry, material, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    if (still) this.intro = 1;

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
  }

  /** Spreads a shape over all blocks. Blocks the shape doesn't need drift around it as small debris. */
  private toTarget(shape: Block[], random: () => number): Target {
    const n = this.count;
    const slots = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    const target: Target = { position: new Float32Array(n * 3), size: new Float32Array(n), color: new Float32Array(n * 3) };
    const color = new THREE.Color();
    slots.forEach((slot, k) => {
      const b = shape[k];
      if (b) {
        target.position.set([b.x, b.y, b.z], slot * 3);
        target.size[slot] = b.size * 0.94;
        color.set(b.color).toArray(target.color, slot * 3);
      } else {
        const visible = k - shape.length < 40;
        const angle = random() * Math.PI * 2;
        const r = 5 + random() * 3;
        target.position.set([Math.cos(angle) * r, Math.sin(angle) * r * 0.85, (random() - 0.5) * 5], slot * 3);
        target.size[slot] = visible ? 0.06 + random() * 0.14 : 0;
        color.set(shape[(k * 7) % shape.length].color).toArray(target.color, slot * 3);
      }
    });
    return target;
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.position.z = 24;
    this.camera.updateProjectionMatrix();
    const viewH = 2 * 24 * Math.tan((15 * Math.PI) / 180);
    const viewW = viewH * this.camera.aspect;
    this.wide = w >= 900;
    if (this.wide) {
      this.group.position.set(viewW * 0.225, -0.1, 0);
      this.group.scale.setScalar(Math.min(1.02, (viewW * 0.46) / 9.2));
    } else {
      this.group.position.set(0, viewH * 0.225, 0);
      this.group.scale.setScalar(Math.min(0.58, (viewW * 0.8) / 9.4));
    }
    if (!this.running) this.draw(0);
  }

  setScene(at: number) {
    this.sceneAt = this.still ? Math.round(at) : at;
    if (this.still) this.draw(0);
  }

  setPlan(index: number) {
    this.planGoal = index;
    if (this.still) {
      this.planMix = index;
      this.draw(0);
    }
  }

  setPointer(x: number, y: number) {
    this.pointer.set(x, y);
    this.pointerActive = true;
  }

  clearPointer() {
    this.pointerActive = false;
  }

  start() {
    if (this.running || this.still) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.draw(dt);
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  private matrix = new THREE.Matrix4();
  private quaternion = new THREE.Quaternion();
  private vector = new THREE.Vector3();
  private scaleVector = new THREE.Vector3();
  private axisVector = new THREE.Vector3();
  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane();
  private hit = new THREE.Vector3();

  private draw(dt: number) {
    this.clock += dt;
    this.intro = Math.min(1, this.intro + dt / 2.6);
    this.planMix += clamp(this.planGoal - this.planMix, -dt / 1.1, dt / 1.1);

    const last = this.targets.length - 1;
    const at = clamp(this.sceneAt, 0, last);
    const from = Math.min(Math.floor(at), last - 1);
    const progress = clamp((at - from - 0.2) / 0.6);
    const pose = smooth(progress);

    const goalX = this.pointerActive ? this.pointer.x : 0;
    const goalY = this.pointerActive ? this.pointer.y : 0;
    const follow = 1 - Math.exp(-dt * 4);
    this.lean.x += (goalX - this.lean.x) * follow;
    this.lean.y += (goalY - this.lean.y) * follow;
    const [ax, ay] = POSES[from];
    const [bx, by] = POSES[from + 1];
    this.group.rotation.set(
      ax + (bx - ax) * pose - this.lean.y * 0.16 + Math.sin(this.clock * 0.6) * 0.03,
      ay + (by - ay) * pose + this.lean.x * 0.28 + Math.sin(this.clock * 0.45) * 0.09 + (1 - smooth(this.intro)) * 0.7,
      0,
    );
    this.group.updateMatrixWorld();

    // Where the pointer touches the object, in the object's own space.
    let touching = false;
    if (this.pointerActive && !this.still) {
      this.ray.setFromCamera(this.pointer, this.camera);
      this.plane.setFromNormalAndCoplanarPoint(
        this.vector.set(0, 0, 1).applyQuaternion(this.group.quaternion),
        this.group.position,
      );
      touching = this.ray.ray.intersectPlane(this.plane, this.hit) !== null;
      if (touching) this.group.worldToLocal(this.hit);
    }

    const a = this.targets[from];
    const b = this.targets[from + 1];
    const alt = this.altPayment;
    const colors = this.mesh.instanceColor!.array as Float32Array;
    const spring = 1 - Math.exp(-dt * 7);

    for (let i = 0; i < this.count; i++) {
      const k = i * 3;
      const t = smooth(clamp((progress - this.delay[i]) / 0.55));
      const built = 1 - Math.pow(1 - clamp((this.intro - this.delay[i] * 0.9) / 0.6), 4);
      const plan = from + 1 === last ? smooth(clamp((this.planMix - this.delay[i]) / 0.55)) : 0;
      const arc = Math.sin(Math.PI * t) * 3.2 + Math.sin(Math.PI * plan) * 0.9;

      let distanceSq = 0;
      for (let d = 0; d < 3; d++) {
        const end = b.position[k + d] + (alt.position[k + d] - b.position[k + d]) * plan;
        let p = a.position[k + d] + (end - a.position[k + d]) * t;
        p += this.axis[k + d] * arc;
        // The loose blocks start on the side away from the headline, so it can be read from the first moment.
        let loosePlace = this.chaos[k + d];
        if (this.wide && d === 0) loosePlace = loosePlace * 0.5 + 4;
        if (!this.wide && d === 1) loosePlace = Math.abs(loosePlace) - 3;
        p = loosePlace + (p - loosePlace) * built;
        this.vector.setComponent(d, p);
        const endColor = b.color[k + d] + (alt.color[k + d] - b.color[k + d]) * plan;
        colors[k + d] = a.color[k + d] + (endColor - a.color[k + d]) * t;
        if (d < 2) distanceSq += (p - this.hit.getComponent(d)) ** 2;
      }

      // Blocks step aside for the pointer and spring back.
      const force = touching && distanceSq < 3.2 ? (1 - distanceSq / 3.2) ** 2 : 0;
      const distance = Math.sqrt(distanceSq) || 1;
      const push = [
        ((this.vector.x - this.hit.x) / distance) * force * 0.9,
        ((this.vector.y - this.hit.y) / distance) * force * 0.9,
        force * (1.1 + this.axis[k] * 1.4),
      ];
      for (let d = 0; d < 3; d++) {
        this.pushed[k + d] += (push[d] - this.pushed[k + d]) * spring;
        this.vector.setComponent(d, this.vector.getComponent(d) + this.pushed[k + d]);
      }

      const endSize = b.size[i] + (alt.size[i] - b.size[i]) * plan;
      const size = a.size[i] + (endSize - a.size[i]) * t;
      const loose = size < 0.21 && size > 0 ? this.clock * 0.4 : 0;
      if (loose) this.vector.y += Math.sin(this.clock * 0.7 + i) * 0.18;
      this.axisVector.fromArray(this.axis, k);
      const turn = Math.sin(Math.PI * t) * 3 + (1 - built) * 5 + this.pushed[k + 2] * 1.1 + loose;
      this.quaternion.setFromAxisAngle(this.axisVector, turn);
      this.matrix.compose(this.vector, this.quaternion, this.scaleVector.setScalar(Math.max(size, 0.0001)));
      this.mesh.setMatrixAt(i, this.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.stop();
    this.observer.disconnect();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
