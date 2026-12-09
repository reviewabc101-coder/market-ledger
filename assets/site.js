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

async function open(date, scroll) {
  const r = byDate.get(date);
  cur = date;
  if (location.hash !== '#r-' + date) history.replaceState(null, '', '#r-' + date);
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
    setHead(typeOf(r), r.title || TYPES[typeOf(r)], date);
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
  $('#prev').disabled = !older; $('#prev').onclick = () => older && open(older.date);
  $('#next').disabled = !newer; $('#next').onclick = () => newer && open(newer.date);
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
      <span class="d">${esc(parse(r.date).toLocaleDateString('en-IN', {weekday: 'short', day: 'numeric', month: 'short'}))} · ${TYPES[typeOf(r)]}</span>
      <span class="ti">${esc(r.title || '')}</span></button></li>`;
  });
  if (list.length > shown) h += `<li><button type="button" id="more" class="ti">Show more</button></li>`;
  if (!list.length) h = '<li class="empty">No reports match.</li>';
  $('#arch').innerHTML = h;
}

$('#cal').addEventListener('click', e => { const b = e.target.closest('button[data-d]'); if (b) open(b.dataset.d); });
$('#arch').addEventListener('click', e => {
  if (e.target.closest('#more')) { shown += 40; drawArch(); return; }
  const b = e.target.closest('button[data-d]'); if (b) open(b.dataset.d, innerWidth < 980);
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
    if (r) open(r.date, true); else $('#reports').scrollIntoView();
  });
});
$('#ctaLatest').addEventListener('click', e => { if (reports[0]) { e.preventDefault(); open(reports[0].date, true); } });

addEventListener('hashchange', () => {
  const m = location.hash.match(/^#r-(\d{4}-\d{2}-\d{2})$/);
  if (m && m[1] !== cur) open(m[1], true);
});

fetch('reports/reports.json', {cache: 'no-cache'})
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(list => {
    reports = (Array.isArray(list) ? list : []).filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r.date))
      .sort((a, b) => b.date.localeCompare(a.date));
    byDate = new Map(reports.map(r => [r.date, r]));
    drawArch();
    const m = location.hash.match(/^#r-(\d{4}-\d{2}-\d{2})$/);
    if (m) open(m[1], true);
    else if (reports[0]) open(reports[0].date);
    else { setHead('daily', 'No reports yet', ''); $('#rBody').innerHTML = '<p class="empty">The first report will appear here.</p>'; drawCal(); }
  })
  .catch(() => {
    setHead('daily', 'Reports could not be loaded', '');
    $('#rBody').innerHTML = '<p class="empty">The report list could not be read. If you opened this file directly from your computer, view it through a web host or a local server instead.</p>';
    drawCal(); drawArch();
  });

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
  const f = e.target, msg = $('#rfMsg');
  const name = f.name.value.trim(), city = f.city.value.trim(), text = f.text.value.trim();
  if (!name || !text || !rating || !f.ok.checked) { msg.textContent = 'Please add your name, a star rating and your review, and tick the box.'; return; }
  const key = (S.reviews || {}).web3formsKey;
  if (key) {
    msg.textContent = 'Sending…';
    try {
      const res = await fetch('https://api.web3forms.com/submit', {method: 'POST',
        headers: {'Content-Type': 'application/json', Accept: 'application/json'},
        body: JSON.stringify({access_key: key, subject: 'New review for ' + (S.name || 'the site'), from_name: name, name, city, rating, review: text})});
      const out = await res.json();
      if (!out.success) throw new Error();
      f.reset(); rating = 0; paint(0);
      msg.textContent = 'Thank you. Your review has been received and will appear once it has been read.';
    } catch (err) {
      msg.textContent = `Your review could not be sent just now. Please email it to ${mail}.`;
    }
  } else {
    const body = `Name: ${name}\nCity: ${city}\nRating: ${rating}/5\n\n${text}`;
    location.href = `mailto:${mail}?subject=${encodeURIComponent('Review for ' + (S.name || 'the site'))}&body=${encodeURIComponent(body)}`;
    msg.textContent = `Your email app should open with the review filled in. If it doesn't, please send it to ${mail}.`;
  }
});
}
