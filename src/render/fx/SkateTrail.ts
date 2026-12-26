import { FIELD_VIEW } from '../../config';
import * as T from 'three';
import type { PlayerBody } from '../../player/motion/Physics';

const capacity = FIELD_VIEW.skateParticles,
  duration = FIELD_VIEW.skateLifetime;

/** 一次提交绘制两道轮滑冰屑。脱鞋、离开地面或切换场景时不再添加。 */
export class SkateTrail {
  private mesh = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ color: 0x96fffa, transparent: true, opacity: 0.82, depthWrite: false }),
    capacity,
  );
  private flakes = Array.from({ length: capacity }, () => ({ x: 0, y: 0, z: 0, t: 0 }));
  private tmp = new T.Object3D();
  private cursor = 0;
  private time = 0;
  constructor(scene: T.Scene) {
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  reset() {
    this.mesh.visible = false;
    for (const f of this.flakes) f.t = 0;
  }
  update(dt: number, b: PlayerBody, enabled: boolean) {
    if (!enabled) {
      if (this.mesh.visible) this.reset();
      return;
    }
    this.time -= dt;
    if (b.skating && b.onGround && !b.driving && !b.skateFallT && Math.hypot(b.vx, b.vz) > 1.5 && this.time <= 0) {
      this.time = 0.029;
      for (const side of [-1, 1]) {
        const f = this.flakes[this.cursor++ % capacity];
        const s = Math.sin(b.yaw),
          c = Math.cos(b.yaw);
        f.x = b.x + c * 0.15 * side + s * 0.12;
        f.z = b.z - s * 0.15 * side + c * 0.12;
        f.y = b.y + 0.065;
        f.t = duration;
      }
    }
    let n = 0;
    for (const f of this.flakes) {
      if (f.t <= 0) continue;
      const life = f.t / duration;
      this.tmp.position.set(f.x, f.y + (1 - life) * 0.12, f.z);
      this.tmp.rotation.set(life * 3, life * 2, life * 3);
      this.tmp.scale.setScalar(life * 0.068);
      this.tmp.updateMatrix();
      this.mesh.setMatrixAt(n++, this.tmp.matrix);
      f.t -= dt;
    }
    this.mesh.visible = n > 0;
    this.mesh.count = n;
    if (n) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
