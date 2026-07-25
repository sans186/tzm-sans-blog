/**
 * 樱花飘落特效 — 基于 sakura-js (DOM CSS Animations)
 * init(container) / destroy() / setVisible(visible)
 */
import 'sakura-js/dist/sakura.css';

// ── sakura-js core (inlined as ES module) ──────────────────────────
const Sakura = function (selector, options) {
  if (typeof selector === 'undefined') {
    throw new Error('No selector present. Define an element.');
  }

  this.el = document.querySelector(selector);

  const defaults = {
    className: 'sakura',
    fallSpeed: 1,
    maxSize: 14,
    minSize: 10,
    delay: 300,
    colors: [
      {
        gradientColorStart: 'rgba(255, 183, 197, 0.9)',
        gradientColorEnd: 'rgba(255, 197, 208, 0.9)',
        gradientColorDegree: 120,
      },
    ],
  };

  const extend = function (originalObj, newObj) {
    Object.keys(originalObj).forEach((key) => {
      if (newObj && Object.prototype.hasOwnProperty.call(newObj, key)) {
        originalObj[key] = newObj[key];
      }
    });
    return originalObj;
  };

  this.settings = extend(defaults, options);
  this.el.style.overflowX = 'hidden';

  function randomArrayElem(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  const prefixes = ['webkit', 'moz', 'MS', 'o', ''];
  function PrefixedEvent(element, type, callback) {
    for (let p = 0; p < prefixes.length; p += 1) {
      let animType = type;
      if (!prefixes[p]) {
        animType = type.toLowerCase();
      }
      element.addEventListener(prefixes[p] + animType, callback, false);
    }
  }

  function elementInViewport(el) {
    const rect = el.getBoundingClientRect();
    return (
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
      rect.right <= (window.innerWidth || document.documentElement.clientWidth)
    );
  }

  this.createPetal = () => {
    if (this.el.dataset.sakuraAnimId) {
      setTimeout(() => {
        window.requestAnimationFrame(this.createPetal);
      }, this.settings.delay);
    }

    const animationNames = {
      blowAnimations: ['blow-soft-left', 'blow-medium-left'],
      swayAnimations: ['sway-0', 'sway-1', 'sway-2', 'sway-3', 'sway-4', 'sway-5', 'sway-6', 'sway-7', 'sway-8'],
    };

    const blowAnimation = randomArrayElem(animationNames.blowAnimations);
    const swayAnimation = randomArrayElem(animationNames.swayAnimations);
    const fallTime =
      (document.documentElement.clientHeight * 0.007 + Math.round(Math.random() * 5)) *
      this.settings.fallSpeed;

    const animationsArr = [
      `fall ${fallTime}s linear 0s 1`,
      `${blowAnimation} ${(fallTime > 30 ? fallTime : 30) - 20 + randomInt(0, 20)}s linear 0s infinite`,
      `${swayAnimation} ${randomInt(2, 4)}s linear 0s infinite`,
    ];
    const animations = animationsArr.join(', ');

    const petal = document.createElement('div');
    petal.classList.add(this.settings.className);
    const height = randomInt(this.settings.minSize, this.settings.maxSize);
    const width = height - Math.floor(randomInt(0, this.settings.minSize) / 3);

    const color = randomArrayElem(this.settings.colors);
    petal.style.background = `linear-gradient(${color.gradientColorDegree}deg, ${color.gradientColorStart}, ${color.gradientColorEnd})`;
    petal.style.webkitAnimation = animations;
    petal.style.animation = animations;
    petal.style.borderRadius = `${randomInt(
      this.settings.maxSize,
      this.settings.maxSize + Math.floor(Math.random() * 10),
    )}px ${randomInt(1, Math.floor(width / 4))}px`;
    petal.style.height = `${height}px`;
    // Start from the right side, heading left (top-right → bottom-left)
    petal.style.left = `${document.documentElement.clientWidth * 0.4 + Math.random() * document.documentElement.clientWidth * 0.7}px`;
    petal.style.marginTop = `${-(Math.floor(Math.random() * 20) + 15)}px`;
    petal.style.width = `${width}px`;

    PrefixedEvent(petal, 'AnimationEnd', () => {
      if (!elementInViewport(petal)) {
        petal.remove();
      }
    });

    PrefixedEvent(petal, 'AnimationIteration', () => {
      if (!elementInViewport(petal)) {
        petal.remove();
      }
    });

    this.el.appendChild(petal);
  };

  this.el.setAttribute(
    'data-sakura-anim-id',
    window.requestAnimationFrame(this.createPetal),
  );
};

Sakura.prototype.start = function () {
  const animId = this.el.dataset.sakuraAnimId;
  if (!animId) {
    this.el.setAttribute(
      'data-sakura-anim-id',
      window.requestAnimationFrame(this.createPetal),
    );
  } else {
    throw new Error('Sakura is already running.');
  }
};

Sakura.prototype.stop = function (graceful = false) {
  const animId = this.el.dataset.sakuraAnimId;
  if (animId) {
    window.cancelAnimationFrame(animId);
    this.el.setAttribute('data-sakura-anim-id', '');
  }

  if (!graceful) {
    setTimeout(() => {
      const petals = document.getElementsByClassName(this.settings.className);
      while (petals.length > 0) {
        petals[0].parentNode.removeChild(petals[0]);
      }
    }, this.settings.delay + 50);
  }
};

// ── Wrapper ─────────────────────────────────────────────────────────
let sakuraInstance = null;
let wrapperEl = null;
const WRAPPER_ID = 'sakura-wrapper';

function readConfig() {
  const style = getComputedStyle(document.documentElement);
  const get = (name, fallback) => {
    const val = style.getPropertyValue(name).trim();
    return val ? parseFloat(val) : fallback;
  };
  return {
    density: get('--sakura-density', 0.6),
    minSize: get('--sakura-size-min', 6),
    maxSize: get('--sakura-size-max', 20),
    speed: get('--sakura-speed', 0.7),
  };
}

export function init(container) {
  if (sakuraInstance) return;

  const parent = container || document.body;

  wrapperEl = document.createElement('div');
  wrapperEl.id = WRAPPER_ID;
  wrapperEl.style.cssText =
    'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:8;overflow-x:hidden;';
  parent.appendChild(wrapperEl);

  const cfg = readConfig();
  const delay = Math.round(300 / Math.max(0.1, cfg.density));
  const fallSpeed = Math.max(0.3, 2 - cfg.speed);

  sakuraInstance = new Sakura(`#${WRAPPER_ID}`, {
    fallSpeed,
    maxSize: cfg.maxSize,
    minSize: cfg.minSize,
    delay,
    colors: [
      {
        gradientColorStart: 'rgba(255, 183, 197, 0.9)',
        gradientColorEnd: 'rgba(255, 197, 208, 0.9)',
        gradientColorDegree: 120,
      },
      {
        gradientColorStart: 'rgba(255, 189, 189, 0.9)',
        gradientColorEnd: 'rgba(227, 170, 181, 0.9)',
        gradientColorDegree: 120,
      },
      {
        gradientColorStart: 'rgba(212, 152, 163, 0.85)',
        gradientColorEnd: 'rgba(242, 185, 196, 0.85)',
        gradientColorDegree: 120,
      },
    ],
  });
}

export function destroy() {
  if (sakuraInstance) {
    sakuraInstance.stop(false);
    sakuraInstance = null;
  }
  if (wrapperEl && wrapperEl.parentNode) {
    wrapperEl.parentNode.removeChild(wrapperEl);
  }
  wrapperEl = null;
}

export function setVisible(visible) {
  if (wrapperEl) {
    wrapperEl.style.display = visible ? '' : 'none';
  }
}
