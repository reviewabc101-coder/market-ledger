{
const S = window.SITE || {};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const longDate = s => parse(s).toLocaleDateString('en-IN', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'});
const TYPES = {daily: 'Daily report', weekly: 'Weekly wrap', sunday: 'The week that was'};
const typeOf = r => TYPES[r.type] ? r.type : 'daily';
const today = ymd(new Date());

/* ---------- words from config.js ---------- */
document.querySelectorAll('[data-s]').forEach(el => { if (S[el.dataset.s]) el.textContent = S[el.dataset.s]; });
if (S.name) document.title = S.name;
$('#intro').innerHTML = (S.intro || []).map(p => `<p>${esc(p)}</p>`).join('');
const H = S.hero || {};
if (H.eyebrow) { $('#heroEyebrow').textContent = H.eyebrow; $('#brandSub').textContent = H.eyebrow; }
if (H.title) $('#heroTitle').textContent = H.title;
if (H.subtitle) $('#heroSub').textContent = H.subtitle;
if (S.approachTitle) $('#apprTitle').textContent = S.approachTitle;
const X = (S.stats || [])[0];
if (X) { $('#stExtra').innerHTML = `<b>${esc(X.value)}</b><span>${esc(X.label)}</span>`; } else $('#stExtra').remove();
const A = S.author || {};
$('#aName').textContent = A.name || '';
$('#aRole').textContent = A.role || '';
$('#aBio').innerHTML = (A.bio || []).map(p => `<p class="b">${esc(p)}</p>`).join('');
$('#aPhoto').innerHTML = A.photo ? `<img src="${esc(A.photo)}" alt="${esc(A.name)}">`
  : esc((A.name || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase());
$('#aLinks').innerHTML = (A.links || []).filter(l => l.url).map(l => `<a class="btn ghost" href="${esc(l.url)}" rel="noopener">${esc(l.label)}</a>`).join('');
$('#src').innerHTML = (S.sources || []).map(s => `<li><strong>${s.url ? `<a href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a>` : esc(s.name)}</strong><span>${esc(s.what)}</span></li>`).join('');
const mail = S.feedbackEmail || '';
$('#mailText').textContent = mail;
$('#mailBtn').href = `mailto:${mail}?subject=${encodeURIComponent('Feedback on ' + (S.name || 'the site'))}`;
$('#disc').textContent = S.disclaimer || '';
$('#yr').textContent = new Date().getFullYear();

/* ---------- reports ---------- */
let reports = [], byDate = new Map(), cur = null, filter = 'all', shown = 40;
let view = new Date(); view.setDate(1);

if (window.marked) {
  marked.use({renderer: {html: t => esc(typeof t === 'object' ? t.text : t)}});
}
const render = md => window.marked ? marked.parse(md) : `<pre style="white-space:pre-wrap">${esc(md)}</pre>`;

function setHead(type, title, date) {
  const b = $('#rType');
  b.className = 'badge t-' + type;
  b.textContent = TYPES[type] || type;
  $('#rTitle').textContent = title;
  $('#rDate').textContent = date ? longDate(date) : '';
}

async function open(date, scroll, keep) {
  const r = byDate.get(date);
  cur = date;
  if (/^#r-/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  const d = parse(date);
  view = new Date(d.getFullYear(), d.getMonth(), 1);
  drawCal();
  navState();
  if (!r) {
    const dow = d.getDay();
    const expect = dow === 6 ? 'weekly' : dow === 0 ? 'sunday' : 'daily';
    setHead(expect, 'No report for this date', date);
    $('#rBody').innerHTML = `<p class="empty">${date > today ? 'This date is still ahead of us.' : 'Nothing was published on this day. It may have been a market holiday.'}<br>Pick a highlighted date on the calendar, or browse the archive.</p>`;
  } else {
    setHead(typeOf(r), S.name || r.title || TYPES[typeOf(r)], date);
    $('#rBody').innerHTML = '<p class="empty">Loading…</p>';
    const file = r.file || date + '.pdf';
    const url = 'reports/' + encodeURIComponent(file);
    if (/\.pdf$/i.test(file)) { showPdf(url, file, date); if (scroll) $('#reports').scrollIntoView(); return; }
    try {
      const res = await fetch(url, {cache: 'no-cache'});
      if (!res.ok) throw new Error(res.status);
      const text = await res.text();
      if (cur !== date) return;
      $('#rBody').innerHTML = render(text);
    } catch (e) {
      $('#rBody').innerHTML = `<p class="empty">The report file for ${esc(date)} could not be loaded.</p>`;
    }
  }
  if (scroll) $('#reports').scrollIntoView();
}

/* PDF reports: every page drawn to fit the reader, plus open and download links */
if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/pdf.worker.min.js';
let pdfJob = 0;
async function showPdf(url, file, date) {
  const job = ++pdfJob;
  const body = $('#rBody');
  body.innerHTML = `<div class="pdfbar">
      <a class="btn" href="${esc(url)}" download="${esc(file)}">Download PDF</a>
      <a class="btn ghost" href="${esc(url)}" target="_blank" rel="noopener">Open full screen</a>
      <span class="pinfo" id="pinfo">Loading the report…</span></div>
    <div class="pages" id="pages"></div>`;
  if (!window.pdfjsLib) { $('#pinfo').textContent = 'Use the buttons above to read this report.'; return; }
  try {
    const doc = await pdfjsLib.getDocument({url}).promise;
    if (job !== pdfJob) return;
    $('#pinfo').textContent = `${doc.numPages} page${doc.numPages > 1 ? 's' : ''}`;
    const box = $('#pages');
    const width = box.clientWidth || 700;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      if (job !== pdfJob) return;
      const base = page.getViewport({scale: 1});
      const vp = page.getViewport({scale: (width / base.width) * ratio});
      const c = document.createElement('canvas');
      c.width = vp.width; c.height = vp.height;
      c.setAttribute('aria-label', `Page ${n} of the report for ${longDate(date)}`);
      box.appendChild(c);
      await page.render({canvasContext: c.getContext('2d'), viewport: vp}).promise;
    }
  } catch (e) {
    if (job === pdfJob) $('#pinfo').textContent = 'This PDF could not be shown here. Use Download PDF to read it.';
  }
}

function navState() {
  const i = reports.findIndex(r => r.date === cur);
  const older = i >= 0 ? reports[i + 1] : reports.find(r => r.date < cur);
  const newer = i >= 0 ? reports[i - 1] : [...reports].reverse().find(r => r.date > cur);
  $('#prev').disabled = !older; $('#prev').onclick = () => older && open(older.date, false, true);
  $('#next').disabled = !newer; $('#next').onclick = () => newer && open(newer.date, false, true);
}

function drawCal() {
  $('#mLabel').textContent = view.toLocaleDateString('en-IN', {month: 'long', year: 'numeric'});
  const first = (view.getDay() + 6) % 7; // Monday first
  const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  let h = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => `<span class="dow">${d}</span>`).join('');
  for (let i = 0; i < first; i++) h += '<button class="out" tabindex="-1" aria-hidden="true"></button>';
  for (let d = 1; d <= days; d++) {
    const key = `${view.getFullYear()}-${pad(view.getMonth() + 1)}-${pad(d)}`;
    const r = byDate.get(key);
    const cls = [r ? 'has t-' + typeOf(r) : '', key === today ? 'today' : '', key === cur ? 'sel' : ''].join(' ');
    const lab = longDate(key) + (r ? ', ' + TYPES[typeOf(r)] : ', no report');
    h += `<button type="button" class="${cls}" data-d="${key}" aria-label="${esc(lab)}">${d}</button>`;
  }
  $('#cal').innerHTML = h;
}

function drawArch() {
  const q = $('#q').value.trim().toLowerCase();
  const list = reports.filter(r => (filter === 'all' || typeOf(r) === filter) &&
    (!q || `${r.title} ${r.summary} ${r.date}`.toLowerCase().includes(q)));
  $('#archCount').textContent = `${list.length} report${list.length === 1 ? '' : 's'}`;
  let h = '', mon = '';
  list.slice(0, shown).forEach(r => {
    const m = parse(r.date).toLocaleDateString('en-IN', {month: 'long', year: 'numeric'});
    if (m !== mon) { mon = m; h += `<li class="mon">${esc(m)}</li>`; }
    h += `<li><button type="button" class="t-${typeOf(r)}" data-d="${esc(r.date)}"><i class="dot"></i>
      <span class="d">${TYPES[typeOf(r)]}</span>
      <span class="ti">${esc(parse(r.date).toLocaleDateString('en-IN', {weekday: 'long', day: 'numeric', month: 'long'}))}</span></button></li>`;
  });
  if (list.length > shown) h += `<li><button type="button" id="more" class="ti">Show more</button></li>`;
  if (!list.length) h = '<li class="empty">No reports match.</li>';
  $('#arch').innerHTML = h;
}

$('#cal').addEventListener('click', e => { const b = e.target.closest('button[data-d]'); if (b) open(b.dataset.d, false, true); });
$('#arch').addEventListener('click', e => {
  if (e.target.closest('#more')) { shown += 40; drawArch(); return; }
  const b = e.target.closest('button[data-d]'); if (b) open(b.dataset.d, innerWidth < 980, true);
});
$('#mPrev').onclick = () => { view.setMonth(view.getMonth() - 1); drawCal(); };
$('#mNext').onclick = () => { view.setMonth(view.getMonth() + 1); drawCal(); };
$('#chips').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  filter = b.dataset.f; shown = 40;
  $('#chips').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  drawArch();
});
$('#q').addEventListener('input', () => { shown = 40; drawArch(); });

