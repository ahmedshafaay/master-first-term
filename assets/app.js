/* Mr / Ahmed Shafaay - Master's First Term study site */
const $ = (s, r = document) => r.querySelector(s);
const el = (t, c, h) => { const n = document.createElement(t); if (c) n.className = c; if (h != null) n.innerHTML = h; return n; };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));


const ICON = {
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  exam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h4"/></svg>'
};
const ACCENTS = ['#0e8f86','#2f6fb5','#8b5cf6','#c9873a','#1f9d6b','#c0392b','#0f7fa8','#7a5c1e'];


function inlineFmt(str){
  return esc(str).replace(/\*\*(.+?)\*\*/g, '<strong class="kw">$1</strong>');
}
function mdToHtml(src){
  const lines = String(src == null ? '' : src).split(/\r?\n/);
  const out = []; let list = null; let sec = 0; let openSec = false; let lastHeading = '';
  const closeList = () => { if (list) { out.push('</' + list + '>'); list = null; } };
  const closeSec = () => { if (openSec) { closeList(); out.push('</section>'); openSec = false; } };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { closeList(); continue; }
    let m;
    if ((m = line.match(/^#{1,4}\s+(.*)$/))) {
      const hText = m[1].trim().toLowerCase();
      if (openSec && hText === lastHeading) { closeList(); continue; }
      lastHeading = hText;
      closeSec(); sec++;
      const c = 'c' + (sec % 5);
      out.push('<section class="secblk ' + c + '"><h4 class="sec ' + c + '">' + inlineFmt(m[1]) + '</h4>');
      openSec = true;
      continue;
    }
    if ((m = line.match(/^[-\u2022*]\s+(.*)$/))) {
      if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul'; }
      out.push('<li>' + inlineFmt(m[1]) + '</li>');
      continue;
    }
    if ((m = line.match(/^\d+[.)]\s+(.*)$/))) {
      if (list !== 'ol') { closeList(); out.push('<ol>'); list = 'ol'; }
      out.push('<li>' + inlineFmt(m[1]) + '</li>');
      continue;
    }
    closeList();
    out.push('<p>' + inlineFmt(line) + '</p>');
  }
  closeList(); closeSec();
  return out.join('');
}

