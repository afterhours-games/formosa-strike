/**
 * 物件池：子彈、敵人、粒子重複使用，避免一直產生新物件造成卡頓。
 *
 * 用法：
 *   const o = pool.spawn();   // 拿一個物件，呼叫端負責重設所有欄位
 *   o.dead = true;            // 不用了就標記
 *   pool.sweep();             // 每個 tick 結束時把標記的收回
 */
export class Pool<T extends { dead: boolean }> {
  /** 使用中的物件（可直接迭代） */
  readonly items: T[] = [];
  private readonly free: T[] = [];

  constructor(private readonly factory: () => T) {}

  spawn(): T {
    const o = this.free.pop() ?? this.factory();
    o.dead = false;
    this.items.push(o);
    return o;
  }

  /** 收回所有 dead 的物件。用「和最後一個交換」的方式刪除，不用搬移整個陣列。 */
  sweep(): void {
    const items = this.items;
    for (let i = items.length - 1; i >= 0; i--) {
      const o = items[i]!;
      if (!o.dead) continue;
      const last = items.pop()!;
      if (i < items.length) items[i] = last;
      this.free.push(o);
    }
  }

  clear(): void {
    for (const o of this.items) {
      o.dead = true;
      this.free.push(o);
    }
    this.items.length = 0;
  }

  get count(): number {
    return this.items.length;
  }
}
