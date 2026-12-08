/* אפליקציית תרגול — ללא שרת, הנתונים נשמרים בדפדפן (localStorage). */
(() => {
  const KEY = 'sht-state-v1';
  const $app = document.getElementById('app');

  // ---------- state ----------
  const defaults = { current: '0', done: {}, checks: {}, journal: [], ackSafety: false, night: false, route: 'A' };
  let state;
  try { state = Object.assign({}, defaults, JSON.parse(localStorage.getItem(KEY) || '{}')); }
  catch { state = { ...defaults }; }
  const save = () => localStorage.setItem(KEY, JSON.stringify(state));

  // ---------- helpers ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const half = (id) => ALL_HALVES.find((h) => h.id === id);
  const stageOf = (h) => STAGES.find((s) => s.id === h.stage);
  const idx = (id) => ALL_HALVES.findIndex((h) => h.id === id);
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  // סשן שנעשה אחרי חצות (עד 05:00) נחשב לערב הקודם
  const practiceDay = () => { const d = new Date(); if (d.getHours() < 5) d.setDate(d.getDate() - 1); return ymd(d); };
  const fmtDate = (s) => { const [y, m, d] = s.split('-'); return `${d}.${m}.${y.slice(2)}`; };

  const isDone = (id) => !!state.done[id];
  const isUnlocked = (id) => { const i = idx(id); return i <= 0 || isDone(ALL_HALVES[i - 1].id) || isDone(id) || state.current === id; };
  const checksOf = (h) => { const c = state.checks[h.id] || []; return h.criteria.map((_, i) => !!c[i]); };

  function streak(id) {
    const days = [...new Set(state.journal.filter((e) => e.half === id && e.success).map((e) => e.date))].sort().reverse();
    if (!days.length) return { cur: 0, total: 0 };
    const today = practiceDay();
    const diff = (a, b) => Math.round((new Date(a) - new Date(b)) / 864e5);
    let cur = 0;
    if (diff(today, days[0]) <= 1) {
      cur = 1;
      for (let i = 1; i < days.length && diff(days[i - 1], days[i]) === 1; i++) cur++;
    }
    return { cur, total: days.length };
  }

  function suggestSuccess(h, e) {
    if (h.noTest) return h.minIntensity ? +e.intensity >= h.minIntensity : true;
    const full = e.rounds.filter((r) => r === 'full').length;
    const part = e.rounds.filter((r) => r === 'partial').length;
    return h.softOk ? full + part >= 2 : full >= 2;
  }

  const renderItems = (items) => items.map(([k, t]) => k === 'say'
    ? `<p class="say">${esc(t)}</p>` : `<p class="do">${esc(t)}</p>`).join('');

  // ---------- views ----------
  function viewHome() {
    const h = half(state.current) || ALL_HALVES[0];
    const st = stageOf(h);
    const c = checksOf(h);
    const pct = Math.round((c.filter(Boolean).length / c.length) * 100);
    const sk = streak(h.id);
    const doneCount = Object.keys(state.done).length;
    const hour = new Date().getHours();
    const greet = hour < 5 ? 'לילה טוב' : hour < 12 ? 'בוקר טוב' : hour < 17 ? 'צהריים טובים' : 'ערב טוב';
    const last = state.journal.slice(-1)[0];
    const loggedToday = state.journal.some((e) => e.date === practiceDay());

    return `
    <section class="hero">
      <div class="moon" aria-hidden="true"></div>
      <p class="eyebrow">${greet}</p>
      <h1>הזמן השקט שלפני השינה</h1>
      <p class="lead">10–15 דקות בערב. מהעיניים שכבר עובדות לך, צעד אחר צעד, עד כל הגוף.</p>
    </section>

    <section class="card current" style="--c:${st.color}">
      <div class="current-head">
        <div class="ring" style="--p:${pct}"><span>${esc(h.id)}</span></div>
        <div>
          <p class="eyebrow">השלב שלך עכשיו · ${st.icon} ${esc(st.name)}</p>
          <h2>${esc(h.title)}</h2>
          <p class="muted">${esc(h.what)}</p>
        </div>
      </div>
      <div class="stats">
        <div><b>${sk.cur}</b><span>ימים רצופים מוצלחים</span></div>
        <div><b>${h.days}</b><span>יעד ימים</span></div>
        <div><b>${c.filter(Boolean).length}/${c.length}</b><span>יעדי מעבר</span></div>
      </div>
      <div class="actions">
        <a class="btn primary big" href="#session">🌙 התחל את סשן הערב</a>
        <a class="btn ghost" href="#stage/${h.id}">יעדי המעבר והתסריט</a>
      </div>
      ${loggedToday ? '<p class="note ok">✓ כבר נרשם סשן היום. כל הכבוד.</p>' : (last ? `<p class="note">הסשן האחרון: ${fmtDate(last.date)} · ${esc(last.half)}</p>` : '')}
    </section>

    <section class="progress-strip card">
      <div class="strip-head"><h3>המסע</h3><span class="muted">${doneCount} מתוך ${ALL_HALVES.length} חצאי שלבים</span></div>
      <div class="strip">${ALL_HALVES.map((x) => `<a href="#stage/${x.id}" title="${esc(x.id)} · ${esc(x.title)}" class="dot ${isDone(x.id) ? 'done' : x.id === state.current ? 'now' : ''}" style="--c:${stageOf(x).color}"></a>`).join('')}</div>
      <a class="link" href="#map">למפה המלאה ←</a>
    </section>

    <section class="rules">
      <h3>שלושה כללים שאסור לשכוח</h3>
      <div class="rule"><span>1</span><div><b>תחושה ← תגובה ← חוסר-יכולת.</b> לא בודקים לפני שהתחושה מגיעה ל-7/10 (ברגליים: 8/10).</div></div>
      <div class="rule"><span>2</span><div><b>ניסיון חצי-לב:</b> 30–50% מאמץ, 3–5 שניות, ואז מפסיקים לנסות ומעמיקים.</div></div>
      <div class="rule"><span>3</span><div><b>מבטלים הכול לפני השינה.</b> לא נרדמים עם סוגסטיה של נעילה או כובד פעילה.</div></div>
    </section>`;
  }

  function viewMap() {
    return `
    <header class="page-head"><h1>מפת השלבים</h1><p class="lead">מהקל אל הקשה. עוברים הלאה רק כשיעדי המעבר מתקיימים, ומותר תמיד לחזור אחורה.</p></header>
    <ol class="path">
      ${STAGES.map((s) => {
        const allDone = s.halves.every((h) => isDone(h.id));
        const active = s.halves.some((h) => h.id === state.current);
        return `
        <li class="station ${allDone ? 'done' : ''} ${active ? 'active' : ''}" style="--c:${s.color}">
          <div class="node">${s.icon}</div>
          <div class="station-body">
            <p class="eyebrow">שלב ${s.id}</p>
            <h2>${esc(s.name)}</h2>
            <p class="muted">${esc(s.intro)}</p>
            <div class="chips">
              ${s.halves.map((h) => {
                const cls = isDone(h.id) ? 'done' : h.id === state.current ? 'now' : isUnlocked(h.id) ? 'open' : 'locked';
                const mark = cls === 'done' ? '✓' : cls === 'locked' ? '🔒' : cls === 'now' ? '●' : '';
                return `<a class="chip ${cls}" href="#stage/${h.id}"><b>${h.id}</b> ${esc(h.title)} <i>${mark}</i></a>`;
              }).join('')}
            </div>
          </div>
        </li>`;
      }).join('')}
    </ol>`;
  }

  function viewStage(id) {
    const h = half(id);
    if (!h) return viewMap();
    const st = stageOf(h);
    const c = checksOf(h);
    const all = c.every(Boolean);
    const sk = streak(h.id);
    const i = idx(id);
    const prev = ALL_HALVES[i - 1], next = ALL_HALVES[i + 1];
    const locked = !isUnlocked(id);
    const entries = state.journal.filter((e) => e.half === id).slice(-7).reverse();

    return `
    <a class="back" href="#map">→ למפה</a>
    <header class="stage-head" style="--c:${st.color}">
      <p class="eyebrow">${st.icon} שלב ${st.id} · ${esc(st.name)}</p>
      <h1><span class="tag">${h.id}</span> ${esc(h.title)}</h1>
      <p class="lead">${esc(h.what)}</p>
      <div class="meta">
        <span>🛏️ ${esc(h.posture)}</span>
        ${h.warmup ? `<span>🔥 חימום: ${esc(h.warmup)}</span>` : ''}
        ${h.noTest ? '<span>🚫 בלי בדיקת חוסר-יכולת</span>' : ''}
        ${h.softOk ? '<span>🟡 נחשב הצלחה</span>' : ''}
      </div>
    </header>

    ${locked ? `<div class="card warn">🔒 מומלץ להשלים קודם את <a href="#stage/${prev.id}">${prev.id} · ${esc(prev.title)}</a>. אפשר לקרוא כבר עכשיו, ולתרגל רק כשתגיע לכאן.</div>` : ''}

    <section class="card">
      <div class="crit-head">
        <h2>🎯 יעדי מעבר</h2>
        <div class="streak"><b>${sk.cur}</b>/${h.days} ימים רצופים<small>(מהיומן · ${sk.total} ימים מוצלחים בסך הכול)</small></div>
      </div>
      <div class="bar"><i style="width:${Math.min(100, (sk.cur / h.days) * 100)}%"></i></div>
      <ul class="criteria">
        ${h.criteria.map((t, k) => `<li><label><input type="checkbox" data-crit="${k}" ${c[k] ? 'checked' : ''}><span>${esc(t)}</span></label></li>`).join('')}
      </ul>
      <div class="actions">
        ${isDone(id)
          ? `<span class="badge done">✓ הושלם ב-${fmtDate(state.done[id])}</span> <button class="btn ghost small" data-act="undone">בטל סימון</button>`
          : `<button class="btn primary" data-act="complete" ${all ? '' : 'disabled'}>${all ? (next ? `✓ הושלם — עוברים ל-${next.id}` : '✓ סיימתי את התוכנית!') : 'סמן את כל היעדים כדי לעבור'}</button>`}
        ${state.current !== id && !isDone(id) ? `<button class="btn ghost" data-act="setcur">הגדר כשלב הנוכחי</button>` : ''}
        <a class="btn ghost" href="#session/${id}">▶ סשן תרגול</a>
      </div>
    </section>

    <section class="card">
      <h2>📜 בלוק העבודה (בתוך הסשן)</h2>
      <p class="muted">כל סשן = פתיח קבוע ← ${h.warmup ? 'חימום ← ' : ''}בלוק עבודה ← עיגון ← ביטול ← יציאה או שינה.</p>
      ${h.work.map((w) => `<div class="block"><h3>${esc(w.title)} <small>${esc(w.min)}</small></h3>${renderItems(w.items)}</div>`).join('')}
      <div class="block anchor"><h3>עיגון</h3><p class="say">${esc(h.anchor)}</p></div>
      ${h.tips.length ? `<div class="tips">${h.tips.map((t) => `<p>💡 ${esc(t)}</p>`).join('')}</div>` : ''}
    </section>

    ${entries.length ? `<section class="card"><h2>📓 סשנים אחרונים בשלב הזה</h2>${journalList(entries)}</section>` : ''}

    <p class="muted center">נתקעת? <a href="#help">מה עושים כשנתקעים ←</a></p>
    <nav class="pager">
      ${prev ? `<a href="#stage/${prev.id}">→ ${prev.id} ${esc(prev.title)}</a>` : '<span></span>'}
      ${next ? `<a href="#stage/${next.id}">${next.id} ${esc(next.title)} ←</a>` : '<span></span>'}
    </nav>`;
  }

  // ---------- session player ----------
  let session = null;
  let timerId = null;
  let wakeLock = null;

  function buildSteps(h, route) {
    const steps = [COMMON.intention(h, route), COMMON.induction(h)];
    if (!h.skipDeepen) steps.push(COMMON.deepen);
    if (h.warmup) steps.push({ title: 'חימום', min: '30–60 שניות', items: [D(`${h.warmup} בלי בדיקה — רק כדי לבנות מומנטום.`)] });
    h.work.forEach((w) => steps.push({ ...w, work: true }));
    steps.push(COMMON.anchor(h), COMMON.cancel, route === 'A' ? COMMON.exitA : COMMON.exitB);
    return steps;
  }

  function viewSessionStart(id) {
    const h = half(id || state.current) || ALL_HALVES[0];
    const st = stageOf(h);
    return `
    <header class="page-head"><p class="eyebrow">${st.icon} ${esc(st.name)}</p><h1>סשן ערב · ${h.id}</h1><p class="lead">${esc(h.title)}</p></header>
    <section class="card">
      <h2>לפני שמתחילים</h2>
      <ul class="pre">
        <li>🛏️ ${esc(h.posture)}</li>
        <li>📵 התראות כבויות. בהירות המסך נמוכה (או מצב לילה 🌙 למעלה).</li>
        <li>⏱️ 10–15 דקות. קרא משפט, עצום עיניים, אמור אותו בלב — ואז "הבא".</li>
        <li>🛑 בכל רגע של סחרחורת או אי-נוחות: כפתור "עצירה" למעלה.</li>
      </ul>
      <h3>באיזה מסלול מסיימים הערב?</h3>
      <div class="routes">
        <label class="route ${state.route === 'A' ? 'sel' : ''}"><input type="radio" name="route" value="A" ${state.route === 'A' ? 'checked' : ''}>
          <b>A · אימון ויציאה</b><span>ספירה מ-1 עד 5, עיניים פתוחות, רישום ביומן. מתאים לימים 1–3 של שלב חדש ולימי מדידה.</span></label>
        <label class="route ${state.route === 'B' ? 'sel' : ''}"><input type="radio" name="route" value="B" ${state.route === 'B' ? 'checked' : ''}>
          <b>B · אימון ושינה</b><span>ביטול הסוגסטיות ואז גלישה לשינה. יומן בבוקר. מתאים לימי חיזוק.</span></label>
      </div>
      <div class="actions"><button class="btn primary big" data-act="begin" data-half="${h.id}">התחל ▶</button></div>
    </section>`;
  }

  function viewPlayer() {
    const { steps, i, h } = session;
    const s = steps[i];
    return `
    <div class="player">
      <div class="player-top">
        <span class="timer" id="timer">00:00</span>
        <span class="muted">${h.id} · שלב ${i + 1} מתוך ${steps.length}</span>
        <button class="btn stop small" data-act="stop">🛑 עצירה</button>
      </div>
      <div class="dots">${steps.map((_, k) => `<i class="${k < i ? 'past' : k === i ? 'now' : ''}"></i>`).join('')}</div>
      <div class="orb" aria-hidden="true"><span></span></div>
      <div class="step ${s.work ? 'work' : ''}">
        <p class="eyebrow">${esc(s.min || '')}</p>
        <h2>${esc(s.title)}</h2>
        ${renderItems(s.items)}
      </div>
      <div class="player-nav">
        <button class="btn ghost" data-act="prev" ${i === 0 ? 'disabled' : ''}>→ הקודם</button>
        <button class="btn primary big" data-act="next">${i === steps.length - 1 ? 'סיום ✓' : 'הבא ←'}</button>
      </div>
      <p class="muted center small">הכדור נושם בקצב 4–6: מתרחב בשאיפה, מתכווץ בנשיפה.</p>
    </div>`;
  }

  function viewStop() {
    return `
    <div class="overlay" id="stopOverlay">
      <div class="card stopcard">
        <h2>🛑 פרוטוקול עצירה</h2>
        <ol>
          <li><b>"עכשיו אני חוזר לשליטה מלאה."</b> כל התחושות חוזרות לטבען. הכול חופשי.</li>
          <li>פתח עיניים, שב, הנח כפות רגליים על הרצפה.</li>
          <li>הדלק אור. מצא 5 דברים שאתה רואה ותן להם שמות.</li>
          <li>שתה מים והזז את הגוף.</li>
          <li>לא חוזרים לתרגול הערב. אם זה חוזר על עצמו — מפסיקים ופונים לאיש מקצוע.</li>
        </ol>
        <p class="muted">תחושה שיורית של כובד או עקצוץ נעלמת תוך דקות. לא נבהלים ולא נאבקים: מזיזים קודם אצבע אחת, ואז הלאה.</p>
        <div class="actions"><button class="btn primary" data-act="stopclose">אני בסדר — סגור</button></div>
      </div>
    </div>`;
  }

  // ---------- journal ----------
  const R = { full: '✅', partial: '🟡', none: '❌', '': '—' };
  function journalList(entries) {
    return `<ul class="jlist">${entries.map((e) => `
      <li class="${e.success ? 'ok' : ''}">
        <div class="jtop"><b>${fmtDate(e.date)}</b> <span class="tag">${esc(e.half)}</span> <span class="muted">מסלול ${esc(e.route)}</span> ${e.success ? '<span class="badge done">מוצלח</span>' : ''}
          <button class="x" data-del="${e.id}" title="מחק">✕</button></div>
        <div class="jrow">
          ${e.induction ? `<span>⚡ ${esc(e.induction)} ש'</span>` : ''}
          ${e.depth !== '' && e.depth != null ? `<span>🌊 עומק ${esc(e.depth)}</span>` : ''}
          ${e.intensity !== '' && e.intensity != null ? `<span>🔥 עוצמה ${esc(e.intensity)}</span>` : ''}
          ${e.rounds && e.rounds.some(Boolean) ? `<span>סבבים ${e.rounds.map((r) => R[r] || '—').join(' ')}</span>` : ''}
          ${e.clean === false ? '<span>⚠️ יציאה לא נקייה</span>' : ''}
        </div>
        ${e.imagery ? `<p class="small">🎨 ${esc(e.imagery)}</p>` : ''}
        ${e.notes ? `<p class="small muted">${esc(e.notes)}</p>` : ''}
      </li>`).join('')}</ul>`;
  }

  function logForm(hid, route) {
    const h = half(hid);
    return `
    <form class="card logform" id="logform">
      <h2>📓 רישום סשן</h2>
      <div class="grid2">
        <label>חצי-שלב<select name="half">${ALL_HALVES.map((x) => `<option value="${x.id}" ${x.id === hid ? 'selected' : ''}>${x.id} · ${esc(x.title)}</option>`).join('')}</select></label>
        <label>תאריך (ערב התרגול)<input type="date" name="date" value="${practiceDay()}"></label>
        <label>מסלול<select name="route"><option value="A" ${route === 'A' ? 'selected' : ''}>A · יציאה</option><option value="B" ${route === 'B' ? 'selected' : ''}>B · שינה</option></select></label>
        <label>אינדוקציה, מעוגן לנעילה (שניות)<input type="number" name="induction" min="0" step="0.5" inputmode="decimal"></label>
      </div>
      <label class="range">עומק משוער <output>5</output><input type="range" name="depth" min="0" max="10" value="5"></label>
      <label class="range">עוצמת תחושה <output>5</output><input type="range" name="intensity" min="0" max="10" value="5"></label>
      <div class="rounds ${h.noTest ? 'dim' : ''}">
        <p>בדיקות ${h.noTest ? '<small>(בשלב הזה אין בדיקה)</small>' : ''}</p>
        ${[0, 1, 2].map((k) => `<div class="seg" data-round="${k}">סבב ${k + 1}
          ${['full', 'partial', 'none'].map((v) => `<button type="button" data-v="${v}">${R[v]}</button>`).join('')}</div>`).join('')}
      </div>
      <label>דימוי שהשתמשתי בו<input type="text" name="imagery" placeholder="למשל: שקי חול רטובים"></label>
      <label>מה עזר / מה הפריע<textarea name="notes" rows="2"></textarea></label>
      <label class="check"><input type="checkbox" name="clean" checked> הביטול והיציאה היו נקיים</label>
      <label class="check success"><input type="checkbox" name="success"> <b>הסשן עמד ביעד</b> <small id="sugg"></small></label>
      <div class="actions"><button class="btn primary" type="submit">שמור</button></div>
    </form>`;
  }

  function viewJournal() {
    const entries = state.journal.slice().reverse();
    return `
    <header class="page-head"><h1>יומן</h1><p class="lead">הרצף מחושב מכאן. כל ערב מוצלח מקרב אותך ליעד.</p></header>
    ${logForm(state.current, state.route)}
    <section class="card">
      <h2>היסטוריה <small class="muted">(${entries.length})</small></h2>
      ${entries.length ? journalList(entries) : '<p class="muted">עדיין אין רישומים. הסשן הראשון מחכה לך הערב.</p>'}
    </section>
    <section class="card">
      <h2>גיבוי</h2>
      <p class="muted small">הנתונים נשמרים רק בדפדפן הזה. כדאי לגבות מדי פעם.</p>
      <div class="actions">
        <button class="btn ghost" data-act="export">⬇ ייצוא</button>
        <label class="btn ghost">⬆ ייבוא<input type="file" accept="application/json" id="importFile" hidden></label>
        <button class="btn ghost danger" data-act="reset">איפוס הכול</button>
      </div>
    </section>`;
  }

  function viewAfterSession() {
    const { h, route } = session;
    return `
    <header class="page-head center"><div class="moon small" aria-hidden="true"></div><h1>${route === 'B' ? 'לילה טוב 🌙' : 'כל הכבוד ✨'}</h1>
    <p class="lead">${route === 'B' ? 'כבה את המסך ותן לשינה לבוא. את היומן ממלאים בבוקר.' : 'דקה אחת ליומן — ואז לשינה כרגיל.'}</p></header>
    ${route === 'B' ? '<div class="actions center"><a class="btn ghost" href="#home">סגור</a></div>' : ''}
    ${logForm(h.id, route)}`;
  }

  // ---------- basics & help ----------
  function viewBasics() {
    return `
    <header class="page-head"><h1>יסודות</h1><p class="lead">העקרונות שעליהם בנויה כל התוכנית.</p></header>
    <section class="card">
      <h2>ארבעה עקרונות</h2>
      <div class="principles">
        <div><b>1 · תחושה ← תגובה ← חוסר-יכולת</b><p>כל אזור עובר שלושה רבדים: קודם מרגישים, אחר כך משהו זז "מעצמו", ורק בסוף "מנסה — ולא מצליח, עד ש...".</p></div>
        <div><b>2 · מהקטן לגדול</b><p>עפעפיים ← שפתיים ← אצבע ← כף יד ← זרוע ← בהונות ← רגל. כל אזור חדש "שואל" מומנטום מהקודם.</p></div>
        <div><b>3 · אין בדיקה לפני רוויה</b><p><b>כלל ה-3:</b> עוצמה של 7/10 לפחות (ברגליים 8/10), 3 חזרות על הדימוי, ומשפט חיבור ("וכמו שהעיניים נעולות...").</p></div>
        <div><b>4 · ניסוח מותנה + ניסיון חצי-לב</b><p>"נשארת... <b>עד ש</b>אני מתכוון באמת". בבדיקה: 30–50% מאמץ, 3–5 שניות, ואז מפסיקים לנסות ומעמיקים.</p></div>
      </div>
    </section>
    <section class="card">
      <h2>שלד הסשן (10–15 דקות)</h2>
      <table class="tbl"><tbody>
        <tr><td>0–1</td><td><b>כוונה</b> — מטרת הערב ובחירת מסלול A/B</td></tr>
        <tr><td>1–2</td><td><b>אינדוקציה</b> — עוגן ← סגירה ← נעילה</td></tr>
        <tr><td>2–4</td><td><b>העמקה</b> — ספירה מ-10 עד 1 עם נשיפות</td></tr>
        <tr><td>4–5</td><td><b>חימום</b> — הפעלה קצרה של שלב קודם שכבר עובד</td></tr>
        <tr><td>5–11</td><td><b>עבודת השלב</b> — דימוי ← העצמה ← (בדיקה) ← ביטול, 2–3 סבבים</td></tr>
        <tr><td>11–13</td><td><b>עיגון</b> — "בכל פעם שאגע במצח..."</td></tr>
        <tr><td>13–15</td><td><b>ביטול ← מסלול A או B</b></td></tr>
      </tbody></table>
    </section>
    <section class="card">
      <h2>הערב: מתי ואיך</h2>
      <ul class="pre">
        <li>🕰️ 20–60 דקות לפני השינה, אחרי צחצוח שיניים, עם מינימום מסכים לפני.</li>
        <li>🪑 בשבוע הראשון של כל שלב: ישיבה עם גב נשען (כדי לא להירדם). אחר כך אפשר בשכיבה.</li>
        <li>🦶 בשלב הרגליים: שכיבה על הגב, רגליים ישרות. המזרן הוא "הרצפה" שלך.</li>
        <li>🍷 לא אחרי ארוחה כבדה או אלכוהול.</li>
      </ul>
      <div class="routes static">
        <div class="route"><b>A · אימון ויציאה</b><span>ספירה 1–5, עיניים פתוחות, יומן, ואז שינה. מתאים לימים 1–3 של כל שלב חדש ולימי מדידה.</span></div>
        <div class="route"><b>B · אימון ושינה</b><span>ביטול ואז גלישה לשינה. מתאים לימי חיזוק, כשהשלב כבר מוכר.</span></div>
      </div>
    </section>
    <section class="card">
      <h2>סולמות מדידה</h2>
      <ul class="pre">
        <li><b>עוצמה 0–10:</b> 0 לא מרגיש כלום · 5 ברור אבל עדין · 7 מובהק · 10 כמו אמיתי לגמרי.</li>
        <li><b>זמן:</b> "אחת-אלף, שתיים-אלף..." בלב, מסוף משפט ההפעלה ועד שהתגובה מופיעה.</li>
        <li><b>בדיקה:</b> ✅ מלאה (ניסיון של 3–5 שניות לא הצליח) · 🟡 חלקית (איטי או כבד מאוד) · ❌ זז כרגיל.</li>
        <li><b>סשן מוצלח:</b> ✅ ב-2 מתוך 3 סבבים (בשלבי תחושה: עוצמת היעד).</li>
        <li><b>🟡 זו התקדמות אמיתית</b> — הסוגסטיה עובדת, היא רק עוד לא מלאה.</li>
      </ul>
    </section>
    <section class="card">
      <h2>תבנית לניסוח סוגסטיה חדשה</h2>
      <ol class="formula">
        <li><b>בנייה:</b> "___ מרגיש ___, כמו ___ (דימוי מוחשי ורב-חושי)..."</li>
        <li><b>העצמה:</b> "...ועם כל נשיפה ___ יותר ויותר..."</li>
        <li><b>חיבור:</b> "...וכמו שהעיניים נעולות — כך ___ נעול/ה..."</li>
        <li><b>תנאי:</b> "...עד שאני מתכוון באמת ש___."</li>
        <li><b>ניסיון:</b> "אני יכול לנסות בעדינות ___... וככל שאני מנסה ___"</li>
        <li><b>העמקה:</b> "מפסיק לנסות. שוקע פי שניים עמוק."</li>
        <li><b>ביטול:</b> "אני מתכוון באמת — ___ חופשי/ה." ודימוי של שחרור (נמס, נשטף, מתפורר).</li>
      </ol>
    </section>
    ${safetyCard()}`;
  }

  const TREE = {
    start: { q: 'עברו 5 ימים או יותר בחצי-שלב בלי להגיע ליעד?', a: [['לא', 'normal'], ['כן', 'kind']] },
    normal: { r: 'זה נורמלי — חצי-שלב לוקח בדרך כלל 3–7 ימים. המשך, ובדוק שאתה רושם 🟡 כהתקדמות ולא ככישלון.' },
    kind: { q: 'מה התוצאה הטיפוסית?', a: [['אין אפילו תחושה (פחות מ-5)', 'noFeel'], ['תחושה חזקה, אבל הבדיקה ❌', 'gap'], ['🟡 עקבי, אבל לא ✅', 'partial'], ['עובד יום אחד, נעלם למחרת', 'inconsistent']] },
    noFeel: { r: `<b>בעיה של דימוי או עומק.</b><ul>
      <li>אם דימוי לא הגיע ל-5/10 אחרי 3 סשנים — <b>מחליפים אותו</b> (טבלה למטה).</li>
      <li><b>"האמת הקטנה":</b> מתחילים ממשהו נכון ("אני מרגיש את המשקל של הרגל על המזרן...") ומגבירים.</li>
      <li><b>עומק:</b> ספירה מ-20 במקום מ-10, או 3 מחזורי כניסה מחדש (1C) לפני העבודה.</li>
      <li><b>מבקר פנימי:</b> "החלק שמתבונן יכול להמשיך להתבונן — בסקרנות, מהצד".</li></ul>` },
    gap: { r: `<b>הפער בין תחושה לחוסר-יכולת</b> (הבעיה הנפוצה ברגליים). עבור על הרשימה לפי הסדר:<ol>
      <li><b>בדקת מוקדם מדי?</b> כלל ה-3: עוצמה 7/10 (ברגליים 8/10), 3 חזרות, משפט חיבור.</li>
      <li><b>ניסית חזק מדי?</b> רד ל-30%, רק 3 שניות.</li>
      <li><b>המטרה גדולה מדי?</b> במקום "להרים רגל" ← "עקב, סנטימטר אחד" ← "לכופף בהונות".</li>
      <li><b>אין משפט חיבור?</b> "וכמו שהעיניים נעולות — כך..." תן לאזור החדש לשאול מהעיניים.</li>
      <li><b>ניסוח שלילי?</b> במקום "לא יכול" ← "נשארת מחוברת... עד ש...".</li>
      <li><b>על מה הקשב?</b> בזמן הניסיון שים לב לתחושה (החול, הבטון), לא לשריר.</li>
      <li><b>ירידה מדרגה:</b> 2 ימים בחצי-השלב הקודם, ואחר כך בכל סשן: סבב קודם ✅ ומיד אחריו סבב נוכחי.</li>
      <li><b>3 כישלונות ברצף?</b> 2 ימים של תחושה בלבד, בלי שום בדיקה, כדי לנקות את ההרגל.</li></ol>` },
    partial: { r: `<b>אתה קרוב.</b><ul>
      <li>עוד 60 שניות של העצמה לפני הבדיקה.</li>
      <li>נעילה מהירה כמו בעיניים: "אחת... שתיים... נעול".</li>
      <li>עוגן כפול: מגע במצח, ואחריו מגע קל באזור עצמו, כמו "חותמת".</li>
      <li>ניסיון תחום בזמן: "מנסה... 1... 2... 3... ומפסיק".</li>
      <li>באזורים גדולים 🟡 יכול להימשך זמן מה, וזה בסדר.</li></ul>` },
    inconsistent: { r: `<b>בעיית עקביות.</b><ul>
      <li>השווה ביומן מה היה שונה בימים הטובים: שעה, עייפות, אוכל, תנוחה, דימוי.</li>
      <li>טקס פתיחה קבוע: אותו מקום, אותה תנוחה, אותו משפט כוונה.</li>
      <li>אחרי הצלחה — מעגנים ומסיימים. לא "בודקים עוד פעם אחת".</li>
      <li>יום מנוחה אחד בשבוע. לפעמים ההתקדמות "מתיישבת" בהפסקה.</li></ul>` },
  };

  function viewHelp(node = 'start') {
    const n = TREE[node] || TREE.start;
    return `
    <header class="page-head"><h1>נתקעת?</h1><p class="lead">זה חלק מהדרך. ענה על השאלות ותקבל מה לעשות.</p></header>
    <section class="card tree">
      ${n.q ? `<h2>${n.q}</h2><div class="answers">${n.a.map(([t, to]) => `<a class="btn ghost" href="#help/${to}">${t}</a>`).join('')}</div>` : `<div class="answer">${n.r}</div>`}
      ${node !== 'start' ? '<p><a class="link" href="#help">↺ להתחיל מחדש</a></p>' : ''}
    </section>
    <section class="card">
      <h2>🔁 החלפת דימוי</h2>
      <table class="tbl"><thead><tr><th>אם לא עבד</th><th>נסה</th><th>למה</th></tr></thead><tbody>
        ${SWAPS.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}
      </tbody></table>
    </section>
    <section class="card">
      <h2>🦶 ארגז הדימויים לרגליים</h2>
      <p class="muted small">בחר 1–2 דימויים שעובדים לך. לא צריך את כולם.</p>
      <div class="imagery">${IMAGERY.map((m) => `<div><b>${esc(m.name)}</b><span>${esc(m.senses)}</span><small>${esc(m.fit)}</small></div>`).join('')}</div>
    </section>
    <section class="card">
      <h2>📉 כללי ירידה וחזרה</h2>
      <table class="tbl"><tbody>
        <tr><td>5 ימים בלי שינוי</td><td>מחליפים דימוי</td></tr>
        <tr><td>7 ימים בלי שינוי</td><td>יורדים לחצי-השלב הקודם ל-2–3 ימים, ואז חוזרים</td></tr>
        <tr><td>10 ימים ומעלה</td><td>מפצלים לחלקים קטנים יותר (למשל 5D: שוק ← עד הברך ← כל הרגל)</td></tr>
        <tr><td>נסיגה אחרי מחלה, חופשה או לחץ</td><td>חוזרים 2 שלבים אחורה ל-2 ימים. זה יחזור מהר</td></tr>
        <tr><td>שלב 4 או 5 תקוע לגמרי</td><td>עוברים זמנית ל-6A (חום) ל-5 ימים, ואז חוזרים</td></tr>
      </tbody></table>
    </section>
    ${safetyCard()}`;
  }

  function safetyCard() {
    return `
    <section class="card safety">
      <h2>🛡️ בטיחות</h2>
      <ul class="pre">
        <li><b>עוצרים מיד</b> בכל אחד מאלה: סחרחורת, בחילה, דפיקות לב, קוצר נשימה, כאב, תחושת ניתוק מטרידה, פחד או זיכרון מציף.</li>
        <li><b>רק</b> במיטה או בכורסה. אף פעם לא בנהיגה, ליד מים, בעמידה, או כשאתה אחראי על מישהו.</li>
        <li>אין סוגסטיות שנוגעות בנשימה, בלב או בבליעה. כל "חוסר-יכולת" מגיע עם ביטול מותנה ברור.</li>
        <li><b>דלת חירום:</b> "בכל רגע שאני באמת צריך — אני ער ופועל מיד."</li>
        <li>זהו כלי לאימון קשב והרפיה, <b>לא תחליף לטיפול רפואי או נפשי</b>. התייעץ קודם עם רופא או מטפל אם יש אפילפסיה, רקע פסיכוטי, דיסוציאציה, PTSD, חרדה או דיכאון משמעותיים.</li>
      </ul>
      <button class="btn ghost small" data-act="stopshow">🛑 פרוטוקול עצירה</button>
    </section>`;
  }

  function viewSafetyGate() {
    return `
    <div class="overlay">
      <div class="card gate">
        <div class="moon small" aria-hidden="true"></div>
        <h2>ברוך הבא</h2>
        <p>לפני שמתחילים, כמה מילים חשובות:</p>
        <ul class="pre">
          <li>זהו כלי לאימון קשב, דמיון והרפיה — <b>לא תחליף לטיפול רפואי או נפשי</b>.</li>
          <li>מתרגלים רק במקום בטוח (מיטה או כורסה), ואף פעם לא בנהיגה או ליד מים.</li>
          <li>עוצרים מיד בכל סחרחורת, אי-נוחות או פחד. בכל מסך יש פרוטוקול עצירה.</li>
          <li>אם יש אפילפסיה, PTSD, רקע פסיכוטי או דיסוציאציה — מתייעצים קודם עם איש מקצוע.</li>
          <li>הנתונים שלך נשמרים רק בדפדפן הזה ולא נשלחים לשום מקום.</li>
        </ul>
        <div class="actions"><button class="btn primary big" data-act="ack">הבנתי, אפשר להתחיל</button></div>
      </div>
    </div>`;
  }

  // ---------- router ----------
  function setNav(name) {
    document.querySelectorAll('.bottom-nav a').forEach((a) => a.classList.toggle('on', a.dataset.nav === name));
  }

  function route() {
    const [name, arg] = location.hash.replace(/^#/, '').split('/');
    clearInterval(timerId);
    document.body.classList.toggle('in-session', name === 'session' && !!session && session.active);
    let html;
    switch (name) {
      case 'map': html = viewMap(); setNav('map'); break;
      case 'stage': html = viewStage(arg); setNav('map'); break;
      case 'session':
        if (session && session.active) { html = viewPlayer(); startTimer(); }
        else if (session && session.finished) { html = viewAfterSession(); }
        else html = viewSessionStart(arg);
        setNav('home'); break;
      case 'journal': html = viewJournal(); setNav('journal'); break;
      case 'basics': html = viewBasics(); setNav('basics'); break;
      case 'help': html = viewHelp(arg); setNav('help'); break;
      default: html = viewHome(); setNav('home');
    }
    if (!state.ackSafety) html += viewSafetyGate();
    $app.innerHTML = html;
    window.scrollTo(0, 0);
    bindForm();
  }

  function startTimer() {
    const el = () => document.getElementById('timer');
    const tick = () => { const s = Math.floor((Date.now() - session.start) / 1000); if (el()) el().textContent = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; };
    tick();
    timerId = setInterval(tick, 1000);
  }

  async function lockScreen(on) {
    try {
      if (on && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
      else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch { /* לא נתמך — לא נורא */ }
  }

  // ---------- form binding ----------
  function bindForm() {
    const f = document.getElementById('logform');
    if (!f) return;
    const rounds = ['', '', ''];
    let touched = false;
    const upd = () => {
      f.querySelectorAll('.range').forEach((l) => { l.querySelector('output').textContent = l.querySelector('input').value; });
      const h = half(f.half.value);
      f.querySelector('.rounds').classList.toggle('dim', !!h.noTest);
      const sug = suggestSuccess(h, { intensity: f.intensity.value, rounds });
      if (!touched) f.success.checked = sug;
      document.getElementById('sugg').textContent = h.noTest
        ? (h.minIntensity ? `(יעד: עוצמה ${h.minIntensity}+)` : '(לפי שיקולך)')
        : (h.softOk ? '(יעד: ✅ או 🟡 ב-2 מתוך 3)' : '(יעד: ✅ ב-2 מתוך 3)');
    };
    f.addEventListener('input', (e) => { if (e.target.name === 'success') touched = true; upd(); });
    f.addEventListener('change', upd);
    f.querySelectorAll('.seg').forEach((seg) => seg.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const k = +seg.dataset.round;
      rounds[k] = rounds[k] === b.dataset.v ? '' : b.dataset.v;
      seg.querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x.dataset.v === rounds[k]));
      upd();
    }));
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const entry = {
        id: Date.now().toString(36), date: f.date.value || practiceDay(), half: f.half.value, route: f.route.value,
        induction: f.induction.value, depth: f.depth.value, intensity: f.intensity.value, rounds: rounds.slice(),
        imagery: f.imagery.value.trim(), notes: f.notes.value.trim(), clean: f.clean.checked, success: f.success.checked,
      };
      state.journal.push(entry);
      state.journal.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
      save();
      session = null;
      toast('נשמר ✓');
      location.hash = `#stage/${entry.half}`;
    });
    upd();
  }

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 2200);
  }

  // ---------- events ----------
  document.addEventListener('change', (e) => {
    const cb = e.target.closest('[data-crit]');
    if (cb) {
      const id = location.hash.split('/')[1];
      const h = half(id);
      const arr = checksOf(h); arr[+cb.dataset.crit] = cb.checked;
      state.checks[id] = arr; save(); route(); return;
    }
    if (e.target.name === 'route' && e.target.type === 'radio') {
      state.route = e.target.value; save();
      document.querySelectorAll('.route').forEach((l) => l.classList.toggle('sel', l.contains(e.target)));
    }
    if (e.target.id === 'importFile') {
      const file = e.target.files[0]; if (!file) return;
      file.text().then((txt) => {
        try { const d = JSON.parse(txt); if (!Array.isArray(d.journal)) throw 0; state = Object.assign({}, defaults, d); save(); toast('יובא ✓'); route(); }
        catch { alert('הקובץ לא תקין.'); }
      });
    }
  });

  document.addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (del) {
      if (confirm('למחוק את הרישום?')) { state.journal = state.journal.filter((x) => x.id !== del.dataset.del); save(); route(); }
      return;
    }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    const id = location.hash.split('/')[1];
    switch (act) {
      case 'ack': state.ackSafety = true; save(); route(); break;
      case 'complete': {
        state.done[id] = practiceDay();
        const next = ALL_HALVES[idx(id) + 1];
        if (next) state.current = next.id;
        save(); toast(next ? `🎉 עוברים ל-${next.id}` : '🎉 השלמת את כל התוכנית!');
        location.hash = next ? `#stage/${next.id}` : '#map';
        break;
      }
      case 'undone': delete state.done[id]; save(); route(); break;
      case 'setcur': state.current = id; save(); toast(`השלב הנוכחי: ${id}`); route(); break;
      case 'begin': {
        const h = half(b.dataset.half);
        session = { active: true, h, route: state.route, steps: buildSteps(h, state.route), i: 0, start: Date.now() };
        lockScreen(true); route(); break;
      }
      case 'next':
        if (session.i < session.steps.length - 1) { session.i++; route(); }
        else { session.active = false; session.finished = true; lockScreen(false); route(); }
        break;
      case 'prev': if (session.i > 0) { session.i--; route(); } break;
      case 'stop': case 'stopshow': document.body.insertAdjacentHTML('beforeend', viewStop()); break;
      case 'stopclose': {
        document.getElementById('stopOverlay')?.remove();
        if (session && session.active) { session = null; lockScreen(false); location.hash = '#home'; }
        break;
      }
      case 'night': state.night = !state.night; save(); applyNight(); break;
      case 'export': {
        const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `self-hypnosis-backup-${practiceDay()}.json`; a.click();
        break;
      }
      case 'reset':
        if (confirm('למחוק את כל ההתקדמות והיומן? אי אפשר לבטל את זה.')) { localStorage.removeItem(KEY); state = { ...defaults, ackSafety: true }; save(); route(); }
        break;
    }
  });

  function applyNight() {
    document.body.classList.toggle('night', !!state.night);
    const btn = document.querySelector('[data-act="night"]');
    if (btn) btn.setAttribute('aria-pressed', String(!!state.night));
  }

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && session && session.active) lockScreen(true); });
  window.addEventListener('hashchange', () => {
    // יציאה מהנגן באמצע — הסשן נשאר פתוח עד שחוזרים ל"סשן"
    route();
  });
  applyNight();
  route();
})();
