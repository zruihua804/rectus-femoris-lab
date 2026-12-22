/**
 * crossSectionSvg.js
 * Synchronized 2D educational SVG renderers:
 * 1. Axial cross-section of the Rectus Femoris "muscle-within-a-muscle" & distal trilaminar QT
 *    with 4-grade lesion scaling & ACL RFT stripper cleavage plane.
 * 2. Biomechanical movement curve SVG showing Hip Flexion, Knee Flexion, RF MTU Length Δ%,
 *    and shaded high-risk injury danger window.
 * 3. Evidence-based Return-to-Sport (RTS) 4-phase Gantt timeline & 7-pattern benchmark SVGs.
 * 4. Rehab exercise hip/knee & MTU Δ% comparison SVG (supporting standard vs hip-compensation overlay).
 */
import { sampleMovementCurve, sampleRehabExerciseCurve } from './rfBiomechanics.js';
import { REFERENCES, RTS_COMPARISON_BENCHMARKS } from './rfClinicalData.js';

/**
 * Generates an educational axial schematic SVG synced to `level01` (0 = proximal, 1 = distal suprapatellar).
 */
export function renderAxialCrossSectionSvg(level01, activeInjuryId = null, aclHarvestActive = false, injuryGrade = 2) {
  const lvl = Math.max(0, Math.min(1, Number(level01) || 0));
  const grade = Math.max(1, Math.min(4, Math.round(Number(injuryGrade) || 2)));

  let zoneTitle = '中段肌腹 · 肌中肌典型构筑';
  let zoneDesc = '内层双羽状核心围绕垂直中央腱分隔，外层单羽状袖套环抱包裹，后壁渐现 U 形腱膜。';
  let regionMode = 'mid';

  if (lvl < 0.24) {
    regionMode = 'proximal';
    zoneTitle = '近端 1/3 · 直头/反折头移行区';
    zoneDesc = '近端前方腱膜铺展于前缘；反折头向深部旋转形成特征性“逗号样 (Comma)”中央腱。';
  } else if (lvl >= 0.62 && lvl < 0.80) {
    regionMode = 'distalBelly';
    zoneTitle = '远端 1/3 · 后方 U 形腱膜汇合区';
    zoneDesc = '中央腱逐渐细化消退，远端后方 U 形腱膜显著增宽包覆后壁及两侧缘收集肌束。';
  } else if (lvl >= 0.80) {
    regionMode = 'suprapatellar';
    zoneTitle = '髌上肌腱段 · 三层片层与髌上囊';
    zoneDesc = '股直肌远端腱 (浅层) + 股内外侧肌 (中层) + 股中间肌 (深层) 叠覆，后方紧邻髌上囊与股骨。';
  }

  let pathologyMarkup = '';
  let pathologyBadge = '';
  const gScale = grade === 1 ? 0.62 : grade === 2 ? 0.92 : grade === 3 ? 1.2 : 1.38;

  if (aclHarvestActive && regionMode === 'suprapatellar') {
    pathologyBadge = 'ACL RFT 浅层切取平面示意';
    pathologyMarkup = `
      <rect x="114" y="34" width="52" height="15" rx="4" fill="#10b981" fill-opacity="0.65" stroke="#34d399" stroke-width="2" />
      <rect x="86" y="45" width="24" height="12" rx="3" fill="#e2e8f0" fill-opacity="0.7" />
      <rect x="170" y="45" width="24" height="12" rx="3" fill="#e2e8f0" fill-opacity="0.7" />
      <line x1="92" y1="56" x2="188" y2="56" stroke="#fbbf24" stroke-width="2.5" stroke-dasharray="5 3" />
      <text x="140" y="29" text-anchor="middle" font-size="9" fill="#34d399" font-weight="700">10mm 浅层 RFT 被取腱器抬起剥离</text>
      <text x="140" y="68" text-anchor="middle" font-size="8" fill="#fbbf24">取腱器滑行平面（保留两侧缘 + 中/深层）</text>
    `;
  } else if (activeInjuryId === 'centralMtj' && regionMode !== 'suprapatellar') {
    pathologyBadge = `Grade ${grade} (${grade}b): 中央腱完整 + 牛眼征`;
    const rx = Math.round(28 * gScale);
    const ry = Math.round(20 * gScale);
    pathologyMarkup = `
      <ellipse cx="140" cy="86" rx="${rx}" ry="${ry}" fill="#38bdf8" fill-opacity="0.34" stroke="#38bdf8" stroke-width="2" stroke-dasharray="4 2" />
      <text x="140" y="124" text-anchor="middle" font-size="8.8" fill="#38bdf8" font-weight="700">Bull's-Eye 牛眼征 (Grade ${grade})：腱周水肿 / 中央腱完整</text>
    `;
  } else if (activeInjuryId === 'intratendinous' && regionMode !== 'suprapatellar') {
    pathologyBadge = `Grade ${grade} (${grade}c): 中央腱腱内撕裂`;
    const rx = Math.round(24 * gScale);
    const ry = Math.round(18 * gScale);
    pathologyMarkup = `
      <ellipse cx="140" cy="86" rx="${rx}" ry="${ry}" fill="#ef4444" fill-opacity="0.30" stroke="#ef4444" stroke-width="1.8" />
      <path d="M135 67 L145 83 L134 96 L144 106" stroke="#f87171" stroke-width="${grade >= 3 ? 3.8 : 2.6}" fill="none" />
      <text x="140" y="124" text-anchor="middle" font-size="8.8" fill="#f87171" font-weight="700">中央腱连续性中断 / 裂隙 (${grade}c)</text>
    `;
  } else if (activeInjuryId === 'degloving' && (regionMode === 'mid' || regionMode === 'proximal')) {
    pathologyBadge = `Grade ${grade}: 肌内脱套样剥离`;
    const arcSpan = grade === 2 ? 'M100 66 A 44 28 0 0 1 180 66' : '';
    pathologyMarkup = grade <= 2
      ? `<path d="${arcSpan}" fill="none" stroke="#22d3ee" stroke-width="5.5" stroke-linecap="round" />
         <text x="140" y="128" text-anchor="middle" font-size="8.8" fill="#22d3ee" font-weight="700">Grade 2 部分弧形层间剥离（局部积液裂隙）</text>`
      : `<ellipse cx="140" cy="88" rx="46" ry="30" fill="none" stroke="#22d3ee" stroke-width="${grade === 4 ? 7.5 : 5.5}" stroke-opacity="0.72" />
         <ellipse cx="140" cy="88" rx="46" ry="30" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="4 3" />
         <text x="140" y="128" text-anchor="middle" font-size="8.8" fill="#22d3ee" font-weight="700">Grade ${grade} 360° 环周脱套积液（内芯回缩）</text>`;
  } else if (activeInjuryId === 'myofascial') {
    pathologyBadge = `Grade ${grade} (${grade}a): 周边肌筋膜渗出`;
    pathologyMarkup = `
      <path d="M84 114 Q140 138 196 114" fill="none" stroke="#38bdf8" stroke-width="${3 + grade * 1.4}" stroke-linecap="round" stroke-opacity="0.78" />
      <text x="140" y="138" text-anchor="middle" font-size="8.8" fill="#38bdf8" font-weight="700">Grade ${grade} 周边肌筋膜 / U形腱膜外缘积液</text>
    `;
  } else if (activeInjuryId === 'distalTendon' && regionMode === 'suprapatellar') {
    const defectH = grade === 1 ? 8 : grade === 2 ? 15 : grade === 3 ? 28 : 42;
    pathologyBadge = `Grade ${grade}: ${grade <= 2 ? '浅层部分' : grade === 3 ? '浅+中层' : '全层三层'}断裂`;
    pathologyMarkup = `
      <rect x="94" y="44" width="92" height="${defectH}" rx="4" fill="#ef4444" fill-opacity="0.48" stroke="#f87171" stroke-width="2" />
      <text x="140" y="36" text-anchor="middle" font-size="8.8" fill="#f87171" font-weight="700">Grade ${grade} 远端股四头肌腱受累深度示意</text>
    `;
  }

  let bodyMarkup = '';
  if (regionMode === 'suprapatellar') {
    bodyMarkup = `
      <ellipse cx="140" cy="128" rx="34" ry="20" fill="#e2d9c8" fill-opacity="0.88" stroke="#94a3b8" stroke-width="1.5" />
      <text x="140" y="132" text-anchor="middle" font-size="9" fill="#1e293b" font-weight="700">股骨远端 Femur</text>
      <path d="M98 98 Q140 108 182 98 Q176 91 140 94 Q104 91 98 98 Z" fill="#38bdf8" fill-opacity="0.42" stroke="#38bdf8" stroke-width="1.3" />
      <text x="218" y="99" font-size="8.5" fill="#7dd3fc">髌上囊</text>
      <rect x="92" y="77" width="96" height="11" rx="5" fill="#c4b5fd" fill-opacity="0.88" stroke="#8b5cf6" stroke-width="1.2" />
      <text x="50" y="85" font-size="8.5" fill="#c4b5fd" text-anchor="end">深层 VI</text>
      <rect x="86" y="63" width="108" height="12" rx="5" fill="#a78bfa" fill-opacity="0.82" stroke="#7c3aed" stroke-width="1.2" />
      <text x="50" y="71" font-size="8.5" fill="#a78bfa" text-anchor="end">中层 VL/VM</text>
      ${
        aclHarvestActive
          ? ''
          : `<rect x="94" y="45" width="92" height="13" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.4" />
             <text x="50" y="54" font-size="8.5" fill="#fde68a" text-anchor="end">浅层 RFT</text>`
      }
    `;
  } else {
    const isProx = regionMode === 'proximal';
    const isDist = regionMode === 'distalBelly';
    const outerRx = isDist ? 66 : 76;
    const outerRy = isDist ? 36 : 44;
    const innerRx = isDist ? 30 : 42;
    const innerRy = isDist ? 20 : 27;

    bodyMarkup = `
      <ellipse cx="140" cy="146" rx="22" ry="11" fill="#e2d9c8" fill-opacity="0.45" stroke="#94a3b8" stroke-width="1" />
      <text x="140" y="150" text-anchor="middle" font-size="8" fill="#cbd5e1">股骨前皮质</text>
      <ellipse cx="140" cy="88" rx="${outerRx}" ry="${outerRy}" fill="#c8434a" fill-opacity="0.46" stroke="#f87171" stroke-width="1.5" />
      ${!isDist ? `<ellipse cx="140" cy="88" rx="${innerRx}" ry="${innerRy}" fill="#991b22" fill-opacity="0.72" stroke="#f472b6" stroke-width="1.2" stroke-dasharray="3 2" />` : ''}
      ${!isDist ? `<path d="M${140 - outerRx * 0.72} 54 Q140 36 ${140 + outerRx * 0.72} 54" fill="none" stroke="#e2e8f0" stroke-width="4.5" stroke-linecap="round" />` : ''}
      ${!isProx ? `<path d="M${140 - outerRx * 0.78} 102 Q140 ${94 + outerRy * 0.95} ${140 + outerRx * 0.78} 102" fill="none" stroke="#bae6fd" stroke-width="${isDist ? 6 : 4}" stroke-linecap="round" />` : ''}
      ${
        isProx
          ? `<path d="M132 72 Q148 76 144 98" fill="none" stroke="#fef3c7" stroke-width="6" stroke-linecap="round" />`
          : !isDist
          ? `<line x1="140" y1="68" x2="140" y2="108" stroke="#fef3c7" stroke-width="5" stroke-linecap="round" />`
          : `<circle cx="140" cy="86" r="2.8" fill="#fef3c7" fill-opacity="0.6" />`
      }
      <text x="18" y="54" font-size="8.5" fill="#fca5a5">外层单羽状</text>
      ${!isDist ? `<text x="218" y="88" font-size="8.5" fill="#fbcfe8">内层双羽状</text>` : ''}
      ${!isDist ? `<text x="140" y="29" text-anchor="middle" font-size="8.5" fill="#e2e8f0">近端前方腱膜</text>` : ''}
      ${!isProx ? `<text x="215" y="118" font-size="8.5" fill="#bae6fd">后方U形腱膜</text>` : ''}
    `;
  }

  return `
    <svg class="axial-svg" viewBox="0 0 280 162" role="img" aria-label="股直肌横断面教学示意图">
      <rect x="1" y="1" width="278" height="160" rx="10" fill="rgba(15, 23, 42, 0.72)" stroke="rgba(148, 163, 184, 0.25)" />
      <text x="12" y="16" font-size="9.5" fill="#38bdf8" font-weight="700">${zoneTitle}</text>
      ${pathologyBadge ? `<text x="268" y="16" text-anchor="end" font-size="8.2" fill="#fbbf24" font-weight="700">${pathologyBadge}</text>` : ''}
      <text x="12" y="152" font-size="7.5" fill="#64748b">A (前)</text>
      <text x="268" y="152" text-anchor="end" font-size="7.5" fill="#64748b">教学示意图 · 非真实个体影像</text>
      ${bodyMarkup}
      ${pathologyMarkup}
    </svg>
    <p class="axial-caption">${zoneDesc}</p>
  `;
}

