/* ═══════════════════════════════════════════
   InjurySense — app.js  v2
   Auth · Athlete Registration · Account
═══════════════════════════════════════════ */

/* ─────────────────────────────────────────
   IN-MEMORY STORE
   (Simulates a backend — resets on refresh)
───────────────────────────────────────── */
let store = {
  users:    [],          // registered accounts
  athletes: [],          // registered athletes
  currentUser: null,     // logged-in user object
};

/* Seed 10 default athletes on load */
const POSITIONS = ['FWD','MID','DEF','GK','FWD','MID','DEF','FWD','MID','DEF'];
const NAMES = ['Marcus Allen','Jordan Webb','Liam Torres','Sam Patel','Carlos Vega',
               'Noah Kim','Ethan Ross','Amir Hassan','Lucas Moura','Ben Okafor'];

(function seedAthletes() {
  NAMES.forEach((name, i) => {
    store.athletes.push({
      id:      i + 1,
      athId:   `ATH ${String(i+1).padStart(2,'0')}`,
      name,
      pos:     POSITIONS[i],
      age:     Math.floor(Math.random()*10+21),
      jersey:  i + 1,
      prevInj: Math.floor(Math.random()*4),
      w:       Math.floor(Math.random()*500+80),
      a:       Math.floor(Math.random()*200+50),
      h:       Math.floor(Math.random()*60+30),
      g:       Math.floor(Math.random()*60+30),
      inj:     Math.floor(Math.random()*3),
      rest:    Math.floor(Math.random()*6),
      addedOn: '2024-01-01',
    });
  });
})();

/* ─────────────────────────────────────────
   TOAST
───────────────────────────────────────── */
function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast ' + type + ' show';
  setTimeout(() => t.classList.remove('show'), 3000);
}

/* ─────────────────────────────────────────
   PAGE & TAB ROUTING
───────────────────────────────────────── */
function showPage(p) {
  document.querySelectorAll('.page').forEach(el => el.classList.remove('active'));
  document.getElementById('page-' + p).classList.add('active');

  const isApp = p === 'app';
  document.getElementById('landingNav').style.display  = isApp ? 'none' : 'flex';
  document.getElementById('appNav').style.display      = isApp ? 'flex' : 'none';
  document.getElementById('navLoginBtn').style.display = isApp ? 'none' : 'flex';
  document.getElementById('navUserBtn').style.display  = isApp ? 'flex'  : 'none';

  if (isApp) initApp();
  window.scrollTo(0, 0);
}

function showTab(t) {
  document.querySelectorAll('.tab-panel').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.sidebar-item').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('[id^="tab-"]').forEach(el => el.classList.remove('active'));

  document.getElementById('panel-' + t).classList.add('active');
  const sb = document.getElementById('sb-' + t);
  if (sb) sb.classList.add('active');
  const nb = document.getElementById('tab-' + t);
  if (nb) nb.classList.add('active');

  if (t === 'stats')    setTimeout(drawCharts, 100);
  if (t === 'squad')    drawSquadTable();
  if (t === 'overview') { updateOverviewStats(); setTimeout(drawSquadChart, 100); }
  if (t === 'account')  loadAccountTab();
}

/* ─────────────────────────────────────────
   AUTH — LOGIN
───────────────────────────────────────── */
function doLogin() {
  const email = document.getElementById('loginEmail').value.trim();
  const pass  = document.getElementById('loginPass').value;
  const errEl = document.getElementById('loginError');

  errEl.style.display = 'none';

  if (!email || !pass) {
    errEl.textContent = 'Please enter your email and password.';
    errEl.style.display = 'block';
    return;
  }

  const user = store.users.find(u => u.email === email && u.password === pass);
  if (!user) {
    errEl.textContent = 'Invalid email or password. Try the demo account instead.';
    errEl.style.display = 'block';
    return;
  }

  loginSuccess(user);
}

function demoLogin() {
  // Create or reuse demo user
  let demo = store.users.find(u => u.email === 'demo@injurysense.com');
  if (!demo) {
    demo = {
      fname: 'James', lname: 'Davidson', email: 'demo@injurysense.com',
      password: 'demo', role: 'Team Physician', org: 'Demo FC',
      createdOn: new Date().toLocaleDateString(),
    };
    store.users.push(demo);
  }
  loginSuccess(demo);
}

function loginSuccess(user) {
  store.currentUser = user;
  updateNavUser(user);
  showPage('app');
  showTab('overview');
  document.getElementById('loginEmail').value = '';
  document.getElementById('loginPass').value  = '';
  document.getElementById('loginError').style.display = 'none';
}

