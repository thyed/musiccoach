/* Oberfläche: Startseite, Kapitel, Quiz und Ergebnis. */
(() => {
  const { CHAPTERS, MIX, stepName, MAX_STEP, shuffle } = Content;

  const PLAYER = 'Lina';
  const ROUND = 10;
  const STORE = 'notentrainer-v1';
  const GOOD = '#2b8a3e';
  const BAD = '#d6336c';
  const ACCENT = '#5b3fd6';

  const app = document.getElementById('app');
  let state = load();
  let quiz = null;
  Sound.setEnabled(state.sound);

  // ---------- Speicher ----------
  function load() {
    const fresh = { stars: {}, sound: true };
    try {
      return { ...fresh, ...JSON.parse(localStorage.getItem(STORE) || '{}') };
    } catch (e) {
      return fresh;
    }
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* privater Modus */ }
  }

  // ---------- Helfer ----------
  const allExercises = () => [...CHAPTERS.flatMap((c) => c.exercises), MIX];
  const starsOf = (id) => state.stars[id] || 0;
  const totalStars = () => allExercises().reduce((s, e) => s + starsOf(e.id), 0);
  const maxStars = () => allExercises().length * 3;
  const starsFor = (correct) => (correct >= 9 ? 3 : correct >= 7 ? 2 : correct >= 5 ? 1 : 0);

  function starIcons(count, max = 3) {
    let out = '';
    for (let i = 0; i < max; i++) out += `<span class="star${i < count ? ' on' : ''}">★</span>`;
    return `<span class="stars" aria-label="${count} von ${max} Sternen">${out}</span>`;
  }

  function drawFigure(el, figure, scale) {
    if (!figure) return null;
    if (figure.html) { el.innerHTML = figure.html; return null; }
    try {
      return Notation.draw(el, { ...figure.spec, scale: figure.spec.scale || scale });
    } catch (err) {
      console.error('Notenbild konnte nicht gezeichnet werden', figure.spec, err);
      el.textContent = 'Das Notenbild konnte nicht gezeichnet werden.';
      return null;
    }
  }

  function topBar(backLabel, backAction) {
    return `<header class="top">
      ${backLabel
        ? `<button class="ghost-btn" data-act="${backAction}">← ${backLabel}</button>`
        : '<div class="brand"><span class="logo">♪</span>Notentrainer</div>'}
      <div class="top-right">
        <span class="total" title="Gesammelte Sterne"><span class="star on">★</span> ${totalStars()} / ${maxStars()}</span>
        <button class="ghost-btn" data-act="sound" aria-pressed="${state.sound}">Töne: ${state.sound ? 'an' : 'aus'}</button>
      </div>
    </header>`;
  }

  function show(html) {
    Sound.stop();
    app.innerHTML = html;
    window.scrollTo(0, 0);
  }

  // ---------- Startseite ----------
  function showHome() {
    quiz = null;
    const cards = CHAPTERS.map((c, i) => {
      const got = c.exercises.reduce((s, e) => s + starsOf(e.id), 0);
      return `<button class="chapter-card" data-chapter="${c.id}" style="--c:${c.color}">
        <span class="badge">${i + 1}</span>
        <span class="card-text"><b>${c.title}</b><small>${c.sub}</small></span>
        ${starIcons(got, c.exercises.length * 3)}
      </button>`;
    }).join('');

    show(`${topBar()}
      <section class="hello">
        <h1>Hallo ${PLAYER}!</h1>
        <p>Was möchtest du heute üben? Lies dir erst die Erklärung durch und sammle dann Sterne.</p>
      </section>
      <div class="chapters">${cards}</div>
      <button class="mix-card" data-act="mix">
        <span class="card-text"><b>${MIX.title}</b><small>${MIX.sub} – ${ROUND} Aufgaben bunt gemischt</small></span>
        ${starIcons(starsOf(MIX.id))}
      </button>
      <footer class="foot"><button class="link-btn" data-act="reset">Fortschritt zurücksetzen</button></footer>`);
  }

  // ---------- Kapitelseite ----------
  function exerciseButtons(chapter) {
    return `<div class="exercises">${chapter.exercises.map((e) => `
      <button class="exercise" data-exercise="${e.id}" style="--c:${chapter.color}">
        <span class="card-text"><b>${e.title}</b><small>${e.sub}</small></span>
        ${starIcons(starsOf(e.id))}
        <span class="go">Los!</span>
      </button>`).join('')}</div>`;
  }

  function showChapter(id) {
    quiz = null;
    const chapter = CHAPTERS.find((c) => c.id === id);
    const index = CHAPTERS.indexOf(chapter);
    const sections = chapter.learn.map((sec, s) => `
      <section class="learn-sec">
        <h3>${sec.h}</h3>
        ${sec.html || ''}
        ${sec.figs ? `<div class="figs">${sec.figs.map((f, i) => `
          <figure><div class="paper" data-fig="${s}-${i}"></div>${f.cap ? `<figcaption>${f.cap}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
      </section>`).join('');

    show(`${topBar('Übersicht', 'home')}
      <section class="chapter-hero" style="--c:${chapter.color}">
        <span class="badge">${index + 1}</span>
        <div><h1>${chapter.title}</h1><p>${chapter.sub}</p></div>
      </section>
      <h2>Üben</h2>
      ${exerciseButtons(chapter)}
      <h2>Das musst du wissen</h2>
      <article class="learn" style="--c:${chapter.color}">${sections}</article>
      <h2>Bereit? Dann los!</h2>
      ${exerciseButtons(chapter)}`);

    app.querySelectorAll('[data-fig]').forEach((el) => {
      const [s, i] = el.dataset.fig.split('-').map(Number);
      drawFigure(el, chapter.learn[s].figs[i], 1.5);
    });
  }

  // ---------- Quiz ----------
  function buildRound(gens) {
    let order = [];
    while (order.length < ROUND) order = order.concat(shuffle(gens));
    const questions = [];
    for (let i = 0; i < ROUND; i++) {
      let q;
      let tries = 0;
      do { q = order[i](); tries++; }
      while (tries < 15 && questions.slice(-4).some((p) => p.id === q.id));
      questions.push(q);
    }
    return questions;
  }

  function startQuiz(exercise, chapter) {
    quiz = {
      exercise, chapter,
      questions: buildRound(exercise.gens),
      index: 0, correct: 0, answered: false,
    };
    showQuestion();
  }

  function showQuestion() {
    const q = quiz.questions[quiz.index];
    quiz.answered = false;
    const color = quiz.chapter ? quiz.chapter.color : ACCENT;
    const percent = Math.round((quiz.index / ROUND) * 100);

    show(`<div class="quiz" style="--c:${color}">
      <header class="quiz-top">
        <button class="ghost-btn" data-act="quit" aria-label="Übung beenden">✕</button>
        <div class="progress" role="progressbar" aria-valuenow="${quiz.index}" aria-valuemax="${ROUND}">
          <span style="width:${percent}%"></span>
        </div>
        <span class="count">${quiz.index + 1} / ${ROUND}</span>
      </header>
      <p class="quiz-title">${quiz.exercise.title}</p>
      <h1 class="prompt">${q.prompt}</h1>
      <div class="stage"></div>
      <div class="feedback" hidden></div>
    </div>`);

    const stage = app.querySelector('.stage');
    if (q.type === 'place') renderPlace(q, stage);
    else renderChoice(q, stage);
  }

  function listenButton(q, parent) {
    if (!q.sound) return;
    const btn = document.createElement('button');
    btn.className = 'listen';
    btn.innerHTML = '<span aria-hidden="true">▶</span> Anhören';
    btn.addEventListener('click', () => Sound.play(q.sound));
    parent.appendChild(btn);
  }

  function renderChoice(q, stage) {
    if (q.figure) {
      const paper = document.createElement('div');
      paper.className = 'paper figure';
      stage.appendChild(paper);
      drawFigure(paper, q.figure, 2);
    }
    listenButton(q, stage);

    const options = q.fixed ? q.options : shuffle(q.options);
    const pictures = options.some((o) => o.spec);
    const longest = Math.max(...options.map((o) => (o.text || '').length));
    const cols = q.cols || (pictures ? Math.min(options.length, 4) : longest > 20 ? 1 : 2);

    const grid = document.createElement('div');
    grid.className = 'options' + (pictures ? ' pictures' : '');
    grid.style.setProperty('--cols', cols);
    stage.appendChild(grid);

    options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.className = 'option';
      btn.dataset.index = i;
      grid.appendChild(btn);
      if (opt.spec) drawFigure(btn, { spec: opt.spec }, 1.4);
      else if (opt.html) btn.innerHTML = opt.html;
      else btn.textContent = opt.text;
      btn.addEventListener('click', () => {
        if (quiz.answered) return;
        grid.querySelectorAll('.option').forEach((b, j) => {
          b.disabled = true;
          if (options[j].correct) b.classList.add('correct');
        });
        if (!opt.correct) btn.classList.add('wrong');
        finishQuestion(!!opt.correct, q);
      });
    });
  }

  function renderPlace(q, stage) {
    const paper = document.createElement('div');
    paper.className = 'paper figure place';
    stage.appendChild(paper);

    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = 'Tippe auf eine Linie oder in einen Zwischenraum. Du kannst die Note noch verschieben.';
    stage.appendChild(hint);

    const check = document.createElement('button');
    check.className = 'primary';
    check.textContent = 'Prüfen';
    check.disabled = true;
    stage.appendChild(check);

    let placed = null;
    let hover = null;
    let view = null;

    const whole = (step, color, label) => ({
      keys: [Notation.stepToKey(step)], dur: 'w', color,
      ...(label ? { label: stepName(step), labelColor: color } : {}),
    });

    function redraw(notes) {
      if (!notes) {
        const step = hover !== null ? hover : placed;
        notes = step === null ? [] : [whole(step, step === placed ? ACCENT : '#b9aef0')];
      }
      view = Notation.draw(paper, { notes, width: 170, height: 142, scale: 2.8 });
    }
    const stepAt = (ev) => Math.max(0, Math.min(MAX_STEP, view.stepFromClientY(ev.clientY)));

    paper.addEventListener('pointermove', (ev) => {
      if (quiz.answered || ev.pointerType !== 'mouse') return;
      const step = stepAt(ev);
      if (step !== hover) { hover = step; redraw(); }
    });
    paper.addEventListener('pointerleave', () => {
      if (quiz.answered || hover === null) return;
      hover = null;
      redraw();
    });
    paper.addEventListener('pointerdown', (ev) => {
      if (quiz.answered) return;
      placed = stepAt(ev);
      hover = null;
      check.disabled = false;
      redraw();
      Sound.play([{ key: Notation.stepToKey(placed), beats: 1 }]);
    });

    check.addEventListener('click', () => {
      if (quiz.answered || placed === null) return;
      const right = placed === q.target;
      redraw(right
        ? [whole(placed, GOOD, true)]
        : [whole(placed, BAD, true), whole(q.target, GOOD, true)]);
      check.remove();
      hint.remove();
      finishQuestion(right, q, right ? '' : `Du hast das ${stepName(placed)} gesetzt. `);
    });

    redraw();
  }

  const PRAISE = ['Richtig!', 'Super!', 'Genau!', 'Klasse!', 'Stimmt!', 'Sehr gut!'];

  function finishQuestion(right, q, prefix = '') {
    quiz.answered = true;
    if (right) quiz.correct++;
    Sound.effect(right ? 'right' : 'wrong');

    const last = quiz.index === ROUND - 1;
    const box = app.querySelector('.feedback');
    box.className = 'feedback ' + (right ? 'good' : 'bad');
    box.innerHTML = `
      <div class="feedback-text">
        <b>${right ? PRAISE[Math.floor(Math.random() * PRAISE.length)] : 'Nicht ganz.'}</b>
        <p>${prefix}${q.explain || ''}</p>
      </div>
      <button class="primary" data-act="next">${last ? 'Ergebnis ansehen' : 'Weiter'}</button>`;
    box.hidden = false;
    box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    box.querySelector('button').focus({ preventScroll: true });
  }

  function nextQuestion() {
    if (!quiz || !quiz.answered) return;
    quiz.index++;
    if (quiz.index >= ROUND) showResult();
    else showQuestion();
  }

  // ---------- Ergebnis ----------
  function showResult() {
    const { exercise, chapter, correct } = quiz;
    const stars = starsFor(correct);
    const before = starsOf(exercise.id);
    if (stars > before) { state.stars[exercise.id] = stars; save(); }

    const message = [
      'Das war noch schwierig. Schau dir die Erklärung noch einmal an und probiere es dann wieder!',
      'Ein guter Anfang! Mit etwas Übung schaffst du den nächsten Stern.',
      'Gut gemacht! Da sitzt schon ganz viel.',
      correct === ROUND ? 'Perfekt – alles richtig!' : 'Großartig! Das kannst du richtig gut.',
    ][stars];

    const finished = quiz;
    quiz = null;
    show(`${topBar()}
      <section class="result" style="--c:${chapter ? chapter.color : ACCENT}">
        <p class="quiz-title">${exercise.title}</p>
        <div class="big-stars">${starIcons(stars)}</div>
        <h1>${correct} von ${ROUND} richtig</h1>
        <p>${message}</p>
        ${stars > before ? '<p class="record">Neuer Rekord für diese Übung!</p>' : ''}
        <div class="result-actions">
          <button class="primary" data-act="again">Nochmal üben</button>
          ${chapter ? '<button class="secondary" data-act="chapter">Zur Erklärung</button>' : ''}
          <button class="secondary" data-act="home">Zur Übersicht</button>
        </div>
      </section>`);
    app.lastQuiz = finished;
    if (stars > 0) Sound.effect('win');
  }

  // ---------- Ereignisse ----------
  app.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act], [data-chapter], [data-exercise]');
    if (!el) return;

    if (el.dataset.chapter) return showChapter(el.dataset.chapter);
    if (el.dataset.exercise) {
      const chapter = CHAPTERS.find((c) => c.exercises.some((e) => e.id === el.dataset.exercise));
      return startQuiz(chapter.exercises.find((e) => e.id === el.dataset.exercise), chapter);
    }

    switch (el.dataset.act) {
      case 'home': return showHome();
      case 'mix': return startQuiz(MIX, null);
      case 'next': return nextQuestion();
      case 'quit':
        return quiz.chapter ? showChapter(quiz.chapter.id) : showHome();
      case 'again':
        return startQuiz(app.lastQuiz.exercise, app.lastQuiz.chapter);
      case 'chapter':
        return showChapter(app.lastQuiz.chapter.id);
      case 'sound':
        state.sound = !state.sound;
        Sound.setEnabled(state.sound);
        save();
        el.textContent = 'Töne: ' + (state.sound ? 'an' : 'aus');
        el.setAttribute('aria-pressed', state.sound);
        return undefined;
      case 'reset':
        if (window.confirm('Wirklich alle Sterne löschen und von vorne anfangen?')) {
          state.stars = {};
          save();
          showHome();
        }
        return undefined;
      default: return undefined;
    }
  });

  // Tastatur: Zahlen wählen eine Antwort, Enter geht weiter.
  document.addEventListener('keydown', (ev) => {
    if (!quiz || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (quiz.answered) {
      if (ev.key === 'Enter') { ev.preventDefault(); nextQuestion(); }
      return;
    }
    if (/^[1-9]$/.test(ev.key)) {
      const btn = app.querySelectorAll('.option')[Number(ev.key) - 1];
      if (btn) btn.click();
    }
  });

  showHome();
})();
