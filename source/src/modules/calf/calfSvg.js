/**
 * modules/calf/calfSvg.js
 * Synchronized 2D educational SVG renderers for Calf / Triceps Surae Muscle Injury Lab:
 *   1. 4-level posterior-leg axial cross-section (Popliteal MG/LG -> Soleus MA/CT/LA -> Distal FGA/GS -> Unified Achilles Waist + Plantaris)
 *   2. 3-muscle biomechanics curve highlighting Soleus vs MG/LG knee-angle dissociation!
 *   3. 4-phase RTS timeline & 7-pattern comparative benchmark chart
 *   4. Calf rehab curve comparing Straight-Knee vs Bent-Knee contrast
 */
import { sampleCalfMovementCurve, sampleCalfRehabCurve } from './calfBiomechanics.js';
import { CALF_REFERENCES, CALF_RTS_BENCHMARKS } from './calfClinicalData.js';

export function getCalfRefShort(rk) {
  const r = CALF_REFERENCES[rk];
  if (!r) return rk;
  const firstAuthor = r.authors.split(',')[0].trim();
  const surname = firstAuthor.replace(/\s+[A-Z]{1,4}\.?$/, '').trim() || firstAuthor.split(' ')[0];
  return `${surname} ${r.year}`;
}

export function renderCalfAxialCrossSectionSvg(level01, activeInjuryId = null, clinicalProc = null, grade = 2) {
  const lvl = Math.max(0, Math.min(1, Number(level01) || 0));
  const g = Math.max(1, Math.min(4, Math.round(Number(grade) || 2)));
  let title = '';
  let desc = '';
  let body = '';

  if (lvl < 0.24) {
    title = '上段 · 腘窝远端与 MG/LG 双头起源';
    desc = '后浅层为饱满的腓肠肌内/外侧头（MG/LG），深层紧贴比目鱼肌上部并开始汇入连续后侧腱膜。';
    body = `
      <ellipse cx="130" cy="62" rx="22" ry="18" fill="#d9cbb1" fill-opacity="0.34" stroke="#d9cbb1" stroke-width="1.4"/>
      <text x="130" y="65" text-anchor="middle" font-size="8.5" fill="#eae1cf">胫骨</text>
      <circle cx="92" cy="70" r="10" fill="#d9cbb1" fill-opacity="0.30" stroke="#d9cbb1" stroke-width="1.2"/>
      <text x="92" y="73" text-anchor="middle" font-size="7" fill="#eae1cf">腓</text>
      <ellipse cx="116" cy="96" rx="48" ry="18" fill="#881337" fill-opacity="0.65" stroke="#c084fc" stroke-width="1.2"/>
      <text x="116" y="99" text-anchor="middle" font-size="8" fill="#f5d0fe">比目鱼肌上部</text>
      <ellipse cx="164" cy="118" rx="36" ry="20" fill="#cf4f47" fill-opacity="0.82"/>
      <text x="164" y="121" text-anchor="middle" font-size="8.5" fill="#fff1f2" font-weight="700">MG 内侧头</text>
      <ellipse cx="94" cy="122" rx="30" ry="18" fill="#be3d5a" fill-opacity="0.80"/>
      <text x="94" y="125" text-anchor="middle" font-size="8.5" fill="#fff1f2" font-weight="700">LG 外侧头</text>
    `;
  } else if (lvl < 0.56) {
    title = '中上段 · 比目鱼肌三大腱膜 (MA/CT/LA) 与 GS 界面';
    desc = 'Balius 2013 经典层面：比目鱼肌内含前内侧(MA)、前外侧(LA)与中央垂直腱(CT)；浅面蓝色为关键的腓-比滑动界面。';
    const ctGlow = activeInjuryId === 'soleusCentralTendon' ? `stroke="#ef4444" stroke-width="${1.5 + g * 0.6}"` : '';
    const gsGlow = activeInjuryId === 'mgMyoaponeurotic' || clinicalProc === 'tennisLegUs' ? `stroke="#ef4444" stroke-width="3"` : '';
    body = `
      <ellipse cx="144" cy="48" rx="18" ry="15" fill="#d9cbb1" fill-opacity="0.34" stroke="#d9cbb1" stroke-width="1.3"/>
      <ellipse cx="86" cy="58" rx="9" ry="9" fill="#d9cbb1" fill-opacity="0.30" stroke="#d9cbb1" stroke-width="1.2"/>
      <ellipse cx="126" cy="88" rx="58" ry="26" fill="#701a38" fill-opacity="0.72" stroke="#9f1239" stroke-width="1.2"/>
      <!-- Soleus 3 aponeuroses -->
      <line x1="154" y1="68" x2="146" y2="96" stroke="#e2e8f0" stroke-width="4" stroke-linecap="round"/>
      <text x="171" y="79" font-size="7.5" fill="#e2e8f0" font-weight="700">MA</text>
      <line x1="92" y1="68" x2="100" y2="96" stroke="#e2e8f0" stroke-width="4" stroke-linecap="round"/>
      <text x="73" y="80" font-size="7.5" fill="#e2e8f0" font-weight="700">LA</text>
      <line x1="126" y1="84" x2="126" y2="112" stroke="#fde68a" stroke-width="4.5" stroke-linecap="round" ${ctGlow}/>
      <text x="126" y="101" text-anchor="middle" font-size="7.5" fill="#fef3c7" font-weight="700">CT 中央腱</text>
      <!-- GS Interface -->
      <path d="M78,116 Q130,124 186,112" fill="none" stroke="#22d3ee" stroke-width="3.2" ${gsGlow}/>
      <text x="188" y="114" font-size="7.2" fill="#22d3ee" font-weight="700">GS界面</text>
      <!-- Gastrocnemius -->
      <ellipse cx="158" cy="132" rx="34" ry="15" fill="#cf4f47" fill-opacity="0.82"/>
      <text x="158" y="135" text-anchor="middle" font-size="8" fill="#fff1f2" font-weight="700">MG</text>
      <ellipse cx="94" cy="131" rx="22" ry="12" fill="#be3d5a" fill-opacity="0.72"/>
      <text x="94" y="134" text-anchor="middle" font-size="7.5" fill="#fff1f2">LG</text>
      <circle cx="179" cy="117" r="4" fill="#38bdf8"/>
      <text x="196" y="128" font-size="6.8" fill="#38bdf8">跖肌腱</text>
    `;
  } else if (lvl < 0.78) {
    title = '下段交界 · 游离腱膜 (FGA) 与不同步滑动区';
    desc = 'Pedret 2020 核心区：MG 远端肌纤维已消失，化作薄韧的游离腱膜 (FGA) 覆于比目鱼肌表面，最易发生积液血肿分层。';
    const fgaHot = activeInjuryId === 'mgFreeAponeurosis' || clinicalProc === 'tennisLegUs';
    body = `
      <ellipse cx="144" cy="52" rx="16" ry="14" fill="#d9cbb1" fill-opacity="0.34" stroke="#d9cbb1" stroke-width="1.3"/>
      <ellipse cx="88" cy="64" rx="8" ry="8" fill="#d9cbb1" fill-opacity="0.30" stroke="#d9cbb1" stroke-width="1.2"/>
      <ellipse cx="128" cy="96" rx="46" ry="22" fill="#701a38" fill-opacity="0.74" stroke="#fde68a" stroke-width="1.2"/>
      <text x="128" y="99" text-anchor="middle" font-size="8.2" fill="#fef3c7" font-weight="700">比目鱼肌远端</text>
      ${fgaHot ? `<ellipse cx="146" cy="119" rx="34" ry="8" fill="#ef4444" fill-opacity="0.45" stroke="#ef4444" stroke-width="1.5"/>` : ''}
      <path d="M94,121 Q132,126 178,118" fill="none" stroke="#f8fafc" stroke-width="5" stroke-linecap="round"/>
      <text x="136" y="138" text-anchor="middle" font-size="8" fill="#f8fafc" font-weight="700">GA / FGA 游离腱膜</text>
      <circle cx="174" cy="108" r="4" fill="#e2e8f0"/>
      <text x="195" y="111" font-size="6.8" fill="#cbd5e1">跖肌腱</text>
    `;
  } else {
    title = '跟腱中段“腰部”横断面 · 止点上 2–6 cm';
    desc = 'Doral 2010 / Szaro 2009：小腿三头肌连续腱膜融合为单一肾形/卵圆形总腱（前缘轻度凹平），虚线示内部 MG/LG/SOL 胶原束分区而非分离索带。';
    const achStroke = activeInjuryId === 'achillesMtjRupture' || clinicalProc === 'achillesRepair' ? '#ef4444' : '#cbd5e1';
    body = `
      <ellipse cx="142" cy="48" rx="15" ry="13" fill="#d9cbb1" fill-opacity="0.34" stroke="#d9cbb1" stroke-width="1.2"/>
      <circle cx="88" cy="62" r="8" fill="#d9cbb1" fill-opacity="0.30" stroke="#d9cbb1" stroke-width="1.2"/>
      <!-- Single unified continuous kidney/oval Achilles tendon cross-section -->
      <path d="M92,115 C92,100 112,101 124,102 C136,101 156,100 156,115 C156,130 139,134 124,134 C109,134 92,130 92,115 Z"
            fill="#f4efe2" fill-opacity="0.96" stroke="${achStroke}" stroke-width="2.2"/>
      <!-- Delicate internal dashed fascicle boundaries (Doral 2010 / Szaro 2009 / Pękala 2017) -->
      <path d="M94,117 Q124,121 154,115" fill="none" stroke="#94a3b8" stroke-width="1.0" stroke-dasharray="3 2.5"/>
      <path d="M121,102 L127,118" fill="none" stroke="#94a3b8" stroke-width="1.0" stroke-dasharray="3 2.5"/>
      <text x="124" y="128" text-anchor="middle" font-size="6.8" fill="#475569" font-weight="700">MG 浅层束</text>
      <text x="108" y="112" text-anchor="middle" font-size="6.3" fill="#475569">LG</text>
      <text x="140" y="112" text-anchor="middle" font-size="6.3" fill="#475569">SOL</text>
      <circle cx="164" cy="110" r="4.2" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.9"/>
      <text x="174" y="112" font-size="7" fill="#cbd5e1">跖肌腱</text>
      <text x="124" y="147" text-anchor="middle" font-size="6.9" fill="#94a3b8">单一连续跟腱（虚线仅示内部纤维束分区）</text>
    `;
  }

  return `
    <div class="svg-frame">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;font-size:11px;">
        <strong style="color:var(--accent);">${title}</strong>
        <span style="color:var(--text-muted);font-size:9.8px;">轴位（外侧← →内侧）</span>
      </div>
      <svg viewBox="0 0 260 154" width="100%" height="148" role="img" aria-label="${title}">${body}</svg>
      <p style="font-size:10.3px;color:var(--text-muted);margin:3px 0 0;">${desc}</p>
    </div>
  `;
}

