/**
 * platform/references.js
 * Unified primary medical literature registry merging Rectus Femoris (39),
 * Hamstring (31), Calf / Triceps Surae (28), and Adductor / Groin Pain (16)
 * verified references with module provenance tagging.
 */
import { REFERENCES as RF_REFERENCES } from '../modules/rectusFemoris/rfClinicalData.js';
import { HAM_REFERENCES } from '../modules/hamstring/hamClinicalData.js';
import { CALF_REFERENCES } from '../modules/calf/calfClinicalData.js';
import { ADD_REFERENCES } from '../modules/adductor/addClinicalData.js';

const SHARED_KEYS = new Set([
  'vanIngenSchenau1989',
  'visser1990',
  'prilutsky1994',
  'arnold2010',
  'pollock2014',
  'macdonald2019',
]);

export const ALL_REFERENCES = {};

for (const [key, ref] of Object.entries(RF_REFERENCES)) {
  ALL_REFERENCES[key] = {
    ...ref,
    modules: SHARED_KEYS.has(key) ? ['rectusFemoris', 'hamstring'] : ['rectusFemoris'],
  };
}

for (const [key, ref] of Object.entries(HAM_REFERENCES)) {
  if (ALL_REFERENCES[key]) {
    const mods = new Set([...(ALL_REFERENCES[key].modules || []), 'hamstring']);
    ALL_REFERENCES[key].modules = Array.from(mods);
  } else {
    ALL_REFERENCES[key] = {
      ...ref,
      modules: ['hamstring'],
    };
  }
}

for (const [key, ref] of Object.entries(CALF_REFERENCES)) {
  if (ALL_REFERENCES[key]) {
    const mods = new Set([...(ALL_REFERENCES[key].modules || []), 'calf']);
    ALL_REFERENCES[key].modules = Array.from(mods);
  } else {
    ALL_REFERENCES[key] = {
      ...ref,
      modules: ['calf'],
    };
  }
}

for (const [key, ref] of Object.entries(ADD_REFERENCES)) {
  if (ALL_REFERENCES[key]) {
    const mods = new Set([...(ALL_REFERENCES[key].modules || []), 'adductor']);
    ALL_REFERENCES[key].modules = Array.from(mods);
  } else {
    ALL_REFERENCES[key] = {
      ...ref,
      modules: ['adductor'],
    };
  }
}

export function getAllReferenceCount() {
  return Object.keys(ALL_REFERENCES).length;
}
