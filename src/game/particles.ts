import { MAX_PARTICLES } from './constants';

export const PARTICLE_KIND_SPARK = 0;
export const PARTICLE_KIND_SMOKE = 1;
export const PARTICLE_KIND_EMBER = 2;
export const PARTICLE_KIND_RING = 3;
export const PARTICLE_KIND_SHARD = 4;

/**
 * Zero-GC fixed-capacity ring-buffer particle pool.
 * Uses flat typed arrays so frame updates allocate zero objects.
 */
export class ParticlePool {
  private readonly capacity = MAX_PARTICLES;
  private cursor = 0;

  readonly active = new Uint8Array(this.capacity);
  readonly kind = new Uint8Array(this.capacity);
  readonly x = new Float32Array(this.capacity);
  readonly y = new Float32Array(this.capacity);
  readonly vx = new Float32Array(this.capacity);
  readonly vy = new Float32Array(this.capacity);
  readonly size = new Float32Array(this.capacity);
  readonly endSize = new Float32Array(this.capacity);
  readonly life = new Float32Array(this.capacity);
  readonly maxLife = new Float32Array(this.capacity);
  readonly drag = new Float32Array(this.capacity);
  readonly gravity = new Float32Array(this.capacity);
  readonly rot = new Float32Array(this.capacity);
  readonly vRot = new Float32Array(this.capacity);
  readonly color: string[] = new Array<string>(this.capacity).fill('#F8D47A');

  clear(): void {
    this.active.fill(0);
    this.cursor = 0;
  }

  emit(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    endSize: number,
    maxLife: number,
    color: string,
    kind = PARTICLE_KIND_SPARK,
    drag = 3.2,
    gravity = 0,
    vRot = 0
  ): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.capacity;

    this.active[i] = 1;
    this.kind[i] = kind;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.size[i] = size;
    this.endSize[i] = endSize;
    this.life[i] = maxLife;
    this.maxLife[i] = maxLife;
    this.drag[i] = drag;
    this.gravity[i] = gravity;
    this.rot[i] = Math.random() * Math.PI * 2;
    this.vRot[i] = vRot;
    this.color[i] = color;
  }

  burst(
    x: number,
    y: number,
    count: number,
    speedMin: number,
    speedMax: number,
    colorA: string,
    colorB: string,
    sizeMin = 2.5,
    sizeMax = 6,
    lifeMin = 0.24,
    lifeMax = 0.52,
    kind = PARTICLE_KIND_SPARK,
    baseAngle = 0,
    spread = Math.PI * 2
  ): void {
    for (let i = 0; i < count; i++) {
      const a = baseAngle + (Math.random() - 0.5) * spread;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const sz = sizeMin + Math.random() * (sizeMax - sizeMin);
      const lf = lifeMin + Math.random() * (lifeMax - lifeMin);
      const col = i % 2 === 0 ? colorA : colorB;
      this.emit(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        sz,
        kind === PARTICLE_KIND_SMOKE ? sz * 2.1 : 0.4,
        lf,
        col,
        kind,
        kind === PARTICLE_KIND_SMOKE ? 2.2 : 3.8,
        kind === PARTICLE_KIND_EMBER ? -42 : 0,
        (Math.random() - 0.5) * 9
      );
    }
  }

  update(dt: number): void {
    const cap = this.capacity;
    for (let i = 0; i < cap; i++) {
      if (this.active[i] === 0) continue;
      const nextLife = this.life[i] - dt;
      if (nextLife <= 0) {
        this.active[i] = 0;
        continue;
      }
      this.life[i] = nextLife;
      const dampFactor = Math.exp(-this.drag[i] * dt);
      this.vx[i] *= dampFactor;
      this.vy[i] = this.vy[i] * dampFactor + this.gravity[i] * dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.rot[i] += this.vRot[i] * dt;
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    const cap = this.capacity;
    for (let i = 0; i < cap; i++) {
      if (this.active[i] === 0) continue;
      const t = 1 - this.life[i] / this.maxLife[i];
      const alpha = Math.max(0, 1 - t * t);
      const r = this.size[i] + (this.endSize[i] - this.size[i]) * t;
      if (r <= 0.25 || alpha <= 0.02) continue;

      ctx.globalAlpha = this.kind[i] === PARTICLE_KIND_SMOKE ? alpha * 0.48 : alpha;
      const k = this.kind[i];
      const px = this.x[i];
      const py = this.y[i];

      if (k === PARTICLE_KIND_SHARD) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(this.rot[i]);
        ctx.fillStyle = this.color[i];
        ctx.beginPath();
        ctx.moveTo(r * 1.4, 0);
        ctx.lineTo(-r * 0.8, r * 0.65);
        ctx.lineTo(-r * 0.8, -r * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (k === PARTICLE_KIND_SPARK) {
        ctx.save();
        const ang = Math.atan2(this.vy[i], this.vx[i]);
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.fillStyle = this.color[i];
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.65, Math.max(1.1, r * 0.55), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = this.color[i];
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
