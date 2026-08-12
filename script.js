/* ---------- config: one JSON file per category ---------- */
const CATEGORY_FILES = [
  "data/crafting.json",
  "data/recycling.json",
  "data/smelting.json",
  "data/jewelry.json",
];

let CATEGORIES = [];   // [{ id, label, icon }]
let ITEMS = [];        // flattened [{ name, qty, category, type, tags, mats }]

/* ---------- state ---------- */
let state = { cat:"", search:"", type:"", mat:"", tag:"", sort:"name", mult:1 };

/* ---------- elements ---------- */
const tabsEl = document.getElementById('tabs');
const grid = document.getElementById('grid');
const resultCount = document.getElementById('resultCount');
const listTitle = document.getElementById('listTitle');
const catClassByIndex = ['cat-crafting','cat-recycling','cat-smelting','cat-jewelry','cat-extra'];

/* ---------- load data ---------- */
async function loadData(){
  grid.innerHTML = `<div class="loading">Vuilnisbakken doorzoeken...</div>`;
  try{
    const responses = await Promise.all(
      CATEGORY_FILES.map(async (path) => {
        const res = await fetch(path);
        if(!res.ok) throw new Error(`Kon ${path} niet laden (${res.status})`);
        return res.json();
      })
    );

    CATEGORIES = responses.map(r => ({ id:r.id, label:r.label, icon:r.icon }));
    ITEMS = responses.flatMap(r =>
      r.items.map(item => ({ ...item, category:r.id }))
    );

    populateSelects();
    render();
  }catch(err){
    grid.innerHTML = `<div class="error">⚠ ${err.message}<br><br>Tip: open dit bestand via een lokale server (bv. <code>python3 -m http.server</code>) in plaats van rechtstreeks vanaf schijf — bestanden ophalen met fetch() werkt niet via file://.</div>`;
    console.error(err);
  }
}

/* ---------- category class + label lookups ---------- */
function catClass(catId){
  const idx = CATEGORIES.findIndex(c => c.id === catId);
  return catClassByIndex[idx] ?? '';
}
function catLabel(catId){
  const c = CATEGORIES.find(c => c.id === catId);
  return c ? c.label : catId;
}

/* ---------- ambient particles ---------- */
(function gas(){
  const host = document.getElementById('gas');
  const n = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 16;
  for(let i=0;i<n;i++){
    const s = document.createElement('span');
    const left = Math.random()*100;
    const dur = 9 + Math.random()*10;
    const delay = Math.random()*12;
    const drift = (Math.random()*60-30)+'px';
    s.style.left = left+'vw';
    s.style.animationDuration = dur+'s';
    s.style.animationDelay = delay+'s';
    s.style.setProperty('--drift', drift);
    host.appendChild(s);
  }
})();

/* ---------- build tabs ---------- */
function renderTabs(){
  const counts = {};
  CATEGORIES.forEach(c => counts[c.id] = ITEMS.filter(i=>i.category===c.id).length);
  tabsEl.innerHTML = CATEGORIES.map(c => `
    <button class="tab ${state.cat===c.id?'active':''}" data-cat="${c.id}" role="tab" aria-selected="${state.cat===c.id}">
      <span class="icon">${c.icon}</span>
      <span class="label">${c.label}</span>
      <span class="count">${counts[c.id]} recepten</span>
    </button>
  `).join('');
  tabsEl.querySelectorAll('.tab').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      state.cat = state.cat === btn.dataset.cat ? "" : btn.dataset.cat;
      render();
    });
  });
}

