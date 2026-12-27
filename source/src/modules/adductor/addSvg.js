/**
 * modules/adductor/addSvg.js
 * Synchronized 2D educational SVG renderers for Adductor & Groin Pain Lab:
 *   1. 4-level medial-thigh / groin axial cross-section (Pubic Symphysis & PLAC -> Inguinal/Iliopsoas/AL -> Mid-Thigh Adductors -> Adductor Hiatus/Tubercle)
 *   2. Multi-muscle movement curve (Adductor Longus vs Magnus vs biarticular Gracilis)
 *   3. 4-phase RTS timeline & 7-entity comparative benchmark chart
 *   4. Adductor rehab curve comparing preset contrast angles
 */
import { sampleAddMovementCurve, sampleAddRehabCurve } from './addBiomechanics.js';
import { ADD_REFERENCES, ADD_RTS_BENCHMARKS } from './addClinicalData.js';

export function getAddRefShort(rk) {
  const r = ADD_REFERENCES[rk];
  if (!r) return rk;
  if (r.id === 'aspetar2026Groin') return 'Aspetar 2026';
  const firstAuthor = r.authors.split(',')[0].trim();
  const surname = firstAuthor.replace(/\s+[A-Z]{1,4}\.?$/, '').trim() || firstAuthor.split(' ')[0];
  return `${surname} ${r.year}`;
}

