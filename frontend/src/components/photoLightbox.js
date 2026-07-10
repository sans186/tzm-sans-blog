/**
 * 相册照片灯箱 — Alpine 组件
 * 点击照片放大查看，左右箭头切换
 */
export default () => ({
  show: false,
  currentSrc: '',
  currentCaption: '',
  _photos: [],

  init() {
    // 收集页面上所有照片数据用于前后切换
    this.$nextTick(() => {
      const imgs = this.$el.querySelectorAll('img[src*="gallery/photos"]');
      this._photos = Array.from(imgs).map(img => ({
        src: img.src,
        caption: img.alt || ''
      }));
    });
  },

  destroy() {
    document.body.style.overflow = '';
  },

  get hasMultiple() {
    return this._photos.length > 1;
  },

  open(src, caption) {
    this.currentSrc = src;
    this.currentCaption = caption;
    this.show = true;
    document.body.style.overflow = 'hidden';
  },

  close() {
    this.show = false;
    document.body.style.overflow = '';
  },

  prev() {
    const idx = this._photos.findIndex(p => p.src === this.currentSrc);
    if (idx > 0) {
      const p = this._photos[idx - 1];
      this.currentSrc = p.src;
      this.currentCaption = p.caption;
    }
  },

  next() {
    const idx = this._photos.findIndex(p => p.src === this.currentSrc);
    if (idx < this._photos.length - 1) {
      const p = this._photos[idx + 1];
      this.currentSrc = p.src;
      this.currentCaption = p.caption;
    }
  },

  handleKeydown(e) {
    if (!this.show) return;
    if (e.key === 'Escape') this.close();
    if (e.key === 'ArrowLeft') this.prev();
    if (e.key === 'ArrowRight') this.next();
  }
});