/* ---------- populate selects ---------- */
function populateSelects(){
  const typeSel = document.getElementById('typeFilter');
  const matSel = document.getElementById('matFilter');
  const tagSel = document.getElementById('tagFilter');

  const types = [...new Set(ITEMS.map(i=>i.type))].sort();
  const mats = [...new Set(ITEMS.flatMap(i=>i.mats.map(m=>m.n)))].sort();
  const tags = [...new Set(ITEMS.flatMap(i=>i.tags))].sort();

  typeSel.innerHTML = '<option value="">Alle types</option>' + types.map(t=>`<option value="${t}">${t}</option>`).join('');
  matSel.innerHTML = '<option value="">Alle materialen</option>' + mats.map(m=>`<option value="${m}">${m}</option>`).join('');
  tagSel.innerHTML = '<option value="">Alle tags</option>' + tags.map(t=>`<option value="${t}">${t}</option>`).join('');
}

/* ---------- filter + sort ---------- */
function filteredItems(){
  let list = ITEMS.filter(i=>{
    if(state.cat && i.category !== state.cat) return false;
    if(state.type && i.type !== state.type) return false;
    if(state.mat && !i.mats.some(m=>m.n===state.mat)) return false;
    if(state.tag && !i.tags.includes(state.tag)) return false;
    if(state.search && !i.name.toLowerCase().includes(state.search.toLowerCase())) return false;
    return true;
  });
  if(state.sort==='name') list.sort((a,b)=>a.name.localeCompare(b.name));
  if(state.sort==='cat') list.sort((a,b)=>a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  if(state.sort==='qty') list.sort((a,b)=>b.qty-a.qty);
  return list;
}

/* ---------- render grid ---------- */
function render(){
  renderTabs();
  const list = filteredItems();
  const mult = Math.max(1, parseInt(state.mult)||1);

  listTitle.textContent = state.cat ? catLabel(state.cat) + " items" : "Alle items";
  resultCount.textContent = `${list.length} recept${list.length===1?'':'en'}${mult>1 ? ` · ×${mult}` : ''}`;

  if(list.length===0){
    grid.innerHTML = `<div class="empty"><strong>Niks gevonden in de vuilnisbak</strong>Probeer een andere zoekterm of wis je filters.</div>`;
    return;
  }

  grid.innerHTML = list.map(item => `
    <article class="card">
      <div class="card-head">
        <h3>${(item.qty*mult)}x ${item.name}</h3>
        <span class="qty-badge">${item.qty*mult}×</span>
      </div>
      <div class="meta-line">Categorie: <b class="${catClass(item.category)}">${catLabel(item.category)}</b></div>
      <div class="meta-line">Werkbank: <b>${item.type}</b></div>
      <hr class="divider">
      <div class="mats-label">Materialen voor ${item.qty*mult}x</div>
      <div class="mats">
        ${item.mats.map(m=>`<span class="mat-pill">${m.n}: <span>${m.q*mult}</span></span>`).join('')}
      </div>
      <div class="tag-row">${item.tags.map(t=>`<span class="tag">${t}</span>`).join('')}</div>
    </article>
  `).join('');
}

/* ---------- events ---------- */
document.getElementById('search').addEventListener('input', e=>{ state.search=e.target.value; render(); });
document.getElementById('typeFilter').addEventListener('change', e=>{ state.type=e.target.value; render(); });
document.getElementById('matFilter').addEventListener('change', e=>{ state.mat=e.target.value; render(); });
document.getElementById('tagFilter').addEventListener('change', e=>{ state.tag=e.target.value; render(); });
document.getElementById('sortSel').addEventListener('change', e=>{ state.sort=e.target.value; render(); });
document.getElementById('multiplier').addEventListener('input', e=>{ state.mult=e.target.value; render(); });
document.getElementById('resetBtn').addEventListener('click', ()=>{
  state = { cat:"", search:"", type:"", mat:"", tag:"", sort:"name", mult:1 };
  document.getElementById('search').value='';
  document.getElementById('typeFilter').value='';
  document.getElementById('matFilter').value='';
  document.getElementById('tagFilter').value='';
  document.getElementById('sortSel').value='name';
  document.getElementById('multiplier').value=1;
  render();
});

loadData();
