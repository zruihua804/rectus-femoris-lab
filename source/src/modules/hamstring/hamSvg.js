/**
 * modules/hamstring/hamSvg.js
 * Synchronized 2D educational SVG renderers for Hamstring Injury Lab:
 *   1. 4-level posterior-thigh axial cross-section (Ischial dual facets, Mid-upper, Distal T-Junction, Popliteal)
 *   2. 4-muscle biomechanics comparison curve (highlighting BFsh monoarticular flatness!)
 *   3. 4-phase RTS timeline & 7-pattern comparative horizon bar chart
 *   4. Hamstring rehab exercise comparison curve
 */
import { sampleHamMovementCurve, sampleHamRehabCurve } from './hamBiomechanics.js';
import { HAM_REFERENCES, HAM_RTS_BENCHMARKS } from './hamClinicalData.js';

export function renderHamAxialCrossSectionSvg(level01, activeInjuryId = null, surgicalMode = null, injuryGrade = 2) {
  const lvl = Math.max(0, Math.min(1, Number(level01) || 0));
  const grade = Math.max(1, Math.min(4, Math.round(Number(injuryGrade) || 2)));

  let title = '中上段 · 联合腱与三肌分层';
  let desc = '外侧 BFlh（含肌内中央腱）；内侧表层 ST（伴腱划）；内侧深层 SM 宽扁近端腱；深方坐骨神经。';
  let body = '';

  if (lvl < 0.22) {
    title = '坐骨结节层 · 双起源面与坐骨神经';
    desc = '前外侧面为半膜肌 (SM) 独立宽扁腱起点；后内侧面为 BFlh/ST 联合腱起点；坐骨神经紧邻外侧 1–1.5 cm！';
    body = `
      <ellipse cx="140" cy="84" rx="46" ry="26" fill="#d9cbb1" fill-opacity="0.28" stroke="#d9cbb1" stroke-width="1.6"/>
      <text x="140" y="88" text-anchor="middle" font-size="9" fill="#eae1cf" font-weight="700">坐骨结节</text>
      <ellipse cx="102" cy="70" rx="22" ry="9" fill="#e2e8f0" fill-opacity="0.82"/>
      <text x="102" y="56" text-anchor="middle" font-size="8.5" fill="#bae6fd" font-weight="700">SM 前外侧独立面</text>
      <ellipse cx="164" cy="108" rx="26" ry="12" fill="#f4efe2" fill-opacity="0.9"/>
      <text x="164" y="131" text-anchor="middle" font-size="8.5" fill="#fef3c7" font-weight="700">BFlh/ST 联合腱</text>
      <circle cx="72" cy="96" r="10" fill="#fde047" fill-opacity="0.88" stroke="#ca8a04" stroke-width="1.6"/>
      <text x="72" y="120" text-anchor="middle" font-size="8.2" fill="#fde047" font-weight="700">坐骨神经</text>
    `;
  } else if (lvl < 0.56) {
    title = '大腿中上段 · BFlh 中央腱 / ST / SM 游离腱';
    desc = '外侧为 BFlh（短肌束＋金色中央腱）；内侧浅层为 ST，深前侧为扁平宽大的 SM 游离腱；中间深方坐骨神经。';
    body = `
      <ellipse cx="140" cy="52" rx="18" ry="15" fill="#d9cbb1" fill-opacity="0.35" stroke="#d9cbb1" stroke-width="1.4"/>
      <text x="140" y="55" text-anchor="middle" font-size="8" fill="#eae1cf">股骨</text>
      <ellipse cx="98" cy="104" rx="34" ry="24" fill="#cf4f47" fill-opacity="0.62" stroke="#f87171" stroke-width="1.4"/>
      <ellipse cx="98" cy="96" rx="11" ry="5" fill="#fef3c7" stroke="#d97706" stroke-width="1.3"/>
      <text x="98" y="114" text-anchor="middle" font-size="8.5" fill="#fff" font-weight="700">BFlh + 中央腱</text>
      <ellipse cx="182" cy="108" rx="28" ry="20" fill="#c9516d" fill-opacity="0.68" stroke="#f472b6" stroke-width="1.4"/>
      <line x1="164" y1="100" x2="200" y2="114" stroke="#f4efe2" stroke-width="2" stroke-dasharray="4 2"/>
      <text x="182" y="126" text-anchor="middle" font-size="8.2" fill="#fff" font-weight="700">ST + 腱划</text>
      <ellipse cx="176" cy="76" rx="26" ry="8" fill="#e2e8f0" fill-opacity="0.88" stroke="#38bdf8" stroke-width="1.2"/>
      <text x="176" y="64" text-anchor="middle" font-size="8" fill="#bae6fd" font-weight="700">SM 宽扁游离腱</text>
      <circle cx="132" cy="82" r="8.5" fill="#fde047" fill-opacity="0.9"/>
      <text x="132" y="100" text-anchor="middle" font-size="7.5" fill="#fde047">坐骨N</text>
    `;
  } else if (lvl < 0.80) {
    title = '大腿中下段 · 远端 T 形交界 (DMTJ)';
    desc = '外侧 BFlh 远端腱与单关节 BFsh 肌腹汇合形成“T”形腱膜；内侧 ST 缩细成圆索腱，SM 膨大为丰厚肌腹。';
    body = `
      <ellipse cx="140" cy="52" rx="18" ry="15" fill="#d9cbb1" fill-opacity="0.35" stroke="#d9cbb1" stroke-width="1.4"/>
      <text x="140" y="55" text-anchor="middle" font-size="8" fill="#eae1cf">股骨</text>
      <ellipse cx="88" cy="82" rx="24" ry="16" fill="#91263d" fill-opacity="0.72" stroke="#c084fc" stroke-width="1.4"/>
      <text x="80" y="85" text-anchor="middle" font-size="8" fill="#f5d0fe" font-weight="700">BFsh</text>
      <ellipse cx="102" cy="114" rx="26" ry="16" fill="#cf4f47" fill-opacity="0.68" stroke="#f87171" stroke-width="1.4"/>
      <text x="102" y="121" text-anchor="middle" font-size="8.2" fill="#fff" font-weight="700">BFlh</text>
      <path d="M76 98 L124 98 M100 98 L100 116" stroke="#c084fc" stroke-width="3.2" stroke-linecap="round"/>
      <text x="64" y="104" text-anchor="end" font-size="7.8" fill="#d8b4fe" font-weight="700">T交界</text>
      <ellipse cx="176" cy="96" rx="30" ry="26" fill="#be3f46" fill-opacity="0.64" stroke="#fca5a5" stroke-width="1.3"/>
      <text x="176" y="100" text-anchor="middle" font-size="8.5" fill="#fff" font-weight="700">SM 丰厚肌腹</text>
      <circle cx="204" cy="122" r="7.5" fill="#f4efe2" stroke="#38bdf8" stroke-width="1.4"/>
      <text x="206" y="138" text-anchor="middle" font-size="7.5" fill="#f4efe2">ST 圆腱</text>
      <circle cx="136" cy="84" r="7.5" fill="#fde047" fill-opacity="0.9"/>
    `;
  } else {
    title = '腘窝与膝后方 · 腓骨头 / 鹅足 / 神经分叉';
    desc = '外侧 BF 联合腱止于腓骨头，紧邻腓总神经；内侧 ST 绕向鹅足、SM 分出直接/前侧/斜腘韧带臂；中央胫神经。';
    body = `
      <ellipse cx="134" cy="60" rx="34" ry="18" fill="#d9cbb1" fill-opacity="0.32" stroke="#d9cbb1" stroke-width="1.5"/>
      <text x="134" y="63" text-anchor="middle" font-size="8.2" fill="#eae1cf">胫骨平台</text>
      <circle cx="76" cy="74" r="12" fill="#d9cbb1" fill-opacity="0.52" stroke="#eae1cf" stroke-width="1.4"/>
      <text x="76" y="77" text-anchor="middle" font-size="7" fill="#fff">腓骨头</text>
      <circle cx="62" cy="96" r="6" fill="#fde047"/>
      <text x="62" y="112" text-anchor="middle" font-size="7.5" fill="#fde047">腓总N</text>
      <circle cx="136" cy="100" r="7.5" fill="#fde047"/>
      <text x="136" y="118" text-anchor="middle" font-size="7.5" fill="#fde047">胫神经</text>
      <circle cx="204" cy="82" r="7" fill="#f4efe2"/>
      <text x="210" y="99" text-anchor="middle" font-size="7.5" fill="#f4efe2">ST→鹅足</text>
      <path d="M168 78 L194 64 L182 94" stroke="#bae6fd" stroke-width="2.4" fill="none"/>
      <text x="176" y="118" text-anchor="middle" font-size="7.8" fill="#bae6fd">SM 多臂复合体</text>
    `;
  }

  let overlay = '';
  if (activeInjuryId === 'bflhIntratendinous') {
    overlay = `<circle cx="98" cy="96" r="${9 + grade * 3}" fill="#ef4444" fill-opacity="0.40" stroke="#f87171" stroke-width="2" stroke-dasharray="4 2"/>`;
  } else if (activeInjuryId === 'bflhProxMtj') {
    overlay = `<ellipse cx="98" cy="104" rx="${22 + grade * 5}" ry="${16 + grade * 3}" fill="#38bdf8" fill-opacity="0.30" stroke="#38bdf8" stroke-width="2"/>`;
  } else if (activeInjuryId === 'distalTJunction') {
    overlay = `<circle cx="100" cy="98" r="${14 + grade * 4}" fill="#c084fc" fill-opacity="0.35" stroke="#f87171" stroke-width="2"/>`;
  } else if (activeInjuryId === 'proximalAvulsion') {
    overlay = `<rect x="134" y="94" width="60" height="28" rx="8" fill="#ef4444" fill-opacity="0.34" stroke="#ef4444" stroke-width="2"/>`;
  } else if (activeInjuryId === 'smProxFreeTendon') {
    overlay = `<ellipse cx="176" cy="76" rx="${24 + grade * 3}" ry="10" fill="#f97316" fill-opacity="0.38" stroke="#fb923c" stroke-width="2"/>`;
  } else if (surgicalMode === 'stHarvest') {
    overlay = `<circle cx="204" cy="122" r="11" fill="#10b981" fill-opacity="0.55" stroke="#34d399" stroke-width="2"/>`;
  }

  return `
    <div class="svg-frame">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;font-size:11px;">
        <strong style="color:var(--accent)">${title}</strong>
        <span style="color:var(--text-muted)">轴位示意（外侧← →内侧）</span>
      </div>
      <svg viewBox="0 0 280 152" width="100%" height="148" role="img" aria-label="${title}">
        <rect x="6" y="6" width="268" height="140" rx="12" fill="rgba(15,23,42,0.45)" stroke="rgba(148,163,184,0.22)"/>
        ${body}
        ${overlay}
      </svg>
      <p style="font-size:11px;color:var(--text-muted);margin:4px 0 0;">${desc}</p>
    </div>
  `;
}