/* week line: each stop opens the latest report of its kind */
const dow = new Date().getDay();
$('#metro').querySelectorAll('.stop').forEach(s => {
  if ((s.dataset.dow && +s.dataset.dow === dow) || (s.dataset.type === 'weekly' && dow === 6) || (s.dataset.type === 'sunday' && dow === 0)) s.classList.add('today');
  s.addEventListener('click', () => {
    const r = s.dataset.type ? reports.find(x => typeOf(x) === s.dataset.type)
      : reports.find(x => typeOf(x) === 'daily' && parse(x.date).getDay() === +s.dataset.dow);
    if (r) open(r.date, true, true); else $('#reports').scrollIntoView();
  });
});
document.querySelectorAll('[data-latest]').forEach(a => a.addEventListener('click', e => { if (reports[0]) { e.preventDefault(); open(reports[0].date, true); } }));

addEventListener('hashchange', () => {
  const m = location.hash.match(/^#r-(\d{4}-\d{2}-\d{2})$/);
  if (m && m[1] !== cur) open(m[1], true, true);
});

fetch('reports/reports.json', {cache: 'no-cache'})
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(list => {
    reports = (Array.isArray(list) ? list : []).filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r.date))
      .sort((a, b) => b.date.localeCompare(a.date));
    byDate = new Map(reports.map(r => [r.date, r]));
    drawArch();
    if (reports[0]) {
      const L = reports[0], d = parse(L.date);
      $('#stNotes').textContent = reports.length.toLocaleString('en-IN');
      $('#stLatest').textContent = d.toLocaleDateString('en-IN', {day: 'numeric', month: 'short'});
      $('#lcDate').textContent = d.toLocaleDateString('en-IN', {weekday: 'long', day: 'numeric', month: 'long'});
      const b = $('#lcType'); b.className = 'badge t-' + typeOf(L); b.textContent = TYPES[typeOf(L)];
      $('#latestCard').hidden = false;
    }
    drawCards();
    const m = location.hash.match(/^#r-(\d{4}-\d{2}-\d{2})$/);
    if (m) open(m[1], true, true);
    else if (reports[0]) open(reports[0].date);
    else { setHead('daily', 'No reports yet', ''); $('#rBody').innerHTML = '<p class="empty">The first report will appear here.</p>'; drawCal(); }
  })
  .catch(() => {
    setHead('daily', 'Reports could not be loaded', '');
    $('#rBody').innerHTML = '<p class="empty">The report list could not be read. If you opened this file directly from your computer, view it through a web host or a local server instead.</p>';
    drawCal(); drawArch();
  });


