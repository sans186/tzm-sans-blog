/**
 * Song Admin — NCM 搜索自动填充
 * 动态注入搜索面板到 Django Admin 表单，无需自定义模板
 */
(function () {
  'use strict';

  const PANEL_HTML = `
    <div id="ncm-search-panel" style="
      background: #faf5ff; border: 1px solid #e9d5ff; border-radius: 8px;
      padding: 16px; margin-bottom: 20px;
    ">
      <h3 style="margin:0 0 8px; font-size:14px; color:#7c3aed;">
        &#x1F3B5; 网易云音乐搜索 (NetEase Cloud Music Search)
      </h3>
      <p style="margin:0 0 10px; font-size:12px; color:#a78bfa;">
        输入歌名搜索，选中后自动填充所有字段（含歌词和封面）
      </p>
      <div style="display:flex; gap:8px; margin-bottom:10px;">
        <input id="ncm-search-input" type="text" placeholder="输入歌名..."
               style="flex:1; padding:6px 10px; border:1px solid #d1d5db; border-radius:6px; font-size:13px;">
        <button id="ncm-search-btn" type="button"
                style="padding:6px 16px; background:#7c3aed; color:#fff; border:none;
                       border-radius:6px; cursor:pointer; font-size:13px; white-space:nowrap;">
          搜索
        </button>
      </div>
      <div id="ncm-search-results"></div>
      <p id="ncm-hint" style="margin:4px 0 0; font-size:11px; color:#9ca3af; display:none;">
        需要先在服务器上启动 NeteaseCloudMusicApi: <code>node app.js</code> (默认端口 3000)
      </p>
    </div>
  `;

  function init() {
    // 找到 admin 表单容器
    const form = document.getElementById('song_form');
    const contentMain = document.querySelector('#content-main form') || document.querySelector('.change-form');
    const insertTarget = form || contentMain;
    if (!insertTarget) return;

    // 注入搜索面板
    const fieldset = insertTarget.querySelector('fieldset.module') || insertTarget.firstElementChild;
    if (!fieldset) return;
    fieldset.insertAdjacentHTML('beforebegin', PANEL_HTML);

    // 绑定事件
    const btn = document.getElementById('ncm-search-btn');
    const input = document.getElementById('ncm-search-input');
    const results = document.getElementById('ncm-search-results');
    const hint = document.getElementById('ncm-hint');
    if (!btn || !input) return;

    // 回车也触发搜索
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); btn.click(); }
    });

    btn.addEventListener('click', async () => {
      const keyword = input.value.trim();
      if (!keyword) return;

      btn.disabled = true;
      btn.textContent = '搜索中...';
      results.innerHTML = '<p style="color:#9ca3af; font-size:13px;">搜索中...</p>';

      try {
        const resp = await fetch(`/api/music/search/?q=${encodeURIComponent(keyword)}`);
        const data = await resp.json();
        renderResults(data.songs || []);
      } catch (e) {
        results.innerHTML = '<p style="color:#ef4444; font-size:13px;">搜索失败，NCM API 未启动</p>';
        hint.style.display = 'block';
      } finally {
        btn.disabled = false;
        btn.textContent = '搜索';
      }
    });

    function renderResults(songs) {
      if (!songs.length) {
        results.innerHTML = '<p style="color:#9ca3af; font-size:13px;">无结果，换个关键词试试</p>';
        return;
      }
      results.innerHTML = songs.map(s => `
        <div class="ncm-result-item" data-ncm-id="${s.ncm_id}" style="
          padding:10px; border:1px solid #e5e7eb; margin:4px 0; border-radius:8px;
          cursor:pointer; display:flex; align-items:center; gap:12px;
          background:#fff; transition: all 0.15s;
        " onmouseenter="this.style.borderColor='#a78bfa';this.style.background='#faf5ff'"
           onmouseleave="this.style.borderColor='#e5e7eb';this.style.background='#fff'">
          <img src="${s.cover || ''}" style="
            width:52px; height:52px; border-radius:6px; object-fit:cover;
            background:#f3f4f6;
          " alt="" onerror="this.style.display='none'">
          <div style="flex:1; min-width:0;">
            <div style="font-weight:600; font-size:13px; color:#1f2937; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${escapeHtml(s.name)}
            </div>
            <div style="font-size:12px; color:#6b7280; margin-top:2px;">
              ${escapeHtml(s.artist)} · ${escapeHtml(s.album || '')}
            </div>
            <div style="font-size:11px; color:#9ca3af; margin-top:1px;">
              ID: ${s.ncm_id} · ${formatDuration(s.duration)}
            </div>
          </div>
        </div>
      `).join('');

      results.querySelectorAll('.ncm-result-item').forEach(item => {
        item.addEventListener('click', async () => {
          const ncmId = parseInt(item.dataset.ncmId);
          item.style.opacity = '0.6';
          item.style.pointerEvents = 'none';
          results.insertAdjacentHTML('beforeend',
            '<p style="color:#7c3aed; font-size:13px;">正在获取歌曲详情和歌词...</p>');

          try {
            const resp = await fetch('/api/music/ncm-fetch/', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCsrf(),
              },
              body: JSON.stringify({ ncm_id: ncmId })
            });
            const data = await resp.json();
            if (data.error) { alert('获取失败: ' + data.error); return; }
            fillForm(data);
            // 高亮成功
            results.innerHTML = '<p style="color:#16a34a; font-size:13px;">已自动填充所有字段! 检查无误后点击保存即可。</p>';
          } catch (e) {
            alert('获取歌曲详情失败，请检查 NCM API 是否已启动');
            hint.style.display = 'block';
          } finally {
            item.style.opacity = '1';
            item.style.pointerEvents = 'auto';
          }
        });
      });
    }

    function fillForm(data) {
      setFieldValue('id_name', data.name);
      setFieldValue('id_artist', data.artist);
      setFieldValue('id_album', data.album);
      setFieldValue('id_cover_url', data.cover_url);
      setFieldValue('id_ncm_id', data.ncm_id);
      setFieldValue('id_duration', data.duration);
      setFieldValue('id_lrc_lyric', data.lrc_lyric);
      setFieldValue('id_tlyric', data.tlyric);
    }

    function setFieldValue(id, value) {
      const el = document.getElementById(id);
      if (!el) return;
      el.value = value != null ? String(value) : '';
      // 触发 Django admin 的 change 事件 (某些字段可能需要)
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function getCsrf() {
      const el = document.querySelector('[name=csrfmiddlewaretoken]');
      return el ? el.value : '';
    }

    function escapeHtml(str) {
      if (!str) return '';
      const div = document.createElement('div');
      div.textContent = String(str);
      return div.innerHTML;
    }

    function formatDuration(sec) {
      if (!sec) return '--';
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${m}:${String(s).padStart(2, '0')}`;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
