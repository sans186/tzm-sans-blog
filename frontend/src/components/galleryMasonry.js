/**
 * 拍立得相册布局 — Alpine 组件
 * 随机倾斜角度 + 错落排列 + hover 回正
 */
export default () => ({
  cards: [],

  init() {
    this.$nextTick(() => {
      const items = this.$el.querySelectorAll('.polaroid-card');
      this.cards = Array.from(items).map((el, i) => {
        const tilt = (Math.random() * 6 - 3).toFixed(1);
        const offset = (Math.random() * 12 - 6).toFixed(0);
        el.style.setProperty('--tilt', `${tilt}deg`);
        el.style.setProperty('--offset', `${offset}px`);
        el.style.transform = `rotate(${tilt}deg) translateY(${offset}px)`;
        el.style.animationDelay = `${i * 0.05}s`;
        return { el, tilt, offset };
      });
    });
  },

  straighten(el) {
    el.style.transform = 'rotate(0deg) translateY(0px) scale(1.05)';
    el.style.zIndex = '10';
  },

  restore(el, index) {
    const card = this.cards[index];
    if (card) {
      el.style.transform = `rotate(${card.tilt}deg) translateY(${card.offset}px)`;
    }
    el.style.zIndex = '';
  }
});