/* ---------- latest notes cards (first page of each PDF as the picture) ---------- */
async function drawCards() {
  const box = $('#cards'); if (!box) return;
  const list = reports.slice(0, 4);
  box.innerHTML = list.map(r => `<button type="button" class="card t-${typeOf(r)}" data-d="${esc(r.date)}">
      <span class="thumb"><span class="ph">${esc(S.name || '')}</span></span>
      <span class="body"><span class="badge">${TYPES[typeOf(r)]}</span>
      <time>${esc(parse(r.date).toLocaleDateString('en-IN', {weekday: 'long', day: 'numeric', month: 'long'}))}</time>
      <span class="more">Read note →</span></span></button>`).join('');
  box.addEventListener('click', e => { const c = e.target.closest('.card'); if (c) open(c.dataset.d, true); });
  if (!window.pdfjsLib) return;
  for (const r of list) {
    const file = r.file || r.date + '.pdf';
    if (!/\.pdf$/i.test(file)) continue;
    try {
      const doc = await pdfjsLib.getDocument({url: 'reports/' + encodeURIComponent(file)}).promise;
      const page = await doc.getPage(1);
      const th = box.querySelector(`.card[data-d="${r.date}"] .thumb`);
      if (!th) continue;
      const base = page.getViewport({scale: 1});
      const w = (th.clientWidth || 300) * Math.min(window.devicePixelRatio || 1, 2);
      const vp = page.getViewport({scale: w / base.width});
      const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
      await page.render({canvasContext: c.getContext('2d'), viewport: vp}).promise;
      th.querySelector('.ph')?.remove(); th.appendChild(c);
      doc.destroy();
    } catch (e) { /* keep the plain placeholder */ }
  }
}

