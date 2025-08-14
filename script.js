
/* Parameters */
const PARAMS = [
  { key: 'pH', label: 'pH' },
  { key: 'SC', label: 'Specific Conductivity (µS/cm)' },
  { key: 'TDS', label: 'Total Dissolved Solids (mg/L)' },
  { key: 'Silica', label: 'Silica (as SiO2, mg/L)' },
  { key: 'Fe', label: 'Total Iron (as Fe, mg/L)' },
  { key: 'Sulfate', label: 'Sulfate (as SO4^2-, mg/L)' },
  { key: 'Chlorides', label: 'Chlorides (as Cl-, mg/L)' },
  { key: 'Turbidity', label: 'Turbidity (NTU)' },
  { key: 'TH', label: 'Total Hardness (as CaCO3, mg/L)' },
  { key: 'CaH', label: 'Ca Hardness (as CaCO3, mg/L)' },
  { key: 'MAlk', label: 'M-Alkalinity (as CaCO3, mg/L)' },
  { key: 'FRC', label: 'Free Residual Chlorine (mg/L)' },
  { key: 'Phosphate', label: 'Phosphate (mg/L)' }
];
const STORAGE_KEY = 'ct_pwa_entries_v1';
const THRESHOLDS = { pH:{min:7.0,max:9.0}, SC:{max:6000}, TDS:{max:3500}, Silica:{max:150}, Fe:{max:1.0}, Sulfate:{max:250}, Chlorides:{max:250}, Turbidity:{max:5}, TH:{max:500}, CaH:{max:300}, MAlk:{max:150}, FRC:{max:1.0}, Phosphate:{max:30} };

/* DOM refs */
const paramsGrid = document.getElementById('paramsGrid');
const dateInput = document.getElementById('date');
const addEntryBtn = document.getElementById('addEntry');
const kpiCards = document.getElementById('kpiCards');
const selectParam = document.getElementById('selectParam');
const trendCanvas = document.getElementById('trendChart').getContext('2d');
const logTable = document.getElementById('logTable');
const exportCsvBtn = document.getElementById('exportCsv');
const importFile = document.getElementById('importFile');
const clearAllBtn = document.getElementById('clearAll');
const downloadTemplateBtn = document.getElementById('downloadTemplate');

/* state */
let entries = [];
let params = Object.fromEntries(PARAMS.map(p=>[p.key,null]));
let chart = null;
let selectedParamKey = 'pH';

/* helpers */
function uid(){ return Math.random().toString(36).slice(2)+Date.now().toString(36); }
function fmt(d){ try{ return new Date(d).toLocaleDateString(); }catch(e){ return d; } }
function checkAlarm(key,value){ if(value==null || Number.isNaN(value)) return {ok:true}; const lim=THRESHOLDS[key]; if(!lim) return {ok:true}; if(lim.min!=null && value<lim.min) return {ok:false,type:'LOW'}; if(lim.max!=null && value>lim.max) return {ok:false,type:'HIGH'}; return {ok:true}; }

/* persistence */
function save(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); }
function load(){ try{ const raw=localStorage.getItem(STORAGE_KEY); entries = raw? JSON.parse(raw): []; }catch(e){ entries=[] } }

/* render inputs */
function renderParamsInputs(){
  paramsGrid.innerHTML='';
  PARAMS.forEach(p=>{
    const div = document.createElement('div');
    div.innerHTML = `<label class="label">${p.label}</label><input type="number" step="any" id="in_${p.key}" placeholder="0">`;
    paramsGrid.appendChild(div);
    const el = div.querySelector('input');
    el.addEventListener('input', e => { const v = e.target.value; params[p.key] = (v==='')? null: Number(v); });
  });
}

/* add entry */
function addEntry(){
  const ent = { id: uid(), date: dateInput.value || new Date().toISOString().slice(0,10), params: {...params} };
  entries.push(ent);
  save();
  // clear inputs
  PARAMS.forEach(p=>{ params[p.key]=null; const el=document.getElementById('in_'+p.key); if(el) el.value=''; });
  renderAll();
}

/* KPI */
function updateKPIs(){
  kpiCards.innerHTML='';
  const sorted = entries.slice().sort((a,b)=>a.date.localeCompare(b.date));
  const latest = sorted.length? sorted[sorted.length-1]: null;
  PARAMS.slice(0,3).forEach(p=>{
    const v = latest? latest.params[p.key]: null; const alarm = checkAlarm(p.key, v);
    const div = document.createElement('div'); div.className='kpi';
    div.innerHTML = `<h4>${p.label}</h4><div class="val ${!alarm.ok?'bad':''}">${v==null? '–' : v}</div><div class="muted">Last: ${latest? fmt(latest.date): '-'}</div>`;
    kpiCards.appendChild(div);
  });
}