/* ─────────────────────────────────────────
   AUTH — SIGNUP
───────────────────────────────────────── */
function doSignup() {
  const fname = document.getElementById('su-fname').value.trim();
  const lname = document.getElementById('su-lname').value.trim();
  const email = document.getElementById('su-email').value.trim();
  const role  = document.getElementById('su-role').value;
  const org   = document.getElementById('su-org').value.trim();
  const pass  = document.getElementById('su-pass').value;
  const pass2 = document.getElementById('su-pass2').value;
  const terms = document.getElementById('su-terms').checked;
  const errEl = document.getElementById('signupError');

  errEl.style.display = 'none';

  if (!fname || !lname || !email || !role || !pass) {
    errEl.textContent = 'Please fill in all required fields (marked with *).';
    errEl.style.display = 'block'; return;
  }
  if (pass.length < 8) {
    errEl.textContent = 'Password must be at least 8 characters.';
    errEl.style.display = 'block'; return;
  }
  if (pass !== pass2) {
    errEl.textContent = 'Passwords do not match.';
    errEl.style.display = 'block'; return;
  }
  if (!terms) {
    errEl.textContent = 'Please accept the Terms of Service to continue.';
    errEl.style.display = 'block'; return;
  }
  if (store.users.find(u => u.email === email)) {
    errEl.textContent = 'An account with this email already exists.';
    errEl.style.display = 'block'; return;
  }

  const newUser = {
    fname, lname, email, password: pass, role, org,
    createdOn: new Date().toLocaleDateString(),
  };
  store.users.push(newUser);

  // Clear form
  ['su-fname','su-lname','su-email','su-role','su-org','su-pass','su-pass2'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.getElementById('su-terms').checked = false;

  showToast('Account created! Welcome to InjurySense 🎉', 'success');
  loginSuccess(newUser);
}

/* ─────────────────────────────────────────
   AUTH — LOGOUT
───────────────────────────────────────── */
function logout() {
  store.currentUser = null;
  showPage('landing');
}

function updateNavUser(user) {
  const initials = (user.fname[0] + user.lname[0]).toUpperCase();
  document.getElementById('navAvatar').textContent    = initials;
  document.getElementById('navName').textContent      = 'Dr. ' + user.lname;
  document.getElementById('sidebarAvatar').textContent = initials;
  document.getElementById('sidebarName').textContent  = user.fname + ' ' + user.lname;
  document.getElementById('sidebarRole').textContent  = user.role;
}

/* ─────────────────────────────────────────
   APP INIT
───────────────────────────────────────── */
function initApp() {
  buildAthletePills();
  if (store.athletes.length > 0) selectAthlete(0);
  updateOverviewStats();
}

/* ─────────────────────────────────────────
   ADD ATHLETE MODAL
───────────────────────────────────────── */
function openAthleteModal() {
  document.getElementById('athleteModal').style.display = 'flex';
  // Clear fields
  ['ath-name','ath-id','ath-pos','ath-age','ath-jersey',
   'ath-prev-inj','ath-workload','ath-hip','ath-groin','ath-rest']
    .forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
}

function closeAthleteModal(e) {
  if (!e || e.target.classList.contains('modal-overlay') || e.currentTarget === e.target) {
    document.getElementById('athleteModal').style.display = 'none';
  }
  if (!e) document.getElementById('athleteModal').style.display = 'none';
}

function submitAthlete() {
  const name   = document.getElementById('ath-name').value.trim();
  const athId  = document.getElementById('ath-id').value.trim();
  const pos    = document.getElementById('ath-pos').value;
  const age    = parseInt(document.getElementById('ath-age').value) || 22;
  const jersey = parseInt(document.getElementById('ath-jersey').value) || 99;
  const prevInj = parseInt(document.getElementById('ath-prev-inj').value) || 0;
  const w      = parseInt(document.getElementById('ath-workload').value) || Math.floor(Math.random()*300+100);
  const hip    = parseFloat(document.getElementById('ath-hip').value) || 0.65;
  const groin  = parseFloat(document.getElementById('ath-groin').value) || 0.60;
  const rest   = parseInt(document.getElementById('ath-rest').value) || 2;

  if (!name || !athId || !pos) {
    showToast('Please fill in Name, Athlete ID, and Position.', 'error');
    return;
  }

  const newAthlete = {
    id:      store.athletes.length + 1,
    athId,
    name,
    pos,
    age,
    jersey,
    prevInj,
    w,
    a:       Math.floor(Math.random()*80+80),  // ACWR auto
    h:       Math.round(hip * 100),
    g:       Math.round(groin * 100),
    inj:     0,
    rest,
    addedOn: new Date().toLocaleDateString(),
  };

  store.athletes.push(newAthlete);
  document.getElementById('athleteModal').style.display = 'none';

  showToast(`${name} added to squad ✓`, 'success');

  // Refresh all views
  buildAthletePills();
  selectAthlete(store.athletes.length - 1);
  updateOverviewStats();
  if (document.getElementById('panel-squad').classList.contains('active')) drawSquadTable();
  if (document.getElementById('panel-overview').classList.contains('active')) setTimeout(drawSquadChart, 100);
}

/* ─────────────────────────────────────────
   ATHLETE PILLS
───────────────────────────────────────── */
function buildAthletePills() {
  const container = document.getElementById('athletePills');
  if (!container) return;
  container.innerHTML = '';

  store.athletes.forEach((a, i) => {
    const btn = document.createElement('button');
    btn.className = 'athlete-pill' + (i === 0 ? ' active' : '');
    btn.textContent = a.athId;
    btn.onclick = () => selectAthlete(i);
    container.appendChild(btn);
  });

  const tag = document.getElementById('athleteCountTag');
  if (tag) tag.textContent = store.athletes.length + ' ATHLETES';
}

function selectAthlete(i) {
  document.querySelectorAll('.athlete-pill')
    .forEach((b, j) => b.classList.toggle('active', j === i));

  const a = store.athletes[i];
  if (!a) return;

  document.getElementById('s1').value = a.w;
  document.getElementById('s2').value = a.a;
  document.getElementById('s3').value = a.h;
  document.getElementById('s4').value = a.g;
  document.getElementById('s5').value = a.inj;
  document.getElementById('s6').value = a.rest;

  document.getElementById('posLabel').textContent = a.pos;
  document.getElementById('prevInj').textContent  = a.inj + ' this month';

  upd();
}

/* ─────────────────────────────────────────
   SLIDER DISPLAY
───────────────────────────────────────── */
function upd() {
  document.getElementById('v1').textContent = document.getElementById('s1').value + ' AU';
  document.getElementById('v2').textContent = (document.getElementById('s2').value * 0.01).toFixed(2);
  document.getElementById('v3').textContent = (document.getElementById('s3').value * 0.01).toFixed(2);
  document.getElementById('v4').textContent = (document.getElementById('s4').value * 0.01).toFixed(2);
  document.getElementById('v5').textContent = document.getElementById('s5').value;
  document.getElementById('v6').textContent = document.getElementById('s6').value;
}

/* ─────────────────────────────────────────
   RISK CALCULATION
───────────────────────────────────────── */
function sigmoid(x) { return 1 / (1 + Math.exp(-x)); }

function calcRisk(w, a, h, g, inj, rest) {
  const wR = sigmoid((w - 300) / 120);
  const hR = Math.max(0, Math.min(1, 1 - h));
  const gR = Math.max(0, Math.min(1, 1 - g));
  const iR = inj > 0 ? 1.0 : 0.0;
  const rR = Math.max(0, Math.min(1, 1 - (rest / 7)));
  return { overall: (wR + hR + gR + iR + rR) * 0.2, wR, hR, gR, iR, rR };
}

function rCol(p)       { return p < 30 ? 'var(--green)' : p < 55 ? '#d97706' : p < 75 ? '#ea580c' : 'var(--red)'; }
function rLabel(p)     { return p < 30 ? 'LOW RISK' : p < 55 ? 'MODERATE' : p < 75 ? 'HIGH RISK' : 'CRITICAL'; }
function rPillClass(p) { return p < 30 ? 'pill-green' : p < 75 ? 'pill-amber' : 'pill-red'; }

/* ─────────────────────────────────────────
   RUN PREDICTION
───────────────────────────────────────── */
function runPredict() {
  const w    = +document.getElementById('s1').value;
  const aVal = +document.getElementById('s2').value * 0.01;
  const h    = +document.getElementById('s3').value * 0.01;
  const g    = +document.getElementById('s4').value * 0.01;
  const inj  = +document.getElementById('s5').value;
  const rest = +document.getElementById('s6').value;

  const { overall, wR, hR, gR, iR, rR } = calcRisk(w, aVal, h, g, inj, rest);
  const pct = Math.round(overall * 100);
  const col = rCol(pct);

  const arc = document.getElementById('riskArc');
  arc.style.strokeDashoffset = 314 - (314 * pct / 100);
  arc.style.stroke = col;

  const numEl = document.getElementById('riskNum');
  numEl.textContent = pct + '%';
  numEl.style.color = col;

  document.getElementById('riskTag').textContent = rLabel(pct);

  const badge = document.getElementById('riskBadge');
  badge.textContent = rLabel(pct);
  badge.style.cssText = `background:${col}18;color:${col};border:1px solid ${col}44;`;

  [[wR,'fb1','fp1'],[hR,'fb2','fp2'],[gR,'fb3','fp3'],[iR,'fb4','fp4'],[rR,'fb5','fp5']]
    .forEach(([v, fbId, fpId]) => {
      const p = Math.round(v * 100);
      document.getElementById(fbId).style.cssText = `width:${p}%;background:${rCol(p)}`;
      document.getElementById(fpId).textContent = p + '%';
    });

  const recs = {
    low:      { title:'All Clear — Full Training',         body:'Athlete metrics are within healthy ranges. Continue current load and monitor weekly.' },
    moderate: { title:'Caution — Reduce Load',             body:'Reduce 7-day workload by 15%. Add one rest day. Schedule hip mobility assessment in 3 days.' },
    high:     { title:'High Alert — Modified Training',    body:'Reduce intensity to 50%. Mandatory physio within 24h. No high-impact activity until cleared.' },
    critical: { title:'Critical — Suspend Training',       body:'Stop all training immediately. Full medical evaluation required before any return to play.' },
  };
  const key = pct < 30 ? 'low' : pct < 55 ? 'moderate' : pct < 75 ? 'high' : 'critical';

  document.getElementById('recCard').style.cssText = `border-color:${col};background:${col}12;border-left:3px solid ${col};border-radius:10px;padding:16px;margin-top:16px;`;
  document.getElementById('recTitle').textContent = recs[key].title;
  document.getElementById('recTitle').style.color = col;
  document.getElementById('recBody').textContent  = recs[key].body;

  const history = Array.from({length:13}, () => Math.floor(Math.random()*70+10));
  history.push(pct);
  const maxH = Math.max(...history);
  const wrap = document.getElementById('sparkWrap');
  wrap.innerHTML = '';
  history.forEach((v, i) => {
    const bar = document.createElement('div');
    bar.style.cssText = `flex:1;border-radius:3px 3px 0 0;height:${(v/maxH*100)}%;background:${i===13?rCol(v):'var(--line2)'};transition:height 0.4s ease;`;
    if (i === 13) bar.style.boxShadow = `0 0 6px ${rCol(v)}66`;
    wrap.appendChild(bar);
  });

  const avg = Math.round(history.reduce((a,b) => a+b, 0) / history.length);
  document.getElementById('avgRisk').textContent = avg + '%';
  const rising = history[13] > history[12];
  const trendEl = document.getElementById('trendRisk');
  trendEl.textContent = rising ? '↑ Rising' : '↓ Falling';
  trendEl.style.color = rising ? 'var(--red)' : 'var(--green)';

  const results = document.getElementById('predResults');
  results.style.display = 'block';
  results.scrollIntoView({behavior:'smooth', block:'nearest'});
}

/* ─────────────────────────────────────────
   OVERVIEW STATS
───────────────────────────────────────── */
function updateOverviewStats() {
  const risks = store.athletes.map(a => {
    const { overall } = calcRisk(a.w, a.a*0.01, a.h*0.01, a.g*0.01, a.inj, a.rest);
    return Math.round(overall * 100);
  });

  const total  = risks.length;
  const safe   = risks.filter(r => r < 30).length;
  const mod    = risks.filter(r => r >= 30 && r < 75).length;
  const crit   = risks.filter(r => r >= 75).length;
  const low    = risks.filter(r => r < 30).length;
  const modOnly = risks.filter(r => r >= 30 && r < 55).length;
  const high   = risks.filter(r => r >= 55 && r < 75).length;

  const set = (id, val) => { const el = document.getElementById(id); if(el) el.textContent = val; };
  set('statTotal', total);
  set('statSafe',  safe);
  set('statMod',   mod);
  set('statCrit',  crit);

  const pct = (n) => total > 0 ? Math.round(n/total*100) + '%' : '0%';
  set('rbLow',  low + ' athletes');  if(document.getElementById('rbLowBar'))  document.getElementById('rbLowBar').style.width  = pct(low);
  set('rbMod',  modOnly + ' athletes'); if(document.getElementById('rbModBar'))  document.getElementById('rbModBar').style.width  = pct(modOnly);
  set('rbHigh', high + ' athletes'); if(document.getElementById('rbHighBar')) document.getElementById('rbHighBar').style.width = pct(high);
  set('rbCrit', crit + ' athletes'); if(document.getElementById('rbCritBar')) document.getElementById('rbCritBar').style.width = pct(crit);

  // Flags table — top 3 highest risk
  const flagsBody = document.getElementById('flagsTable');
  if (flagsBody) {
    const sorted = store.athletes
      .map(a => ({ ...a, pct: Math.round(calcRisk(a.w,a.a*0.01,a.h*0.01,a.g*0.01,a.inj,a.rest).overall*100) }))
      .sort((a,b) => b.pct - a.pct).slice(0, 4);

    flagsBody.innerHTML = '';
    const today = new Date().toISOString().split('T')[0];
    sorted.forEach(r => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${r.athId}</strong></td>
        <td class="mono sm">${today}</td>
        <td class="mono fw" style="color:${rCol(r.pct)}">${r.pct}%</td>
        <td>${r.pct >= 55 ? 'High ACWR + Workload Spike' : r.pct >= 30 ? 'Insufficient Rest Days' : '—'}</td>
        <td><span class="pill ${rPillClass(r.pct)}">${rLabel(r.pct)}</span></td>
        <td>${r.pct >= 30 ? '<button class="btn-primary sm-btn" onclick="showTab(\'predictor\')">Assess</button>' : '—'}</td>
      `;
      flagsBody.appendChild(tr);
    });
  }
}

/* ─────────────────────────────────────────
   OVERVIEW CHART
───────────────────────────────────────── */
function drawSquadChart() {
  const wrap = document.getElementById('squadChart');
  if (!wrap) return;
  wrap.innerHTML = '';

  const values = store.athletes.map(a => {
    const { overall } = calcRisk(a.w, a.a*0.01, a.h*0.01, a.g*0.01, a.inj, a.rest);
    return Math.round(overall * 100);
  });

  const max = Math.max(...values, 100);
  values.forEach((v, i) => {
    const col = document.createElement('div');
    col.className = 'bc-col';
    const val = document.createElement('div');
    val.className = 'bc-val';
    val.style.color = rCol(v);
    val.textContent = v + '%';
    const bar = document.createElement('div');
    bar.className = 'bc-bar';
    bar.style.height     = (v/max*100) + '%';
    bar.style.background = rCol(v);
    const lbl = document.createElement('div');
    lbl.className = 'bc-lbl';
    lbl.textContent = store.athletes[i] ? store.athletes[i].athId.replace('ATH ','A') : 'A'+(i+1);
    col.appendChild(val); col.appendChild(bar); col.appendChild(lbl);
    wrap.appendChild(col);
  });
}

/* ─────────────────────────────────────────
   MODEL STATS CHARTS
───────────────────────────────────────── */
function drawCharts() { drawLossChart(); drawR2Chart(); }

function drawLossChart() {
  const svg = document.getElementById('lossChart');
  if (!svg) return;
  const W = svg.parentElement.clientWidth || 400, H = 180, pad = 36;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = '';
  const epochs = 50;
  const train = Array.from({length:epochs},(_,i) => 0.9*Math.exp(-i/12)+0.05+Math.random()*0.03);
  const val   = Array.from({length:epochs},(_,i) => 1.0*Math.exp(-i/14)+0.08+Math.random()*0.05);
  const allV  = [...train,...val];
  const mn = Math.min(...allV), mx = Math.max(...allV);
  const ptX = i => pad + (i/(epochs-1))*(W-pad*2);
  const ptY = v => H-pad-(v-mn)/(mx-mn)*(H-pad*2);

  for (let i=0; i<=4; i++) {
    const y = pad+(i/4)*(H-pad*2);
    const line = document.createElementNS('http://www.w3.org/2000/svg','line');
    line.setAttribute('x1',pad); line.setAttribute('x2',W-pad);
    line.setAttribute('y1',y);   line.setAttribute('y2',y);
    line.setAttribute('stroke','#e4e9f0'); line.setAttribute('stroke-width','1');
    svg.appendChild(line);
  }

  const addLine = (data, color, dashed) => {
    const pl = document.createElementNS('http://www.w3.org/2000/svg','polyline');
    pl.setAttribute('points', data.map((v,i)=>`${ptX(i)},${ptY(v)}`).join(' '));
    pl.setAttribute('fill','none'); pl.setAttribute('stroke',color);
    pl.setAttribute('stroke-width','2'); pl.setAttribute('stroke-linejoin','round');
    if (dashed) pl.setAttribute('stroke-dasharray','5,3');
    svg.appendChild(pl);
  };
  addLine(train,'#1a6cf5',false);
  addLine(val,'#0d9668',true);

  const lg = document.createElementNS('http://www.w3.org/2000/svg','text');
  lg.setAttribute('x',pad+4); lg.setAttribute('y',pad-10);
  lg.setAttribute('font-size','10'); lg.setAttribute('fill','#8896aa');
  lg.setAttribute('font-family','DM Mono,monospace');
  lg.textContent = '— Train Loss   - - Val Loss';
  svg.appendChild(lg);
}

function drawR2Chart() {
  const wrap = document.getElementById('r2Chart');
  if (!wrap) return;
  wrap.innerHTML = '';
  const n = Math.min(store.athletes.length, 10);
  Array.from({length:n}, () => parseFloat((Math.random()*0.5+0.4).toFixed(2)))
    .forEach((v, i) => {
      const col = document.createElement('div');
      col.className = 'bc-col';
      const val = document.createElement('div');
      val.className = 'bc-val'; val.style.color = 'var(--blue)'; val.textContent = v.toFixed(2);
      const bar = document.createElement('div');
      bar.className = 'bc-bar';
      bar.style.height = (v*100)+'%';
      bar.style.background = v>=0.7?'var(--blue)':v>=0.5?'#60a5fa':'#bfdbfe';
      const lbl = document.createElement('div');
      lbl.className = 'bc-lbl';
      lbl.textContent = store.athletes[i] ? store.athletes[i].athId.replace('ATH ','A') : 'A'+(i+1);
      col.appendChild(val); col.appendChild(bar); col.appendChild(lbl);
      wrap.appendChild(col);
    });
}

/* ─────────────────────────────────────────
   SQUAD TABLE
───────────────────────────────────────── */
function drawSquadTable() {
  const tbody = document.getElementById('squadTableBody');
  const countTag = document.getElementById('squadCountTag');
  if (!tbody) return;

  const rows = store.athletes
    .map(a => ({ ...a, pct: Math.round(calcRisk(a.w,a.a*0.01,a.h*0.01,a.g*0.01,a.inj,a.rest).overall*100) }))
    .sort((a,b) => b.pct - a.pct);

  if (countTag) countTag.textContent = rows.length + ' ATHLETES';
  tbody.innerHTML = '';

  rows.forEach((r, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="color:var(--muted);font-family:'DM Mono',monospace">${i+1}</td>
      <td><strong>${r.athId}</strong></td>
      <td>${r.name}</td>
      <td>${r.pos}</td>
      <td class="mono">${r.w} AU</td>
      <td class="mono">${(r.a*0.01).toFixed(2)}</td>
      <td class="mono">${(r.h*0.01).toFixed(2)}</td>
      <td class="mono">${(r.g*0.01).toFixed(2)}</td>
      <td class="mono fw" style="color:${rCol(r.pct)}">${r.pct}%</td>
      <td><span class="pill ${rPillClass(r.pct)}">${rLabel(r.pct)}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

/* ─────────────────────────────────────────
   ACCOUNT TAB
───────────────────────────────────────── */
function loadAccountTab() {
  const u = store.currentUser;
  if (!u) return;

  const fullName = u.fname + ' ' + u.lname;
  const initials = (u.fname[0] + u.lname[0]).toUpperCase();

  document.getElementById('accountAvatar').textContent    = initials;
  document.getElementById('accountName').textContent      = fullName;
  document.getElementById('accountRoleDisplay').textContent = u.role;
  document.getElementById('accountOrg').textContent       = u.org || '—';

  document.getElementById('acc-name').value  = fullName;
  document.getElementById('acc-email').value = u.email;
  document.getElementById('acc-role').value  = u.role;
  document.getElementById('acc-org').value   = u.org || '';

  document.getElementById('accStatAthletes').textContent = store.athletes.length;
  document.getElementById('accStatCreated').textContent  = u.createdOn || 'Today';
}

function saveAccount() {
  const u = store.currentUser;
  if (!u) return;

  const fullName = document.getElementById('acc-name').value.trim().split(' ');
  u.fname  = fullName[0] || u.fname;
  u.lname  = fullName.slice(1).join(' ') || u.lname;
  u.email  = document.getElementById('acc-email').value.trim() || u.email;
  u.role   = document.getElementById('acc-role').value.trim() || u.role;
  u.org    = document.getElementById('acc-org').value.trim();

  updateNavUser(u);
  loadAccountTab();
  showToast('Profile updated successfully ✓', 'success');
}

function changePassword() {
  const cur  = document.getElementById('acc-cur-pass').value;
  const newP = document.getElementById('acc-new-pass').value;
  const con  = document.getElementById('acc-new-pass2').value;
  const u    = store.currentUser;

  if (!cur || !newP || !con) { showToast('Please fill in all password fields.', 'error'); return; }
  if (cur !== u.password)    { showToast('Current password is incorrect.', 'error'); return; }
  if (newP.length < 8)       { showToast('New password must be 8+ characters.', 'error'); return; }
  if (newP !== con)          { showToast('New passwords do not match.', 'error'); return; }

  u.password = newP;
  document.getElementById('acc-cur-pass').value  = '';
  document.getElementById('acc-new-pass').value  = '';
  document.getElementById('acc-new-pass2').value = '';
  showToast('Password updated successfully ✓', 'success');
}


/* ─────────────────────────────────────────
   REAL LSTM API  (Flask backend on :5000)
───────────────────────────────────────── */
const API = 'http://localhost:5001';
let backendOnline = false;

async function checkBackend() {
  try {
    const r = await fetch(API + '/health');
    if (r.ok) {
      backendOnline = true;
      console.log('✅ LSTM backend connected');
      await loadAthletesFromAPI();
      updateOverviewStats();
      showToast('Real LSTM models loaded ✓', 'success');
    }
  } catch (_) {
    backendOnline = false;
    console.warn('⚠️ Backend offline — using formula fallback');
  }
}

async function loadAthletesFromAPI() {
  try {
    const r = await fetch(API + '/athletes');
    const apiAthletes = await r.json();
    if (!apiAthletes.length) return;
    store.athletes = apiAthletes.map((a, i) => ({
      id:           a.id,
      athId:        `ATH ${String(a.id).padStart(2,'0')}`,
      name:         NAMES[i] || `Athlete ${a.id}`,
      pos:          POSITIONS[i % POSITIONS.length],
      age:          22, jersey: a.id, prevInj: 0,
      w: Math.round(a.workload_7d),
      a: Math.round(a.acwr * 100),
      h: Math.round(a.hip_trend * 100),
      g: Math.round(a.groin_trend * 100),
      inj:  a.injuries_30d,
      rest: Math.round(a.rest_days_7d),
      addedOn: 'CSV data', hasModel: a.has_model,
      workload_7d: a.workload_7d, acwr: a.acwr,
      hip_trend: a.hip_trend, groin_trend: a.groin_trend,
      injuries_30d: a.injuries_30d, rest_days_7d: a.rest_days_7d,
    }));
    buildAthletePills();
    if (store.athletes.length) selectAthlete(0);
  } catch(e) { console.error('loadAthletesFromAPI:', e); }
}

async function loadModelMetrics() {
  if (!backendOnline) return;
  try {
    const r = await fetch(API + '/metrics');
    const d = await r.json();
    const set = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = v; };
    set('metricMSE', d.overall.mse.toFixed(3));
    set('metricMAE', d.overall.mae.toFixed(3));
    set('metricR2',  d.overall.r2.toFixed(3));
    if (d.per_athlete) drawR2ChartFromAPI(d.per_athlete);
  } catch(e) {}
}

function drawR2ChartFromAPI(perAthlete) {
  const wrap = document.getElementById('r2Chart');
  if (!wrap) return;
  wrap.innerHTML = '';
  perAthlete.slice(0,12).forEach((a) => {
    const v = Math.max(0, Math.min(1, a.r2));
    const col = document.createElement('div'); col.className = 'bc-col';
    const val = document.createElement('div'); val.className = 'bc-val'; val.style.color = 'var(--blue)'; val.textContent = v.toFixed(2);
    const bar = document.createElement('div'); bar.className = 'bc-bar';
    bar.style.height = (v*100)+'%';
    bar.style.background = v>=0.7?'var(--blue)':v>=0.5?'#60a5fa':'#bfdbfe';
    const lbl = document.createElement('div'); lbl.className = 'bc-lbl'; lbl.textContent = 'A'+a.athlete_id;
    col.appendChild(val); col.appendChild(bar); col.appendChild(lbl);
    wrap.appendChild(col);
  });
}

// ── LSTM-powered prediction ──────────────────────────────────────────────────
// Replaces the formula runPredict when backend is online.
// Defined as a NEW named function to avoid JS hoisting conflicts.
async function runPredictLSTM() {
  const w    = +document.getElementById('s1').value;
  const aVal = +document.getElementById('s2').value * 0.01;
  const h    = +document.getElementById('s3').value * 0.01;
  const g    = +document.getElementById('s4').value * 0.01;
  const inj  = +document.getElementById('s5').value;
  const rest = +document.getElementById('s6').value;

  const activePill = document.querySelector('.athlete-pill.active');
  const pillIdx    = activePill ? [...document.querySelectorAll('.athlete-pill')].indexOf(activePill) : 0;
  const athlete    = store.athletes[pillIdx];

  const runBtn = document.querySelector('.run-btn');
  if (runBtn) { runBtn.disabled = true; runBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="5 3 19 12 5 21 5 3"/></svg>Running LSTM…'; }

  try {
    const resp = await fetch(API + '/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        athlete_id:   athlete ? athlete.id : null,
        workload_7d:  w, acwr: aVal, hip_trend: h,
        groin_trend:  g, injuries_30d: inj, rest_days_7d: rest,
      }),
    });

    const result = await resp.json();
    const pct    = Math.round(result.risk);
    const col    = rCol(pct);
    const source = result.source === 'lstm' ? '🧠 LSTM' : '📐 Formula';

    const arc = document.getElementById('riskArc');
    arc.style.strokeDashoffset = 314 - (314 * pct / 100);
    arc.style.stroke = col;

    const numEl = document.getElementById('riskNum');
    numEl.textContent = pct + '%'; numEl.style.color = col;
    document.getElementById('riskTag').textContent = source + ' · ' + rLabel(pct);

    const badge = document.getElementById('riskBadge');
    badge.textContent = rLabel(pct);
    badge.style.cssText = `background:${col}18;color:${col};border:1px solid ${col}44;`;

    const f = result.factors;
    [['workload',f.workload,'fb1','fp1'],['hip',f.hip,'fb2','fp2'],
     ['groin',f.groin,'fb3','fp3'],['injury',f.injury,'fb4','fp4'],
     ['rest',f.rest,'fb5','fp5']].forEach(([,v,fb,fp]) => {
      document.getElementById(fb).style.cssText = `width:${v}%;background:${rCol(v)}`;
      document.getElementById(fp).textContent = v + '%';
    });

    const recs = {
      low:      {title:'All Clear — Full Training',        body:'Metrics are healthy. Continue current load and monitor weekly.'},
      moderate: {title:'Caution — Reduce Load',            body:'Reduce 7-day workload by 15%. Add one rest day. Schedule hip assessment.'},
      high:     {title:'High Alert — Modified Training',   body:'Reduce intensity to 50%. Mandatory physio within 24h.'},
      critical: {title:'Critical — Suspend Training',      body:'Stop all training. Full medical evaluation required before return.'},
    };
    const key = pct < 30 ? 'low' : pct < 55 ? 'moderate' : pct < 75 ? 'high' : 'critical';
    const rc  = document.getElementById('recCard');
    rc.style.cssText = `border-color:${col};background:${col}12;border-left:3px solid ${col};border-radius:10px;padding:16px;margin-top:16px;`;
    document.getElementById('recTitle').textContent = recs[key].title;
    document.getElementById('recTitle').style.color = col;
    document.getElementById('recBody').textContent  = recs[key].body;

    // Sparkline
    const history = Array.from({length:13},()=>Math.max(0,Math.min(100,pct+Math.floor(Math.random()*30-15))));
    history.push(pct);
    const maxH = Math.max(...history);
    const sw = document.getElementById('sparkWrap'); sw.innerHTML = '';
    history.forEach((v, i) => {
      const b = document.createElement('div');
      b.style.cssText = `flex:1;border-radius:3px 3px 0 0;height:${(v/maxH*100)}%;background:${i===13?rCol(v):'var(--line2)'}`;
      sw.appendChild(b);
    });
    document.getElementById('avgRisk').textContent  = Math.round(history.reduce((a,b)=>a+b,0)/history.length) + '%';
    const rising = history[13] > history[12];
    const te = document.getElementById('trendRisk');
    te.textContent = rising ? '↑ Rising' : '↓ Falling';
    te.style.color = rising ? 'var(--red)' : 'var(--green)';

    document.getElementById('predResults').style.display = 'block';
    document.getElementById('predResults').scrollIntoView({behavior:'smooth',block:'nearest'});

  } catch(e) {
    console.error('LSTM predict error:', e);
    showToast('API error — using formula', 'error');
    runPredict(); // formula fallback
  } finally {
    if (runBtn) {
      runBtn.disabled = false;
      runBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="5 3 19 12 5 21 5 3"/></svg>Run Risk Analysis';
    }
  }
}

// Wire up the button to use LSTM when online, formula when offline
function handleRunBtn() {
  if (backendOnline) runPredictLSTM();
  else runPredict();
}

// Patch the Run button to use handleRunBtn
document.addEventListener('DOMContentLoaded', () => {
  const btn = document.querySelector('.run-btn');
  if (btn) btn.setAttribute('onclick', 'handleRunBtn()');
});

// Check backend when app loads
const _baseInitApp = initApp;
initApp = function() {
  _baseInitApp();
  // Patch run button onclick
  setTimeout(() => {
    const btn = document.querySelector('.run-btn');
    if (btn) btn.setAttribute('onclick', 'handleRunBtn()');
  }, 100);
  checkBackend();
};

// Load real metrics when stats tab opens
const _baseDrawCharts = drawCharts;
drawCharts = function() {
  _baseDrawCharts();
  loadModelMetrics();
};
