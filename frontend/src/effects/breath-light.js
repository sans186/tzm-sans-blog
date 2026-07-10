/**
 * 呼吸灯特效
 * init() / destroy()
 *
 * 查找 base.html 中预置的 .breath-light-top / .breath-light-bottom 元素。
 * CSS animation 由 anime-theme.css 处理。
 * 始终在所有页面运行。
 */

let topEl, bottomEl;

export function init() {
  if (topEl || bottomEl) return;

  topEl = document.querySelector('.breath-light-top');
  bottomEl = document.querySelector('.breath-light-bottom');

  // If not found in HTML, create them
  if (!topEl) {
    topEl = document.createElement('div');
    topEl.className = 'breath-light-top';
    document.body.appendChild(topEl);
  }
  if (!bottomEl) {
    bottomEl = document.createElement('div');
    bottomEl.className = 'breath-light-bottom';
    document.body.appendChild(bottomEl);
  }
}

export function destroy() {
  // Don't remove if they were in the HTML
  topEl = null;
  bottomEl = null;
}