/* select */
function renderSelect(){
  selectParam.innerHTML='';
  PARAMS.forEach(p=>{ const opt=document.createElement('option'); opt.value=p.key; opt.textContent=p.label; selectParam.appendChild(opt); });
  selectParam.value = selectedParamKey;
  selectParam.addEventListener('change', ()=>{ selectedParamKey = selectParam.value; updateChart(); });
}

/* chart */
function createChart(){
  chart = new Chart(trendCanvas, {
    type:'line',
    data:{ labels: [], datasets: [{ label:selectedParamKey, data:[], borderColor:'#0ea5e9', backgroundColor:'rgba(14,165,233,0.08)', tension:0.25, spanGaps:true }] },
    options:{ responsive:true, plugins:{ legend:{ display:false } }, scales:{ x:{ ticks:{ maxRotation:0, autoSkip:true } }, y:{ beginAtZero:false } } }
  });
}

function updateChart(){
  if(!chart) createChart();
  const sorted = entries.slice().sort((a,b)=>a.date.localeCompare(b.date));
  chart.data.labels = sorted.map(e=>fmt(e.date));
  chart.data.datasets[0].label = PARAMS.find(p=>p.key===selectedParamKey).label;
  chart.data.datasets[0].data = sorted.map(e => { const v = e.params[selectedParamKey]; return (v===null||v===undefined||v==='')? null: Number(v); });
  chart.update();
}

/* table */
function renderTable(){
  const thead = logTable.querySelector('thead'); const tbody = logTable.querySelector('tbody');
  thead.innerHTML=''; tbody.innerHTML='';
  const tr = document.createElement('tr'); const thDate = document.createElement('th'); thDate.textContent='Date'; tr.appendChild(thDate);
  PARAMS.forEach(p=>{ const th=document.createElement('th'); th.textContent=p.key; tr.appendChild(th); });
  thead.appendChild(tr);
  const sorted = entries.slice().sort((a,b)=>a.date.localeCompare(b.date));
  if(sorted.length===0){ const tr0=document.createElement('tr'); const td=document.createElement('td'); td.colSpan=1+PARAMS.length; td.className='muted'; td.textContent='Belum ada data.'; tr0.appendChild(td); tbody.appendChild(tr0); return; }
  sorted.forEach(e=>{
    const tr=document.createElement('tr'); const tdDate=document.createElement('td'); tdDate.textContent=fmt(e.date); tr.appendChild(tdDate);
    PARAMS.forEach(p=>{ const td=document.createElement('td'); const val=e.params[p.key]; const alarm=checkAlarm(p.key,val); if(!alarm.ok) td.className='bad'; td.textContent = (val===null||val===undefined||val==='')? '-': val; tr.appendChild(td); });
    tbody.appendChild(tr);
  });
}

/* CSV */
function exportCSV(){
  const headers=['date', ...PARAMS.map(p=>p.key)];
  const rows = entries.map(e => [e.date, ...PARAMS.map(p => e.params[p.key] ?? '')]);
  const csv = [headers.join(','), ...rows.map(r=>r.join(','))].join('\n');
  const blob = new Blob([csv], { type:'text/csv' });
  const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='cooling_tower_log.csv'; a.click(); URL.revokeObjectURL(url);
}
function importCSV(file){
  Papa.parse(file, { header:true, skipEmptyLines:true, complete: (res)=>{
    const rows = res.data || [];
    const mapped = rows.map(row=>{
      const obj = {};
      PARAMS.forEach(p=>{ const v = row[p.key] ?? row[p.label]; const n = (v===''||v==null)? null: Number(v); obj[p.key] = Number.isFinite(n)? n: null; });
      const d = (row.date || row.Date || '').toString().slice(0,10);
      return { id: uid(), date: d || new Date().toISOString().slice(0,10), params: obj };
    });
    entries = entries.concat(mapped);
    save(); renderAll();
  }});
}
function downloadTemplate(){ const headers=['date', ...PARAMS.map(p=>p.key)]; const sample=[new Date().toISOString().slice(0,10),8.2,3200,1800,12,0.2,120,180,2.0,280,180,90,0.6,18]; const csv=[headers.join(','), sample.join(',')].join('\n'); const blob=new Blob([csv], { type:'text/csv' }); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='cooling_tower_template.csv'; a.click(); URL.revokeObjectURL(url); }

/* renderAll */
function renderAll(){ renderParamsInputs(); updateKPIs(); renderSelect(); updateChart(); renderTable(); }

/* init */
load(); renderAll(); createChart();

/* events */
addEntryBtn.addEventListener('click', addEntry);
exportCsvBtn.addEventListener('click', exportCSV);
importFile.addEventListener('change', e=>{ if(e.target.files && e.target.files[0]) importCSV(e.target.files[0]); });
clearAllBtn.addEventListener('click', ()=>{ if(confirm('Hapus semua data?')){ entries=[]; save(); renderAll(); } });
downloadTemplateBtn.addEventListener('click', downloadTemplate);
