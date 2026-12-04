/**
 * 手機橫向時顯示「請轉回直向」提示，並回報目前是否該暫停遊戲。
 * 電腦（沒有觸控）不受影響：橫向螢幕只是兩側留黑邊。
 */
export function watchOrientation(hint: HTMLElement, onChange: (blocked: boolean) => void): void {
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const landscape = window.matchMedia('(orientation: landscape)');

  const update = (): void => {
    const blocked = isTouch && landscape.matches;
    hint.hidden = !blocked;
    onChange(blocked);
  };

  landscape.addEventListener('change', update);
  update();
}