export function renderHamBiomechCurveSvg(movementId, phase01 = 0.7, dangerRange = null) {
  const pts = sampleHamMovementCurve(movementId, 48);
  const W = 360;
  const H = 165;
  const padL = 32;
  const padR = 10;
  const padT = 16;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const yMin = -25;
  const yMax = 28;
  const xOf = (p) => padL + p * plotW;
  const yOf = (v) => padT + (1 - (Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * plotH;

  const pathOf = (key) => pts.map((d, i) => `${i === 0 ? 'M' : 'L'}${xOf(d.p).toFixed(1)},${yOf(d[key]).toFixed(1)}`).join(' ');
  const curX = xOf(((phase01 % 1) + 1) % 1);
  const zeroY = yOf(0);
  const dangerRect = dangerRange
    ? `<rect x="${xOf(dangerRange[0]).toFixed(1)}" y="${padT}" width="${(xOf(dangerRange[1]) - xOf(dangerRange[0])).toFixed(1)}" height="${plotH}" fill="rgba(239,68,68,0.16)" stroke="rgba(239,68,68,0.45)" stroke-dasharray="3 2"/>
       <text x="${((xOf(dangerRange[0]) + xOf(dangerRange[1])) / 2).toFixed(1)}" y="${padT + 10}" text-anchor="middle" font-size="8.5" fill="#fca5a5" font-weight="700">高危致伤窗</text>`
    : '';

  return `
    <div class="svg-frame">
      <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:10px;margin-bottom:4px;color:var(--text-muted);">
        <span><b style="color:#f87171">—</b> BFlh 长头</span>
        <span><b style="color:#c084fc">--</b> BFsh 单关节</span>
        <span><b style="color:#fbbf24">—</b> ST 半腱肌</span>
        <span><b style="color:#38bdf8">—</b> SM 半膜肌</span>
      </div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="158" role="img" aria-label="四块腘绳肌 MTU 相对长度变化曲线">
        <line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${W - padR}" y2="${zeroY.toFixed(1)}" stroke="rgba(148,163,184,0.35)" stroke-dasharray="3 3"/>
        ${dangerRect}
        <path d="${pathOf('sm')}" fill="none" stroke="#38bdf8" stroke-width="1.6" stroke-opacity="0.85"/>
        <path d="${pathOf('st')}" fill="none" stroke="#fbbf24" stroke-width="1.6" stroke-opacity="0.85"/>
        <path d="${pathOf('bfsh')}" fill="none" stroke="#c084fc" stroke-width="1.9" stroke-dasharray="5 3"/>
        <path d="${pathOf('bflh')}" fill="none" stroke="#f87171" stroke-width="2.3"/>
        <line x1="${curX.toFixed(1)}" y1="${padT}" x2="${curX.toFixed(1)}" y2="${H - padB}" stroke="#f8fafc" stroke-width="1.4" stroke-dasharray="2 2"/>
        <text x="${padL - 4}" y="${padT + 5}" text-anchor="end" font-size="8.5" fill="#94a3b8">+28%</text>
        <text x="${padL - 4}" y="${zeroY + 3}" text-anchor="end" font-size="8.5" fill="#94a3b8">0%</text>
        <text x="${padL - 4}" y="${H - padB}" text-anchor="end" font-size="8.5" fill="#94a3b8">-25%</text>
        <text x="${padL}" y="${H - 7}" font-size="8.5" fill="#94a3b8">0%</text>
        <text x="${W - padR}" y="${H - 7}" text-anchor="end" font-size="8.5" fill="#94a3b8">100%</text>
      </svg>
    </div>
  `;
}

export function renderHamRtsTimelineSvg(inj, grade = 2) {
  const spec = inj.gradeSpecs[grade];
  if (!spec || !spec.applicable) {
    return `
      <div class="rts-redirect-box" data-redirect-injury="${spec?.redirectTo || 'proximalAvulsion'}">
        <strong>Grade ${grade} 不适用于当前损伤模式</strong>
        <p style="font-size:11.5px;margin:4px 0 0;">${spec?.reasonZh || '请切换至匹配级别或对应亚型查看时间轴。'}</p>
      </div>
    `;
  }
  const [wMin, wMax] = spec.rtsWeeks;
  const maxAxis = Math.max(12, Math.ceil(wMax * 1.15));
  const xOf = (w) => 16 + (w / maxAxis) * 320;
  const p1 = wMin * 0.22;
  const p2 = wMin * 0.55;
  const p3 = wMin * 0.85;

  return `
    <div class="svg-frame">
      <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px;">
        <strong>${inj.shortLabel} · Grade ${grade} (${spec.bamic})</strong>
        <span style="color:var(--emerald);font-weight:700;">参考 RTS 窗: ${wMin}–${wMax} 周</span>
      </div>
      <svg viewBox="0 0 356 88" width="100%" height="84" role="img" aria-label="腘绳肌重返运动时间轴">
        <line x1="16" y1="48" x2="336" y2="48" stroke="rgba(148,163,184,0.35)" stroke-width="2"/>
        <rect x="${xOf(0).toFixed(1)}" y="24" width="${Math.max(10, xOf(p1) - xOf(0)).toFixed(1)}" height="18" rx="4" fill="#ef4444" fill-opacity="0.75"/>
        <rect x="${xOf(p1).toFixed(1)}" y="24" width="${Math.max(10, xOf(p2) - xOf(p1)).toFixed(1)}" height="18" rx="4" fill="#f59e0b" fill-opacity="0.78"/>
        <rect x="${xOf(p2).toFixed(1)}" y="24" width="${Math.max(10, xOf(p3) - xOf(p2)).toFixed(1)}" height="18" rx="4" fill="#10b981" fill-opacity="0.78"/>
        <rect x="${xOf(wMin).toFixed(1)}" y="20" width="${Math.max(18, xOf(wMax) - xOf(wMin)).toFixed(1)}" height="26" rx="5" fill="#38bdf8" fill-opacity="0.32" stroke="#38bdf8" stroke-width="1.6"/>
        <text x="${((xOf(wMin) + xOf(wMax)) / 2).toFixed(1)}" y="36" text-anchor="middle" font-size="8.5" fill="#e0f2fe" font-weight="700">RTS 窗</text>
        <text x="16" y="68" font-size="8.5" fill="#94a3b8">0w</text>
        <text x="${xOf(wMin).toFixed(1)}" y="68" text-anchor="middle" font-size="8.5" fill="#7dd3fc">${wMin}w</text>
        <text x="${xOf(wMax).toFixed(1)}" y="68" text-anchor="middle" font-size="8.5" fill="#7dd3fc">${wMax}w</text>
        <text x="336" y="68" text-anchor="end" font-size="8.5" fill="#94a3b8">${maxAxis}w</text>
      </svg>
      <p style="font-size:10.5px;color:var(--text-muted);margin:3px 0 0;">注：群体参考区间非固定承诺；须满足无痛跑、≥90% 离心/等长 LSI 与 Askling H-Test 通关。</p>
    </div>
  `;
}

export function renderHamRtsComparisonSvg(activeId) {
  const maxW = 34;
  return `
    <div class="svg-frame">
      <svg viewBox="0 0 360 176" width="100%" height="168" role="img" aria-label="七类腘绳肌损伤亚型参考重返运动周期对比">
        ${HAM_RTS_BENCHMARKS.map((b, i) => {
          const y = 12 + i * 22;
          const x1 = 124 + (b.rangeWeeks[0] / maxW) * 220;
          const x2 = 124 + (b.rangeWeeks[1] / maxW) * 220;
          const active = b.id === activeId;
          return `
            <text x="118" y="${y + 11}" text-anchor="end" font-size="9.5" fill="${active ? '#f8fafc' : '#94a3b8'}" font-weight="${active ? 700 : 500}">${b.labelZh}</text>
            <line x1="124" y1="${y + 8}" x2="344" y2="${y + 8}" stroke="rgba(148,163,184,0.14)" stroke-width="8" stroke-linecap="round"/>
            <line x1="${x1.toFixed(1)}" y1="${y + 8}" x2="${x2.toFixed(1)}" y2="${y + 8}" stroke="${b.color}" stroke-width="${active ? 10 : 7}" stroke-linecap="round" stroke-opacity="${active ? 1 : 0.72}"/>
            <text x="${Math.min(342, x2 + 4).toFixed(1)}" y="${y + 11}" font-size="8" fill="${active ? '#e0f2fe' : '#94a3b8'}">${b.rangeWeeks[0]}–${b.rangeWeeks[1]}w</text>
          `;
        }).join('')}
        <text x="124" y="170" font-size="8" fill="#64748b">0w</text>
        <text x="234" y="170" text-anchor="middle" font-size="8" fill="#64748b">17w</text>
        <text x="344" y="170" text-anchor="end" font-size="8" fill="#64748b">34w</text>
      </svg>
    </div>
  `;
}

export function renderHamRehabCurveSvg(exerciseId, progress01, contrastVal, meta = {}) {
  const pts = sampleHamRehabCurve(exerciseId, contrastVal, 48);
  const W = 360;
  const H = 152;
  const padL = 32;
  const padR = 10;
  const padT = 16;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const yMin = -22;
  const yMax = 26;
  const xOf = (p) => padL + p * plotW;
  const yOf = (v) => padT + (1 - (Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * plotH;
  const pathOf = (k) => pts.map((d, i) => `${i === 0 ? 'M' : 'L'}${xOf(d.p).toFixed(1)},${yOf(d[k]).toFixed(1)}`).join(' ');
  const curX = xOf(((progress01 % 1) + 1) % 1);
  const zeroY = yOf(0);
  const showContrast = pts.some((d) => Math.abs(d.bflh - d.baseBflh) > 0.6);

  return `
    <div class="svg-frame">
      <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:10px;margin-bottom:4px;color:var(--text-muted);">
        <span><b style="color:#f87171">—</b> BFlh 当前</span>
        <span><b style="color:#c084fc">--</b> BFsh 单关节</span>
        <span><b style="color:#fbbf24">—</b> ST 半腱肌</span>
        ${showContrast ? '<span><b style="color:#38bdf8">··</b> 标准对照 BFlh</span>' : ''}
      </div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="148" role="img" aria-label="${meta.shortZh || '腘绳肌康复动作'} 长度曲线">
        <line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${W - padR}" y2="${zeroY.toFixed(1)}" stroke="rgba(148,163,184,0.35)" stroke-dasharray="3 3"/>
        ${meta.band ? `<rect x="${xOf(meta.band.start).toFixed(1)}" y="${padT}" width="${(xOf(meta.band.end) - xOf(meta.band.start)).toFixed(1)}" height="${plotH}" fill="rgba(56,189,248,0.12)"/><text x="${((xOf(meta.band.start) + xOf(meta.band.end)) / 2).toFixed(1)}" y="${padT + 10}" text-anchor="middle" font-size="8.2" fill="#7dd3fc">${meta.band.labelZh}</text>` : ''}
        ${showContrast ? `<path d="${pathOf('baseBflh')}" fill="none" stroke="#38bdf8" stroke-width="1.6" stroke-dasharray="2 3"/>` : ''}
        <path d="${pathOf('st')}" fill="none" stroke="#fbbf24" stroke-width="1.5" stroke-opacity="0.82"/>
        <path d="${pathOf('bfsh')}" fill="none" stroke="#c084fc" stroke-width="1.8" stroke-dasharray="5 3"/>
        <path d="${pathOf('bflh')}" fill="none" stroke="#f87171" stroke-width="2.2"/>
        <line x1="${curX.toFixed(1)}" y1="${padT}" x2="${curX.toFixed(1)}" y2="${H - padB}" stroke="#f8fafc" stroke-width="1.4" stroke-dasharray="2 2"/>
        <text x="${padL - 4}" y="${padT + 5}" text-anchor="end" font-size="8.5" fill="#94a3b8">+26%</text>
        <text x="${padL - 4}" y="${zeroY + 3}" text-anchor="end" font-size="8.5" fill="#94a3b8">0%</text>
        <text x="${padL - 4}" y="${H - padB}" text-anchor="end" font-size="8.5" fill="#94a3b8">-22%</text>
      </svg>
    </div>
  `;
}

export function renderHamRunningProgressionSvg(activeStageId = 'stage1') {
  const s1 = activeStageId === 'stage1';
  const s2 = activeStageId === 'stage2';
  const s3 = activeStageId === 'stage3';
  const dim = 0.42;

  return `
    <div class="svg-frame">
      <svg viewBox="0 0 360 190" width="100%" height="186" role="img" aria-label="Hickey 2022a 100 m 三阶段渐进跑速度与分区示意">
        <!-- Semicircular velocity gauge (center 180, 74, radius 56) -->
        <path d="M124,74 A56,56 0 0,1 180,18 L180,74 Z" fill="#10b981" fill-opacity="${s1 ? 0.85 : dim}" stroke="#0f172a" stroke-width="1.2"/>
        <path d="M180,18 A56,56 0 0,1 225.3,41.1 L180,74 Z" fill="#f59e0b" fill-opacity="${s2 ? 0.88 : dim}" stroke="#0f172a" stroke-width="1.2"/>
        <path d="M225.3,41.1 A56,56 0 0,1 236,74 L180,74 Z" fill="#ef4444" fill-opacity="${s3 ? 0.90 : dim}" stroke="#0f172a" stroke-width="1.2"/>
        <circle cx="180" cy="74" r="32" fill="#0f172a"/>
        <text x="180" y="69" text-anchor="middle" font-size="8.2" fill="#e2e8f0" font-weight="700">最大速度</text>
        <text x="180" y="80" text-anchor="middle" font-size="7.5" fill="#94a3b8">% MSS</text>
        <text x="116" y="76" text-anchor="end" font-size="8" fill="#94a3b8">0%</text>
        <text x="180" y="12" text-anchor="middle" font-size="8" fill="#10b981" font-weight="700">50%</text>
        <text x="234" y="38" font-size="8" fill="#f59e0b" font-weight="700">80%</text>
        <text x="242" y="76" font-size="8" fill="#ef4444" font-weight="700">100%</text>

        <!-- Stage 1: 20m / 60m / 20m -->
        <g opacity="${s1 ? 1 : 0.62}">
          <text x="10" y="106" font-size="8.5" fill="${s1 ? '#34d399' : '#94a3b8'}" font-weight="700">阶段 1 · ≤50% MSS</text>
          <text x="350" y="106" text-anchor="end" font-size="7.5" fill="#94a3b8">100 m 分区</text>
          <rect x="10" y="110" width="68" height="16" rx="3" fill="#059669" stroke="${s1 ? '#a7f3d0' : 'none'}" stroke-width="${s1 ? 1.2 : 0}"/>
          <rect x="78" y="110" width="204" height="16" fill="#10b981" stroke="${s1 ? '#a7f3d0' : 'none'}" stroke-width="${s1 ? 1.2 : 0}"/>
          <rect x="282" y="110" width="68" height="16" rx="3" fill="#047857" stroke="${s1 ? '#a7f3d0' : 'none'}" stroke-width="${s1 ? 1.2 : 0}"/>
          <text x="44" y="121" text-anchor="middle" font-size="7.5" fill="#ecfdf5" font-weight="700">20m (~25%)</text>
          <text x="180" y="121" text-anchor="middle" font-size="7.5" fill="#052e16" font-weight="700">60m 匀速跑 (≤50%)</text>
          <text x="316" y="121" text-anchor="middle" font-size="7.5" fill="#ecfdf5" font-weight="700">20m 减速</text>
        </g>

        <!-- Stage 2: 30m / 50m / 20m -->
        <g opacity="${s2 ? 1 : 0.62}">
          <text x="10" y="140" font-size="8.5" fill="${s2 ? '#fbbf24' : '#94a3b8'}" font-weight="700">阶段 2 · 50–80% MSS</text>
          <rect x="10" y="144" width="102" height="16" rx="3" fill="#d97706" stroke="${s2 ? '#fde68a' : 'none'}" stroke-width="${s2 ? 1.2 : 0}"/>
          <rect x="112" y="144" width="170" height="16" fill="#f59e0b" stroke="${s2 ? '#fde68a' : 'none'}" stroke-width="${s2 ? 1.2 : 0}"/>
          <rect x="282" y="144" width="68" height="16" rx="3" fill="#b45309" stroke="${s2 ? '#fde68a' : 'none'}" stroke-width="${s2 ? 1.2 : 0}"/>
          <text x="61" y="155" text-anchor="middle" font-size="7.5" fill="#fffbeb" font-weight="700">30m 渐加速</text>
          <text x="197" y="155" text-anchor="middle" font-size="7.5" fill="#451a03" font-weight="700">50m 维持 (→80%)</text>
          <text x="316" y="155" text-anchor="middle" font-size="7.5" fill="#fffbeb" font-weight="700">20m 减速</text>
        </g>

        <!-- Stage 3: 40m / 40m / 20m -->
        <g opacity="${s3 ? 1 : 0.62}">
          <text x="10" y="174" font-size="8.5" fill="${s3 ? '#f87171' : '#94a3b8'}" font-weight="700">阶段 3 · 80–100% MSS (+5%步进)</text>
          <rect x="10" y="177" width="136" height="12" rx="3" fill="#b91c1c" stroke="${s3 ? '#fecaca' : 'none'}" stroke-width="${s3 ? 1.2 : 0}"/>
          <rect x="146" y="177" width="136" height="12" fill="#ef4444" stroke="${s3 ? '#fecaca' : 'none'}" stroke-width="${s3 ? 1.2 : 0}"/>
          <rect x="282" y="177" width="68" height="12" rx="3" fill="#991b1b" stroke="${s3 ? '#fecaca' : 'none'}" stroke-width="${s3 ? 1.2 : 0}"/>
          <text x="78" y="186" text-anchor="middle" font-size="7" fill="#fef2f2" font-weight="700">40m 加速段</text>
          <text x="214" y="186" text-anchor="middle" font-size="7" fill="#fef2f2" font-weight="700">40m 80–100%</text>
          <text x="316" y="186" text-anchor="middle" font-size="7" fill="#fef2f2" font-weight="700">20m 减速</text>
        </g>
      </svg>
    </div>
  `;
}

export function getHamRefShort(rk) {
  const r = HAM_REFERENCES[rk];
  return r ? `${r.authors.split(',')[0].split(' ')[0]} ${r.year}` : rk;
}
