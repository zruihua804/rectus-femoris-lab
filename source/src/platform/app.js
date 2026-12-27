/**
 * platform/app.js
 * Unified shell controller for the Lower Limb Muscle Injury Lab.
 * Hosts the shared LowerLimbViewer, module switcher (Rectus Femoris | Hamstring),
 * Platform Hub overview modal, dynamic mode tabs / HUD presets, shared click-to-inspect
 * card, collapsible right sidebar, unified References modal (with module filter),
 * and single requestAnimationFrame loop delegating cleanly to the active module.
 */
import { LowerLimbViewer } from '../core/viewerShell.js';
import { createRectusFemorisModule } from '../modules/rectusFemoris/index.js';
import { createHamstringModule } from '../modules/hamstring/index.js';
import { createCalfModule } from '../modules/calf/index.js';
import { createAdductorModule } from '../modules/adductor/index.js';
import { ALL_REFERENCES, getAllReferenceCount } from './references.js';
import { PLANNED_EXPANSION_SLOTS, PLATFORM_MODULES_META } from './registry.js';

const MODULE_LABEL_ZH = {
  rectusFemoris: '股直肌',
  hamstring: '腘绳肌',
  calf: '小腿三头肌',
  adductor: '内收肌/腹股沟',
};

function formatAuthorShort(authors, year) {
  const first = (authors || '').split(',')[0].trim();
  const compoundMatch = first.match(/^((?:van der|van den|van|de la|de)\s+\S+)/i);
  const surname = compoundMatch ? compoundMatch[1] : first.split(/\s+/)[0];
  return `${surname} ${year}`;
}

