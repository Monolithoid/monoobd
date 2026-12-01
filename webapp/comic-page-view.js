'use strict';

const favicon = require('./favicon');

const { PAGE, BORDERS, MIN_SIZE, MAX_ZOOM, MAX_PAGES, MAX_PANELS } = require('./comic-pages');

const LIMITS = JSON.stringify({ ...PAGE, MIN_SIZE, MAX_ZOOM, MAX_PAGES, MAX_PANELS });
const BORDER_LABELS = ['Aucune', 'Fine', 'Moyenne', 'Épaisse'];

// Inline HTML of the comic page editor (French UI).
module.exports = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>MonooBD — Planche BD</title>
${favicon.links}
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Segoe UI',system-ui,sans-serif;background:#0f172a;color:#e2e8f0;min-height:100vh}
header{background:#1e293b;padding:.875rem 1.5rem;display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #334155}
.logo{font-size:1.25rem;font-weight:800;letter-spacing:-.5px}
.logo span{color:#f97316}
.meta{font-size:.8rem;color:#94a3b8;display:flex;align-items:center;gap:.75rem}
.meta a{color:#fb923c;text-decoration:none}
.toolbar{display:flex;gap:.625rem;align-items:center;flex-wrap:wrap;padding:.75rem 1.5rem;background:#1e293b;border-bottom:1px solid #334155;font-size:.8rem}
.toolbar label{color:#94a3b8;display:flex;align-items:center;gap:.375rem}
select{background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:6px;padding:.35rem .5rem;font-size:.8rem}
button{background:#334155;color:#e2e8f0;border:none;border-radius:6px;padding:.4rem .75rem;font-size:.8rem;font-weight:600;cursor:pointer}
button:hover:not(:disabled){background:#475569}
button:disabled{opacity:.4;cursor:not-allowed}
button.active{background:#f97316;color:#fff}
.btn-dl{background:#16a34a;color:#fff}
.btn-dl:hover:not(:disabled){background:#15803d}
.sep{width:1px;height:24px;background:#334155}
.status{margin-left:auto;color:#94a3b8}
.status.err{color:#f87171}
.hint{padding:.5rem 1.5rem 0;font-size:.75rem;color:#64748b}
.layout{display:grid;grid-template-columns:1fr 1fr 150px;gap:1.25rem;padding:1rem 1.5rem;align-items:start}
h3{font-size:.7rem;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:.5px;margin-bottom:.5rem}
#history{display:flex;flex-direction:column;gap:.5rem;max-height:calc(100vh - 200px);overflow-y:auto}
#history .thumb{position:relative;flex:none}
#history .pin{position:absolute;top:0;left:50%;transform:translateX(-50%);font-size:1.1rem;background:rgba(15,23,42,.85);border-radius:0 0 8px 8px;padding:0 .3rem;display:none;pointer-events:none}
#history .thumb.used .pin{display:block}
#history img{width:100%;display:block;border-radius:6px;border:2px solid #334155;background:#fff;cursor:grab}
#history img:hover{border-color:#f97316}
#history p{font-size:.75rem;color:#64748b}
canvas{display:block;width:100%;max-width:calc((100vh - 200px) * ${PAGE.width / PAGE.height});min-width:240px;background:#fff;margin:0 auto;box-shadow:0 4px 18px rgba(0,0,0,.5)}
#editor{touch-action:none}
.embed header{display:none}
#history .thumb{cursor:pointer}
#history .reuse{position:absolute;bottom:0;left:0;right:0;background:rgba(249,115,22,.9);color:#fff;font-size:.65rem;font-weight:600;text-align:center;padding:.15rem;opacity:0;pointer-events:none;border-radius:0 0 6px 6px}
#history .thumb:hover .reuse{opacity:1}
@media(max-width:900px){.layout{grid-template-columns:1fr 110px}.layout section:first-child{grid-column:1/-1}}
</style>
</head>
<body>
<header>
  <div class="logo">Monoo<span>BD</span> &mdash; <span id="projName" style="color:#e2e8f0;font-size:1rem"></span></div>
  <div class="meta"><a href="/">Accueil</a><a href="/gallery">Galerie</a><a href="/logout">D&eacute;connexion</a></div>
</header>

<div class="toolbar">
  <label>Page <select id="pageSel"></select></label>
  <button id="bAddPage">+ Page</button>
  <button id="bDelPage">Supprimer la page</button>
  <span class="sep"></span>
  <button id="bCrop" title="Ou double-clic sur la vignette">Recadrer</button>
  <label>Zoom <input type="range" id="zoom" min="1" max="${MAX_ZOOM}" step="0.01" value="1"></label>
  <button id="bFront">Premier plan</button>
  <button id="bBack">Arri&egrave;re-plan</button>
  <button id="bRemove">Retirer</button>
  <button id="bReuse" title="R&eacute;afficher ce rendu et repasser son croquis">&#8635; Repasser</button>
  <span class="sep"></span>
  <label>Bordure <select id="border">${BORDERS.map((b, i) => `<option value="${b}">${BORDER_LABELS[i]}</option>`).join('')}</select></label>
  <label><input type="checkbox" id="snap" checked> Aimantation</label>
  <button class="btn-dl" id="bDownload">&#11015; T&eacute;l&eacute;charger la page (PNG)</button>
  <span class="status" id="st">Chargement&hellip;</span>
</div>
<p class="hint">Glisse une vignette sur la composition rendu final ; un clic permet de la repasser. D&eacute;place la vignette ou tire ses poign&eacute;es.
En mode recadrage, fais glisser l&rsquo;image dans sa case et zoome avec la molette.</p>

<div class="layout">
  <section><h3>Composition via originaux</h3><canvas id="preview"></canvas></section>
  <section><h3>Composition rendu final</h3><canvas id="editor"></canvas></section>
  <section><h3>Vignettes</h3><div id="history"></div></section>
</div>

<script>
var L = ${LIMITS};
var MARGIN = 118, GUTTER = 36;   // 10 mm and 3 mm at 300 dpi
var projectId = location.pathname.split('/')[2];
// Shown inside the "Planche BD" tab of the main page
var embedded = window.self !== window.top;
if(embedded) document.body.classList.add('embed');
var pages = null, current = 0, selected = null, cropping = false, drag = null, guides = [];
var images = {};
function el(id){ return document.getElementById(id); }
var editor = el('editor'), preview = el('preview');

function setStatus(msg, cls){ var s = el('st'); s.className = 'status ' + (cls || ''); s.textContent = msg; }
function page(){ return pages[current]; }
function limit(v, min, max){ return Math.min(max, Math.max(min, v)); }

// ── Images ─────────────────────────────────────────────────────────────────

// kind: 'result' (the render) or 'original' (the sketch it comes from)
function image(renderId, kind){
  kind = kind || 'result';
  var key = renderId + '/' + kind;
  var entry = images[key];
  if(entry) return entry;
  var img = new Image();
  entry = images[key] = { img: img, state: 'loading' };
  entry.done = new Promise(function(resolve){
    img.onload  = function(){ entry.state = 'ok'; resolve(); draw(); };
    img.onerror = function(){ entry.state = 'missing'; resolve(); draw(); };
  });
  img.src = '/api/renders/' + key;
  return entry;
}

// Position of the whole image behind its panel: it always covers the panel.
// Always computed from the render: the sketch is drawn in the same rectangle, so
// that both views are framed alike even when an engine changed the proportions.
function imageRect(p, img){
  var scale = Math.max(p.w / img.naturalWidth, p.h / img.naturalHeight) * p.zoom;
  var w = img.naturalWidth * scale, h = img.naturalHeight * scale;
  return { x: p.x - (w - p.w) * p.cx, y: p.y - (h - p.h) * p.cy, w: w, h: h };
}

// Pins the history images placed on any page of the project
function markUsed(){
  if(!pages) return;
  var used = {};
  pages.forEach(function(pg){ pg.panels.forEach(function(p){ used[p.renderId] = true; }); });
  [].forEach.call(el('history').querySelectorAll('.thumb'), function(t){
    t.classList.toggle('used', !!used[t.dataset.renderId]);
  });
}

// ── Drawing (shared by the editor, the preview and the exported file) ──────

function drawPage(ctx, pg, kind){
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, L.width, L.height);
  ctx.imageSmoothingQuality = 'high';
  pg.panels.forEach(function(p){
    var entry = image(p.renderId), shown = image(p.renderId, kind);
    ctx.save();
    ctx.beginPath(); ctx.rect(p.x, p.y, p.w, p.h); ctx.clip();
    if(entry.state === 'ok' && shown.state === 'ok'){
      var r = imageRect(p, entry.img);
      ctx.drawImage(shown.img, r.x, r.y, r.w, r.h);
    } else {
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#334155'; ctx.font = '60px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(entry.state === 'missing' || shown.state === 'missing' ? 'Image manquante' : 'Chargement…', p.x + p.w / 2, p.y + p.h / 2);
    }
    if(pg.border){
      ctx.strokeStyle = '#000'; ctx.lineWidth = pg.border * 2;   // half is clipped
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    }
    ctx.restore();
  });
}

// Fits the canvas resolution to its size on screen; returns screen px → page px
function prepare(canvas){
  var ratio = window.devicePixelRatio || 1;
  var w = Math.round(canvas.clientWidth * ratio);
  var h = Math.round(w * L.height / L.width);
  if(canvas.width !== w || canvas.height !== h){ canvas.width = w; canvas.height = h; }
  var ctx = canvas.getContext('2d');
  ctx.setTransform(w / L.width, 0, 0, w / L.width, 0, 0);
  return { ctx: ctx, unit: L.width / canvas.clientWidth };
}

var HANDLES = [[0,0],[0.5,0],[1,0],[0,0.5],[1,0.5],[0,1],[0.5,1],[1,1]];

function draw(){
  // A hidden view has no size to draw into
  if(!pages || !editor.clientWidth) return;
  var e = prepare(editor);
  drawPage(e.ctx, page());
  var ctx = e.ctx, u = e.unit;
  ctx.lineWidth = u; ctx.strokeStyle = '#cbd5e1'; ctx.setLineDash([6 * u, 6 * u]);
  ctx.strokeRect(MARGIN, MARGIN, L.width - 2 * MARGIN, L.height - 2 * MARGIN);
  ctx.setLineDash([]);
  ctx.strokeStyle = '#ec4899';
  guides.forEach(function(g){
    ctx.beginPath();
    if(g.axis === 'x'){ ctx.moveTo(g.at, 0); ctx.lineTo(g.at, L.height); }
    else { ctx.moveTo(0, g.at); ctx.lineTo(L.width, g.at); }
    ctx.stroke();
  });
  if(selected){
    var entry = image(selected.renderId);
    if(cropping && entry.state === 'ok'){
      var r = imageRect(selected, entry.img);
      ctx.save(); ctx.globalAlpha = 0.3; ctx.drawImage(entry.img, r.x, r.y, r.w, r.h); ctx.restore();
    }
    ctx.lineWidth = 2 * u; ctx.strokeStyle = cropping ? '#16a34a' : '#f97316';
    ctx.strokeRect(selected.x, selected.y, selected.w, selected.h);
    if(!cropping){
      ctx.fillStyle = '#f97316';
      HANDLES.forEach(function(h){
        ctx.fillRect(selected.x + h[0] * selected.w - 5 * u, selected.y + h[1] * selected.h - 5 * u, 10 * u, 10 * u);
      });
    }
  }
  drawPage(prepare(preview).ctx, page(), 'original');
}

function refreshToolbar(){
  ['bCrop','zoom','bFront','bBack','bRemove','bReuse'].forEach(function(id){ el(id).disabled = !selected; });
  el('bCrop').classList.toggle('active', cropping);
  el('zoom').value = selected ? selected.zoom : 1;
  var sel = el('pageSel');
  sel.innerHTML = '';
  pages.forEach(function(_p, i){
    var opt = document.createElement('option');
    opt.value = i; opt.textContent = (i + 1) + ' / ' + pages.length;
    sel.appendChild(opt);
  });
  sel.value = current;
  el('bAddPage').disabled = pages.length >= L.MAX_PAGES;
  el('bDelPage').disabled = pages.length < 2 && !page().panels.length;
  el('border').value = page().border;
  markUsed();
}

function select(panel, crop){
  selected = panel;
  cropping = !!(panel && crop);
  refreshToolbar();
  draw();
}

// ── Saving ─────────────────────────────────────────────────────────────────

var saveTimer = null, pending = 0, saving = Promise.resolve();

function changed(){
  setStatus('Modifications en cours…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 700);
}

function save(){
  clearTimeout(saveTimer); saveTimer = null;
  var body = JSON.stringify({ pages: pages });
  pending++;
  // One request at a time, so that an older layout never lands last
  saving = saving.then(function(){
    return fetch('/api/projects/' + projectId + '/pages', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: body,
    }).then(function(r){
      if(!r.ok || r.redirected) throw new Error();
      pending--;
      if(!pending && !saveTimer) setStatus('Enregistré ✓');
    }).catch(function(){
      pending--;
      setStatus('Erreur : mise en page non enregistrée (recharge la page si la session a expiré)', 'err');
    });
  });
}

// Saves without waiting for the delay; resolves once the server has answered
function flush(){
  if(saveTimer) save();
  return saving;
}

// Goes back to the render view with this render, as from the history
async function reuse(renderId){
  await flush();
  if(embedded) window.parent.reuseFromPage(renderId);
  else location.href = '/?projet=' + projectId + '&rendu=' + renderId;
}

window.addEventListener('beforeunload', function(e){
  if(saveTimer) save();
  if(pending){ e.preventDefault(); e.returnValue = ''; }
});

// ── Pointer interaction ────────────────────────────────────────────────────

function point(e){
  var box = editor.getBoundingClientRect();
  var unit = L.width / box.width;
  return { x: (e.clientX - box.left) * unit, y: (e.clientY - box.top) * unit, unit: unit };
}

function inside(pt, p){ return pt.x >= p.x && pt.x <= p.x + p.w && pt.y >= p.y && pt.y <= p.y + p.h; }

function handleAt(pt){
  if(!selected || cropping) return null;
  var reach = 9 * pt.unit;
  return HANDLES.find(function(h){
    return Math.abs(pt.x - selected.x - h[0] * selected.w) <= reach
        && Math.abs(pt.y - selected.y - h[1] * selected.h) <= reach;
  }) || null;
}

function panelAt(pt){
  for(var i = page().panels.length - 1; i >= 0; i--){
    if(inside(pt, page().panels[i])) return page().panels[i];
  }
  return null;
}

// Lines a dragged edge can stick to: page, margins, other panels, gutters
function snapLines(axis){
  var size = axis === 'x' ? L.width : L.height;
  var lines = [0, MARGIN, size / 2, size - MARGIN, size];
  page().panels.forEach(function(p){
    if(p === selected) return;
    var a = axis === 'x' ? p.x : p.y;
    var b = a + (axis === 'x' ? p.w : p.h);
    lines.push(a, b, a - GUTTER, b + GUTTER);
  });
  return lines;
}

// Smallest correction bringing one of the edges onto a line (0 when none is near)
function snapDelta(axis, edges, unit){
  if(!el('snap').checked) return 0;
  var best = null;
  snapLines(axis).forEach(function(line){
    edges.forEach(function(edge){
      var d = line - edge;
      if(Math.abs(d) <= 8 * unit && (!best || Math.abs(d) < Math.abs(best.d))) best = { d: d, at: line };
    });
  });
  if(!best) return 0;
  guides.push({ axis: axis, at: best.at });
  return best.d;
}

editor.addEventListener('pointerdown', function(e){
  if(!pages || e.button !== 0) return;
  var pt = point(e);
  var handle = handleAt(pt);
  if(!handle){
    var hit = panelAt(pt);
    if(hit !== selected) select(hit, false);
    if(!hit) return;
  }
  drag = { handle: handle, start: pt, from: Object.assign({}, selected), moved: false };
  editor.setPointerCapture(e.pointerId);
});

editor.addEventListener('pointermove', function(e){
  var pt = point(e);
  if(!drag){
    var h = pages && handleAt(pt);
    var cursors = { '0,0':'nwse-resize', '1,1':'nwse-resize', '1,0':'nesw-resize', '0,1':'nesw-resize',
                    '0.5,0':'ns-resize', '0.5,1':'ns-resize', '0,0.5':'ew-resize', '1,0.5':'ew-resize' };
    editor.style.cursor = h ? cursors[h.join(',')] : (pages && panelAt(pt) ? (cropping ? 'grab' : 'move') : 'default');
    return;
  }
  var dx = pt.x - drag.start.x, dy = pt.y - drag.start.y;
  // A simple click must not move or snap the panel
  if(!drag.moved && Math.abs(dx) + Math.abs(dy) < 3 * pt.unit) return;
  drag.moved = true;
  var f = drag.from, p = selected;
  guides = [];
  if(cropping){
    var entry = image(p.renderId);
    if(entry.state !== 'ok') return;
    var r = imageRect(f, entry.img);
    if(r.w - f.w > 0.5) p.cx = limit(f.cx - dx / (r.w - f.w), 0, 1);
    if(r.h - f.h > 0.5) p.cy = limit(f.cy - dy / (r.h - f.h), 0, 1);
  } else if(!drag.handle){
    var x = f.x + dx, y = f.y + dy;
    x += snapDelta('x', [x, x + f.w], pt.unit);
    y += snapDelta('y', [y, y + f.h], pt.unit);
    p.x = Math.round(limit(x, 0, L.width - f.w));
    p.y = Math.round(limit(y, 0, L.height - f.h));
  } else {
    var left = f.x, top = f.y, right = f.x + f.w, bottom = f.y + f.h, hx = drag.handle[0], hy = drag.handle[1];
    if(hx === 0) left   = limit(left + dx + snapDelta('x', [left + dx], pt.unit), 0, right - L.MIN_SIZE);
    if(hx === 1) right  = limit(right + dx + snapDelta('x', [right + dx], pt.unit), left + L.MIN_SIZE, L.width);
    if(hy === 0) top    = limit(top + dy + snapDelta('y', [top + dy], pt.unit), 0, bottom - L.MIN_SIZE);
    if(hy === 1) bottom = limit(bottom + dy + snapDelta('y', [bottom + dy], pt.unit), top + L.MIN_SIZE, L.height);
    p.x = Math.round(left); p.y = Math.round(top);
    p.w = Math.round(right - left); p.h = Math.round(bottom - top);
  }
  draw();
});

function endDrag(){
  if(!drag) return;
  var moved = drag.moved;
  drag = null; guides = [];
  if(moved){ refreshToolbar(); changed(); }
  draw();
}
editor.addEventListener('pointerup', endDrag);
editor.addEventListener('pointercancel', endDrag);

editor.addEventListener('dblclick', function(e){
  if(!pages) return;
  var hit = panelAt(point(e));
  if(hit) select(hit, !(cropping && hit === selected));
});

function setZoom(z){
  selected.zoom = limit(z, 1, L.MAX_ZOOM);
  el('zoom').value = selected.zoom;
  draw(); changed();
}
editor.addEventListener('wheel', function(e){
  if(!cropping) return;
  e.preventDefault();
  setZoom(selected.zoom * (e.deltaY < 0 ? 1.05 : 1 / 1.05));
}, { passive: false });
el('zoom').oninput = function(){ if(selected) setZoom(Number(el('zoom').value)); };

// ── Drop from the history ──────────────────────────────────────────────────

editor.addEventListener('dragover', function(e){
  if(e.dataTransfer.types.indexOf('text/x-render-id') >= 0) e.preventDefault();
});
editor.addEventListener('drop', async function(e){
  var renderId = e.dataTransfer.getData('text/x-render-id');
  if(!renderId || !pages) return;
  e.preventDefault();
  var pt = point(e), target = page();
  var entry = image(renderId);
  await entry.done;
  if(entry.state !== 'ok'){ setStatus('Erreur : image indisponible', 'err'); return; }
  if(target.panels.length >= L.MAX_PANELS){ setStatus('Erreur : ' + L.MAX_PANELS + ' vignettes maximum par page', 'err'); return; }
  // Half the page width at most, with the proportions of the image
  var ratio = entry.img.naturalHeight / entry.img.naturalWidth;
  var w = L.width / 2, h = w * ratio;
  if(h > L.height / 2){ h = L.height / 2; w = h / ratio; }
  w = Math.round(Math.max(L.MIN_SIZE, w)); h = Math.round(Math.max(L.MIN_SIZE, h));
  var panel = { renderId: renderId, w: w, h: h, zoom: 1, cx: 0.5, cy: 0.5,
    x: Math.round(limit(pt.x - w / 2, 0, L.width - w)), y: Math.round(limit(pt.y - h / 2, 0, L.height - h)) };
  target.panels.push(panel);
  if(target === page()) select(panel, false);
  changed();
});

// ── Toolbar ────────────────────────────────────────────────────────────────

function removeSelected(){
  page().panels.splice(page().panels.indexOf(selected), 1);
  select(null); changed();
}
function restack(toFront){
  var list = page().panels;
  list.splice(list.indexOf(selected), 1);
  if(toFront) list.push(selected); else list.unshift(selected);
  draw(); changed();
}
el('bCrop').onclick   = function(){ select(selected, !cropping); };
el('bFront').onclick  = function(){ restack(true); };
el('bBack').onclick   = function(){ restack(false); };
el('bRemove').onclick = removeSelected;
el('bReuse').onclick  = function(){
  if(image(selected.renderId).state === 'missing') setStatus('Erreur : ce rendu n\u2019existe plus', 'err');
  else reuse(selected.renderId);
};
el('border').onchange = function(){ page().border = Number(el('border').value); draw(); changed(); };
el('pageSel').onchange = function(){ current = Number(el('pageSel').value); select(null); };
el('bAddPage').onclick = function(){
  pages.push({ border: page().border, panels: [] });
  current = pages.length - 1; select(null); changed();
};
el('bDelPage').onclick = function(){
  if(!window.confirm('Supprimer la page ' + (current + 1) + ' ?')) return;
  pages.splice(current, 1);
  if(!pages.length) pages.push({ border: 8, panels: [] });
  current = Math.min(current, pages.length - 1); select(null); changed();
};

document.addEventListener('keydown', function(e){
  if(!selected || e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  if(e.key === 'Delete' || e.key === 'Backspace'){ e.preventDefault(); removeSelected(); }
  else if(e.key === 'Escape'){ select(cropping ? selected : null, false); }
  else if(e.key.indexOf('Arrow') === 0 && !cropping){
    e.preventDefault();
    var step = e.shiftKey ? 20 : 2;
    var dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
    var dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
    selected.x = limit(selected.x + dx, 0, L.width - selected.w);
    selected.y = limit(selected.y + dy, 0, L.height - selected.h);
    draw(); changed();
  }
});

// ── Export ─────────────────────────────────────────────────────────────────

// Adds the pHYs chunk (300 dpi) after the PNG header, so the page prints as A4
function withDpi(bytes){
  var chunk = new Uint8Array(21), view = new DataView(chunk.buffer);
  view.setUint32(0, 9);
  chunk.set([112, 72, 89, 115], 4);                 // "pHYs"
  view.setUint32(8, 11811); view.setUint32(12, 11811); chunk[16] = 1;
  var crc = 0xffffffff;
  for(var i = 4; i < 17; i++){
    crc ^= chunk[i];
    for(var k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  view.setUint32(17, (crc ^ 0xffffffff) >>> 0);
  return new Blob([bytes.subarray(0, 33), chunk, bytes.subarray(33)], { type: 'image/png' });
}

el('bDownload').onclick = async function(){
  var btn = el('bDownload'), pg = page(), number = current + 1;
  btn.disabled = true;
  try {
    var entries = pg.panels.map(function(p){ return image(p.renderId); });
    await Promise.all(entries.map(function(en){ return en.done; }));
    if(entries.some(function(en){ return en.state !== 'ok'; })
       && !window.confirm('Des images sont manquantes sur cette page. Télécharger quand même ?')) return;
    var canvas = document.createElement('canvas');
    canvas.width = L.width; canvas.height = L.height;
    drawPage(canvas.getContext('2d'), pg);
    var blob = await new Promise(function(resolve){ canvas.toBlob(resolve, 'image/png'); });
    if(!blob) throw new Error('export impossible dans ce navigateur');
    var url = URL.createObjectURL(withDpi(new Uint8Array(await blob.arrayBuffer())));
    var a = document.createElement('a');
    a.href = url; a.download = 'monoobd-planche-page-' + number + '.png';
    a.click();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 10000);
  } catch(e) {
    setStatus('Erreur : ' + e.message, 'err');
  } finally {
    btn.disabled = false;
  }
};

// ── Init ───────────────────────────────────────────────────────────────────

async function getJson(url){
  var r = await fetch(url);
  if(!r.ok) throw new Error('chargement impossible');
  return r.json();
}

async function loadHistory(){
  var project = await getJson('/api/projects/' + projectId);
  el('projName').textContent = project.name;
  var box = el('history');
  box.innerHTML = '';
  var renders = (project.renders || []).filter(function(r){ return r.hasFiles; });
  renders.slice().reverse().forEach(function(r){
    var img = document.createElement('img');
    img.src = '/api/renders/' + r.id + '/result';
    img.alt = img.title = r.type + (r.renderPrompt ? ' — ' + r.renderPrompt : '');
    img.draggable = true;
    img.ondragstart = function(e){ e.dataTransfer.setData('text/x-render-id', r.id); };
    var thumb = document.createElement('div');
    thumb.className = 'thumb';
    thumb.dataset.renderId = r.id;
    var pin = document.createElement('span');
    pin.className = 'pin'; pin.title = 'Utilisé dans la planche';
    pin.textContent = '📌';
    var label = document.createElement('span');
    label.className = 'reuse'; label.textContent = 'Repasser';
    thumb.appendChild(img); thumb.appendChild(pin); thumb.appendChild(label);
    thumb.onclick = function(){ reuse(r.id); };
    box.appendChild(thumb);
  });
  if(!renders.length) box.innerHTML = '<p>Aucun rendu dans ce projet.</p>';
  markUsed();}

window.addEventListener('resize', draw);
// Renders made in another tab show up when coming back to this one
window.addEventListener('focus', refresh);
function refresh(){
  if(!pages) return;
  loadHistory().catch(function(){});
  draw();
}

(async function init(){
  refreshDisabled(true);
  try {
    await loadHistory();
    pages = (await getJson('/api/projects/' + projectId + '/pages')).pages;
    refreshDisabled(false);
    select(null);
    setStatus('');
  } catch(e) {
    setStatus('Erreur : ' + e.message, 'err');
  }
})();

function refreshDisabled(state){
  [].forEach.call(document.querySelectorAll('.toolbar button, .toolbar select, .toolbar input'),
    function(c){ c.disabled = state; });
}
</script>
</body>
</html>`;