const cache = {};
/* locked build: data comes from the decrypted bundle in window.__DATA__, never from fetch */
async function getJSON(p) {
  if (cache[p]) return cache[p];
  const src = window.__DATA__;
  if (!src) throw new Error('locked');
  const k = String(p).replace(/^\.?\//, '').replace(/^data\//, '');
  if (!Object.prototype.hasOwnProperty.call(src, k)) throw new Error('missing ' + p);
  cache[p] = src[k]; return src[k];
}
const app = () => document.getElementById('app');

function setNav(section) {
  document.querySelectorAll('.topnav a').forEach(a => a.classList.toggle('active', a.dataset.sec === section));
}
function crumb(parts) {
  const c = el('div', 'crumb');
  parts.forEach((p, i) => {
    if (i) c.appendChild(el('span', 'sep', '\u203A'));
    if (p.href) { const a = el('a', null, esc(p.label)); a.href = p.href; c.appendChild(a); }
    else c.appendChild(el('span', null, esc(p.label)));
  });
  return c;
}

function questionCard(q) {
  const card = el('div', 'q');
  const tags = el('div', 'tags');
  if (q.lecture) tags.appendChild(el('span', 'tag', 'Lecture ' + q.lecture));
  const tmap = { essay: 'Essay', mcq: 'MCQ', tf: 'True / False', problem: 'Problem' };
  tags.appendChild(el('span', 'tag ' + (q.type || 'essay'), tmap[q.type] || 'Essay'));
  if (q.tag === 'past') tags.appendChild(el('span', 'tag past', 'Past exam'));
  if (q.tag === 'expected') tags.appendChild(el('span', 'tag expected', 'Expected'));
  if (q.mode) {
    const modeMap = { written: '\u0646\u0638\u0631\u064a', oral: '\u0634\u0641\u0648\u064a', both: '\u0646\u0638\u0631\u064a \u0648\u0634\u0641\u0648\u064a' };
    const m = modeMap[q.mode];
    if (m) { const mt = el('span', 'tag mode ' + q.mode, m); mt.dir = 'rtl'; tags.appendChild(mt); }
  }
  if (q.marks) tags.appendChild(el('span', 'tag', q.marks + (Number(q.marks) === 1 ? ' mark' : ' marks')));
  card.appendChild(tags);

  const qtext = el('p', 'qtext', esc(q.q));
  card.appendChild(qtext);

  let optsBox = null;
  if (q.opts && q.opts.length) {
    optsBox = el('ul', 'opts');
    q.opts.forEach(o => {
      const li = el('li');
      li.dataset.k = o.k;
      li.innerHTML = '<span class="k">' + esc(o.k) + '.</span><span class="ot"></span>';
      li.querySelector('.ot').textContent = o.text;
      li.dataset.en = o.text; li.dataset.ar = o.textAr || o.text;
      optsBox.appendChild(li);
    });
    card.appendChild(optsBox);
  }

  const acts = el('div', 'acts');
  const btnA = el('button', 'btn answer', 'The answer');
  const btnAr = el('button', 'btn ar', '\u0627\u0644\u0639\u0631\u0628\u064A\u0629');
  acts.appendChild(btnA); acts.appendChild(btnAr);
  card.appendChild(acts);

  const ans = el('div', 'ans hidden');
  const lbl = el('span', 'lbl', 'Model answer');
  const atxt = el('div', 'atext');
  ans.appendChild(lbl); ans.appendChild(atxt);
  card.appendChild(ans);

  let open = false, arabic = false;
  const paint = () => {
    qtext.innerHTML = inlineFmt(arabic ? (q.qAr || q.q) : q.q);
    atxt.innerHTML = mdToHtml(arabic ? (q.aAr || q.a || '') : (q.a || ''));
    lbl.textContent = arabic ? '\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0646\u0645\u0648\u0630\u062C\u064A\u0629' : 'Model answer';
    btnA.textContent = open ? (arabic ? '\u0625\u062E\u0641\u0627\u0621 \u0627\u0644\u0625\u062C\u0627\u0628\u0629' : 'Hide answer') : (arabic ? '\u0627\u0644\u0625\u062C\u0627\u0628\u0629' : 'The answer');
    btnA.classList.toggle('open', open);
    btnAr.textContent = arabic ? 'English' : '\u0627\u0644\u0639\u0631\u0628\u064A\u0629';
    btnAr.classList.toggle('on', arabic);
    if (optsBox) {
      optsBox.querySelectorAll('li').forEach(li => {
        li.querySelector('.ot').textContent = arabic ? li.dataset.ar : li.dataset.en;
        li.classList.toggle('correct', open && li.dataset.k === q.correct);
      });
    }
    ans.setAttribute('dir', arabic ? 'rtl' : 'ltr');
    ans.classList.toggle('hidden', !open);
  };
  btnA.onclick = () => { open = !open; paint(); };
  btnAr.onclick = () => { arabic = !arabic; paint(); };
  return card;
}

async function viewHome() {
  setNav('');
  const w = el('div');
  w.appendChild(el('div', 'hero', `
    <h1>Master's Degree \u2014 First Term</h1>
    <p>An interactive revision companion for the eight first-term courses: every lecture, the questions that matter, and model answers taken straight from the textbooks.</p>
    <div class="chips">
      <span class="chip">8 Subjects</span>
      <span class="chip">87 Lectures</span>
      <span class="chip">80 Practice Exams</span>
    </div>`));
  const g = el('div', 'grid two');
  g.style.marginTop = '20px';
  const a = el('a', 'entry', `<div class="ico">${ICON.book}</div><h3>Subjects</h3><p>Browse each course lecture by lecture, with essay questions and their model answers.</p><div class="go">Open subjects \u2192</div>`);
  a.href = '#/subjects';
  const b = el('a', 'entry', `<div class="ico">${ICON.exam}</div><h3>Exams</h3><p>Ten answered practice exams for every subject, built from past papers.</p><div class="go">Open exams \u2192</div>`);
  b.href = '#/exams';
  g.appendChild(a); g.appendChild(b);
  w.appendChild(g);
  w.appendChild(el('div', 'footer', "Mr / Ahmed Shafaay \u00B7 Master's Degree \u00B7 First Term 2026/2027"));
  app().replaceChildren(w);
}

async function viewSubjects() {
  setNav('subjects');
  const w = el('div');
  w.appendChild(crumb([{ label: 'Home', href: '#/' }, { label: 'Subjects' }]));
  w.appendChild(el('div', 'sec-head', '<h2>Subjects</h2><span>Choose a course</span>'));
  const list = await getJSON('data/subjects.json');
  const g = el('div', 'grid cards');
  list.forEach((s, i) => {
    const c = el('a', 'subcard');
    c.style.setProperty('--acc', ACCENTS[i % ACCENTS.length]);
    c.href = '#/subject/' + s.key;
    c.innerHTML = `<div class="n">Subject ${String(i + 1).padStart(2, '0')}</div>
      <h3>${esc(s.title)}</h3><p class="ar" dir="rtl">${esc(s.titleAr || '')}</p>
      <div class="meta"><span class="pill">${s.lectures.length} lectures</span></div>`;
    g.appendChild(c);
  });
  w.appendChild(g);
  app().replaceChildren(w);
}

async function viewSubject(key) {
  setNav('subjects');
  const list = await getJSON('data/subjects.json');
  const s = list.find(x => x.key === key);
  if (!s) return viewSubjects();
  let data = null;
  try { data = await getJSON('data/' + key + '.json'); } catch (e) { data = null; }
  const counts = {}; const pastCounts = {};
  if (data && data.questions) data.questions.forEach(q => {
    counts[q.lecture] = (counts[q.lecture] || 0) + 1;
    if (q.tag === 'past') pastCounts[q.lecture] = (pastCounts[q.lecture] || 0) + 1;
  });
  const w = el('div');
  w.appendChild(crumb([{ label: 'Home', href: '#/' }, { label: 'Subjects', href: '#/subjects' }, { label: s.title }]));
  w.appendChild(el('div', 'sec-head', `<h2>${esc(s.title)}</h2><span>${s.lectures.length} lectures</span>`));
  if (s.titleAr) { const t = el('div', 'sub-title-ar', esc(s.titleAr)); t.dir = 'rtl'; w.appendChild(t); }
  const legend = el('div', 'mode-legend');
  legend.innerHTML = '<b>\u0646\u0638\u0631\u064a</b> \u064a\u0646\u0641\u0639 \u0627\u0645\u062a\u062d\u0627\u0646 \u062a\u062d\u0631\u064a\u0631\u064a \u00b7 <b>\u0634\u0641\u0648\u064a</b> \u064a\u0646\u0641\u0639 \u0627\u0645\u062a\u062d\u0627\u0646 \u0634\u0641\u0648\u064a \u00b7 <b>\u0646\u0638\u0631\u064a \u0648\u0634\u0641\u0648\u064a</b> \u064a\u0646\u0641\u0639 \u0627\u0644\u0627\u062a\u0646\u064a\u0646';
  legend.dir = 'rtl';
  w.appendChild(legend);
  s.lectures.forEach(l => {
    const a = el('a', 'lec');
    a.href = `#/lecture/${key}/${l.n}`;
    const c = counts[l.n] || 0;
    const pc = pastCounts[l.n] || 0;
    const badge = c
      ? `<span class="pill t">${c} ${c === 1 ? 'question' : 'questions'}</span>` + (pc ? `<span class="pill past">${pc} past</span>` : '')
      : `<span class="pill">soon</span>`;
    a.innerHTML = `<div class="num">${String(l.n).padStart(2, '0')}</div>
      <div class="body"><div class="t">${esc(l.title)}</div><div class="s" dir="rtl">${esc(l.titleAr || '')}</div></div>
      ${badge}<div class="arrow">\u203A</div>`;
    w.appendChild(a);
  });
  app().replaceChildren(w);
}

async function viewLecture(key, n) {
  setNav('subjects');
  const list = await getJSON('data/subjects.json');
  const s = list.find(x => x.key === key);
  const idx = s ? s.lectures.findIndex(l => String(l.n) === String(n)) : -1;
  const lec = idx >= 0 ? s.lectures[idx] : null;
  const w = el('div');
  w.appendChild(crumb([{ label: 'Home', href: '#/' }, { label: 'Subjects', href: '#/subjects' }, { label: s ? s.title : key, href: '#/subject/' + key }, { label: 'Lecture ' + n }]));
  w.appendChild(el('div', 'sec-head', `<h2>${esc(lec ? lec.title : 'Lecture ' + n)}</h2><span>${s ? 'Lecture ' + n + ' of ' + s.lectures.length : ''}</span>`));
  let data;
  try { data = await getJSON('data/' + key + '.json'); } catch (e) { data = { questions: [], exams: [] }; }
  const qs = (data.questions || []).filter(q => String(q.lecture) === String(n))
    .map((q, i) => ({ q, i }))
    .sort((a, b) => {
      const pa = a.q.tag === 'past' ? 0 : 1, pb = b.q.tag === 'past' ? 0 : 1;
      return pa - pb || a.i - b.i;
    })
    .map(x => x.q);
  if (!qs.length) {
    w.appendChild(el('div', 'empty', "<strong>Coming soon</strong>This lecture's question bank is still being built."));
  } else {
    qs.forEach(q => w.appendChild(questionCard(q)));
  }
  const nav = el('div', 'lec-nav');
  if (idx > 0) { const pv = el('a', 'btn ar', '\u2190 ' + esc(s.lectures[idx - 1].title)); pv.href = `#/lecture/${key}/${s.lectures[idx - 1].n}`; pv.classList.add('prev'); nav.appendChild(pv); }
  const all = el('a', 'btn ar', 'All lectures'); all.href = '#/subject/' + key; nav.appendChild(all);
  if (idx >= 0 && idx < s.lectures.length - 1) { const nx = el('a', 'btn ar', esc(s.lectures[idx + 1].title) + ' \u2192'); nx.href = `#/lecture/${key}/${s.lectures[idx + 1].n}`; nx.classList.add('next'); nav.appendChild(nx); }
  w.appendChild(nav);
  app().replaceChildren(w);
}

async function viewExams() {
  setNav('exams');
  const w = el('div');
  w.appendChild(crumb([{ label: 'Home', href: '#/' }, { label: 'Exams' }]));
  w.appendChild(el('div', 'sec-head', '<h2>Practice Exams</h2><span>Ten answered exams per subject</span>'));
  const list = await getJSON('data/subjects.json');
  const g = el('div', 'grid cards');
  list.forEach((s, i) => {
    const c = el('a', 'subcard');
    c.style.setProperty('--acc', ACCENTS[i % ACCENTS.length]);
    c.href = '#/examlist/' + s.key;
    c.innerHTML = `<div class="n">Subject ${String(i + 1).padStart(2, '0')}</div>
      <h3>${esc(s.title)}</h3><p class="ar" dir="rtl">${esc(s.titleAr || '')}</p>
      <div class="meta"><span class="pill t">10 exams</span></div>`;
    g.appendChild(c);
  });
  w.appendChild(g);
  app().replaceChildren(w);
}

async function viewExamList(key) {
  setNav('exams');
  const list = await getJSON('data/subjects.json');
  const s = list.find(x => x.key === key);
  const w = el('div');
  w.appendChild(crumb([{ label: 'Home', href: '#/' }, { label: 'Exams', href: '#/exams' }, { label: s ? s.title : key }]));
  w.appendChild(el('div', 'sec-head', `<h2>${esc(s ? s.title : key)}</h2><span>Practice exams</span>`));
  let data;
  try { data = await getJSON('data/' + key + '.json'); } catch (e) { data = { exams: [] }; }
  const exams = data.exams || [];
  if (!exams.length) {
    w.appendChild(el('div', 'empty', "<strong>Coming soon</strong>The practice exams for this subject are still being built."));
  } else {
    exams.forEach((e, i) => {
      const a = el('a', 'exam');
      a.href = `#/exam/${key}/${i}`;
      a.innerHTML = `<div class="no">${i + 1}</div><div class="body"><div class="t">${esc(e.title || 'Practice Exam ' + (i + 1))}</div><div class="s">${(e.questions || []).length} questions \u00B7 all answered</div></div><div class="arrow">\u203A</div>`;
      w.appendChild(a);
    });
  }
  app().replaceChildren(w);
}

async function viewExam(key, i) {
  setNav('exams');
  const list = await getJSON('data/subjects.json');
  const s = list.find(x => x.key === key);
  const w = el('div');
  w.appendChild(crumb([{ label: 'Home', href: '#/' }, { label: 'Exams', href: '#/exams' }, { label: s ? s.title : key, href: '#/examlist/' + key }, { label: 'Exam ' + (Number(i) + 1) }]));
  let data;
  try { data = await getJSON('data/' + key + '.json'); } catch (e) { data = { exams: [] }; }
  const e = (data.exams || [])[Number(i)];
  if (!e) {
    w.appendChild(el('div', 'empty', "<strong>Coming soon</strong>This exam is still being built."));
    return app().replaceChildren(w);
  }
  const bar = el('div', 'exambar');
  bar.innerHTML = `<div class="grow"><div class="title">${esc(e.title || 'Practice Exam ' + (Number(i) + 1))}</div>
    <div class="count">${esc(s ? s.title : key)} \u00B7 ${(e.questions || []).length} questions</div></div>`;
  const ra = el('button', 'revealall', 'Reveal all answers');
  bar.appendChild(ra);
  w.appendChild(bar);
  const cards = [];
  (e.questions || []).forEach(q => { const c = questionCard(q); cards.push(c); w.appendChild(c); });
  ra.onclick = () => {
    const anyHidden = cards.some(c => c.querySelector('.ans').classList.contains('hidden'));
    cards.forEach(c => {
      const b = c.querySelector('.btn.answer');
      const hidden = c.querySelector('.ans').classList.contains('hidden');
      if (anyHidden && hidden) b.click();
      if (!anyHidden && !hidden) b.click();
    });
    ra.textContent = anyHidden ? 'Hide all answers' : 'Reveal all answers';
  };
  app().replaceChildren(w);
}

async function route() {
  const h = (location.hash || '#/').replace(/^#/, '');
  const p = h.split('/').filter(Boolean);
  app().innerHTML = '<div class="empty">Loading\u2026</div>';
  try {
    if (!p.length) return viewHome();
    if (p[0] === 'subjects') return viewSubjects();
    if (p[0] === 'subject') return viewSubject(p[1]);
    if (p[0] === 'lecture') return viewLecture(p[1], p[2]);
    if (p[0] === 'exams') return viewExams();
    if (p[0] === 'examlist') return viewExamList(p[1]);
    if (p[0] === 'exam') return viewExam(p[1], p[2]);
    return viewHome();
  } catch (err) {
    app().innerHTML = '<div class="empty"><strong>Something went wrong</strong>' + esc(err.message) + '</div>';
  }
}
window.addEventListener('hashchange', route);
window.addEventListener('DOMContentLoaded', route);