export function renderAddAxialCrossSectionSvg(level01, activeInjuryId = null, clinicalProc = null, grade = 2) {
  const lvl = Math.max(0, Math.min(1, Number(level01) || 0));
  const g = Math.max(1, Math.min(4, Math.round(Number(grade) || 2)));
  let title = '';
  let desc = '';
  let body = '';

  if (lvl < 0.24) {
    title = '层面 1 · 耻骨联合、PLAC 复合体与腹股沟管';
    desc = 'Schilders 2017 / Pardo 2026：耻骨联合前下方长收肌腱与锥状肌/腹直肌经耻骨前韧带连续相连（PLAC），外上方毗邻腹股沟管与髂腰肌。';
    const placHot = activeInjuryId === 'placAvulsion' || clinicalProc === 'placAvulsionCare';
    const pubHot = activeInjuryId === 'pubicOsteitis';
    body = `
      <rect x="116" y="42" width="28" height="32" rx="5" fill="#99f6e4" fill-opacity="0.35" stroke="${pubHot ? '#ef4444' : '#5eead4'}" stroke-width="${pubHot ? 2.6 : 1.5}"/>
      <text x="130" y="61" text-anchor="middle" font-size="7.2" fill="#ccfbf1" font-weight="700">耻骨联合</text>
      <path d="M52,58 Q86,50 116,58" fill="none" stroke="#d9cbb1" stroke-width="11" stroke-linecap="round" stroke-opacity="0.55"/>
      <path d="M144,58 Q174,50 208,58" fill="none" stroke="#d9cbb1" stroke-width="11" stroke-linecap="round" stroke-opacity="0.35"/>
      <!-- PLAC complex anterior bridge -->
      <rect x="108" y="75" width="44" height="18" rx="6" fill="${placHot ? '#ef4444' : '#fef3c7'}" fill-opacity="${placHot ? 0.65 : 0.85}" stroke="#f59e0b" stroke-width="1.6"/>
      <text x="130" y="87" text-anchor="middle" font-size="7.4" fill="#451a03" font-weight="700">PLAC 腱板</text>
      <!-- Inguinal ligament / canal lateral -->
      <path d="M38,76 Q78,86 112,72" fill="none" stroke="#38bdf8" stroke-width="4" stroke-dasharray="${activeInjuryId === 'inguinalGroin' ? '0' : '4 2'}"/>
      <text x="58" y="102" text-anchor="middle" font-size="7.2" fill="#7dd3fc">腹股沟管区</text>
      <!-- Iliopsoas deep lateral -->
      <ellipse cx="44" cy="118" rx="22" ry="12" fill="#f59e0b" fill-opacity="0.55" stroke="${activeInjuryId === 'iliopsoasGroin' ? '#ef4444' : '#fbbf24'}" stroke-width="1.3"/>
      <text x="44" y="121" text-anchor="middle" font-size="7" fill="#fef3c7">髂腰肌</text>
      <!-- AL proximal origins -->
      <ellipse cx="96" cy="114" rx="22" ry="12" fill="#ec4899" fill-opacity="0.82"/>
      <text x="96" y="117" text-anchor="middle" font-size="7.5" fill="#fdf2f8" font-weight="700">长收肌(右)</text>
      <ellipse cx="164" cy="114" rx="22" ry="12" fill="#ec4899" fill-opacity="0.32"/>
      <text x="164" y="117" text-anchor="middle" font-size="7" fill="#fbcfe8">对侧</text>
      <text x="130" y="143" text-anchor="middle" font-size="7" fill="#94a3b8">前（腹直肌）↓ 后（耻骨）· 斜轴薄层 MRI 核心评估层</text>
    `;
  } else if (lvl < 0.50) {
    title = '层面 2 · 近端 MTJ 与三层内收肌叠层';
    desc = '长收肌急性拉伤最高发层面：前层耻骨肌+长收肌、中层短收肌、后深层大收肌，最内侧为双关节股薄肌。';
    const alHot = activeInjuryId === 'adductorLongusProx' || activeInjuryId === 'chronicAdductorPain';
    body = `
      <circle cx="84" cy="70" r="18" fill="#d9cbb1" fill-opacity="0.35" stroke="#d9cbb1" stroke-width="1.4"/>
      <text x="84" y="73" text-anchor="middle" font-size="7.5" fill="#eae1cf">股骨</text>
      <!-- Pectineus -->
      <ellipse cx="122" cy="54" rx="24" ry="12" fill="#fb923c" fill-opacity="0.65"/>
      <text x="122" y="57" text-anchor="middle" font-size="7.2" fill="#fff7ed">耻骨肌</text>
      <!-- Adductor Longus -->
      <ellipse cx="152" cy="76" rx="34" ry="16" fill="#ec4899" fill-opacity="0.82" stroke="${alHot ? '#ef4444' : '#f9a8d4'}" stroke-width="${alHot ? 1.5 + g * 0.5 : 1.2}"/>
      <text x="152" y="79" text-anchor="middle" font-size="8" fill="#fdf2f8" font-weight="700">长收肌 AL</text>
      <!-- Adductor Brevis -->
      <ellipse cx="136" cy="100" rx="28" ry="13" fill="#f97316" fill-opacity="0.72"/>
      <text x="136" y="103" text-anchor="middle" font-size="7.5" fill="#fff7ed" font-weight="700">短收肌 AB</text>
      <!-- Adductor Magnus -->
      <ellipse cx="124" cy="126" rx="44" ry="16" fill="#881337" fill-opacity="0.78"/>
      <text x="124" y="129" text-anchor="middle" font-size="8" fill="#ffe4e6" font-weight="700">大收肌 AM</text>
      <!-- Gracilis medial -->
      <ellipse cx="192" cy="96" rx="14" ry="20" fill="#be185d" fill-opacity="0.80"/>
      <text x="192" y="99" text-anchor="middle" font-size="6.8" fill="#fdf2f8" font-weight="700">股薄</text>
    `;
  } else if (lvl < 0.76) {
    title = '层面 3 · 大腿中段与内收肌管 (Adductor Canal)';
    desc = '长收肌呈扇形广泛附着于股骨粗线中 1/3，大收肌构成后内侧深壁，股薄肌沿最内侧皮下垂直下行。';
    body = `
      <circle cx="88" cy="74" r="17" fill="#d9cbb1" fill-opacity="0.35" stroke="#d9cbb1" stroke-width="1.4"/>
      <text x="88" y="77" text-anchor="middle" font-size="7.5" fill="#eae1cf">股骨</text>
      <ellipse cx="144" cy="68" rx="34" ry="14" fill="#ec4899" fill-opacity="0.78"/>
      <text x="144" y="71" text-anchor="middle" font-size="7.8" fill="#fdf2f8" font-weight="700">长收肌扇形止点</text>
      <ellipse cx="132" cy="108" rx="48" ry="22" fill="#881337" fill-opacity="0.80"/>
      <text x="132" y="111" text-anchor="middle" font-size="8.2" fill="#ffe4e6" font-weight="700">大收肌（伸髋主力）</text>
      <ellipse cx="190" cy="90" rx="13" ry="19" fill="#be185d" fill-opacity="0.82"/>
      <text x="190" y="93" text-anchor="middle" font-size="6.8" fill="#fdf2f8" font-weight="700">股薄</text>
      <circle cx="130" cy="54" r="5" fill="#f43f5e"/>
      <text x="150" y="46" font-size="7" fill="#fda4af">股血管/收肌管</text>
    `;
  } else {
    title = '层面 4 · 远端收肌裂孔与收肌结节';
    desc = '长/短收肌肌腹已移行消失；大收肌伸髋部借细长圆形腱止于股骨内上髁收肌结节，股薄肌继续跨膝止于鹅足。';
    body = `
      <ellipse cx="102" cy="78" rx="28" ry="20" fill="#d9cbb1" fill-opacity="0.34" stroke="#d9cbb1" stroke-width="1.4"/>
      <text x="102" y="81" text-anchor="middle" font-size="7.8" fill="#eae1cf">股骨内上髁</text>
      <circle cx="144" cy="84" r="11" fill="#fef3c7" stroke="#d97706" stroke-width="1.6"/>
      <text x="172" y="87" font-size="7.2" fill="#fef3c7" font-weight="700">收肌结节腱</text>
      <ellipse cx="152" cy="116" rx="14" ry="11" fill="#be185d" fill-opacity="0.86"/>
      <text x="152" y="119" text-anchor="middle" font-size="7" fill="#fdf2f8" font-weight="700">股薄肌腱</text>
      <circle cx="118" cy="114" r="6" fill="#f43f5e" fill-opacity="0.8"/>
      <text x="92" y="128" font-size="6.8" fill="#fda4af">收肌裂孔</text>
    `;
  }

  return `
    <div class="svg-frame">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;font-size:11px;">
        <strong style="color:var(--accent);">${title}</strong>
        <span style="color:var(--text-muted);font-size:9.8px;">轴位（外← →内）</span>
      </div>
      <svg viewBox="0 0 260 152" width="100%" height="146" role="img" aria-label="${title}">${body}</svg>
      <p style="font-size:10.3px;color:var(--text-muted);margin:3px 0 0;">${desc}</p>
    </div>
  `;
}

