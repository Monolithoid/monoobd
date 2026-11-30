'use strict';

// ============================================================
// Engine settings editable from the web interface
// ============================================================
//
// Resolution order: value saved on the website → environment
// variable → built-in default.
//
// Only engine choice and engine parameters belong here. API keys,
// secrets and API URLs are read from the environment only.
// ============================================================

const fs   = require('fs');
const path = require('path');

// A sub-directory of the projects volume: persisted without a new VPS volume
// (project listing only reads the *.json files at the top level).
const SETTINGS_FILE = process.env.SETTINGS_FILE || '/data/projects/_settings/settings.json';

const MODEL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/;

// `group` and `label` are shown in the browser (French UI).
const FIELDS = {
  defaultBackend: {
    group: 'Général', label: 'Moteur par défaut',
    type: 'select', options: ['local', 'openai', 'novelai'], env: 'DEFAULT_BACKEND', def: 'local',
  },
  novelaiModel: {
    group: 'NovelAI', label: 'Modèle',
    type: 'model', env: 'NOVELAI_MODEL', def: 'nai-diffusion-4-5-full',
  },
  novelaiStrengthInk: {
    group: 'NovelAI', label: 'Force — encrage (haut = plus de détails, moins fidèle)',
    type: 'number', min: 0.01, max: 0.99, env: 'NOVELAI_STRENGTH', def: 0.7,
  },
  novelaiStrengthColor: {
    group: 'NovelAI', label: 'Force — colorisation',
    type: 'number', min: 0.01, max: 0.99, env: 'NOVELAI_STRENGTH', def: 0.6,
  },
  novelaiSteps: {
    group: 'NovelAI', label: 'Étapes (au-delà de 28 : consomme des Anlas)',
    type: 'integer', min: 1, max: 50, env: 'NOVELAI_STEPS', def: 28,
  },
  novelaiScale: {
    group: 'NovelAI', label: 'Guidage (fidélité au prompt)',
    type: 'number', min: 0, max: 10, env: 'NOVELAI_SCALE', def: 5,
  },
  openaiModel: {
    group: 'ChatGPT / OpenAI', label: 'Modèle',
    type: 'model', env: 'OPENAI_IMAGE_MODEL', def: 'gpt-image-1',
  },
  openaiQuality: {
    group: 'ChatGPT / OpenAI', label: 'Qualité (influe sur le coût)',
    type: 'select', options: ['low', 'medium', 'high'], env: 'OPENAI_IMAGE_QUALITY', def: 'medium',
  },
  localSteps: {
    group: 'Local (CPU)', label: 'Étapes (plus = plus lent)',
    type: 'integer', min: 1, max: 50, env: 'LOCAL_STEPS', def: 20,
  },
  localCfgScale: {
    group: 'Local (CPU)', label: 'Guidage (fidélité au prompt)',
    type: 'number', min: 1, max: 20, env: 'LOCAL_CFG_SCALE', def: 7,
  },
};

/** Returns the typed value, or undefined when `raw` is empty or invalid. */
function parse(field, raw) {
  const text = String(raw ?? '').trim();
  if (!text) return undefined;
  if (field.type === 'select') {
    const v = text.toLowerCase();
    return field.options.includes(v) ? v : undefined;
  }
  if (field.type === 'model') return MODEL_PATTERN.test(text) ? text : undefined;
  const n = Number(text.replace(',', '.'));
  if (!Number.isFinite(n) || n < field.min || n > field.max) return undefined;
  if (field.type === 'integer' && !Number.isInteger(n)) return undefined;
  return n;
}

function load() {
  try {
    return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') console.warn(`Settings file ignored: ${e.message}`);
    return {};
  }
}

/** Value coming from the environment or the built-in default. */
function inherited(key) {
  const field = FIELDS[key];
  return parse(field, process.env[field.env]) ?? field.def;
}

/** Effective value of a setting. */
function get(key) {
  return parse(FIELDS[key], load()[key]) ?? inherited(key);
}

/** Field descriptions with their saved and inherited values, for the settings page. */
function describe() {
  const saved = load();
  return Object.entries(FIELDS).map(([key, { env, def, ...field }]) => ({
    key,
    ...field,
    value:     parse(FIELDS[key], saved[key]) ?? '',
    inherited: inherited(key),
  }));
}

/**
 * Replaces the saved settings. An empty value falls back to the inherited one.
 * Unknown keys are ignored; an invalid value throws and nothing is written.
 */
function save(input) {
  const out = {};
  for (const [key, field] of Object.entries(FIELDS)) {
    const raw = input ? input[key] : undefined;
    if (String(raw ?? '').trim() === '') continue;
    const value = parse(field, raw);
    if (value === undefined) {
      throw Object.assign(new Error(`Valeur invalide : ${field.group} — ${field.label}`), { status: 400 });
    }
    out[key] = value;
  }
  fs.mkdirSync(path.dirname(SETTINGS_FILE), { recursive: true });
  const tmp = `${SETTINGS_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(out, null, 2));
  fs.renameSync(tmp, SETTINGS_FILE);
}

module.exports = { get, describe, save };
