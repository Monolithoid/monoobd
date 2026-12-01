'use strict';

const favicon = require('./favicon');

// Inline HTML of the settings page (French UI).
const page = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>MonooBD — Réglages</title>
${favicon.links}
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Segoe UI',system-ui,sans-serif;background:#0f172a;color:#e2e8f0;min-height:100vh}
header{background:#1e293b;padding:.875rem 1.5rem;display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #334155}
.logo{font-size:1.25rem;font-weight:800;letter-spacing:-.5px}
.logo span{color:#f97316}
.meta{font-size:.8rem;color:#94a3b8;display:flex;align-items:center;gap:.75rem}
.meta a{color:#fb923c;text-decoration:none}
.container{max-width:640px;margin:2rem auto;padding:0 1.25rem}
fieldset{background:#1e293b;border:1px solid #334155;border-radius:12px;padding:1rem 1.25rem;margin-bottom:1.25rem}
legend{font-size:.75rem;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:.5px;padding:0 .375rem}
label{display:block;font-size:.75rem;color:#94a3b8;margin:.625rem 0 .3rem;font-weight:600}
input,select{width:100%;background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:.5rem .75rem;font-size:.875rem}
input:focus,select:focus{outline:none;border-color:#f97316}
.hint{font-size:.75rem;color:#64748b;margin-bottom:1.25rem}
button{background:#1d4ed8;color:#fff;padding:.625rem 1.75rem;border:none;border-radius:8px;font-size:.9rem;cursor:pointer;font-weight:600}
button:disabled{opacity:.4;cursor:not-allowed}
.status{margin-top:.875rem;font-size:.875rem;min-height:1.25rem;color:#94a3b8}
.status.ok{color:#34d399}
.status.err{color:#f87171}
.embed header{display:none}
.embed .container{margin:1rem auto}
</style>
</head>
<body>
<header>
  <div class="logo">Monoo<span>BD</span></div>
  <div class="meta"><a href="/">&#8592; Accueil</a><a href="/logout">D&eacute;connexion</a></div>
</header>
<div class="container">
  <p class="hint">Un champ vide reprend la valeur par d&eacute;faut du serveur, indiqu&eacute;e en gris.
  Les cl&eacute;s d&apos;API se configurent sur le serveur.</p>
  <form id="form">
    <div id="fields"></div>
    <button type="submit" id="btnSave" disabled>Enregistrer</button>
    <div class="status" id="st"></div>
  </form>
</div>

<script>
// Shown inside the overlay of another page: that page provides the header
if(window.self !== window.top) document.body.classList.add('embed');
var form = document.getElementById('form');
var box  = document.getElementById('fields');
var btn  = document.getElementById('btnSave');
var st   = document.getElementById('st');

function setStatus(msg, cls){
  st.className = 'status ' + (cls || '');
  st.textContent = msg;
}

function buildControl(f){
  var el;
  if(f.type === 'select'){
    el = document.createElement('select');
    var def = document.createElement('option');
    def.value = ''; def.textContent = 'Par défaut (' + f.inherited + ')';
    el.appendChild(def);
    f.options.forEach(function(o){
      var opt = document.createElement('option');
      opt.value = o; opt.textContent = o;
      el.appendChild(opt);
    });
  } else {
    el = document.createElement('input');
    el.type = f.type === 'model' ? 'text' : 'number';
    el.placeholder = f.inherited;
    if(el.type === 'number'){
      el.min = f.min; el.max = f.max;
      el.step = f.type === 'integer' ? '1' : 'any';
    }
  }
  el.id = el.name = f.key;
  el.value = f.value;
  return el;
}

function render(fields){
  box.innerHTML = '';
  var groups = {};
  fields.forEach(function(f){
    if(!groups[f.group]){
      var set = document.createElement('fieldset');
      var legend = document.createElement('legend');
      legend.textContent = f.group;
      set.appendChild(legend);
      box.appendChild(set);
      groups[f.group] = set;
    }
    var label = document.createElement('label');
    label.htmlFor = f.key;
    label.textContent = f.label;
    groups[f.group].appendChild(label);
    groups[f.group].appendChild(buildControl(f));
  });
}

form.onsubmit = async function(e){
  e.preventDefault();
  btn.disabled = true;
  var values = {};
  [].forEach.call(box.querySelectorAll('input,select'), function(el){ values[el.name] = el.value; });
  try {
    var resp = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    var data = await resp.json();
    if(!resp.ok) throw new Error(data.error);
    render(data.fields);
    setStatus('Enregistré ✓', 'ok');
  } catch(err) {
    setStatus('Erreur : ' + err.message, 'err');
  } finally {
    btn.disabled = false;
  }
};

(async function init(){
  try {
    var resp = await fetch('/api/settings');
    if(!resp.ok) throw new Error('chargement impossible');
    render((await resp.json()).fields);
    btn.disabled = false;
  } catch(err) {
    setStatus('Erreur : ' + err.message, 'err');
  }
})();
</script>
</body>
</html>`;

// Opens the settings page over the current one, so that its state (sketch,
// project, result) is kept. The host page defines onSettingsClosed().
const overlay = `<dialog id="settingsDlg" style="margin:auto;width:min(680px,95vw);height:90vh;padding:0;background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:12px">
  <div style="display:flex;flex-direction:column;height:100%">
    <div style="display:flex;justify-content:space-between;align-items:center;padding:.625rem 1.25rem;background:#1e293b">
      <strong>R&eacute;glages</strong>
      <button type="button" onclick="document.getElementById('settingsDlg').close()" style="background:#334155;color:#e2e8f0;border:none;border-radius:6px;padding:.375rem .875rem;cursor:pointer">Fermer</button>
    </div>
    <iframe id="settingsFrame" title="R&eacute;glages" style="flex:1;border:0;width:100%"></iframe>
  </div>
</dialog>
<script>
function openSettings(e){
  e.preventDefault();
  document.getElementById('settingsFrame').src = '/settings';
  document.getElementById('settingsDlg').showModal();
}
document.getElementById('settingsDlg').addEventListener('close', function(){ onSettingsClosed(); });
</script>`;

module.exports = { page, overlay };
