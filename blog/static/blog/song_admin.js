/**
 * Song Admin — NCM 搜索自动填充
 * 在 Admin Song 添加/编辑页面提供网易云搜索功能
 */
(function () {
  'use strict';

  function init() {
    const ncmSearchBtn = document.getElementById('ncm-search-btn');
    const ncmSearchInput = document.getElementById('ncm-search-input');
    const ncmResults = document.getElementById('ncm-search-results');

    if (!ncmSearchBtn || !ncmSearchInput) return;

    ncmSearchBtn.addEventListener('click', async () => {
      const keyword = ncmSearchInput.value.trim();
      if (!keyword) return;

      ncmSearchBtn.disabled = true;
      ncmSearchBtn.textContent = '搜索中...';

      try {
        const resp = await fetch(`/api/music/search/?q=${encodeURIComponent(keyword)}`);
        const data = await resp.json();
        renderResults(data.songs || []);
      } catch (e) {
        if (ncmResults) ncmResults.innerHTML = '<p style="color:red">搜索失败，请确认 NCM API 已启动</p>';
      } finally {
        ncmSearchBtn.disabled = false;
        ncmSearchBtn.textContent = '搜索';
      }
    });

    function renderResults(songs) {
      if (!ncmResults) return;
      if (!songs.length) {
        ncmResults.innerHTML = '<p>无结果</p>';
        return;
      }
      ncmResults.innerHTML = songs.map(s => `
        <div class="ncm-result-item" style="padding:8px;border:1px solid #e5e7eb;margin:4px 0;border-radius:6px;cursor:pointer;display:flex;align-items:center;gap:10px"
             data-ncm-id="${s.ncm_id}">
          <img src="${s.cover}" style="width:48px;height:48px;border-radius:4px;object-fit:cover" alt="">
          <div style="flex:1">
            <strong>${escapeHtml(s.name)}</strong>
            <span style="color:#6b7280;margin-left:8px">${escapeHtml(s.artist)}</span>
            <br><small style="color:#9ca3af">${escapeHtml(s.album)} · ${formatDuration(s.duration)}</small>
          </div>
        </div>
      `).join('');

      ncmResults.querySelectorAll('.ncm-result-item').forEach(item => {
        item.addEventListener('click', async () => {
          const ncmId = item.dataset.ncmId;
          item.style.opacity = '0.5';
          try {
            const resp = await fetch('/api/music/ncm-fetch/', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'X-CSRFToken': getCsrf() },
              body: JSON.stringify({ ncm_id: parseInt(ncmId) })
            });
            const data = await resp.json();
            if (data.error) { alert(data.error); return; }
            fillForm(data);
          } catch (e) {
            alert('获取歌曲详情失败');
          } finally {
            item.style.opacity = '1';
          }
        });
      });
    }

    function fillForm(data) {
      setValue('id_name', data.name);
      setValue('id_artist', data.artist);
      setValue('id_album', data.album);
      setValue('id_cover_url', data.cover_url);
      setValue('id_ncm_id', data.ncm_id);
      setValue('id_duration', data.duration);
      setValue('id_lrc_lyric', data.lrc_lyric);
      setValue('id_tlyric', data.tlyric);
    }

    function setValue(fieldId, value) {
      const el = document.getElementById(fieldId);
      if (el) el.value = value != null ? value : '';
    }

    function getCsrf() {
      const el = document.querySelector('[name=csrfmiddlewaretoken]');
      return el ? el.value : '';
    }

    function escapeHtml(str) {
      const div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    }

    function formatDuration(sec) {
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