export function renderAddBiomechCurveSvg(movementId, phase01, dangerRange = [0.20, 0.42]) {
  const pts = sampleAddMovementCurve(movementId, 48);
  const W = 360;
  const H = 148;
  const padL = 32;
  const padR = 10;
  const padT = 14;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const yMin = -26;
  const yMax = 34;
  const xOf = (p) => padL + p * plotW;
  const yOf = (v) => padT + (1 - (Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * plotH;
  const pathOf = (k) => pts.map((d, i) => `${i === 0 ? 'M' : 'L'}${xOf(d.p).toFixed(1)},${yOf(d[k]).toFixed(1)}`).join(' ');
  const curX = xOf(((phase01 % 1) + 1) % 1);
  const zeroY = yOf(0);

  return `
    <div class="svg-frame">
      <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:10px;margin-bottom:3px;color:var(--text-muted);">
        <span><b style="color:#ec4899">—</b> 长收肌 AL (单关节)</span>
        <span><b style="color:#a78bfa">--</b> 大收肌 AM</span>
        <span><b style="color:#38bdf8">··</b> 股薄肌 GRA (双关节)</span>
      </div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="142" role="img" aria-label="内收肌群动作周期长度曲线">
        <rect x="${xOf(dangerRange[0]).toFixed(1)}" y="${padT}" width="${(xOf(dangerRange[1]) - xOf(dangerRange[0])).toFixed(1)}" height="${plotH}" fill="rgba(245,158,11,0.16)"/>
        <line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${W - padR}" y2="${zeroY.toFixed(1)}" stroke="rgba(148,163,184,0.35)" stroke-dasharray="3 3"/>
        <path d="${pathOf('gracilis')}" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="2 3"/>
        <path d="${pathOf('am')}" fill="none" stroke="#a78bfa" stroke-width="1.8" stroke-dasharray="5 3"/>
        <path d="${pathOf('al')}" fill="none" stroke="#ec4899" stroke-width="2.4"/>
        <line x1="${curX.toFixed(1)}" y1="${padT}" x2="${curX.toFixed(1)}" y2="${H - padB}" stroke="#f8fafc" stroke-width="1.4" stroke-dasharray="2 2"/>
        <text x="${padL - 4}" y="${padT + 5}" text-anchor="end" font-size="8.2" fill="#94a3b8">+34%</text>
        <text x="${padL - 4}" y="${zeroY + 3}" text-anchor="end" font-size="8.2" fill="#94a3b8">0%</text>
        <text x="${padL - 4}" y="${H - padB}" text-anchor="end" font-size="8.2" fill="#94a3b8">-26%</text>
      </svg>
    </div>
  `;
}

export function renderAddRtsTimelineSvg(inj, grade) {
  const gs = inj?.gradeSpecs?.[grade];
  if (!gs?.applicable || !gs.timeline) {
    return `<div class="rts-redirect-box" style="padding:10px;border:1px solid var(--amber);border-radius:8px;font-size:11px;color:var(--amber);">提示：${gs?.imagingDetailZh || '此分级请转看关联亚型'}</div>`;
  }
  const tl = gs.timeline;
  const maxAxis = tl.maxWeeks;
  const colors = ['#ec4899', '#f59e0b', '#10b981', '#38bdf8'];
  const xOf = (w) => 16 + (w / maxAxis) * 320;
  return `
    <div class="svg-frame">
      <div style="display:flex;justify-content:space-between;font-size:10.5px;margin-bottom:4px;">
        <strong>大众运动参考趋势（${gs.bamicCode}）</strong>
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

export function renderAddRtsComparisonSvg(activeId) {
  const maxW = 26;
  return `
    <div class="svg-frame">
      <svg viewBox="0 0 360 176" width="100%" height="168" role="img" aria-label="七类腹股沟损伤参考回归趋势对比">
        ${ADD_RTS_BENCHMARKS.map((b, i) => {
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
        <text x="238" y="170" text-anchor="middle" font-size="8" fill="#64748b">13w</text>
        <text x="344" y="170" text-anchor="end" font-size="8" fill="#64748b">26w</text>
      </svg>
    </div>
  `;
}

export function renderAddRehabCurveSvg(exerciseId, progress01, contrastVal, meta = {}) {
  const pts = sampleAddRehabCurve(exerciseId, contrastVal, 48);
  const W = 360;
  const H = 148;
  const padL = 32;
  const padR = 10;
  const padT = 16;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const yMin = -28;
  const yMax = 30;
  const xOf = (p) => padL + p * plotW;
  const yOf = (v) => padT + (1 - (Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * plotH;
  const pathOf = (k) => pts.map((d, i) => `${i === 0 ? 'M' : 'L'}${xOf(d.p).toFixed(1)},${yOf(d[k]).toFixed(1)}`).join(' ');
  const curX = xOf(((progress01 % 1) + 1) % 1);
  const zeroY = yOf(0);
  const showContrast = pts.some((d) => Math.abs(d.al - d.baseAl) > 0.6);

  return `
    <div class="svg-frame">
      <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:10px;margin-bottom:4px;color:var(--text-muted);">
        <span><b style="color:#ec4899">—</b> 长收肌 AL (单关节)</span>
        <span><b style="color:#38bdf8">--</b> 股薄肌 GRA (双关节)</span>
        ${showContrast ? '<span><b style="color:#f59e0b">··</b> 基准对照</span>' : ''}
      </div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="142" role="img" aria-label="${meta.shortZh || '内收肌康复动作'} 长度曲线">
        <line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${W - padR}" y2="${zeroY.toFixed(1)}" stroke="rgba(148,163,184,0.35)" stroke-dasharray="3 3"/>
        ${meta.band ? `<rect x="${xOf(meta.band.start).toFixed(1)}" y="${padT}" width="${(xOf(meta.band.end) - xOf(meta.band.start)).toFixed(1)}" height="${plotH}" fill="rgba(16,185,129,0.12)"/>` : ''}
        ${showContrast ? `<path d="${pathOf('baseAl')}" fill="none" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="2 3"/>` : ''}
        <path d="${pathOf('gracilis')}" fill="none" stroke="#38bdf8" stroke-width="1.9" stroke-dasharray="5 3"/>
        <path d="${pathOf('al')}" fill="none" stroke="#ec4899" stroke-width="2.3"/>
        <line x1="${curX.toFixed(1)}" y1="${padT}" x2="${curX.toFixed(1)}" y2="${H - padB}" stroke="#f8fafc" stroke-width="1.4" stroke-dasharray="2 2"/>
        <text x="${padL - 4}" y="${padT + 5}" text-anchor="end" font-size="8.2" fill="#94a3b8">+30%</text>
        <text x="${padL - 4}" y="${zeroY + 3}" text-anchor="end" font-size="8.2" fill="#94a3b8">0%</text>
        <text x="${padL - 4}" y="${H - padB}" text-anchor="end" font-size="8.2" fill="#94a3b8">-28%</text>
      </svg>
    </div>
  `;
}
