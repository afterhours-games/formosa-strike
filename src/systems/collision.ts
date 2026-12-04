/** 兩個矩形（以中心點和寬高表示）是否重疊 */
export function boxesOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return Math.abs(ax - bx) * 2 < aw + bw && Math.abs(ay - by) * 2 < ah + bh;
}

/** 圓形和矩形（以中心點和寬高表示）是否重疊 */
export function circleBoxOverlap(
  cx: number,
  cy: number,
  r: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  const dx = Math.max(Math.abs(cx - bx) - bw / 2, 0);
  const dy = Math.max(Math.abs(cy - by) - bh / 2, 0);
  return dx * dx + dy * dy < r * r;
}
