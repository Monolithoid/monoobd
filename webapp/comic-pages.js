'use strict';

// ============================================================
// Comic page layouts of a project
// ============================================================
//
// Stored apart from the project file: a render in progress rewrites that
// file when it ends and would overwrite the layout edited meanwhile.
//
// All coordinates are pixels of the exported page (A4 at 300 dpi).
//   panel: { renderId, x, y, w, h, zoom, cx, cy }
//     zoom ≥ 1 enlarges the image beyond what is needed to fill the panel
//     cx, cy (0..1) choose which part of the overflowing image is visible
//   The order of the panels is their stacking order (last = on top).
// ============================================================

const fs   = require('fs');
const path = require('path');

const PAGE = { width: 2480, height: 3508 };
const BORDERS    = [0, 4, 8, 14];
const MIN_SIZE   = 100;
const MAX_ZOOM   = 5;
const MAX_PAGES  = 20;
const MAX_PANELS = 25;

const invalid = msg => Object.assign(new Error(msg), { status: 400 });

function clamp(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw invalid('Mise en page invalide');
  return Math.min(max, Math.max(min, n));
}

function cleanPanel(p) {
  if (!p || !/^[a-f0-9]{1,32}$/.test(p.renderId)) throw invalid('Vignette invalide');
  const w = Math.round(clamp(p.w, MIN_SIZE, PAGE.width));
  const h = Math.round(clamp(p.h, MIN_SIZE, PAGE.height));
  return {
    renderId: p.renderId,
    x:    Math.round(clamp(p.x, 0, PAGE.width - w)),
    y:    Math.round(clamp(p.y, 0, PAGE.height - h)),
    w,
    h,
    zoom: clamp(p.zoom, 1, MAX_ZOOM),
    cx:   clamp(p.cx, 0, 1),
    cy:   clamp(p.cy, 0, 1),
  };
}

function clean(pages) {
  if (!Array.isArray(pages) || !pages.length || pages.length > MAX_PAGES) {
    throw invalid(`Entre 1 et ${MAX_PAGES} pages attendues`);
  }
  return pages.map(page => {
    if (!page || !Array.isArray(page.panels) || page.panels.length > MAX_PANELS) {
      throw invalid(`${MAX_PANELS} vignettes maximum par page`);
    }
    return {
      border: BORDERS.includes(page.border) ? page.border : 8,
      panels: page.panels.map(cleanPanel),
    };
  });
}

/** Storage of the layouts, one JSON file per project in `dir`. */
function store(dir) {
  const file = id => path.join(dir, `${path.basename(id)}.json`);
  return {
    load(projectId) {
      try {
        return clean(JSON.parse(fs.readFileSync(file(projectId), 'utf8')));
      } catch (e) {
        // An unreadable file must not be replaced by an empty page
        if (e.code !== 'ENOENT') throw e;
        return [{ border: 8, panels: [] }];
      }
    },
    save(projectId, pages) {
      const out = clean(pages);
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${file(projectId)}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(out));
      fs.renameSync(tmp, file(projectId));
      return out;
    },
    /** Ids of the renders placed on at least one page of the project. */
    usedRenderIds(projectId) {
      return new Set(this.load(projectId).flatMap(page => page.panels.map(p => p.renderId)));
    },
    remove(projectId) {
      fs.rmSync(file(projectId), { force: true });
    },
  };
}

module.exports = { store, PAGE, BORDERS, MIN_SIZE, MAX_ZOOM, MAX_PAGES, MAX_PANELS };