/**
 * Generates an SVG multi-trace chart for the active movement cycle (Hip angle, Knee angle, RF MTU Δ%)
 * with optional shaded high-risk danger window.
 */
export function renderBiomechanicsCurveSvg(movementId, currentPhase01, dangerRange = null) {
  const pts = sampleMovementCurve(movementId, 56);
  const w = 310;
  const h = 132;
  const padL = 28;
  const padR = 10;
  const padT = 16;
  const padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const mapX = (p) => padL + p * plotW;
  const mapAngleY = (deg) => padT + (1 - (deg + 30) / 170) * plotH;
  const mapMtuY = (pct) => padT + (1 - (pct + 25) / 55) * plotH;

  const hipPath = pts
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${mapX(pt.phase).toFixed(1)} ${mapAngleY(pt.hipFlexDeg).toFixed(1)}`)
    .join(' ');
  const kneePath = pts
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${mapX(pt.phase).toFixed(1)} ${mapAngleY(pt.kneeFlexDeg).toFixed(1)}`)
    .join(' ');
  const mtuPath = pts
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${mapX(pt.phase).toFixed(1)} ${mapMtuY(pt.mtuDeltaPct).toFixed(1)}`)
    .join(' ');

  let dangerBandMarkup = '';
  if (Array.isArray(dangerRange) && dangerRange.length === 2) {
    const x1 = mapX(dangerRange[0]);
    const x2 = mapX(dangerRange[1]);
    const bw = Math.max(4, x2 - x1);
    dangerBandMarkup = `
      <rect x="${x1.toFixed(1)}" y="${padT}" width="${bw.toFixed(1)}" height="${plotH}" fill="#ef4444" fill-opacity="0.18" stroke="#ef4444" stroke-opacity="0.45" stroke-dasharray="3 2" />
      <text x="${(x1 + bw * 0.5).toFixed(1)}" y="${padT + 9}" text-anchor="middle" font-size="7.5" fill="#fca5a5" font-weight="700">高危致伤窗</text>
    `;
  }

  const cursorX = mapX(((currentPhase01 % 1) + 1) % 1).toFixed(1);
  const zeroMtuY = mapMtuY(0).toFixed(1);

  return `
    <svg class="curve-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="周期角度与肌腱长度趋势曲线">
      <rect x="0" y="0" width="${w}" height="${h}" rx="8" fill="rgba(15, 23, 42, 0.58)" stroke="rgba(148, 163, 184, 0.2)" />
      ${dangerBandMarkup}
      <line x1="${padL}" y1="${zeroMtuY}" x2="${w - padR}" y2="${zeroMtuY}" stroke="rgba(148,163,184,0.25)" stroke-dasharray="3 3" />
      <path d="${hipPath}" fill="none" stroke="#38bdf8" stroke-width="1.8" />
      <path d="${kneePath}" fill="none" stroke="#a78bfa" stroke-width="1.8" />
      <path d="${mtuPath}" fill="none" stroke="#10b981" stroke-width="2.2" />
      <line x1="${cursorX}" y1="${padT - 2}" x2="${cursorX}" y2="${h - padB + 2}" stroke="#fbbf24" stroke-width="1.8" />
      <text x="${padL}" y="${h - 6}" font-size="8" fill="#94a3b8">0%</text>
      <text x="${(padL + w - padR) / 2}" y="${h - 6}" text-anchor="middle" font-size="8" fill="#94a3b8">动作周期 Phase</text>
      <text x="${w - padR}" y="${h - 6}" text-anchor="end" font-size="8" fill="#94a3b8">100%</text>
      <text x="${padL}" y="10.5" font-size="8" fill="#38bdf8">● 髋角</text>
      <text x="${padL + 42}" y="10.5" font-size="8" fill="#a78bfa">● 膝角</text>
      <text x="${padL + 84}" y="10.5" font-size="8" fill="#10b981">● 股直肌MTU Δ%</text>
      <text x="${padL + 168}" y="10.5" font-size="8" fill="#fca5a5">■ 损伤危险区</text>
    </svg>
  `;
}

function escapeHtmlAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildWeekTicks(maxW) {
  const step = maxW <= 4 ? 1 : maxW <= 8 ? 2 : maxW <= 16 ? 4 : maxW <= 24 ? 6 : 8;
  const ticks = [0];
  for (let w = step; w < maxW; w += step) {
    if (maxW - w >= step * 0.45) ticks.push(w);
  }
  if (!ticks.includes(maxW)) ticks.push(maxW);
  return ticks;
}

/**
 * Generates an evidence-based 4-phase Return-to-Sport (RTS) Gantt timeline chart
 * for the selected injury pattern & grade (1-4).
 */
export function renderRtsTimelineSvg(inj, grade) {
  const g = Math.max(1, Math.min(4, Math.round(Number(grade) || 2)));
  const gSpec = inj?.gradeSpecs?.[g];

  if (!gSpec || !gSpec.applicable || !gSpec.timeline) {
    const target = gSpec?.redirectTarget;
    return `
      <div class="rts-redirect-box">
        <div class="rts-redirect-title">当前分层说明：${escapeHtmlAttr(gSpec?.bamicCode || `${g} 级不适用独立时间轴`)}</div>
        <p>${escapeHtmlAttr(gSpec?.imagingDetailZh || '按 BAMIC 解剖后缀分类，该等级需归并至对应解剖模式进行管理。')}</p>
        ${
          target
            ? `<button class="pill-btn rts-redirect-btn" data-redirect-injury="${escapeHtmlAttr(target.injuryId)}" data-redirect-grade="${target.grade}">${escapeHtmlAttr(target.labelZh)} →</button>`
            : ''
        }
      </div>
    `;
  }

  const tl = gSpec.timeline;
  const maxW = tl.maxWeeks;
  const w = 360;
  const h = 198;
  const padL = 82;
  const padR = 14;
  const padT = 34;
  const padB = 34;
  const plotW = w - padL - padR;
  const rowH = 31;

  const mapX = (wk) => padL + (Math.max(0, Math.min(maxW, wk)) / maxW) * plotW;
  const ticks = buildWeekTicks(maxW);

  const gridLines = ticks
    .map((wk) => {
      const x = mapX(wk).toFixed(1);
      return `
        <line x1="${x}" y1="${padT - 2}" x2="${x}" y2="${h - padB}" stroke="rgba(148,163,184,0.16)" stroke-dasharray="${wk === 0 ? 'none' : '3 3'}" />
        <text x="${x}" y="${h - padB + 11}" text-anchor="middle" font-size="7.5" fill="#94a3b8">${wk}${wk === maxW ? '周' : ''}</text>
      `;
    })
    .join('');

  const rtpX1 = mapX(tl.rtpWindow[0]);
  const rtpX2 = mapX(tl.rtpWindow[1]);
  const rtpW = Math.max(6, rtpX2 - rtpX1);
  const rtpCenterX = Math.min(w - padR - 26, Math.max(padL + 26, rtpX1 + rtpW * 0.5));

  const barsMarkup = tl.phases
    .map((ph, idx) => {
      const y = padT + 4 + idx * rowH;
      const x1 = mapX(ph.startW);
      const x2 = mapX(ph.endW);
      const bw = Math.max(8, x2 - x1);
      const barH = 15;
      const barY = y + 3;
      const durText = `${ph.rangeZh}`;
      const labelInside = bw >= 52;
      const textX = labelInside ? x1 + bw * 0.5 : Math.min(w - padR - 2, x2 + 4);
      const textAnchor = labelInside ? 'middle' : x2 + 36 > w - padR ? 'end' : 'start';
      const insideOrOutsideX = textAnchor === 'end' && !labelInside ? Math.max(padL + 2, x1 - 4) : textX;

      return `
        <g>
          <text x="${padL - 6}" y="${y + 10.5}" text-anchor="end" font-size="8.2" font-weight="700" fill="#e2e8f0">${escapeHtmlAttr(ph.stage)}</text>
          <text x="${padL - 6}" y="${y + 20.5}" text-anchor="end" font-size="7.2" fill="#94a3b8">${escapeHtmlAttr(ph.rangeZh)}</text>
          <rect x="${x1.toFixed(1)}" y="${barY.toFixed(1)}" width="${bw.toFixed(1)}" height="${barH}" rx="4" fill="${ph.color}" fill-opacity="0.82" stroke="${ph.color}" stroke-width="0.9">
            <title>${escapeHtmlAttr(ph.stage)} (${escapeHtmlAttr(ph.rangeZh)}): ${escapeHtmlAttr(ph.principleZh)}</title>
          </rect>
          ${
            bw >= 18
              ? `<text x="${insideOrOutsideX.toFixed(1)}" y="${barY + 10.5}" text-anchor="${textAnchor}" font-size="7" font-weight="700" fill="${labelInside ? '#04121f' : '#cbd5e1'}">${escapeHtmlAttr(durText)}</text>`
              : ''
          }
          <circle cx="${x2.toFixed(1)}" cy="${(barY + barH * 0.5).toFixed(1)}" r="2.3" fill="#0f172a" stroke="${ph.color}" stroke-width="1.3" />
        </g>
      `;
    })
    .join('');

  const shortBamic = gSpec.bamicCode.split('（')[0].split(' ·')[0];
  const principleLegendHtml = tl.phases
    .map(
      (ph) => `
      <div class="rts-principle-row">
        <span class="rts-dot" style="background:${ph.color};"></span>
        <div class="rts-principle-text">
          <span class="rts-phase-name">${escapeHtmlAttr(ph.stage)} <small>(${escapeHtmlAttr(ph.rangeZh)})</small>：</span>${escapeHtmlAttr(ph.principleZh)}
        </div>
      </div>
    `
    )
    .join('');

  const refChipsHtml = (tl.evidenceRefs || [])
    .filter((rk) => Boolean(REFERENCES[rk]))
    .map((rk) => {
      const ref = REFERENCES[rk];
      const lead = ref.authors.split(',')[0].split(' ')[0];
      return `<button class="ref-chip" data-open-ref="${rk}">${escapeHtmlAttr(lead)} ${ref.year}</button>`;
    })
    .join('');

  return `
    <div class="rts-chart-card">
      <svg class="rts-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="伤后四阶段康复原则与大致重返运动时间轴">
        <rect x="0" y="0" width="${w}" height="${h}" rx="8" fill="rgba(15, 23, 42, 0.64)" stroke="rgba(148, 163, 184, 0.24)" />
        <text x="10" y="15.5" font-size="9.5" font-weight="700" fill="#e2e8f0">四阶段康复时间轴 · ${escapeHtmlAttr(shortBamic)} (${g} 级)</text>
        <rect x="${(w - 118).toFixed(1)}" y="5.5" width="108" height="14" rx="7" fill="rgba(16, 185, 129, 0.16)" stroke="rgba(16, 185, 129, 0.5)" stroke-width="0.8" />
        <text x="${(w - 64).toFixed(1)}" y="15" text-anchor="middle" font-size="7.5" font-weight="700" fill="#34d399">RTS 窗 ${tl.rtpWindow[0]}–${tl.rtpWindow[1]} 周</text>

        <rect x="${rtpX1.toFixed(1)}" y="${padT}" width="${rtpW.toFixed(1)}" height="${h - padT - padB}" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.55" stroke-dasharray="3 2" />
        <text x="${rtpCenterX.toFixed(1)}" y="${padT - 5}" text-anchor="middle" font-size="7.2" font-weight="700" fill="#34d399">大致重返运动参考窗</text>

        ${gridLines}
        ${barsMarkup}

        <line x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}" stroke="rgba(148,163,184,0.38)" stroke-width="1" />
        <text x="${padL}" y="${h - 7}" font-size="7.2" fill="#94a3b8">● 圆点 = 阶段客观评估门槛 (非机械日历)</text>
        <text x="${w - padR}" y="${h - 7}" text-anchor="end" font-size="7.2" fill="#34d399">周 (Weeks)</text>
      </svg>

      <div class="rts-rtp-banner">
        <strong>大致重返运动时间：</strong>${escapeHtmlAttr(tl.rtpLabelZh)}
      </div>

      <div class="rts-principles-box">
        <div class="rts-subhead">各阶段核心康复原则（按顺序通关）：</div>
        ${principleLegendHtml}
      </div>

      <div class="rts-evidence-box">
        <strong>科学依据：</strong>${escapeHtmlAttr(tl.evidenceNoteZh)}
        ${refChipsHtml ? `<div class="ref-chips" style="margin-top:5px;">${refChipsHtml}</div>` : ''}
      </div>
    </div>
  `;
}

/**
 * Generates a 7-pattern cross-injury Return-to-Sport reference range overview chart
 * on a piecewise week axis (0–32 weeks) so both acute myofascial and full QT repair
 * timelines are clearly legible side by side.
 */
export function renderRtsComparisonSvg(activeInjuryId, activeGrade) {
  const w = 360;
  const h = 232;
  const padL = 112;
  const padR = 20;
  const padT = 34;
  const padB = 34;
  const plotW = w - padL - padR;
  const stops = [0, 2, 4, 8, 12, 16, 24, 32];

  const mapPiecewiseX = (wk) => {
    const val = Math.max(0, Math.min(32, Number(wk) || 0));
    for (let i = 0; i < stops.length - 1; i += 1) {
      if (val <= stops[i + 1]) {
        const segStart = stops[i];
        const segEnd = stops[i + 1];
        const localFrac = (val - segStart) / (segEnd - segStart);
        const totalFrac = (i + localFrac) / (stops.length - 1);
        return padL + totalFrac * plotW;
      }
    }
    return padL + plotW;
  };

  const gridMarkup = stops
    .map((wk, idx) => {
      const x = (padL + (idx / (stops.length - 1)) * plotW).toFixed(1);
      return `
        <line x1="${x}" y1="${padT}" x2="${x}" y2="${h - padB}" stroke="rgba(148,163,184,0.16)" stroke-dasharray="${wk === 0 ? 'none' : '3 3'}" />
        <text x="${x}" y="${h - padB + 11}" text-anchor="middle" font-size="7.5" fill="#94a3b8">${wk}</text>
      `;
    })
    .join('');

  const rowH = 22.5;
  const rowsMarkup = RTS_COMPARISON_BENCHMARKS.map((row, idx) => {
    const y = padT + 4 + idx * rowH;
    const isActive = row.injuryId === activeInjuryId;
    const x1 = mapPiecewiseX(row.rangeWeeks[0]);
    const x2 = mapPiecewiseX(row.rangeWeeks[1]);
    const bw = Math.max(8, x2 - x1);

    return `
      <g>
        ${
          isActive
            ? `<rect x="4" y="${(y - 2).toFixed(1)}" width="${w - 8}" height="${(rowH - 2).toFixed(1)}" rx="4" fill="rgba(56, 189, 248, 0.12)" stroke="rgba(56, 189, 248, 0.35)" stroke-width="0.7" />`
            : ''
        }
        <text x="${padL - 6}" y="${(y + 11).toFixed(1)}" text-anchor="end" font-size="7.8" font-weight="${isActive ? '700' : '500'}" fill="${isActive ? '#38bdf8' : '#cbd5e1'}">${escapeHtmlAttr(row.labelZh)}</text>
        <rect x="${x1.toFixed(1)}" y="${(y + 3).toFixed(1)}" width="${bw.toFixed(1)}" height="11" rx="5.5" fill="${row.accent}" fill-opacity="${isActive ? '0.92' : '0.68'}" stroke="${isActive ? '#f8fafc' : row.accent}" stroke-width="${isActive ? '1.1' : '0.6'}" />
        <text x="${Math.min(w - padR + 12, x2 + 4).toFixed(1)}" y="${(y + 11).toFixed(1)}" text-anchor="${x2 + 34 > w - 4 ? 'end' : 'start'}" font-size="7.3" font-weight="700" fill="${isActive ? '#fde68a' : '#94a3b8'}">${escapeHtmlAttr(row.rangeLabelZh)}</text>
      </g>
    `;
  }).join('');

  const activeBench = RTS_COMPARISON_BENCHMARKS.find((r) => r.injuryId === activeInjuryId) || RTS_COMPARISON_BENCHMARKS[0];

  return `
    <div class="sec-card">
      <div class="sec-title">
        <span>7 类损伤重返运动 (RTS) 时间窗总览</span>
        <span style="font-size:11px;color:var(--text-muted);">周 (Weeks · 分段轴)</span>
      </div>
      <svg class="rts-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="股直肌七大解剖损伤模式大致重返运动时间对比图">
        <rect x="0" y="0" width="${w}" height="${h}" rx="8" fill="rgba(15, 23, 42, 0.64)" stroke="rgba(148, 163, 184, 0.24)" />
        <text x="10" y="15.5" font-size="9.2" font-weight="700" fill="#e2e8f0">文献队列大致重返运动区间对比 (周)</text>
        <text x="${w - 10}" y="15.5" text-anchor="end" font-size="7.5" fill="#38bdf8">当前高亮：${activeGrade ? `${activeGrade} 级 · ` : ''}${escapeHtmlAttr(activeBench.labelZh.split(' ')[1] || activeBench.labelZh)}</text>

        ${gridMarkup}
        <line x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}" stroke="rgba(148,163,184,0.38)" stroke-width="1" />
        ${rowsMarkup}

        <text x="${padL}" y="${h - 7}" font-size="7.2" fill="#94a3b8">分段非线性周轴 (0–32 周) · 区分急/慢性康复量级</text>
        <text x="${w - padR}" y="${h - 7}" text-anchor="end" font-size="7.2" fill="#34d399">周 (W)</text>
      </svg>
      <p class="sec-sub" style="margin-top:6px;margin-bottom:0;">
        <strong>当前聚焦摘要：</strong>${escapeHtmlAttr(activeBench.noteZh)}。所有区间仅作群体文献参照，不替代临床无痛与 LSI 对称性放行标准。
      </p>
    </div>
  `;
}

/**
 * Generates a synchronized Rehab Exercise angle & RF MTU Δ% trend chart
 * supporting dynamic phase shading and an optional baseline reference dashed curve.
 */
export function renderRehabCurveSvg(exerciseId, currentPhase01, paramVal = null, curveConfig = null) {
  const pts = sampleRehabExerciseCurve(
    exerciseId,
    paramVal !== null ? { paramVal } : {},
    60
  );
  const w = 360;
  const h = 156;
  const padL = 30;
  const padR = 14;
  const padT = 22;
  const padB = 22;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const mapX = (p) => padL + p * plotW;
  const mapAngleY = (deg) => padT + (1 - (deg + 30) / 170) * plotH;
  const mapMtuY = (pct) => padT + (1 - (pct + 25) / 55) * plotH;

  const hipPath = pts
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${mapX(pt.phase).toFixed(1)} ${mapAngleY(pt.hipFlexDeg).toFixed(1)}`)
    .join(' ');
  const kneePath = pts
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${mapX(pt.phase).toFixed(1)} ${mapAngleY(pt.kneeFlexDeg).toFixed(1)}`)
    .join(' ');
  const mtuPath = pts
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${mapX(pt.phase).toFixed(1)} ${mapMtuY(pt.mtuDeltaPct).toFixed(1)}`)
    .join(' ');

  const hasBaselineDiff = pts.some((pt) => Math.abs(pt.mtuDeltaPct - pt.baselineMtuDeltaPct) > 0.4);
  const baseMtuPath = hasBaselineDiff
    ? pts
        .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${mapX(pt.phase).toFixed(1)} ${mapMtuY(pt.baselineMtuDeltaPct).toFixed(1)}`)
        .join(' ')
    : '';

  const bandStart = curveConfig?.band?.start ?? 0.12;
  const bandEnd = curveConfig?.band?.end ?? 0.64;
  const bandLabel = curveConfig?.band?.labelZh ?? '主要力学作用区';
  const bx1 = mapX(bandStart);
  const bx2 = mapX(bandEnd);
  const cursorX = mapX(((currentPhase01 % 1) + 1) % 1).toFixed(1);
  const zeroMtuY = mapMtuY(0).toFixed(1);

  return `
    <svg class="curve-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="康复训练动作髋膝角度与股直肌MTU长度变化曲线">
      <rect x="0" y="0" width="${w}" height="${h}" rx="8" fill="rgba(15, 23, 42, 0.58)" stroke="rgba(148, 163, 184, 0.2)" />
      <rect x="${bx1.toFixed(1)}" y="${padT}" width="${Math.max(8, bx2 - bx1).toFixed(1)}" height="${plotH}" fill="#10b981" fill-opacity="0.12" stroke="#10b981" stroke-opacity="0.32" stroke-dasharray="3 2" />
      <text x="${((bx1 + bx2) * 0.5).toFixed(1)}" y="${padT + 9}" text-anchor="middle" font-size="7.2" fill="#34d399">${escapeHtmlAttr(bandLabel)}</text>

      <line x1="${padL}" y1="${zeroMtuY}" x2="${w - padR}" y2="${zeroMtuY}" stroke="rgba(148,163,184,0.25)" stroke-dasharray="3 3" />
      ${baseMtuPath ? `<path d="${baseMtuPath}" fill="none" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="4 3" />` : ''}
      <path d="${hipPath}" fill="none" stroke="#38bdf8" stroke-width="1.8" />
      <path d="${kneePath}" fill="none" stroke="#a78bfa" stroke-width="1.8" />
      <path d="${mtuPath}" fill="none" stroke="#10b981" stroke-width="2.2" />
      <line x1="${cursorX}" y1="${padT - 2}" x2="${cursorX}" y2="${h - padB + 2}" stroke="#fbbf24" stroke-width="1.8" />

      <text x="${padL}" y="${h - 6}" font-size="8" fill="#94a3b8">0%</text>
      <text x="${(padL + w - padR) / 2}" y="${h - 6}" text-anchor="middle" font-size="8" fill="#94a3b8">训练动作周期 Progress</text>
      <text x="${w - padR}" y="${h - 6}" text-anchor="end" font-size="8" fill="#94a3b8">100%</text>

      <text x="${padL}" y="10.5" font-size="7.8" fill="#38bdf8">● 髋角</text>
      <text x="${padL + 38}" y="10.5" font-size="7.8" fill="#a78bfa">● 膝角</text>
      <text x="${padL + 76}" y="10.5" font-size="7.8" fill="#10b981">● 当前MTU Δ%</text>
      ${
        hasBaselineDiff
          ? `<text x="${padL + 152}" y="10.5" font-size="7.8" fill="#fbbf24">┈ 标准伸髋MTU对照</text>`
          : `<text x="${padL + 152}" y="10.5" font-size="7.8" fill="#94a3b8">░ ${escapeHtmlAttr(curveConfig?.shortZh || '动作周期力学窗')}</text>`
      }
    </svg>
  `;
}