export function renderCalfBiomechCurveSvg(movementId, phase01, dangerRange = [0.15, 0.35]) {
  const pts = sampleCalfMovementCurve(movementId, 48);
  const W = 360;
  const H = 148;
  const padL = 32;
  const padR = 10;
  const padT = 14;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const yMin = -24;
  const yMax = 20;
  const xOf = (p) => padL + p * plotW;
  const yOf = (v) => padT + (1 - (Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * plotH;
  const pathOf = (k) => pts.map((d, i) => `${i === 0 ? 'M' : 'L'}${xOf(d.p).toFixed(1)},${yOf(d[k]).toFixed(1)}`).join(' ');
  const curX = xOf(((phase01 % 1) + 1) % 1);
  const zeroY = yOf(0);

  return `
    <div class="svg-frame">
      <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:10px;margin-bottom:3px;color:var(--text-muted);">
        <span><b style="color:#fb7185">—</b> MG 腓肠肌内侧</span>
        <span><b style="color:#c084fc">--</b> Soleus 单关节</span>
        <span><b style="color:#f59e0b">▭</b> 高危窗口</span>
      </div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="142" role="img" aria-label="小腿三头肌动作周期长度曲线">
        <rect x="${xOf(dangerRange[0]).toFixed(1)}" y="${padT}" width="${(xOf(dangerRange[1]) - xOf(dangerRange[0])).toFixed(1)}" height="${plotH}" fill="rgba(245,158,11,0.16)"/>
        <line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${W - padR}" y2="${zeroY.toFixed(1)}" stroke="rgba(148,163,184,0.35)" stroke-dasharray="3 3"/>
        <path d="${pathOf('soleus')}" fill="none" stroke="#c084fc" stroke-width="2" stroke-dasharray="5 3"/>
        <path d="${pathOf('mg')}" fill="none" stroke="#fb7185" stroke-width="2.2"/>
        <line x1="${curX.toFixed(1)}" y1="${padT}" x2="${curX.toFixed(1)}" y2="${H - padB}" stroke="#f8fafc" stroke-width="1.4" stroke-dasharray="2 2"/>
        <text x="${padL - 4}" y="${padT + 5}" text-anchor="end" font-size="8.2" fill="#94a3b8">+20%</text>
        <text x="${padL - 4}" y="${zeroY + 3}" text-anchor="end" font-size="8.2" fill="#94a3b8">0%</text>
        <text x="${padL - 4}" y="${H - padB}" text-anchor="end" font-size="8.2" fill="#94a3b8">-24%</text>
      </svg>
    </div>
  `;
}

export function renderCalfRtsTimelineSvg(inj, grade) {
  const gs = inj?.gradeSpecs?.[grade];
  if (!gs?.applicable || !gs.timeline) {
    return `<div class="rts-redirect-box" style="padding:10px;border:1px solid var(--amber);border-radius:8px;font-size:11px;color:var(--amber);">提示：${gs?.imagingDetailZh || '此分级请转看关联亚型'}</div>`;
  }
  const tl = gs.timeline;
  const maxAxis = tl.maxWeeks;
  const colors = ['#38bdf8', '#f59e0b', '#10b981', '#a78bfa'];
  const xOf = (w) => 16 + (w / maxAxis) * 320;
  return `
    <div class="svg-frame">
      <div style="display:flex;justify-content:space-between;font-size:10.5px;margin-bottom:4px;">
        <strong>参考 RTS 趋势（${gs.bamicCode}）</strong>
        <span style="color:var(--emerald);font-weight:700;">约 ${tl.rtpWindow[0]}–${tl.rtpWindow[1]} 周（非固定承诺）</span>
      </div>
      <svg viewBox="0 0 352 74" width="100%" height="72" role="img" aria-label="${inj.shortZh} 阶段时间轴">
        ${tl.phases.map((ph, i) => {
          const x1 = xOf(ph.startW);
          const w = Math.max(8, xOf(ph.endW) - x1);
          return `<rect x="${x1.toFixed(1)}" y="18" width="${w.toFixed(1)}" height="18" rx="4" fill="${colors[i]}" fill-opacity="0.82"/>
            <text x="${(x1 + w / 2).toFixed(1)}" y="30" text-anchor="middle" font-size="7.2" fill="#0f172a" font-weight="700">${ph.stage}</text>`;
        }).join('')}
        <line x1="${xOf(tl.rtpWindow[0]).toFixed(1)}" y1="44" x2="${xOf(tl.rtpWindow[1]).toFixed(1)}" y2="44" stroke="#10b981" stroke-width="5" stroke-linecap="round"/>
        <text x="16" y="66" font-size="8" fill="#94a3b8">0w</text>
        <text x="336" y="66" text-anchor="end" font-size="8" fill="#94a3b8">${maxAxis}w</text>
      </svg>
    </div>
  `;
}

export function renderCalfRtsComparisonSvg(activeId) {
  const maxW = 36;
  return `
    <div class="svg-frame">
      <svg viewBox="0 0 360 176" width="100%" height="168" role="img" aria-label="七类小腿损伤亚型参考 RTS 对比">
        ${CALF_RTS_BENCHMARKS.map((b, i) => {
          const y = 12 + i * 22;
          const x1 = 132 + (b.rangeWeeks[0] / maxW) * 212;
          const x2 = 132 + (b.rangeWeeks[1] / maxW) * 212;
          const act = b.id === activeId;
          return `
            <text x="126" y="${y + 11}" text-anchor="end" font-size="9" fill="${act ? '#f8fafc' : '#94a3b8'}" font-weight="${act ? 700 : 500}">${b.labelZh}</text>
            <line x1="132" y1="${y + 8}" x2="344" y2="${y + 8}" stroke="rgba(148,163,184,0.14)" stroke-width="8" stroke-linecap="round"/>
            <line x1="${x1.toFixed(1)}" y1="${y + 8}" x2="${x2.toFixed(1)}" y2="${y + 8}" stroke="${b.color}" stroke-width="${act ? 10 : 7}" stroke-linecap="round" stroke-opacity="${act ? 1 : 0.72}"/>
            <text x="${Math.min(342, x2 + 3).toFixed(1)}" y="${y + 11}" font-size="7.5" fill="${act ? '#e0f2fe' : '#94a3b8'}">${b.rangeWeeks[0]}–${b.rangeWeeks[1]}w</text>
          `;
        }).join('')}
        <text x="132" y="170" font-size="8" fill="#64748b">0w</text>
        <text x="238" y="170" text-anchor="middle" font-size="8" fill="#64748b">18w</text>
        <text x="344" y="170" text-anchor="end" font-size="8" fill="#64748b">36w</text>
      </svg>
    </div>
  `;
}

export function renderCalfRehabCurveSvg(exerciseId, progress01, contrastVal, meta = {}) {
  const pts = sampleCalfRehabCurve(exerciseId, contrastVal, 48);
  const W = 360;
  const H = 148;
  const padL = 32;
  const padR = 10;
  const padT = 16;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const yMin = -28;
  const yMax = 20;
  const xOf = (p) => padL + p * plotW;
  const yOf = (v) => padT + (1 - (Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * plotH;
  const pathOf = (k) => pts.map((d, i) => `${i === 0 ? 'M' : 'L'}${xOf(d.p).toFixed(1)},${yOf(d[k]).toFixed(1)}`).join(' ');
  const curX = xOf(((progress01 % 1) + 1) % 1);
  const zeroY = yOf(0);
  const showContrast = pts.some((d) => Math.abs(d.mg - d.baseMg) > 0.6);

  return `
    <div class="svg-frame">
      <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:10px;margin-bottom:4px;color:var(--text-muted);">
        <span><b style="color:#fb7185">—</b> MG 当前</span>
        <span><b style="color:#c084fc">--</b> Soleus 单关节</span>
        ${showContrast ? '<span><b style="color:#38bdf8">··</b> 标准直膝 MG 对照</span>' : ''}
      </div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="142" role="img" aria-label="${meta.shortZh || '小腿康复动作'} 长度曲线">
        <line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${W - padR}" y2="${zeroY.toFixed(1)}" stroke="rgba(148,163,184,0.35)" stroke-dasharray="3 3"/>
        ${meta.band ? `<rect x="${xOf(meta.band.start).toFixed(1)}" y="${padT}" width="${(xOf(meta.band.end) - xOf(meta.band.start)).toFixed(1)}" height="${plotH}" fill="rgba(16,185,129,0.12)"/>` : ''}
        ${showContrast ? `<path d="${pathOf('baseMg')}" fill="none" stroke="#38bdf8" stroke-width="1.6" stroke-dasharray="2 3"/>` : ''}
        <path d="${pathOf('soleus')}" fill="none" stroke="#c084fc" stroke-width="2" stroke-dasharray="5 3"/>
        <path d="${pathOf('mg')}" fill="none" stroke="#fb7185" stroke-width="2.2"/>
        <line x1="${curX.toFixed(1)}" y1="${padT}" x2="${curX.toFixed(1)}" y2="${H - padB}" stroke="#f8fafc" stroke-width="1.4" stroke-dasharray="2 2"/>
        <text x="${padL - 4}" y="${padT + 5}" text-anchor="end" font-size="8.2" fill="#94a3b8">+20%</text>
        <text x="${padL - 4}" y="${zeroY + 3}" text-anchor="end" font-size="8.2" fill="#94a3b8">0%</text>
        <text x="${padL - 4}" y="${H - padB}" text-anchor="end" font-size="8.2" fill="#94a3b8">-28%</text>
      </svg>
    </div>
  `;
}
