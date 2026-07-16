/**
 * 艺术画墙 — 无限可拖动软木板
 * 世界单元平铺 + DOM 池回收 + 惯性拖拽
 */
const PIN_SRC = '/static/painting/pin.png';
const POOL_SIZE = 40;
const DRAG_THRESHOLD = 5;
const FRICTION = 0.92;
const MIN_VELOCITY = 0.3;

export function init(container, paintings) {
  if (!paintings.length) return;
  console.log('[ArtWall] init called, paintings:', paintings.length,
    'container:', container.offsetWidth + 'x' + container.offsetHeight,
    'viewport:', window.innerWidth + 'x' + window.innerHeight);

  // 画作宽度：目标约 5 列
  const calcPaintingWidth = () =>
    Math.max(110, Math.min(window.innerWidth * 0.19, 240));

  // 世界单元大小：目标密度 ~10 幅/屏
  const calcUnitSize = () => {
    const area = (paintings.length / 10) * window.innerWidth * window.innerHeight;
    return Math.sqrt(area);
  };

  // 确定性伪随机 — 同一页面内结果一致，不同页面访问不同
  const PAGE_SEED = Math.random() * 10000;
  function prng(id, offset) {
    const x = Math.sin(id * 9301 + PAGE_SEED * 49297 + offset * 7919) * 233280;
    return x - Math.floor(x);
  }

  let unitSize = calcUnitSize();
  let paintingWidth = calcPaintingWidth();

  // ---- 扰动网格布局 ----
  function layoutPaintings() {
    const cols = Math.max(1, Math.round(unitSize / (paintingWidth * 1.55)));
    const rows = Math.ceil(paintings.length / cols);
    const cellW = unitSize / cols;
    const cellH = unitSize / rows;

    paintings.forEach((p, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      p._x = (col + 0.5) * cellW + (prng(p.id, 0) - 0.5) * cellW * 0.3;
      p._y = (row + 0.5) * cellH + (prng(p.id, 1) - 0.5) * cellH * 0.3;
      p._rotation = (prng(p.id, 2) - 0.5) * 12;
      p._w = paintingWidth;
    });
  }

  layoutPaintings();

  // ---- 构建 DOM 池 ----
  function buildPaintingEl() {
    const a = document.createElement('a');
    a.className = 'art-wall-painting';
    a.style.cssText =
      'position:absolute;will-change:transform;cursor:pointer;text-decoration:none;display:none;';
    a.href = '';

    const pinTL = pinImg('tl');
    const pinTR = pinImg('tr');
    const pinBL = pinImg('bl');
    const pinBR = pinImg('br');

    const frame = document.createElement('div');
    frame.className = 'art-frame-inner';
    frame.style.cssText =
      'background:#faf8f5;padding:5px 5px 8px 5px;' +
      'box-shadow:2px 3px 8px rgba(0,0,0,0.25),0 0 0 1px rgba(0,0,0,0.06);' +
      'border-radius:1px;';

    const img = document.createElement('img');
    img.className = 'art-img';
    img.style.cssText = 'display:block;width:100%;height:auto;';
    img.alt = '';
    // 图片加载完成后触发重排（因为加载前高度为 0）
    img.onload = () => render();
    img.onerror = () => render();

    frame.appendChild(img);
    a.appendChild(frame);
    a.appendChild(pinTL);
    a.appendChild(pinTR);
    a.appendChild(pinBL);
    a.appendChild(pinBR);

    return a;
  }

  function pinImg(cls) {
    const img = document.createElement('img');
    img.className = 'art-pin ' + cls;
    img.src = PIN_SRC;
    img.alt = '';
    img.style.cssText =
      'position:absolute;width:22px;height:22px;pointer-events:none;z-index:2;';
    // 各角定位 + 旋转方向
    const cfg = {
      tl: { top: '-6px', left: '-6px', transform: 'rotate(-30deg)' },
      tr: { top: '-6px', right: '-6px', transform: 'rotate(30deg)' },
      bl: { bottom: '-6px', left: '-6px', transform: 'rotate(-150deg)' },
      br: { bottom: '-6px', right: '-6px', transform: 'rotate(150deg)' },
    }[cls];
    Object.assign(img.style, cfg);
    return img;
  }

  const pool = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    const el = buildPaintingEl();
    container.appendChild(el);
    pool.push({ el, paintingIdx: -1, tileX: 0, tileY: 0 });
  }

  // ---- 状态 ----
  let offsetX = Math.random() * unitSize;
  let offsetY = Math.random() * unitSize;
  let velocityX = 0;
  let velocityY = 0;
  let pointerDown = false;
  let dragMoved = false;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let rafId = null;

  // ---- 可见瓦片计算 ----
  function getVisibleTiles() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = paintingWidth * 2;

    const minTX = Math.floor((offsetX - margin) / unitSize);
    const maxTX = Math.ceil((offsetX + vw + margin) / unitSize);
    const minTY = Math.floor((offsetY - margin) / unitSize);
    const maxTY = Math.ceil((offsetY + vh + margin) / unitSize);

    const tiles = [];
    for (let tx = minTX; tx <= maxTX; tx++) {
      for (let ty = minTY; ty <= maxTY; ty++) {
        for (let pi = 0; pi < paintings.length; pi++) {
          tiles.push({ pi, tx, ty });
        }
      }
    }
    return tiles;
  }

  // ---- 渲染 ----
  function render() {
    const tiles = getVisibleTiles();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = paintingWidth;

    // 当前池分配状态
    const assigned = new Map();
    for (let i = 0; i < pool.length; i++) {
      if (pool[i].paintingIdx >= 0) {
        assigned.set(`${pool[i].paintingIdx}:${pool[i].tileX}:${pool[i].tileY}`, i);
      }
    }

    // 仅保留视口内的瓦片
    const visible = tiles.filter((t) => {
      const px = t.tx * unitSize + paintings[t.pi]._x - offsetX;
      const py = t.ty * unitSize + paintings[t.pi]._y - offsetY;
      return px > -margin && px < vw + margin && py > -margin && py < vh + margin;
    });

    const used = new Set();
    const unassigned = [];

    for (const t of visible) {
      const key = `${t.pi}:${t.tx}:${t.ty}`;
      if (assigned.has(key)) {
        used.add(assigned.get(key));
        assigned.delete(key);
      } else {
        unassigned.push(t);
      }
    }

    // 回收离开视口的节点 + 从未使用的节点
    const free = [];
    for (let i = 0; i < pool.length; i++) {
      if (!used.has(i)) {
        if (pool[i].paintingIdx >= 0) {
          pool[i].paintingIdx = -1;
        }
        free.push(i);
      }
    }

    // 分配新瓦片到空闲节点
    for (const t of unassigned) {
      const fi = free.pop();
      if (fi === undefined) break;
      const node = pool[fi];
      node.paintingIdx = t.pi;
      node.tileX = t.tx;
      node.tileY = t.ty;
      const p = paintings[t.pi];
      node.el.href = `/art/${p.id}/`;
      node.el.querySelector('.art-img').src = p.image_url;
      node.el.querySelector('.art-img').alt = p.title;
      used.add(fi);
    }

    // 定位活跃节点
    for (const i of used) {
      const node = pool[i];
      const p = paintings[node.paintingIdx];
      const px = node.tileX * unitSize + p._x - offsetX;
      const py = node.tileY * unitSize + p._y - offsetY;
      node.el.style.transform = `translate(${px}px, ${py}px) rotate(${p._rotation}deg)`;
      node.el.style.width = p._w + 'px';
      node.el.style.display = '';
    }

    // 隐藏未使用节点
    for (let i = 0; i < pool.length; i++) {
      if (!used.has(i)) pool[i].el.style.display = 'none';
    }
  }

  // ---- 动画循环 ----
  function animate() {
    if (!pointerDown) {
      const speed = Math.abs(velocityX) + Math.abs(velocityY);
      if (speed > MIN_VELOCITY) {
        offsetX += velocityX;
        offsetY += velocityY;
        velocityX *= FRICTION;
        velocityY *= FRICTION;
        render();
      } else {
        velocityX = 0;
        velocityY = 0;
        rafId = null;
        return;
      }
    }
    rafId = requestAnimationFrame(animate);
  }

  function startAnim() {
    if (!rafId) rafId = requestAnimationFrame(animate);
  }

  // ---- 事件处理器引用（用于销毁时解绑） ----
  function onPointerDown(e) {
    if (e.button !== 0) return;
    pointerDown = true;
    dragMoved = false;
    startX = e.clientX;
    startY = e.clientY;
    lastX = e.clientX;
    lastY = e.clientY;
    velocityX = 0;
    velocityY = 0;
    container.setPointerCapture(e.pointerId);
    container.style.cursor = 'grabbing';
    startAnim();
  }

  function onPointerMove(e) {
    if (!pointerDown) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (Math.abs(e.clientX - startX) + Math.abs(e.clientY - startY) > DRAG_THRESHOLD) {
      dragMoved = true;
    }
    offsetX -= dx;
    offsetY -= dy;
    velocityX = -dx;
    velocityY = -dy;
    lastX = e.clientX;
    lastY = e.clientY;
    render();
  }

  function onPointerUp(e) {
    pointerDown = false;
    container.style.cursor = 'grab';

    if (!dragMoved) {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const link = el && el.closest('.art-wall-painting');
      if (link && link.href) {
        link.click();
      }
    }
  }

  let resizeTimer;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      unitSize = calcUnitSize();
      paintingWidth = calcPaintingWidth();
      layoutPaintings();
      for (const node of pool) node.paintingIdx = -1;
      render();
    }, 200);
  }

  container.addEventListener('pointerdown', onPointerDown);
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerup', onPointerUp);
  window.addEventListener('resize', onResize);

  // ---- 启动 ----
  container.style.cursor = 'grab';
  container.style.overflow = 'hidden';
  container.style.touchAction = 'none';
  render();

  // 暴露清理引用在 container 上，供 destroy 使用
  container._artWallCleanup = function () {
    container.removeEventListener('pointerdown', onPointerDown);
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('resize', onResize);
    if (rafId) cancelAnimationFrame(rafId);
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    container.style.cursor = '';
    container.style.overflow = '';
    container.style.touchAction = '';
    delete container._artWallCleanup;
  };
}

/**
 * 销毁画墙，解绑事件、清理 DOM
 */
export function destroy(container) {
  if (container._artWallCleanup) {
    container._artWallCleanup();
  }
}