export function bootstrapPlatform() {
  const canvasEl = document.getElementById('scene-canvas');
  const workspaceEl = document.querySelector('.workspace');
  const panelRightEl = document.getElementById('panel-right');
  const panelContentEl = document.getElementById('panel-content');
  const desktopNavEl = document.getElementById('desktop-mode-nav');
  const mobileNavEl = document.getElementById('mobile-mode-nav');
  const visualPresetRowEl = document.getElementById('visual-preset-chips');
  const cameraPresetRowEl = document.getElementById('camera-chips');
  const brandSubEl = document.getElementById('brand-sub-text');
  const miniTelemetryEl = document.getElementById('mini-telemetry');
  const playbackBarEl = document.getElementById('playback-bar');
  const timelineSliderEl = document.getElementById('timeline-slider');
  const btnPlayPauseEl = document.getElementById('btn-play-pause');
  const btnSpeedEl = document.getElementById('btn-speed');
  const inspectCardEl = document.getElementById('inspect-card');
  const mobileSheetTitleEl = document.getElementById('mobile-sheet-title');
  const btnSheetToggleEl = document.getElementById('btn-sheet-toggle');
  const btnRestoreHiddenEl = document.getElementById('btn-restore-hidden');
  const btnToggleSidebarEl = document.getElementById('btn-toggle-sidebar');
  const btnFloatingSidebarOpenEl = document.getElementById('btn-floating-sidebar-open');

  const modules = {
    rectusFemoris: createRectusFemorisModule(),
    hamstring: createHamstringModule(),
    calf: createCalfModule(),
    adductor: createAdductorModule(),
  };

  let activeModule = null;
  let selectedInspectId = null;
  let sidebarHidden = false;
  let mobileExpanded = false;
  let lightTheme = false;
  let refModuleFilter = 'all';

  const viewer = new LowerLimbViewer(canvasEl, {
    onSelectAnatomy: (anatomyId) => showAnatomyInspectCard(anatomyId),
  });

  const ro = new ResizeObserver(() => viewer.resize());
  ro.observe(document.getElementById('viewport-stage'));

  function lookupAnatomyInfo(id) {
    return (
      activeModule?.getAnatomyInfo(id) ||
      modules.adductor.getAnatomyInfo(id) ||
      modules.calf.getAnatomyInfo(id) ||
      modules.hamstring.getAnatomyInfo(id) ||
      modules.rectusFemoris.getAnatomyInfo(id) ||
      null
    );
  }

  function syncCameraButtons(camName) {
    cameraPresetRowEl?.querySelectorAll('.cam-chip').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cam === camName);
    });
  }

  function syncVisualPresetButtons(presetKey) {
    visualPresetRowEl?.querySelectorAll('[data-vpreset]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.vpreset === presetKey);
    });
  }

  function syncHiddenBadge() {
    const hiddenIds = viewer.getHiddenStructureIds();
    if (hiddenIds.length > 0) {
      btnRestoreHiddenEl.classList.remove('hidden');
      btnRestoreHiddenEl.textContent = `恢复显示 (${hiddenIds.length})`;
    } else {
      btnRestoreHiddenEl.classList.add('hidden');
    }
  }

  function syncPlaybackBar() {
    if (!activeModule) return;
    const pb = activeModule.getPlaybackState();
    playbackBarEl.classList.toggle('hidden', !pb.visible);
    if (pb.visible) timelineSliderEl.value = String(Math.round(pb.progress * 1000));
    btnPlayPauseEl.textContent = pb.playing ? '⏸' : '▶';
    btnSpeedEl.textContent = `${pb.speed.toFixed(2).replace(/0$/, '')}x`;
    miniTelemetryEl.classList.toggle('above-playback', pb.visible);
    btnFloatingSidebarOpenEl?.classList.toggle('above-playback', pb.visible);
  }

  function updateMiniTelemetry() {
    if (!activeModule) return;
    miniTelemetryEl.innerHTML = activeModule.renderMiniTelemetryHtml();
  }

  function renderRightPanel() {
    if (!activeModule) return;
    panelContentEl.innerHTML = activeModule.renderRightPanelHtml();
    activeModule.bindRightPanelEvents(panelContentEl);
  }

  function setMode(modeId) {
    if (!activeModule) return;
    document.querySelectorAll('.mode-tab').forEach((btn) => {
      const act = btn.dataset.mode === modeId;
      btn.classList.toggle('active', act);
      btn.setAttribute('aria-selected', String(act));
    });
    activeModule.switchMode(modeId);
    syncVisualPresetButtons(activeModule.getActiveVisualPreset());
  }

  function setSidebarHidden(hidden) {
    sidebarHidden = Boolean(hidden);
    workspaceEl?.classList.toggle('sidebar-hidden', sidebarHidden);
    if (btnToggleSidebarEl) {
      btnToggleSidebarEl.textContent = sidebarHidden ? '展开边栏 ⇤' : '收起边栏 ⇥';
      btnToggleSidebarEl.setAttribute('aria-expanded', String(!sidebarHidden));
      btnToggleSidebarEl.classList.toggle('active', sidebarHidden);
    }
    btnFloatingSidebarOpenEl?.classList.toggle('hidden', !sidebarHidden);
    viewer.resize();
    setTimeout(() => viewer.resize(), 250);
  }

  function buildPlatformCtx() {
    return {
      viewer,
      panelEl: panelContentEl,
      renderRightPanel,
      updateMiniTelemetry,
      syncHiddenBadge,
      syncCameraButtons,
      syncPlaybackBar,
      setMode,
      applyVisualPreset(key) {
        if (!activeModule) return;
        activeModule.applyVisualPreset(key);
        syncVisualPresetButtons(key);
      },
      setMobileSheetTitle(text) {
        if (mobileSheetTitleEl) mobileSheetTitleEl.textContent = text;
      },
      setTimelineValue(val) {
        if (timelineSliderEl) timelineSliderEl.value = String(val);
      },
    };
  }

  function switchModule(moduleId, initialMode = null) {
    const mod = modules[moduleId];
    if (!mod) return;
    activeModule = mod;
    selectedInspectId = null;
    inspectCardEl.classList.add('hidden');

    // Update topbar module switcher pills
    document.querySelectorAll('[data-switch-module]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.switchModule === moduleId);
    });

    if (brandSubEl) brandSubEl.textContent = mod.brandSubZh;

    // Rebuild dynamic mode navs (desktop + mobile)
    desktopNavEl.innerHTML = mod.modes
      .map(
        (m) =>
          `<button class="mode-tab" data-mode="${m.id}" role="tab" aria-selected="false">${m.label}</button>`
      )
      .join('');
    mobileNavEl.innerHTML = mod.modes
      .map((m) => `<button class="mode-tab" data-mode="${m.id}" role="tab">${m.mobileLabel || m.label}</button>`)
      .join('');
    document.querySelectorAll('.mode-tab').forEach((btn) => {
      btn.addEventListener('click', () => setMode(btn.dataset.mode));
    });

    // Rebuild dynamic visual preset chips
    visualPresetRowEl.innerHTML = mod.visualPresetsHud
      .map((vp) => `<button class="hud-chip" data-vpreset="${vp.id}">${vp.label}</button>`)
      .join('');
    visualPresetRowEl.querySelectorAll('[data-vpreset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeModule.applyVisualPreset(btn.dataset.vpreset);
        syncVisualPresetButtons(btn.dataset.vpreset);
      });
    });

    // Rebuild dynamic camera preset chips
    cameraPresetRowEl.innerHTML = mod.cameraPresetsHud
      .map((cp) => `<button class="hud-chip cam-chip" data-cam="${cp.id}">${cp.label}</button>`)
      .join('');
    cameraPresetRowEl.querySelectorAll('.cam-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        viewer.setCameraPreset(btn.dataset.cam);
        syncCameraButtons(btn.dataset.cam);
      });
    });

    const pCtx = buildPlatformCtx();
    mod.mount(pCtx);
    setMode(initialMode || mod.getActiveMode());

    // Update URL hash cleanly without reload
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('module', moduleId);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore in restricted file:// contexts
    }
  }

  // Click-to-Inspect Card
  function showAnatomyInspectCard(anatomyId) {
    const info = lookupAnatomyInfo(anatomyId);
    if (!info) return;
    selectedInspectId = anatomyId;

    document.getElementById('inspect-cat').textContent = info.category;
    document.getElementById('inspect-title').textContent = info.titleZh;
    document.getElementById('inspect-en').textContent = info.titleEn;

    syncInspectControlsDom();

    const refButtons = (info.refs || [])
      .map((rk) => {
        const r = ALL_REFERENCES[rk];
        if (!r) return '';
        return `<button class="ref-chip" data-open-ref="${r.id}">${formatAuthorShort(r.authors, r.year)}</button>`;
      })
      .join('');

    document.getElementById('inspect-body').innerHTML = `
      <p><strong>起止附着：</strong>${info.attachment}</p>
      <p><strong>构筑特征：</strong>${info.architecture}</p>
      <p><strong>生物力学角色：</strong>${info.biomechanicalRole}</p>
      <p><strong>临床相关性：</strong>${info.clinicalRelevance}</p>
      <p><strong>影像判读要点：</strong>${info.imagingNote}</p>
      ${refButtons ? `<div class="ref-chips">${refButtons}</div>` : ''}
    `;
    inspectCardEl.classList.remove('hidden');
  }

  function syncInspectControlsDom() {
    if (!selectedInspectId) return;
    const st = viewer.getStructureState(selectedInspectId);
    const toggleBtn = document.getElementById('btn-inspect-toggle');
    const opSlider = document.getElementById('sl-inspect-opacity');
    const opVal = document.getElementById('val-inspect-opacity');
    toggleBtn.textContent = st.visible ? '隐藏此结构' : '显示此结构';
    toggleBtn.classList.toggle('active', !st.visible);
    const pct = Math.round(st.opacity * 100);
    opSlider.value = String(pct);
    opVal.textContent = `${pct}%`;
  }

  document.getElementById('inspect-close').addEventListener('click', () => {
    inspectCardEl.classList.add('hidden');
    selectedInspectId = null;
    viewer.setSelectedStructure(null);
  });

  document.getElementById('btn-inspect-toggle').addEventListener('click', () => {
    if (!selectedInspectId) return;
    const st = viewer.getStructureState(selectedInspectId);
    viewer.setStructureVisible(selectedInspectId, !st.visible, true);
    syncInspectControlsDom();
    syncHiddenBadge();
    activeModule?.onStructureChanged?.();
  });

  document.getElementById('btn-inspect-isolate').addEventListener('click', () => {
    if (!selectedInspectId) return;
    viewer.isolateStructure(selectedInspectId);
    syncInspectControlsDom();
    syncHiddenBadge();
    activeModule?.onStructureChanged?.();
  });

  document.getElementById('btn-inspect-restore').addEventListener('click', () => {
    activeModule?.onRestoreAll();
    syncInspectControlsDom();
    syncHiddenBadge();
    activeModule?.onStructureChanged?.();
  });

  document.getElementById('sl-inspect-opacity').addEventListener('input', (e) => {
    if (!selectedInspectId) return;
    const op = Number(e.target.value) / 100;
    viewer.setStructureOpacity(selectedInspectId, op, true);
    document.getElementById('val-inspect-opacity').textContent = `${e.target.value}%`;
    document.getElementById('btn-inspect-toggle').textContent = op > 0.02 ? '隐藏此结构' : '显示此结构';
    syncHiddenBadge();
    activeModule?.onStructureChanged?.();
  });

  // References Modal with module filter chips
  function renderReferencesList(query = '', highlightId = null) {
    const q = query.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const body = document.getElementById('refs-modal-body');
    const items = Object.values(ALL_REFERENCES).filter((r) => {
      if (refModuleFilter === 'shared' && r.modules.length < 2) return false;
      if (
        (refModuleFilter === 'rectusFemoris' ||
          refModuleFilter === 'hamstring' ||
          refModuleFilter === 'calf' ||
          refModuleFilter === 'adductor') &&
        !r.modules.includes(refModuleFilter)
      ) {
        return false;
      }
      if (!tokens.length) return true;
      const hay = `${r.authors} ${r.year} ${r.title} ${r.journal} ${r.category} ${r.takeawayZh}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });

    body.innerHTML = items.length
      ? items
          .map(
            (r) => `
          <div class="ref-item" id="ref-card-${r.id}" style="${highlightId === r.id ? 'border-color:var(--accent);background:var(--accent-soft);' : ''}">
            <div class="ref-meta">${r.category} · ${r.journal} (${r.year}) ${r.volume} · ${r.modules.map((m) => MODULE_LABEL_ZH[m] || m).join('/')}</div>
            <div class="ref-title">${r.authors} ${r.title}</div>
            <div class="ref-takeaway">${r.takeawayZh}</div>
            <div class="ref-links">
              <a href="https://doi.org/${r.doi}" target="_blank" rel="noopener noreferrer">DOI: ${r.doi}</a>
              ${r.pmid ? `<a href="https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/" target="_blank" rel="noopener noreferrer">PMID: ${r.pmid}</a>` : ''}
            </div>
          </div>
        `
          )
          .join('')
      : '<p style="font-size:12px;color:var(--text-muted);text-align:center;padding:18px;">未找到匹配文献。</p>';
  }

  function openReferencesModal(highlightId = null) {
    const modal = document.getElementById('modal-references');
    const searchInput = document.getElementById('ref-search-input');
    searchInput.value = '';
    if (highlightId) refModuleFilter = 'all';
    document.querySelectorAll('[data-ref-filter]').forEach((b) => {
      b.classList.toggle('active', b.dataset.refFilter === refModuleFilter);
    });
    renderReferencesList('', highlightId);
    modal.classList.remove('hidden');
    if (highlightId) {
      const targetEl = document.getElementById(`ref-card-${highlightId}`);
      if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  document.getElementById('ref-search-input').addEventListener('input', (e) => {
    renderReferencesList(e.target.value, null);
  });
  document.querySelectorAll('[data-ref-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      refModuleFilter = btn.dataset.refFilter;
      document.querySelectorAll('[data-ref-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderReferencesList(document.getElementById('ref-search-input').value, null);
    });
  });

  // Platform Hub Modal
  function openPlatformHubModal() {
    const body = document.getElementById('hub-modal-body');
    body.innerHTML = `
      <div class="platform-hub-grid">
        ${PLATFORM_MODULES_META.map(
          (m) => `
          <div class="hub-card ${activeModule?.id === m.id ? 'active' : ''}" style="--mod-accent:${m.accent}">
            <div class="hub-card-head">
              <div class="hub-badge" style="background:${m.accent}">${m.code}</div>
              <div>
                <h3>${m.titleZh}</h3>
                <div class="hub-region">${m.regionZh}</div>
              </div>
            </div>
            <p class="hub-summary">${m.summaryZh}</p>
            <div class="hub-tags">${m.highlights.map((h) => `<span class="hub-tag">${h}</span>`).join('')}</div>
            <div class="hub-quick-row">
              ${m.quickModes.map((qm) => `<button class="hud-chip" data-hub-jump="${m.id}:${qm.id}">${qm.label}</button>`).join('')}
            </div>
            <button class="choice-btn active" data-hub-jump="${m.id}:anatomy" style="width:100%;margin-top:8px;text-align:center;">
              ${activeModule?.id === m.id ? `当前位于${m.shortZh}实验室` : `进入${m.shortZh}实验室 →`}
            </button>
          </div>
        `
        ).join('')}
      </div>
      <div class="hub-roadmap">
        <h4>后续可扩展下肢模块槽位（共享骨架与插件架构）</h4>
        <div class="platform-hub-grid">
          ${PLANNED_EXPANSION_SLOTS.map(
            (s) => `
            <div class="hub-slot-card">
              <strong>${s.code} · ${s.titleZh}</strong>
              <p>${s.descZh}</p>
            </div>
          `
          ).join('')}
        </div>
      </div>
    `;
    body.querySelectorAll('[data-hub-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [modId, modeId] = btn.dataset.hubJump.split(':');
        document.getElementById('modal-platform-hub').classList.add('hidden');
        switchModule(modId, modeId);
      });
    });
    document.getElementById('modal-platform-hub').classList.remove('hidden');
  }

  // Wire global header & viewport buttons
  document.querySelectorAll('[data-switch-module]').forEach((btn) => {
    btn.addEventListener('click', () => switchModule(btn.dataset.switchModule));
  });
  document.getElementById('btn-platform-hub')?.addEventListener('click', openPlatformHubModal);
  document.getElementById('btn-refs-modal')?.addEventListener('click', () => openReferencesModal(null));
  document.getElementById('btn-disclaimer-modal')?.addEventListener('click', () => {
    document.getElementById('modal-disclaimer').classList.remove('hidden');
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.closeModal).classList.add('hidden');
    });
  });
  document.querySelectorAll('.modal-backdrop').forEach((bd) => {
    bd.addEventListener('click', (e) => {
      if (e.target === bd) bd.classList.add('hidden');
    });
  });
  document.addEventListener('click', (e) => {
    const refBtn = e.target.closest('[data-open-ref]');
    if (refBtn) openReferencesModal(refBtn.dataset.openRef);
  });

  btnToggleSidebarEl?.addEventListener('click', () => setSidebarHidden(!sidebarHidden));
  btnFloatingSidebarOpenEl?.addEventListener('click', () => setSidebarHidden(false));

  document.getElementById('btn-mode-orbit').addEventListener('click', () => {
    viewer.setInteractionMode('orbit');
    document.getElementById('btn-mode-orbit').classList.add('active');
    document.getElementById('btn-mode-pan').classList.remove('active');
  });
  document.getElementById('btn-mode-pan').addEventListener('click', () => {
    viewer.setInteractionMode('pan');
    document.getElementById('btn-mode-pan').classList.add('active');
    document.getElementById('btn-mode-orbit').classList.remove('active');
  });
  document.getElementById('btn-reset-view').addEventListener('click', () => viewer.resetView());
  btnRestoreHiddenEl.addEventListener('click', () => {
    activeModule?.onRestoreAll();
    syncInspectControlsDom();
    syncHiddenBadge();
    renderRightPanel();
  });

  document.getElementById('btn-theme').addEventListener('click', (e) => {
    lightTheme = !lightTheme;
    document.body.classList.toggle('theme-light', lightTheme);
    e.currentTarget.textContent = lightTheme ? '🌙' : '☀';
  });

  // Focus View toggle (preserved from live GitHub version)
  const appShellEl = document.getElementById('app');
  const focusViewBtnEl = document.getElementById('btn-focus-view');
  const setFocusView = (enabled) => {
    if (!appShellEl || !focusViewBtnEl) return;
    appShellEl.classList.toggle('focus-view', enabled);
    focusViewBtnEl.textContent = enabled ? '退出专注' : '专注观看';
    focusViewBtnEl.setAttribute('aria-pressed', String(enabled));
    viewer.resize();
    setTimeout(() => viewer.resize(), 260);
  };
  focusViewBtnEl?.addEventListener('click', () => {
    setFocusView(!appShellEl?.classList.contains('focus-view'));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && appShellEl?.classList.contains('focus-view')) {
      setFocusView(false);
    }
  });

  btnSheetToggleEl.addEventListener('click', () => {
    mobileExpanded = !mobileExpanded;
    panelRightEl.classList.toggle('expanded', mobileExpanded);
    btnSheetToggleEl.textContent = mobileExpanded ? '收起 ⬇' : '展开 ⬆';
    setTimeout(() => viewer.resize(), 260);
  });

  btnPlayPauseEl.addEventListener('click', () => {
    activeModule?.togglePlayPause();
    syncPlaybackBar();
  });
  btnSpeedEl.addEventListener('click', () => {
    activeModule?.cycleSpeed();
    syncPlaybackBar();
  });
  timelineSliderEl.addEventListener('input', (e) => {
    activeModule?.scrubProgress(Number(e.target.value) / 1000);
    syncPlaybackBar();
    updateMiniTelemetry();
  });

  // Shared animation loop
  let lastFrameMs = performance.now();
  function animateLoop(nowMs) {
    const dt = Math.min(0.05, (nowMs - lastFrameMs) / 1000);
    lastFrameMs = nowMs;
    if (activeModule) {
      const nextProgress = activeModule.tick(dt);
      if (nextProgress !== null) {
        timelineSliderEl.value = String(Math.round(nextProgress * 1000));
        updateMiniTelemetry();
      }
    }
    requestAnimationFrame(animateLoop);
  }
  requestAnimationFrame(animateLoop);

  // Set unified literature count badge
  const badgeEl = document.getElementById('ref-count-badge');
  if (badgeEl) badgeEl.textContent = String(getAllReferenceCount());

  // Resolve deep-linked starting module (?module=calf, ?module=triceps-surae, ?module=hamstring, etc.)
  const resolveModAlias = (raw) => {
    if (!raw) return null;
    if (modules[raw]) return raw;
    const norm = raw.toLowerCase();
    if (norm === 'triceps-surae' || norm === 'tricepssurae' || norm === 'gastroc' || norm === 'soleus' || norm === 'achilles') {
      return 'calf';
    }
    if (norm === 'rectus-femoris' || norm === 'rf') return 'rectusFemoris';
    if (norm === 'hs' || norm === 'hamstrings') return 'hamstring';
    if (norm === 'groin' || norm === 'al' || norm === 'adductor-longus' || norm === 'adductors' || norm === 'plac') return 'adductor';
    return null;
  };
  let startModule = 'rectusFemoris';
  try {
    const sp = new URLSearchParams(window.location.search);
    const qMod = resolveModAlias(sp.get('module'));
    const hMod = resolveModAlias(window.location.hash.replace('#', ''));
    if (qMod) startModule = qMod;
    else if (hMod) startModule = hMod;
  } catch {
    startModule = 'rectusFemoris';
  }
  switchModule(startModule);
}
