/* ==========================================================================
   CluBar 社團聚簡報控制器
   導覽 · 1280x720 縮放 · 3 分鐘決賽模式 · 備忘稿 · Chart.js
   ========================================================================== */

(function () {
  const STAGE_W = 1280;
  const STAGE_H = 720;

  const SLIDE_META = {
    'slide-1': {
      code: '01 / 08',
      rubric: '封面',
      pacing: '0:00 – 0:15',
      notes: '社團聚以「看作品、說白話」取代先記社團名稱的找社方式，用 AI 移除學生探索與幹部交接的摩擦。'
    },
    'slide-2': {
      code: '02 / 08',
      rubric: '問題與需求',
      pacing: '0:15 – 0:35',
      notes: '中大 119 個社團有 36% 近三個月停更，從學校總覽點得到且有更新的只剩 35%，且幾乎沒寫固定社課時間。'
    },
    'slide-3': {
      code: '03 / 08',
      rubric: '問題與需求',
      pacing: '0:35 – 0:55',
      notes: '從未入社的學生有四成是因為看不清社團或不知哪個適合自己；現役社員七成四遇落差；幹部每年換屆得重頭摸索。'
    },
    'slide-4': {
      code: '04 / 08',
      rubric: '典範轉移（決賽改口述過場）',
      pacing: '決賽口述過場',
      notes: '不取代 FB 與 Discord 內部聊天；CluBar 以三大上層價值（內容即入口、成果可累積、經驗可流動）補上缺口。'
    },
    'slide-5': {
      code: '05 / 08',
      rubric: 'AI 應用 1・別的聚',
      pacing: '0:55 – 1:30',
      notes: '學生輸入日常白話與時間限制，AI 讀懂作品與活動條件，直接挖出零基礎與非社員可參加的活動。'
    },
    'slide-6': {
      code: '06 / 08',
      rubric: 'AI 應用 2・我的聚',
      pacing: '1:30 – 2:00',
      notes: '以中央美術社行事曆為例：丟入既有海報，AI 自動整理地點與社費，並主動提醒漏填的新手資訊。'
    },
    'slide-7': {
      code: '07 / 08',
      rubric: 'AI 應用 3・一起聚',
      pacing: '2:00 – 2:30',
      notes: '過去找相似只會配到性質相同的社團；CluBar 找主題相近、技能互補的跨校夥伴，碰撞出新創意。'
    },
    'slide-8': {
      code: '08 / 08',
      rubric: '上線現況與試辦計畫',
      pacing: '2:30 – 3:00',
      notes: '測試版已上線運作，整合 Azure OpenAI、Azure Blob Storage 與 Microsoft Entra ID，從中大 20 社試辦起步。'
    },
    'A1': {
      code: 'A1 / A6',
      rubric: '附錄・中大一手調查',
      pacing: 'Q&A 備答',
      notes: '彙整 119 社盤點、73 份問卷、3 位幹部訪談與真實海報實測之樣本與日期。'
    },
    'A2': {
      code: 'A2 / A6',
      rubric: '附錄・商業模式與市場規模',
      pacing: 'Q&A 備答',
      notes: '學生與社團永久免費確保供給密度，長期以學校機構管理訂閱支撐營運，定價於試辦期共訂。'
    },
    'A3': {
      code: 'A3 / A6',
      rubric: '附錄・競品對照矩陣',
      pacing: 'Q&A 備答',
      notes: '說明 CluBar 與校網、IG／FB、Discord／LINE 及 Linktree 的分工差異。'
    },
    'A4': {
      code: 'A4 / A6',
      rubric: '附錄・AI 跨校配對模型',
      pacing: 'Q&A 備答',
      notes: '展示雙面向 1536 維向量拆分、排斥正則數學模型與中大創遊社 × 清大創客智造社實例。'
    },
    'A5': {
      code: 'A5 / A6',
      rubric: '附錄・AI 成本與冷啟動',
      pacing: 'Q&A 備答',
      notes: '快取機制讓百社規模單校每月 AI 推估成本約 US$2.80；以既有海報匯入與評鑑包解冷啟動。'
    },
    'A6': {
      code: 'A6 / A6',
      rubric: '附錄・專案開發進度',
      pacing: 'Q&A 備答',
      notes: '完整盤點已上線的全站 18 頁功能與微軟雲端整合，以及下一階段里程碑。'
    }
  };

  let finalMode = false;
  let notesOpen = false;
  let overviewOpen = false;
  let currentId = 'slide-1';

  const stageFrame = document.getElementById('stageFrame');
  const allSlides = Array.from(document.querySelectorAll('.slide'));
  const progressBar = document.getElementById('progressBar');
  const counterEl = document.getElementById('hudCounter');
  const finalToggleBtn = document.getElementById('btnFinalMode');
  const notesToggleBtn = document.getElementById('btnNotes');
  const overviewToggleBtn = document.getElementById('btnOverview');
  const notesDrawer = document.getElementById('notesDrawer');
  const overviewModal = document.getElementById('overviewModal');
  const overviewGrid = document.getElementById('overviewGrid');

  function getActiveSlides() {
    return allSlides.filter((el) => {
      if (finalMode) {
        if (el.dataset.skipFinal === 'true') return false;
        if (el.dataset.section === 'appendix') return false;
      }
      return true;
    });
  }

  function scaleStage() {
    if (!stageFrame) return;
    if (window.innerWidth <= 768) {
      stageFrame.style.transform = 'none';
      return;
    }
    const padX = 40;
    const padY = 84;
    const availW = Math.max(320, window.innerWidth - padX);
    const availH = Math.max(240, window.innerHeight - padY);
    const scale = Math.min(availW / STAGE_W, availH / STAGE_H, 1.45);
    stageFrame.style.transform = `scale(${scale.toFixed(4)})`;
  }

  function updateNotesDrawer() {
    const meta = SLIDE_META[currentId];
    if (!meta) return;
    document.getElementById('notesTitle').textContent = `第 ${meta.code} 頁`;
    document.getElementById('notesRubric').textContent = meta.rubric;
    document.getElementById('notesPacing').textContent = meta.pacing;
    document.getElementById('notesText').textContent = meta.notes;
  }

  function buildOverviewGrid() {
    if (!overviewGrid) return;
    overviewGrid.innerHTML = '';
    allSlides.forEach((slide) => {
      const id = slide.id;
      const meta = SLIDE_META[id] || { code: id, rubric: '' };
      const headlineEl = slide.querySelector('.assertion-headline, .cover-tagline');
      const headline = headlineEl ? headlineEl.textContent.trim() : id;
      const isSkipped =
        finalMode && (slide.dataset.skipFinal === 'true' || slide.dataset.section === 'appendix');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'overview-card' +
        (id === currentId ? ' is-current' : '') +
        (isSkipped ? ' is-skipped' : '');
      btn.innerHTML = `
        <div class="ov-top">
          <span class="ov-num">${meta.code}</span>
          <span>${slide.dataset.section === 'appendix' ? '附錄' : (slide.dataset.skipFinal === 'true' && finalMode ? '口述' : '主頁')}</span>
        </div>
        <div class="ov-headline">${headline}</div>
      `;
      btn.addEventListener('click', () => {
        if (isSkipped) setFinalMode(false);
        showSlideById(id);
        toggleOverview(false);
      });
      overviewGrid.appendChild(btn);
    });
  }

  function showSlideById(targetId, updateHash = true) {
    const activeSlides = getActiveSlides();
    let idx = activeSlides.findIndex((s) => s.id === targetId);
    if (idx === -1) {
      idx = 0;
      targetId = activeSlides[0].id;
    }
    currentId = targetId;

    allSlides.forEach((s) => {
      const skipped =
        finalMode && (s.dataset.skipFinal === 'true' || s.dataset.section === 'appendix');
      s.classList.toggle('is-skipped', skipped);
      s.classList.toggle('active', s.id === targetId);
    });

    const total = activeSlides.length;
    const meta = SLIDE_META[targetId];
    counterEl.textContent = finalMode ? `${idx + 1} / ${total}` : `${meta ? meta.code.split(' ')[0] : idx + 1} · ${idx + 1}/${total}`;
    progressBar.style.width = `${((idx + 1) / total) * 100}%`;

    if (updateHash) {
      history.replaceState(null, '', `#${targetId}`);
    }
    updateNotesDrawer();
    if (overviewOpen) buildOverviewGrid();
  }

  function stepSlide(delta) {
    const activeSlides = getActiveSlides();
    const curIdx = activeSlides.findIndex((s) => s.id === currentId);
    const nextIdx = Math.max(0, Math.min(activeSlides.length - 1, curIdx + delta));
    showSlideById(activeSlides[nextIdx].id);
  }

  function setFinalMode(enabled) {
    finalMode = enabled;
    finalToggleBtn.classList.toggle('is-active', finalMode);
    finalToggleBtn.setAttribute('aria-pressed', String(finalMode));
    finalToggleBtn.textContent = finalMode ? '3 分鐘決賽 (7)' : '完整版 (14)';

    const activeSlides = getActiveSlides();
    if (!activeSlides.some((s) => s.id === currentId)) {
      const fallback = currentId === 'slide-4' ? 'slide-5' : activeSlides[0].id;
      showSlideById(fallback);
    } else {
      showSlideById(currentId);
    }
  }

  function toggleNotes(force) {
    notesOpen = typeof force === 'boolean' ? force : !notesOpen;
    notesDrawer.classList.toggle('open', notesOpen);
    notesToggleBtn.classList.toggle('is-active', notesOpen);
    notesToggleBtn.setAttribute('aria-pressed', String(notesOpen));
  }

  function toggleOverview(force) {
    overviewOpen = typeof force === 'boolean' ? force : !overviewOpen;
    if (overviewOpen) buildOverviewGrid();
    overviewModal.classList.toggle('open', overviewOpen);
    overviewToggleBtn.classList.toggle('is-active', overviewOpen);
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  /* Chart.js Bar Value Labels Plugin */
  const barValueLabelsPlugin = {
    id: 'barValueLabels',
    afterDatasetsDraw(chart) {
      const labels = chart.options?.plugins?.barValueLabels?.labels;
      if (!labels) return;
      const { ctx } = chart;
      const isHorizontal = chart.options.indexAxis === 'y';
      const meta = chart.getDatasetMeta(0);
      ctx.save();
      ctx.font = '700 13px "JetBrains Mono", "Noto Sans TC", sans-serif';
      ctx.fillStyle = '#0e141e';
      meta.data.forEach((bar, i) => {
        const text = labels[i];
        if (!text) return;
        if (isHorizontal) {
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, bar.x + 8, bar.y);
        } else {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(text, bar.x, bar.y - 6);
        }
      });
      ctx.restore();
    }
  };

  /* Chart.js Visualizations */
  function initCharts() {
    if (typeof window.Chart === 'undefined') return;
    Chart.defaults.font.family = '"Noto Sans TC", "DM Sans", sans-serif';
    Chart.defaults.color = '#232933';

    const commonOpts = {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 200 },
      plugins: { legend: { display: false } }
    };

    const el2 = document.getElementById('chartSlide2');
    if (el2) {
      new Chart(el2, {
        type: 'bar',
        plugins: [barValueLabelsPlugin],
        data: {
          labels: [
            '中大正式社團總數',
            '近三月仍有發文',
            '總覽可達且活躍',
            '公開寫社課時間'
          ],
          datasets: [{
            data: [119, 76, 42, 12],
            backgroundColor: ['#f0ebe3', '#cfe6ff', '#ce1a1f', '#fce575'],
            borderColor: '#0e141e',
            borderWidth: 2,
            borderRadius: 6
          }]
        },
        options: {
          ...commonOpts,
          indexAxis: 'y',
          layout: { padding: { left: 8, right: 44 } },
          plugins: {
            legend: { display: false },
            barValueLabels: { labels: ['119', '76 (64%)', '42 (35%)', '12 (11%)'] }
          },
          scales: {
            x: { max: 145, grid: { color: '#e7e1d7' }, ticks: { font: { weight: '700', size: 12 } } },
            y: { grid: { display: false }, ticks: { font: { weight: '700', size: 13 }, padding: 6 } }
          }
        }
      });
    }

    const el3 = document.getElementById('chartSlide3');
    if (el3) {
      new Chart(el3, {
        type: 'bar',
        plugins: [barValueLabelsPlugin],
        data: {
          labels: ['時間投入', '程度要求', '社團氣氛', '活動主題'],
          datasets: [{
            data: [8, 7, 7, 4],
            backgroundColor: ['#ce1a1f', '#ce1a1f', '#ce1a1f', '#d4cec3'],
            borderColor: '#0e141e',
            borderWidth: 2,
            borderRadius: 5
          }]
        },
        options: {
          ...commonOpts,
          indexAxis: 'y',
          layout: { padding: { right: 24 } },
          plugins: {
            legend: { display: false },
            barValueLabels: { labels: ['8', '7', '7', '4'] }
          },
          scales: {
            x: { max: 10, grid: { color: '#e7e1d7' }, ticks: { stepSize: 2, font: { size: 11 } } },
            y: { grid: { display: false }, ticks: { font: { weight: '700', size: 12 } } }
          }
        }
      });
    }

    const elA2 = document.getElementById('chartAppendixA2');
    if (elA2) {
      new Chart(elA2, {
        type: 'bar',
        plugins: [barValueLabelsPlugin],
        data: {
          labels: ['第一階段試辦（中大）', '首年跨校推展', '全台大專校院'],
          datasets: [{
            data: [1, 8, 139],
            backgroundColor: ['#fce575', '#cfe6ff', '#ce1a1f'],
            borderColor: '#0e141e',
            borderWidth: 2,
            borderRadius: 6
          }]
        },
        options: {
          ...commonOpts,
          layout: { padding: { top: 24 } },
          plugins: {
            legend: { display: false },
            barValueLabels: { labels: ['1', '5–10', '139'] }
          },
          scales: {
            y: { beginAtZero: true, max: 165, grid: { color: '#e7e1d7' }, ticks: { font: { weight: '700', size: 12 } } },
            x: { grid: { display: false }, ticks: { font: { weight: '700', size: 12 } } }
          }
        }
      });
    }

    const elA5 = document.getElementById('chartAppendixA5');
    if (elA5) {
      new Chart(elA5, {
        type: 'bar',
        plugins: [barValueLabelsPlugin],
        data: {
          labels: ['海報解析 (200/月)', '語意向量 (300/月)', '跨校雷達 (每週快取)'],
          datasets: [{
            label: '推估美元 / 校 / 月',
            data: [1.4, 0.25, 1.15],
            backgroundColor: ['#ce1a1f', '#155cbb', '#fce575'],
            borderColor: '#0e141e',
            borderWidth: 2,
            borderRadius: 6
          }]
        },
        options: {
          ...commonOpts,
          layout: { padding: { top: 22 } },
          plugins: {
            legend: { display: false },
            barValueLabels: { labels: ['$1.40', '$0.25', '$1.15'] }
          },
          scales: {
            y: {
              beginAtZero: true,
              max: 1.8,
              grid: { color: '#e7e1d7' },
              ticks: { callback: (v) => `$${v}`, font: { weight: '700', size: 12 } }
            },
            x: { grid: { display: false }, ticks: { font: { weight: '700', size: 11.5 } } }
          }
        }
      });
    }
  }

  /* Event Bindings */
  document.getElementById('btnPrev')?.addEventListener('click', () => stepSlide(-1));
  document.getElementById('btnNext')?.addEventListener('click', () => stepSlide(1));
  finalToggleBtn?.addEventListener('click', () => setFinalMode(!finalMode));
  notesToggleBtn?.addEventListener('click', () => toggleNotes());
  document.getElementById('btnCloseNotes')?.addEventListener('click', () => toggleNotes(false));
  overviewToggleBtn?.addEventListener('click', () => toggleOverview());
  document.getElementById('btnCloseOverview')?.addEventListener('click', () => toggleOverview(false));
  document.getElementById('btnFullscreen')?.addEventListener('click', toggleFullscreen);

  document.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
      e.preventDefault();
      stepSlide(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      stepSlide(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      showSlideById(getActiveSlides()[0].id);
    } else if (e.key === 'End') {
      e.preventDefault();
      const act = getActiveSlides();
      showSlideById(act[act.length - 1].id);
    } else if (e.key === 'p' || e.key === 'P') {
      setFinalMode(!finalMode);
    } else if (e.key === 'n' || e.key === 'N') {
      toggleNotes();
    } else if (e.key === 'g' || e.key === 'G') {
      toggleOverview();
    } else if (e.key === 'f' || e.key === 'F') {
      toggleFullscreen();
    } else if (e.key === 'Escape') {
      if (overviewOpen) toggleOverview(false);
      else if (notesOpen) toggleNotes(false);
    }
  });

  /* Touch Swipe Support */
  let touchStartX = null;
  document.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0]?.clientX ?? null;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (touchStartX === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX;
    touchStartX = null;
    if (Math.abs(dx) > 48) stepSlide(dx < 0 ? 1 : -1);
  }, { passive: true });

  window.addEventListener('resize', scaleStage);
  window.addEventListener('hashchange', () => {
    const id = location.hash.replace('#', '');
    if (id && SLIDE_META[id]) showSlideById(id, false);
  });

  /* Init */
  scaleStage();
  initCharts();
  if (typeof window.renderMathInElement === 'function') {
    window.renderMathInElement(document.body, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false }
      ],
      throwOnError: false
    });
  }
  const initialHash = location.hash.replace('#', '');
  showSlideById(initialHash && SLIDE_META[initialHash] ? initialHash : 'slide-1', false);
})();