/* ---------- reviews ---------- */
const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
fetch('reviews.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : []).catch(() => []).then(list => {
  list = (Array.isArray(list) ? list : []).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  $('#revs').innerHTML = list.length ? list.map(r => `<div class="rev">
      <div class="stars" aria-label="${Math.max(1, Math.min(5, +r.rating || 5))} out of 5">${stars(Math.max(1, Math.min(5, +r.rating || 5)))}</div>
      <p>${esc(r.text)}</p>
      <div class="who">${esc(r.name)}${r.city ? ', ' + esc(r.city) : ''}${r.date ? ' · ' + esc(parse(r.date).toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'})) : ''}</div>
    </div>`).join('')
    : '<div class="rev"><p><strong>No reviews published yet.</strong></p><p class="who">Be the first to tell us what you think of the reports.</p></div>';
});

let rating = 0;
const rate = $('#rate');
rate.insertAdjacentHTML('beforeend', [1, 2, 3, 4, 5].map(n =>
  `<label title="${n} star${n > 1 ? 's' : ''}"><input type="radio" name="rating" value="${n}" aria-label="${n} star${n > 1 ? 's' : ''}"><span>★</span></label>`).join(''));
const paint = n => rate.querySelectorAll('label').forEach((l, i) => l.classList.toggle('on', i < n));
rate.addEventListener('change', e => { rating = +e.target.value; paint(rating); });
rate.addEventListener('mouseover', e => { const l = e.target.closest('label'); if (l) paint([...rate.querySelectorAll('label')].indexOf(l) + 1); });
rate.addEventListener('mouseleave', () => paint(rating));

$('#rf').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, msg = $('#rfMsg'), btn = f.querySelector('button[type=submit]');
  const name = f.name.value.trim(), city = f.city.value.trim(), text = f.text.value.trim();
  if (!name || !text || !rating) { msg.textContent = 'Please add your name, a star rating and your review.'; return; }
  if (f.botcheck.checked) return;
  const key = (S.reviews || {}).web3formsKey;
  if (!key) { msg.textContent = 'Reviews cannot be sent just yet. Please try again later.'; return; }
  msg.textContent = 'Sending…'; btn.disabled = true;
  try {
    const res = await fetch('https://api.web3forms.com/submit', {method: 'POST',
      headers: {'Content-Type': 'application/json', Accept: 'application/json'},
      body: JSON.stringify({access_key: key, subject: 'New review for ' + (S.name || 'the site'), from_name: S.name || 'Website',
        Name: name, City: city || '—', Rating: rating + ' / 5', Review: text,
        'OK to publish': f.ok.checked ? 'Yes' : 'No', botcheck: false})});
    const out = await res.json();
    if (!out.success) throw new Error(out.message);
    f.reset(); rating = 0; paint(0);
    msg.textContent = 'Thank you. Your review has been sent.';
  } catch (err) {
    msg.textContent = 'Your review could not be sent just now. Please try again in a few minutes.';
  }
  btn.disabled = false;
});

/* ---------- visitor counter: one visit per browser per day ---------- */
(async () => {
  let seen = '';
  try { seen = localStorage.getItem('ss-visit-day') || ''; } catch (e) {}
  const count = seen !== today;
  try {
    const res = await fetch('/api/visits', {method: count ? 'POST' : 'GET', cache: 'no-store'});
    if (!res.ok) throw new Error(res.status);
    const j = await res.json();
    if (typeof j.visits !== 'number') throw new Error('bad');
    if (count) { try { localStorage.setItem('ss-visit-day', today); } catch (e) {} }
    const n = j.visits.toLocaleString('en-IN');
    $('#stVisits').textContent = n;
    $('#footVisits').textContent = ` · ${n} visits`;
  } catch (e) {
    $('#stVisitsBox').remove();
  }
})();
}
