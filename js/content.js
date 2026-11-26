/* Lerninhalte und Aufgaben-Generatoren.
 *
 * Eine Aufgabe (Multiple Choice):
 *   { id, prompt, figure?: {spec}|{html}, options: [{text|html|spec, correct?}],
 *     fixed?: true (Reihenfolge behalten), cols?, explain, sound? }
 * Eine Setz-Aufgabe: { type:'place', id, prompt, target (Tonstufe), explain }
 */
const Content = (() => {
  // ---------- kleine Helfer ----------
  const rnd = (n) => Math.floor(Math.random() * n);
  const pick = (arr) => arr[rnd(arr.length)];
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const BEATS = { w: 4, h: 2, q: 1, 8: 0.5, 16: 0.25 };
  const noteBeats = (n) => BEATS[n.dur] * (n.dots ? 1.5 : 1);

  function num(v) {
    const whole = Math.floor(v);
    const frac = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[v - whole] || '';
    return (whole || !frac ? String(whole) : '') + frac;
  }
  const beatsText = (v) => num(v) + (v <= 1 ? ' Schlag' : ' Schläge');

  const N = (step, dur, extra = {}) => ({ keys: [Notation.stepToKey(step)], dur, ...extra });
  const K = (key, dur, extra = {}) => ({ keys: [key], dur, ...extra });
  const R = (dur) => ({ rest: true, dur });
  const BAR = { bar: true };

  // Notenbeispiel → Tonfolge zum Anhören
  function seqOf(spec) {
    const tiedInto = {};
    (spec.ties || []).forEach(([a, b]) => { tiedInto[b] = a; });
    const seq = [];
    const at = {};
    spec.notes.forEach((n, i) => {
      if (n.bar) return;
      const first = at[tiedInto[i]];
      if (first) { first.beats += noteBeats(n); at[i] = first; return; }
      const item = {
        key: n.rest || n.ghost ? null : n.keys[0],
        beats: noteBeats(n),
        short: n.art === 'staccato',
      };
      at[i] = item;
      seq.push(item);
    });
    return seq;
  }

  function mc(id, prompt, correct, wrongs, explain, extra = {}) {
    return {
      id, prompt, explain,
      options: [{ text: correct, correct: true }, ...wrongs.map((text) => ({ text }))],
      ...extra,
    };
  }

  function numOptions(correct, pool, fmt = num) {
    const others = shuffle(pool.filter((v) => v !== correct)).slice(0, 3);
    return [...others, correct]
      .sort((a, b) => a - b)
      .map((v) => ({ text: fmt(v), correct: v === correct }));
  }

  // ---------- Notennamen ----------
  const LETTER = ['c', 'd', 'e', 'f', 'g', 'a', 'h'];
  const stepName = (step) => LETTER[step % 7] + (step >= 7 ? '″' : '′');
  const POSITION = [
    'auf der Hilfslinie unter dem Notensystem',
    'direkt unter der 1. Linie',
    'auf der 1. Linie',
    'im 1. Zwischenraum',
    'auf der 2. Linie',
    'im 2. Zwischenraum',
    'auf der 3. Linie',
    'im 3. Zwischenraum',
    'auf der 4. Linie',
    'im 4. Zwischenraum',
    'auf der 5. Linie',
    'direkt über der 5. Linie',
    'auf der Hilfslinie über dem Notensystem',
  ];
  const MAX_STEP = POSITION.length - 1;

  function positionHint(step) {
    if (step >= 2 && step <= 10 && step % 2 === 0) {
      return ' Merkspruch für die Linien: <b>E</b>s <b>G</b>eht <b>H</b>urtig <b>D</b>urch <b>F</b>leiß.';
    }
    if (step >= 3 && step <= 9) {
      return ' Die Zwischenräume ergeben von unten nach oben das Wort <b>FACE</b>.';
    }
    return '';
  }

  const readNote = (maxStep, cols) => () => {
    const step = rnd(maxStep + 1);
    const key = Notation.stepToKey(step);
    const options = [];
    for (let i = 0; i <= maxStep; i++) options.push({ text: stepName(i), correct: i === step });
    return {
      id: 'read-' + step,
      prompt: 'Wie heißt diese Note?',
      figure: { spec: { notes: [K(key, pick(['w', 'h', 'q']))], scale: 2.2 } },
      options, fixed: true, cols,
      explain: `Die Note liegt ${POSITION[step]} – das ist das <b>${stepName(step)}</b>.${positionHint(step)}`,
      sound: [{ key, beats: 2 }],
    };
  };

  const placeNote = () => {
    const step = rnd(MAX_STEP + 1);
    return {
      type: 'place',
      id: 'place-' + step,
      prompt: `Setze die Note <b>${stepName(step)}</b> ins Notensystem.`,
      target: step,
      explain: `Das <b>${stepName(step)}</b> liegt ${POSITION[step]}.${positionHint(step)}`,
    };
  };

  // ---------- Notenwerte ----------
  const KINDS = [
    { id: 'w', dur: 'w', beats: 4, name: 'Ganze Note', rest: 'Ganze Pause',
      look: 'hohler Kopf ohne Hals', restLook: 'ein Balken, der unter der 4. Linie hängt' },
    { id: 'h', dur: 'h', beats: 2, name: 'Halbe Note', rest: 'Halbe Pause',
      look: 'hohler Kopf mit Hals', restLook: 'ein Balken, der auf der 3. Linie liegt' },
    { id: 'q', dur: 'q', beats: 1, name: 'Viertelnote', rest: 'Viertelpause',
      look: 'ausgefüllter Kopf mit Hals', restLook: 'ein Zickzack-Zeichen' },
    { id: '8', dur: '8', beats: 0.5, name: 'Achtelnote', rest: 'Achtelpause',
      look: 'ausgefüllter Kopf, Hals und ein Fähnchen', restLook: 'ein schräger Strich mit einem Häkchen' },
    { id: '16', dur: '16', beats: 0.25, name: 'Sechzehntelnote', rest: 'Sechzehntelpause',
      look: 'ausgefüllter Kopf, Hals und zwei Fähnchen', restLook: 'ein schräger Strich mit zwei Häkchen' },
  ];
  const DOTTED = [
    { id: 'hd', dur: 'h', dots: 1, beats: 3, name: 'Punktierte Halbe', calc: '2 + 1 = 3' },
    { id: 'qd', dur: 'q', dots: 1, beats: 1.5, name: 'Punktierte Viertel', calc: '1 + ½ = 1½' },
  ];
  const ALL_KINDS = [...KINDS, ...DOTTED];
  const kindById = (id) => ALL_KINDS.find((k) => k.id === id);

  const kindNote = (kind, key = 'a/4') => K(key, kind.dur, kind.dots ? { dots: kind.dots } : {});
  const kindSpec = (kind, key, scale) => ({ notes: [kindNote(kind, key)], scale });
  const restSpec = (kind, scale) => ({ notes: [R(kind.dur)], scale });

  function kindExplain(kind) {
    if (kind.dots) {
      return `Das ist eine <b>${kind.name}</b>. Der Punkt verlängert die Note um die Hälfte: ${kind.calc} Schläge.`;
    }
    return `Das ist eine <b>${kind.name}</b> (${kind.look}). Sie dauert ${beatsText(kind.beats)}.`;
  }

  const valueName = () => {
    const kind = pick(ALL_KINDS);
    const key = pick(['g/4', 'a/4', 'c/5']);
    const wrong = shuffle(ALL_KINDS.filter((k) => k !== kind)).slice(0, 3);
    return {
      id: 'vname-' + kind.id,
      prompt: 'Wie heißt diese Note?',
      figure: { spec: kindSpec(kind, key, 2.2) },
      options: [kind, ...wrong].map((k) => ({ text: k.name, correct: k === kind })),
      explain: kindExplain(kind),
    };
  };

  const valueBeats = () => {
    const kind = pick(ALL_KINDS);
    return {
      id: 'vbeats-' + kind.id,
      prompt: 'Wie viele Schläge dauert diese Note?',
      figure: { spec: kindSpec(kind, pick(['g/4', 'a/4', 'c/5']), 2.2) },
      options: numOptions(kind.beats, [0.25, 0.5, 1, 1.5, 2, 3, 4]),
      fixed: true,
      explain: kindExplain(kind),
    };
  };

  const valuePicture = () => {
    const kind = pick(ALL_KINDS);
    const wrong = shuffle(ALL_KINDS.filter((k) => k !== kind)).slice(0, 3);
    return {
      id: 'vpic-' + kind.id,
      prompt: `Welche Note ist eine <b>${kind.name}</b>?`,
      options: [kind, ...wrong].map((k) => ({ spec: kindSpec(k, 'a/4', 1.5), correct: k === kind })),
      explain: kind.dots
        ? `Die ${kind.name} erkennst du am Punkt hinter dem Notenkopf. Sie dauert ${beatsText(kind.beats)}.`
        : `Die ${kind.name} erkennst du so: ${kind.look}. Sie dauert ${beatsText(kind.beats)}.`,
    };
  };

  const FITS = [
    ['q', 'w', 4], ['q', 'h', 2], ['h', 'w', 2], ['8', 'q', 2],
    ['8', 'h', 4], ['8', 'w', 8], ['16', 'q', 4], ['16', '8', 2], ['q', 'hd', 3],
  ];
  const PLURAL = { h: 'Halbe Noten', q: 'Viertelnoten', 8: 'Achtelnoten', 16: 'Sechzehntelnoten' };
  const valueFits = () => {
    const [smallId, bigId, count] = pick(FITS);
    const big = kindById(bigId);
    return {
      id: `vfit-${smallId}-${bigId}`,
      prompt: `Wie viele <b>${PLURAL[smallId]}</b> passen in diese Note?`,
      figure: { spec: kindSpec(big, 'a/4', 2.2) },
      options: numOptions(count, [2, 3, 4, 6, 8]),
      fixed: true,
      explain: `Die ${big.name} dauert ${beatsText(big.beats)}, eine ${kindById(smallId).name} `
        + `${beatsText(kindById(smallId).beats)}. Also passen genau <b>${count}</b> hinein.`,
    };
  };

  const valueCompare = () => {
    const longest = Math.random() < 0.5;
    const three = shuffle(ALL_KINDS).slice(0, 3);
    const sorted = three.slice().sort((a, b) => a.beats - b.beats);
    const answer = longest ? sorted[2] : sorted[0];
    return {
      id: 'vcmp-' + three.map((k) => k.id).sort().join('') + longest,
      prompt: `Welche Note klingt am <b>${longest ? 'längsten' : 'kürzesten'}</b>?`,
      options: three.map((k) => ({ spec: kindSpec(k, 'a/4', 1.5), correct: k === answer })),
      explain: sorted.map((k) => `${k.name}: ${beatsText(k.beats)}`).join(' · ')
        + `. Am ${longest ? 'längsten' : 'kürzesten'} klingt also die <b>${answer.name}</b>.`,
    };
  };

  const SUMS = [
    ['h', 'q'], ['q', 'q'], ['h', 'h'], ['q', '8', '8'], ['h', 'q', 'q'],
    ['q', 'q', 'q'], ['hd', 'q'], ['w', 'h'], ['h', '8', '8'], ['w', 'q'], ['hd', 'h'],
  ];
  const valueSum = () => {
    const ids = pick(SUMS);
    let step = 3 + rnd(4);
    const notes = ids.map((id) => {
      step = clamp(step + rnd(3) - 1, 2, 8);
      return kindNote(kindById(id), Notation.stepToKey(step));
    });
    const total = notes.reduce((s, n) => s + noteBeats(n), 0);
    const spec = { notes, scale: 2 };
    return {
      id: 'vsum-' + ids.join('-'),
      prompt: 'Wie viele Schläge dauern diese Noten <b>zusammen</b>?',
      figure: { spec },
      options: numOptions(total, [2, 3, 4, 5, 6, 7]),
      fixed: true,
      explain: `Zähle zusammen: ${notes.map((n) => num(noteBeats(n))).join(' + ')} = <b>${beatsText(total)}</b>.`,
      sound: seqOf(spec),
    };
  };

  // ---------- Pausen ----------
  const restName = () => {
    const kind = pick(KINDS);
    return {
      id: 'rname-' + kind.id,
      prompt: 'Wie heißt diese Pause?',
      figure: { spec: restSpec(kind, 2.2) },
      options: shuffle(KINDS.filter((k) => k !== kind)).slice(0, 3).concat(kind)
        .map((k) => ({ text: k.rest, correct: k === kind })),
      explain: `Das ist eine <b>${kind.rest}</b>: ${kind.restLook}. Sie dauert ${beatsText(kind.beats)}.`,
    };
  };

  const restBeats = () => {
    const kind = pick(KINDS);
    return {
      id: 'rbeats-' + kind.id,
      prompt: 'Wie viele Schläge dauert diese Pause?',
      figure: { spec: restSpec(kind, 2.2) },
      options: numOptions(kind.beats, [0.25, 0.5, 1, 2, 3, 4]),
      fixed: true,
      explain: `Das ist eine <b>${kind.rest}</b>. Sie dauert so lange wie die ${kind.name}: ${beatsText(kind.beats)}.`,
    };
  };

  const restPicture = () => {
    const kind = pick(KINDS);
    const wrong = shuffle(KINDS.filter((k) => k !== kind)).slice(0, 3);
    return {
      id: 'rpic-' + kind.id,
      prompt: `Welche Pause ist eine <b>${kind.rest}</b>?`,
      options: [kind, ...wrong].map((k) => ({ spec: restSpec(k, 1.5), correct: k === kind })),
      explain: `Die ${kind.rest} erkennst du so: ${kind.restLook}.`,
    };
  };

  const restMatch = () => {
    const kind = pick(KINDS);
    const wrong = shuffle(KINDS.filter((k) => k !== kind)).slice(0, 3);
    const noteGiven = Math.random() < 0.5;
    return {
      id: 'rmatch-' + kind.id + noteGiven,
      prompt: noteGiven
        ? 'Welche Pause dauert genauso lange wie diese Note?'
        : 'Welche Note dauert genauso lange wie diese Pause?',
      figure: { spec: noteGiven ? kindSpec(kind, 'a/4', 2.2) : restSpec(kind, 2.2) },
      options: [kind, ...wrong].map((k) => ({
        spec: noteGiven ? restSpec(k, 1.5) : kindSpec(k, 'a/4', 1.5),
        correct: k === kind,
      })),
      explain: `${kind.name} und ${kind.rest} gehören zusammen – beide dauern ${beatsText(kind.beats)}.`,
    };
  };

  const REST_SUMS = [['q', 'q'], ['h', 'q'], ['h', 'h'], ['w', 'q'], ['q', '8', '8'], ['w', 'h'], ['h', 'q', 'q']];
  const restSum = () => {
    const ids = pick(REST_SUMS);
    const notes = ids.map((id) => R(id));
    const total = notes.reduce((s, n) => s + noteBeats(n), 0);
    return {
      id: 'rsum-' + ids.join('-'),
      prompt: 'Wie viele Schläge ist es hier insgesamt <b>still</b>?',
      figure: { spec: { notes, scale: 2 } },
      options: numOptions(total, [2, 3, 4, 5, 6]),
      fixed: true,
      explain: `Zähle die Pausen zusammen: ${notes.map((n) => num(noteBeats(n))).join(' + ')} = <b>${beatsText(total)}</b>.`,
    };
  };

  const REST_FACTS = [
    mc('rfact-hang', 'Welche Pause <b>hängt</b> unter der Linie?', 'Die Ganze Pause',
      ['Die Halbe Pause', 'Die Viertelpause', 'Die Achtelpause'],
      'Die <b>Ganze Pause hängt</b> unter der 4. Linie. Die Halbe Pause liegt auf der 3. Linie – wie ein Hut.',
      { figure: { spec: { notes: [R('w')], scale: 2.2 } } }),
    mc('rfact-hat', 'Welche Pause liegt wie ein <b>Hut</b> auf der Linie?', 'Die Halbe Pause',
      ['Die Ganze Pause', 'Die Viertelpause', 'Die Sechzehntelpause'],
      'Die <b>Halbe Pause liegt</b> auf der 3. Linie. Die Ganze Pause hängt unter der 4. Linie.',
      { figure: { spec: { notes: [R('h')], scale: 2.2 } } }),
    mc('rfact-meaning', 'Was machst du bei einer Pause?', 'Ich spiele oder singe nichts, zähle aber weiter',
      ['Ich höre auf zu zählen', 'Ich spiele besonders leise', 'Ich wiederhole die letzte Note'],
      'In einer Pause ist es still – aber der Takt läuft weiter. Darum zählst du die Pause genau mit.'),
  ];
  const restFact = () => pick(REST_FACTS);

  // ---------- Takt ----------
  // Füllt eine Anzahl Schläge mit zufälligen Notengruppen.
  function randomMeasure(beats, allowRests = true) {
    const groups = [];
    let left = beats;
    let step = 3 + rnd(4);
    const next = () => { step = clamp(step + rnd(5) - 2, 2, 9); return step; };
    while (left > 0) {
      const c = ['q', 'q', 'q', 'q', '88', '88'];
      if (left >= 4) c.push('w');
      if (left >= 3) c.push('hd');
      if (left >= 2) c.push('h', 'h', 'h');
      if (allowRests) { c.push('qr'); if (left >= 2) c.push('hr'); }
      const kind = pick(c);
      if (kind === '88') groups.push({ beats: 1, notes: [N(next(), '8'), N(next(), '8')] });
      else if (kind === 'qr') groups.push({ beats: 1, rest: true, notes: [R('q')] });
      else if (kind === 'hr') groups.push({ beats: 2, rest: true, notes: [R('h')] });
      else if (kind === 'hd') groups.push({ beats: 3, notes: [N(next(), 'h', { dots: 1 })] });
      else groups.push({ beats: BEATS[kind], notes: [N(next(), kind)] });
      left -= groups[groups.length - 1].beats;
    }
    return groups;
  }
  const flat = (groups) => groups.flatMap((g) => g.notes);
  const countUp = (notes) => notes.filter((n) => !n.bar).map((n) => num(noteBeats(n))).join(' + ');

  const taktWhich = () => {
    const beats = pick([2, 3, 4]);
    let groups;
    do { groups = randomMeasure(beats); } while (groups.every((g) => g.rest));
    const spec = { notes: flat(groups), scale: 2 };
    return {
      id: 'twhich-' + beats + '-' + groups.length + '-' + rnd(1000),
      prompt: 'Welche Taktart passt zu diesem Takt?',
      figure: { spec },
      options: [2, 3, 4].map((b) => ({ text: `${b}/4-Takt`, correct: b === beats })),
      fixed: true, cols: 3,
      explain: `Zähle die Schläge: ${countUp(spec.notes)} = ${beats}. Das ist ein <b>${beats}/4-Takt</b>.`,
      sound: seqOf(spec),
    };
  };

  const taktMissing = () => {
    const beats = pick([2, 3, 3, 4, 4]);
    let groups;
    do { groups = randomMeasure(beats, false); }
    while (groups.length < 2 || groups[groups.length - 1].beats > 3);
    const last = groups.pop();
    const missing = kindById({ 1: 'q', 2: 'h', 3: 'hd' }[last.beats]);
    const there = flat(groups);
    const ghost = { ghost: true, dur: missing.dur, dots: missing.dots || 0, label: '?' };
    const pool = [kindById('w'), kindById('h'), kindById('q'), kindById('8'), kindById('hd')];
    const wrong = shuffle(pool.filter((k) => k !== missing)).slice(0, 3);
    return {
      id: 'tmiss-' + beats + '-' + missing.id + '-' + rnd(1000),
      prompt: 'Der Takt ist noch nicht voll. Welche Note fehlt am Ende?',
      figure: { spec: { notes: [...there, ghost], time: `${beats}/4`, scale: 2 } },
      options: [missing, ...wrong].map((k) => ({ spec: kindSpec(k, 'a/4', 1.4), correct: k === missing })),
      explain: `Ein ${beats}/4-Takt hat ${beats} Schläge. Bisher sind es ${countUp(there)}`
        + `${there.length > 1 ? ' = ' + num(beats - last.beats) : ''}. `
        + `Es fehlt also noch ${beatsText(last.beats)}: die <b>${missing.name}</b>.`,
    };
  };

  const taktFull = () => {
    const beats = pick([2, 3, 4]);
    const delta = pick([0, 0, -1, 1]);
    const spec = { notes: flat(randomMeasure(beats + delta)), time: `${beats}/4`, scale: 2 };
    const answers = [
      ['Ja, der Takt ist genau voll', 0],
      ['Nein, es fehlt etwas', -1],
      ['Nein, es ist zu viel drin', 1],
    ];
    return {
      id: 'tfull-' + beats + delta + '-' + rnd(1000),
      prompt: 'Ist dieser Takt richtig gefüllt?',
      figure: { spec },
      options: answers.map(([text, d]) => ({ text, correct: d === delta })),
      fixed: true, cols: 1,
      explain: `In einen ${beats}/4-Takt gehören genau ${beats} Schläge. Hier sind es ${countUp(spec.notes)}`
        + ` = ${num(beats + delta)}. `
        + (delta === 0 ? 'Der Takt ist <b>genau voll</b>.' : delta < 0 ? 'Es <b>fehlt</b> also 1 Schlag.' : 'Das ist 1 Schlag <b>zu viel</b>.'),
    };
  };

  const taktCount = () => {
    const beats = pick([2, 3]);
    const count = 2 + rnd(3);
    const notes = [];
    for (let i = 0; i < count; i++) {
      if (i) notes.push(BAR);
      notes.push(...flat(randomMeasure(beats, false)));
    }
    const spec = { notes, time: `${beats}/4`, endBar: 'END', scale: 1.7 };
    return {
      id: 'tcount-' + count + beats,
      prompt: 'Wie viele <b>Takte</b> siehst du hier?',
      figure: { spec },
      options: [1, 2, 3, 4, 5].map((v) => ({ text: String(v), correct: v === count })),
      fixed: true, cols: 5,
      explain: `Die Taktstriche trennen die Takte voneinander, am Ende steht der Schlussstrich. Es sind <b>${count} Takte</b>.`,
      sound: seqOf(spec),
    };
  };

  const TAKT_FACTS = [
    mc('tfact-top', 'Was sagt dir die <b>obere</b> Zahl der Taktart?', 'Wie viele Schläge in einen Takt passen',
      ['Wie schnell das Stück ist', 'Wie viele Takte das Stück hat', 'Wie laut gespielt wird'],
      'Die obere Zahl zählt die Schläge pro Takt. Bei 3/4 sind es drei Schläge.',
      { figure: { spec: { notes: [], time: '3/4', scale: 2.2 } } }),
    mc('tfact-bottom', 'Was sagt dir die <b>untere</b> Zahl der Taktart?', 'Welcher Notenwert einen Schlag bekommt',
      ['Wie viele Schläge in einen Takt passen', 'Wie viele Noten in einer Zeile stehen', 'Wie oft das Stück wiederholt wird'],
      'Die untere Zahl nennt den Notenwert für einen Schlag. Die 4 steht für die Viertelnote.',
      { figure: { spec: { notes: [], time: '4/4', scale: 2.2 } } }),
    mc('tfact-bar', 'Wie heißt der senkrechte Strich zwischen zwei Takten?', 'Taktstrich',
      ['Notenhals', 'Schlussstrich', 'Hilfslinie'],
      'Der <b>Taktstrich</b> trennt zwei Takte voneinander.',
      { figure: { spec: { notes: [N(4, 'h'), BAR, N(5, 'h')], time: '2/4', scale: 2 } } }),
    mc('tfact-end', 'Woran erkennst du das Ende eines Stücks?', 'Am Schlussstrich: ein dünner und ein dicker Strich',
      ['An einer Ganzen Pause', 'Am Violinschlüssel', 'An einem Haltebogen'],
      'Der <b>Schlussstrich</b> besteht aus einem dünnen und einem dicken Strich.',
      { figure: { spec: { notes: [N(5, 'q'), N(4, 'q'), N(3, 'h')], time: '4/4', endBar: 'END', scale: 2 } } }),
    mc('tfact-accent', 'Welcher Schlag im Takt wird am stärksten betont?', 'Der erste Schlag',
      ['Der letzte Schlag', 'Der zweite Schlag', 'Alle Schläge gleich'],
      'Der erste Schlag ist der wichtigste: <b>EINS</b> zwei drei vier.'),
    mc('tfact-q34', 'Wie viele Viertelnoten passen in einen 3/4-Takt?', '3', ['2', '4', '6'],
      'Die obere Zahl ist 3, die untere 4 (Viertel): Es passen <b>3 Viertelnoten</b> hinein.'),
    mc('tfact-h44', 'Wie viele Halbe Noten passen in einen 4/4-Takt?', '2', ['1', '3', '4'],
      'Ein 4/4-Takt hat 4 Schläge, eine Halbe Note dauert 2 Schläge: Es passen <b>2</b> hinein.'),
    mc('tfact-e24', 'Wie viele Achtelnoten passen in einen 2/4-Takt?', '4', ['2', '6', '8'],
      'Ein 2/4-Takt hat 2 Schläge, auf jeden Schlag passen 2 Achtel: Das sind <b>4 Achtelnoten</b>.'),
  ];
  const taktFact = () => pick(TAKT_FACTS);

  // ---------- Bögen ----------
  function tieSpec(scale) {
    const step = 2 + rnd(7);
    const [a, b] = pick([['h', 'q'], ['q', 'q'], ['q', 'h'], ['h', 'h']]);
    return { notes: [N(step, a), N(step, b)], ties: [[0, 1]], scale };
  }
  function slurSpec(scale) {
    const count = 2 + rnd(3);
    const dir = pick([1, -1]);
    let step = dir > 0 ? 2 + rnd(4) : 6 + rnd(4);
    const dur = count === 4 ? pick(['q', '8']) : 'q';
    const notes = [];
    for (let i = 0; i < count; i++) { notes.push(N(step, dur)); step += dir; }
    return { notes, slurs: [[0, count - 1]], scale };
  }
  const TIE_TEXT = 'Beide Noten haben <b>dieselbe Tonhöhe</b> – das ist ein <b>Haltebogen</b>. '
    + 'Der Ton wird nur einmal angeschlagen und klingt weiter.';
  const SLUR_TEXT = 'Die Noten haben <b>verschiedene Tonhöhen</b> – das ist ein <b>Bindebogen</b> (Legatobogen). '
    + 'Die Töne werden ohne Lücke aneinander gebunden.';

  const bogenKind = () => {
    const isTie = Math.random() < 0.5;
    const spec = isTie ? tieSpec(2.2) : slurSpec(2.2);
    return {
      id: 'bkind-' + isTie + '-' + spec.notes.map((n) => n.keys[0]).join(''),
      prompt: 'Was für ein Bogen ist das?',
      figure: { spec },
      options: [
        { text: 'Haltebogen', correct: isTie },
        { text: 'Bindebogen', correct: !isTie },
        { text: 'Fermate' },
      ],
      fixed: true, cols: 3,
      explain: isTie ? TIE_TEXT : SLUR_TEXT,
      sound: seqOf(spec),
    };
  };

  const TIE_SUMS = [
    ['h', 'q', false], ['q', 'q', false], ['h', 'h', false], ['q', 'h', false],
    ['w', 'h', true], ['w', 'q', true], ['hd', 'q', true], ['q', '8', false], ['w', 'w', true],
  ];
  const bogenLength = () => {
    const [a, b, withBar] = pick(TIE_SUMS);
    const key = Notation.stepToKey(2 + rnd(7));
    const first = kindNote(kindById(a), key);
    const second = kindNote(kindById(b), key);
    const notes = withBar ? [first, BAR, second] : [first, second];
    const spec = { notes, ties: [[0, notes.length - 1]], scale: 2.2 };
    const total = noteBeats(first) + noteBeats(second);
    return {
      id: `blen-${a}-${b}`,
      prompt: 'Wie viele Schläge klingt dieser Ton <b>insgesamt</b>?',
      figure: { spec },
      options: numOptions(total, [1.5, 2, 3, 4, 5, 6, 8]),
      fixed: true,
      explain: `Der Haltebogen zählt beide Noten zusammen: ${num(noteBeats(first))} + ${num(noteBeats(second))} = `
        + `<b>${beatsText(total)}</b>.` + (withBar ? ' So kann ein Ton sogar über den Taktstrich hinaus klingen.' : ''),
      sound: seqOf(spec),
    };
  };

  const bogenAttacks = () => {
    const base = 2 + rnd(5);
    const withTie = Math.random() < 0.65;
    let spec;
    if (withTie) {
      const pair = rnd(3);
      const steps = [0, 1, 2, 3].map((i) => base + (i > pair ? i - 1 : i));
      spec = { notes: steps.map((s) => N(s, 'q')), ties: [[pair, pair + 1]], scale: 2 };
    } else {
      spec = { notes: [0, 1, 2, 3].map((i) => N(base + i, 'q')), slurs: [[0, 3]], scale: 2 };
    }
    const answer = withTie ? 3 : 4;
    return {
      id: 'batt-' + withTie + '-' + base + (spec.ties ? spec.ties[0][0] : ''),
      prompt: 'Wie viele Töne werden hier <b>neu angeschlagen</b>?',
      figure: { spec },
      options: [2, 3, 4, 5].map((v) => ({ text: String(v), correct: v === answer })),
      fixed: true, cols: 4,
      explain: withTie
        ? 'Da stehen vier Noten, aber zwei davon sind mit einem <b>Haltebogen</b> verbunden. '
          + 'Die zweite wird nicht neu angeschlagen – also sind es nur <b>3 Töne</b>.'
        : 'Das ist ein <b>Bindebogen</b>: Er verbindet verschiedene Töne. Jeder Ton wird gespielt – '
          + 'nur eben gebunden. Es sind <b>4 Töne</b>.',
      sound: seqOf(spec),
    };
  };

  const bogenPicture = () => {
    const wantTie = Math.random() < 0.5;
    const step = 3 + rnd(5);
    return {
      id: 'bpic-' + wantTie,
      prompt: `Auf welchem Bild siehst du einen <b>${wantTie ? 'Haltebogen' : 'Bindebogen'}</b>?`,
      options: [
        { spec: tieSpec(1.5), correct: wantTie },
        { spec: slurSpec(1.5), correct: !wantTie },
        { spec: { notes: [N(step, 'q'), N(step + 1, 'q')], scale: 1.5 } },
      ],
      explain: wantTie
        ? 'Der <b>Haltebogen</b> verbindet zwei Noten auf derselben Tonhöhe.'
        : 'Der <b>Bindebogen</b> verbindet Noten mit verschiedenen Tonhöhen.',
    };
  };

  const BOGEN_FACTS = [
    mc('bfact-same', 'Ein Haltebogen verbindet zwei Noten …', 'mit derselben Tonhöhe',
      ['mit verschiedenen Tonhöhen', 'mit demselben Notenwert', 'in verschiedenen Zeilen'],
      'Nur wenn beide Noten gleich hoch sind, ist es ein <b>Haltebogen</b>.'),
    mc('bfact-legato', 'Was bedeutet <b>legato</b>?', 'Gebunden – die Töne gehen ohne Lücke ineinander über',
      ['Kurz und abgestoßen', 'Sehr laut', 'Immer schneller werden'],
      '<b>Legato</b> heißt „gebunden". Der Bindebogen heißt deshalb auch Legatobogen.'),
    mc('bfact-second', 'Was machst du mit der <b>zweiten</b> Note unter einem Haltebogen?',
      'Ich schlage sie nicht neu an – der Ton klingt weiter',
      ['Ich spiele sie doppelt so laut', 'Ich spiele sie besonders kurz', 'Ich lasse sie einfach weg und mache eine Pause'],
      'Beim Haltebogen klingt der Ton einfach weiter. Die Notenwerte werden zusammengezählt.'),
    mc('bfact-other', 'Wie heißt der Bindebogen noch?', 'Legatobogen',
      ['Staccatobogen', 'Taktbogen', 'Pausenbogen'],
      'Der Bindebogen heißt auch <b>Legatobogen</b>, weil die Töne legato (gebunden) gespielt werden.'),
  ];
  const bogenFact = () => pick(BOGEN_FACTS);

  // ---------- Vorzeichen ----------
  const ACC = {
    '#': { name: 'Kreuz', effect: 'Der Ton wird einen Halbton höher' },
    b: { name: 'Be', effect: 'Der Ton wird einen Halbton tiefer' },
    n: { name: 'Auflösungszeichen', effect: 'Ein Kreuz oder Be wird wieder aufgehoben' },
  };
  const ACC_KEYS = Object.keys(ACC);
  const accNote = (acc, key = 'a/4', dur = 'q') => K(key, dur, { acc });

  const vzName = () => {
    const acc = pick(ACC_KEYS);
    return {
      id: 'zname-' + acc,
      prompt: 'Wie heißt das Zeichen vor der Note?',
      figure: { spec: { notes: [accNote(acc, pick(['g/4', 'a/4', 'b/4', 'c/5']))], scale: 2.2 } },
      options: ACC_KEYS.map((k) => ({ text: ACC[k].name, correct: k === acc })),
      fixed: true, cols: 3,
      explain: `Das ist ein <b>${ACC[acc].name}</b>. ${ACC[acc].effect}.`,
    };
  };

  const vzEffect = () => {
    const acc = pick(ACC_KEYS);
    return {
      id: 'zeffect-' + acc,
      prompt: 'Was bewirkt das Zeichen vor dieser Note?',
      figure: { spec: { notes: [accNote(acc, pick(['g/4', 'a/4', 'b/4', 'c/5']))], scale: 2.2 } },
      options: [
        ...ACC_KEYS.map((k) => ({ text: ACC[k].effect, correct: k === acc })),
        { text: 'Der Ton wird länger ausgehalten' },
      ],
      cols: 1,
      explain: `Das ist ein <b>${ACC[acc].name}</b>: ${ACC[acc].effect}.`,
    };
  };

  const vzPicture = () => {
    const acc = pick(ACC_KEYS);
    return {
      id: 'zpic-' + acc,
      prompt: `Vor welcher Note steht ein <b>${ACC[acc].name}</b>?`,
      options: ACC_KEYS.map((k) => ({ spec: { notes: [accNote(k)], scale: 1.6 }, correct: k === acc })),
      explain: `Das ${ACC[acc].name}: ${ACC[acc].effect}.`,
    };
  };

  const SHARP = { c: 'cis', d: 'dis', e: 'eis', f: 'fis', g: 'gis', a: 'ais', h: 'his' };
  const FLAT = { c: 'ces', d: 'des', e: 'es', f: 'fes', g: 'ges', a: 'as', h: 'b' };
  const ALTERED = [
    { letter: 'c', key: 'c#/5', acc: '#' }, { letter: 'f', key: 'f#/4', acc: '#' },
    { letter: 'g', key: 'g#/4', acc: '#' }, { letter: 'd', key: 'd#/5', acc: '#' },
    { letter: 'a', key: 'a#/4', acc: '#' }, { letter: 'h', key: 'bb/4', acc: 'b' },
    { letter: 'e', key: 'eb/5', acc: 'b' }, { letter: 'a', key: 'ab/4', acc: 'b' },
    { letter: 'd', key: 'db/5', acc: 'b' }, { letter: 'g', key: 'gb/4', acc: 'b' },
  ];
  const alteredName = (t) => (t.acc === '#' ? SHARP : FLAT)[t.letter];

  const vzTone = () => {
    const t = pick(ALTERED);
    const name = alteredName(t);
    const opposite = (t.acc === '#' ? FLAT : SHARP)[t.letter];
    const other = pick(ALTERED.filter((o) => o.acc === t.acc && o.letter !== t.letter));
    const names = [...new Set([name, t.letter, opposite, alteredName(other)])];
    let explain;
    if (t.acc === '#') {
      explain = `Das Kreuz erhöht das ${t.letter} um einen Halbton. Mit der Endung <b>-is</b> wird daraus <b>${name}</b>.`;
    } else if (t.letter === 'h') {
      explain = 'Achtung, Ausnahme: Das h mit einem Be heißt einfach <b>b</b>.';
    } else if (t.letter === 'e' || t.letter === 'a') {
      explain = `Das Be erniedrigt das ${t.letter} um einen Halbton. Hier wird nur ein -s angehängt: <b>${name}</b>.`;
    } else {
      explain = `Das Be erniedrigt das ${t.letter} um einen Halbton. Mit der Endung <b>-es</b> wird daraus <b>${name}</b>.`;
    }
    return {
      id: 'ztone-' + t.key,
      prompt: 'Wie heißt dieser Ton?',
      figure: { spec: { notes: [K(t.key, 'q', { acc: t.acc })], scale: 2.2 } },
      options: names.map((text) => ({ text, correct: text === name })),
      cols: 4,
      explain,
      sound: [{ key: t.key, beats: 2 }],
    };
  };

  const VZ_FACTS = [
    mc('zfact-bar', 'Ein Kreuz steht direkt vor einer Note. Wie lange gilt es?', 'Bis zum nächsten Taktstrich',
      ['Für das ganze Stück', 'Nur eine Sekunde lang', 'Bis zur nächsten Pause'],
      'Ein Zeichen direkt vor der Note gilt <b>bis zum Ende des Taktes</b>. Im nächsten Takt ist es wieder weg.',
      { figure: { spec: { notes: [K('f#/4', 'q', { acc: '#' }), N(4, 'q'), BAR, N(3, 'h')], time: '2/4', scale: 2 } } }),
    mc('zfact-key', 'Am Zeilenanfang steht hinter dem Schlüssel ein Kreuz. Wie lange gilt es?', 'Für das ganze Stück',
      ['Nur für den ersten Takt', 'Nur für die erste Note', 'Bis zur ersten Pause'],
      'Zeichen am Zeilenanfang gelten für das <b>ganze Stück</b>. Hier wird jedes f zum fis.',
      { figure: { spec: { notes: [N(4, 'q'), N(5, 'q'), N(6, 'h')], key: 'G', scale: 2 } } }),
    mc('zfact-is', 'Welche Endung bekommt ein Ton mit Kreuz?', '-is (zum Beispiel fis)',
      ['-es (zum Beispiel fes)', '-us (zum Beispiel fus)', 'Gar keine'],
      'Mit Kreuz wird die Endung <b>-is</b> angehängt: fis, cis, gis …'),
    mc('zfact-es', 'Welche Endung bekommt ein Ton mit Be?', '-es (zum Beispiel des)',
      ['-is (zum Beispiel dis)', '-as (zum Beispiel das)', 'Gar keine'],
      'Mit Be wird die Endung <b>-es</b> angehängt: des, ges … Ausnahmen sind es, as und b.'),
    mc('zfact-b', 'Wie heißt das <b>h</b> mit einem Be davor?', 'b', ['hes', 'his', 'bes'],
      'Das ist die bekannteste Ausnahme: Aus h wird mit Be einfach <b>b</b>.',
      { figure: { spec: { notes: [K('bb/4', 'q', { acc: 'b' })], scale: 2.2 } } }),
    mc('zfact-half', 'Um wie viel verändert ein Kreuz oder Be den Ton?', 'Um einen Halbton',
      ['Um einen ganzen Ton', 'Um eine Oktave', 'Gar nicht – nur die Lautstärke ändert sich'],
      'Kreuz und Be verändern den Ton um einen <b>Halbton</b> – das ist der kleinste Schritt auf dem Klavier.'),
  ];
  const vzFact = () => pick(VZ_FACTS);

  // ---------- Zeichen & Lautstärke ----------
  const DYN = [
    { s: 'pp', name: 'pianissimo', de: 'sehr leise' },
    { s: 'p', name: 'piano', de: 'leise' },
    { s: 'mp', name: 'mezzopiano', de: 'mittelleise' },
    { s: 'mf', name: 'mezzoforte', de: 'mittellaut' },
    { s: 'f', name: 'forte', de: 'laut' },
    { s: 'ff', name: 'fortissimo', de: 'sehr laut' },
  ];
  const dynHtml = (d, small) => `<span class="dyn${small ? ' dyn-small' : ''}">${d.s}</span>`;
  const hairpin = (opening) => `<svg class="hairpin" viewBox="0 0 140 44" aria-hidden="true">
      <path d="${opening ? 'M130 6 L10 22 L130 38' : 'M10 6 L130 22 L10 38'}"
            fill="none" stroke="#1d1a33" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const dynSubset = (must, count) => {
    const rest = shuffle(DYN.filter((d) => d !== must)).slice(0, count - 1);
    return [must, ...rest].sort((a, b) => DYN.indexOf(a) - DYN.indexOf(b));
  };

  const dynMeaning = () => {
    const d = pick(DYN);
    return {
      id: 'dmean-' + d.s,
      prompt: 'Was bedeutet dieses Zeichen?',
      figure: { html: dynHtml(d) },
      options: dynSubset(d, 4).map((o) => ({ text: o.de, correct: o === d })),
      fixed: true,
      explain: `<b>${d.s}</b> heißt <i>${d.name}</i> – das bedeutet <b>${d.de}</b>.`,
    };
  };

  const dynWord = () => {
    const d = pick(DYN);
    return {
      id: 'dword-' + d.s,
      prompt: 'Wie heißt dieses Zeichen ausgeschrieben?',
      figure: { html: dynHtml(d) },
      options: dynSubset(d, 4).map((o) => ({ text: o.name, correct: o === d })),
      fixed: true,
      explain: `<b>${d.s}</b> ist die Abkürzung für <i>${d.name}</i> (${d.de}).`,
    };
  };

  const dynCompare = () => {
    const loudest = Math.random() < 0.5;
    const set = shuffle(DYN).slice(0, 4);
    const sorted = set.slice().sort((a, b) => DYN.indexOf(a) - DYN.indexOf(b));
    const answer = loudest ? sorted[3] : sorted[0];
    return {
      id: 'dcmp-' + sorted.map((d) => d.s).join('') + loudest,
      prompt: `Welches Zeichen ist am <b>${loudest ? 'lautesten' : 'leisesten'}</b>?`,
      options: set.map((d) => ({ html: dynHtml(d, true), correct: d === answer })),
      cols: 4,
      explain: `Von leise nach laut: ${sorted.map((d) => `<i>${d.s}</i>`).join(' → ')}. `
        + `Am ${loudest ? 'lautesten' : 'leisesten'} ist <b>${answer.s}</b> (${answer.name}).`,
    };
  };

  const dynHairpin = () => {
    const opening = Math.random() < 0.5;
    return {
      id: 'dhair-' + opening,
      prompt: 'Was bedeutet dieses Zeichen?',
      figure: { html: hairpin(opening) },
      options: [
        { text: 'crescendo – allmählich lauter werden', correct: opening },
        { text: 'decrescendo – allmählich leiser werden', correct: !opening },
        { text: 'staccato – kurz und abgestoßen spielen' },
        { text: 'Fermate – den Ton länger aushalten' },
      ],
      cols: 1,
      explain: opening
        ? 'Die Gabel geht auf – der Klang wird größer: <b>crescendo</b>, lauter werden.'
        : 'Die Gabel geht zu – der Klang wird kleiner: <b>decrescendo</b>, leiser werden.',
    };
  };

  const SIGNS = [
    { id: 'staccato', name: 'Staccato-Punkt', meaning: 'Die Note wird kurz und abgestoßen gespielt',
      askName: 'Wie heißt der kleine Punkt unter den Noten?', askMeaning: 'Was bedeutet der Punkt unter den Noten?',
      spec: { notes: [K('g/4', 'q', { art: 'staccato' }), K('a/4', 'q', { art: 'staccato' }), K('g/4', 'q', { art: 'staccato' })] } },
    { id: 'fermata', name: 'Fermate', meaning: 'Der Ton wird länger ausgehalten',
      askName: 'Wie heißt das Zeichen über der Note?', askMeaning: 'Was bedeutet das Zeichen über der Note?',
      spec: { notes: [K('a/4', 'h', { art: 'fermata' })] } },
    { id: 'accent', name: 'Akzent', meaning: 'Die Note wird besonders betont',
      askName: 'Wie heißt das keilförmige Zeichen über der Note?', askMeaning: 'Was bedeutet das keilförmige Zeichen über der Note?',
      spec: { notes: [K('c/5', 'q', { art: 'accent' })] } },
    { id: 'dot', name: 'Verlängerungspunkt', meaning: 'Die Note wird um die Hälfte länger',
      askName: 'Wie heißt der Punkt hinter der Note?', askMeaning: 'Was bedeutet der Punkt hinter der Note?',
      spec: { notes: [K('a/4', 'h', { dots: 1 })] } },
    { id: 'repeat', name: 'Wiederholungszeichen', meaning: 'Dieser Abschnitt wird noch einmal gespielt',
      askName: 'Wie heißen die Zeichen mit den zwei Punkten am Anfang und am Ende?',
      askMeaning: 'Was bedeuten die Zeichen mit den zwei Punkten am Anfang und am Ende?',
      spec: { notes: [N(4, 'q'), N(5, 'q'), N(6, 'q'), N(4, 'q')], begBar: 'REPEAT_BEGIN', endBar: 'REPEAT_END' } },
    { id: 'end', name: 'Schlussstrich', meaning: 'Hier ist das Stück zu Ende',
      askName: 'Wie heißt der Doppelstrich ganz am Ende?', askMeaning: 'Was bedeutet der Doppelstrich ganz am Ende?',
      spec: { notes: [N(5, 'h'), N(4, 'h')], endBar: 'END' } },
    { id: 'clef', name: 'Violinschlüssel', meaning: 'Er zeigt, dass auf der 2. Linie das g′ liegt',
      askName: 'Wie heißt das Zeichen am Anfang der Notenzeile?', askMeaning: 'Was zeigt dir das Zeichen am Anfang der Notenzeile?',
      spec: { notes: [] } },
  ];
  const ARTICLE = { fermata: 'die', repeat: 'das' };
  const signFigure = (sign, scale = 2.1) => ({ spec: { ...sign.spec, scale } });

  const signName = () => {
    const sign = pick(SIGNS);
    const wrong = shuffle(SIGNS.filter((s) => s !== sign)).slice(0, 3);
    return {
      id: 'sname-' + sign.id,
      prompt: sign.askName,
      figure: signFigure(sign),
      options: [sign, ...wrong].map((s) => ({ text: s.name, correct: s === sign })),
      explain: `Das ist ${ARTICLE[sign.id] || 'der'} <b>${sign.name}</b>. ${sign.meaning}.`,
      sound: sign.id === 'staccato' ? seqOf(sign.spec) : undefined,
    };
  };

  const signMeaning = () => {
    const sign = pick(SIGNS);
    const wrong = shuffle(SIGNS.filter((s) => s !== sign)).slice(0, 3);
    return {
      id: 'smean-' + sign.id,
      prompt: sign.askMeaning,
      figure: signFigure(sign),
      options: [sign, ...wrong].map((s) => ({ text: s.meaning, correct: s === sign })),
      cols: 1,
      explain: `<b>${sign.name}</b>: ${sign.meaning}.`,
      sound: sign.id === 'staccato' ? seqOf(sign.spec) : undefined,
    };
  };

  // ---------- Erklärseiten ----------
  const labelled = (steps, dur = 'w') => steps.map((s) => N(s, dur, { label: stepName(s) }));
  const fig = (spec, cap) => ({ spec: { scale: 1.5, ...spec }, cap });

  const CHAPTERS = [
    {
      id: 'namen', title: 'Notennamen', sub: 'Welche Note steht wo?', color: '#e8603f',
      learn: [
        { h: 'Das Notensystem',
          html: `<p>Noten stehen auf <b>5 Linien</b> und in <b>4 Zwischenräumen</b>. Gezählt wird immer
            <b>von unten nach oben</b>. Je höher eine Note steht, desto höher klingt der Ton.</p>
            <p>Am Anfang steht der <b>Violinschlüssel</b>. Sein Bauch kringelt sich um die 2. Linie –
            dort liegt das <b>g′</b>. Darum heißt er auch G-Schlüssel.</p>`,
          figs: [fig({ notes: [N(4, 'w', { label: 'g′', color: '#e8603f', labelColor: '#e8603f' })] }, 'Das g′ auf der 2. Linie')] },
        { h: 'Noten auf den Linien',
          html: `<p>Auf den fünf Linien liegen <b>e′ – g′ – h′ – d″ – f″</b>.</p>
            <p class="merk">Merkspruch: <b>E</b>s <b>G</b>eht <b>H</b>urtig <b>D</b>urch <b>F</b>leiß</p>`,
          figs: [fig({ notes: labelled([2, 4, 6, 8, 10]) })] },
        { h: 'Noten in den Zwischenräumen',
          html: `<p>In den vier Zwischenräumen liegen <b>f′ – a′ – c″ – e″</b>.</p>
            <p class="merk">Zusammen ergeben sie das englische Wort <b>FACE</b> (Gesicht).</p>`,
          figs: [fig({ notes: labelled([3, 5, 7, 9]) })] },
        { h: 'Hilfslinien',
          html: `<p>Reichen die fünf Linien nicht aus, bekommt die Note eine eigene kleine <b>Hilfslinie</b>.
            Das c′ sitzt auf einer Hilfslinie unter dem System, das d′ hängt direkt unter der 1. Linie.
            Oben sitzt das g″ auf der 5. Linie, das a″ hat wieder eine Hilfslinie.</p>`,
          figs: [fig({ notes: labelled([0, 1]) }, 'unten'), fig({ notes: labelled([11, 12]) }, 'oben')] },
        { h: 'Die Tonleiter von c′ bis c″',
          html: `<p>Achtung: Nach dem a kommt im Deutschen das <b>h</b> (nicht b).</p>
            <p>Der kleine Strich zeigt die Oktave: c′ heißt „eingestrichenes c", c″ „zweigestrichenes c".</p>`,
          figs: [fig({ notes: labelled([0, 1, 2, 3, 4, 5, 6, 7], 'q') })] },
      ],
      exercises: [
        { id: 'lesen1', title: 'Noten lesen I', sub: 'von c′ bis c″', gens: [readNote(7, 4)] },
        { id: 'lesen2', title: 'Noten lesen II', sub: 'von c′ bis a″', gens: [readNote(MAX_STEP, 7)] },
        { id: 'setzen', title: 'Noten setzen', sub: 'selbst ins System tippen', gens: [placeNote] },
      ],
    },
    {
      id: 'werte', title: 'Notenwerte', sub: 'Wie lange klingt ein Ton?', color: '#e0932b',
      learn: [
        { h: 'Wie lang ist eine Note?',
          html: `<p>Der <b>Notenwert</b> zeigt, wie lange ein Ton klingt. Wir zählen in <b>Schlägen</b>:
            Eine Viertelnote dauert genau einen Schlag.</p>`,
          figs: KINDS.map((k) => fig(kindSpec(k, 'a/4'), `<b>${k.name}</b><br>${beatsText(k.beats)}<br><small>${k.look}</small>`)) },
        { h: 'Immer die Hälfte',
          html: `<p>Jeder Notenwert ist halb so lang wie der vorige:</p>
            <p class="merk">1 Ganze = 2 Halbe = 4 Viertel = 8 Achtel = 16 Sechzehntel</p>`,
          figs: [fig({ notes: [K('a/4', 'w'), BAR, K('a/4', 'h'), K('a/4', 'h'), BAR,
            K('a/4', 'q'), K('a/4', 'q'), K('a/4', 'q'), K('a/4', 'q'), BAR,
            ...Array.from({ length: 8 }, () => K('a/4', '8'))], scale: 1.4 })] },
        { h: 'Fähnchen und Balken',
          html: `<p>Eine einzelne Achtelnote hat ein <b>Fähnchen</b>. Stehen mehrere nebeneinander,
            werden sie mit einem <b>Balken</b> verbunden. Sechzehntel haben zwei Fähnchen oder zwei Balken.</p>`,
          figs: [fig({ notes: [K('a/4', '8')] }, 'ein Fähnchen'),
            fig({ notes: [K('a/4', '8'), K('b/4', '8')] }, 'ein Balken'),
            fig({ notes: [K('a/4', '16'), K('g/4', '16'), K('a/4', '16'), K('b/4', '16')] }, 'zwei Balken')] },
        { h: 'Der Punkt hinter der Note',
          html: `<p>Ein Punkt <b>hinter</b> der Note verlängert sie um die Hälfte ihres Wertes.</p>`,
          figs: DOTTED.map((k) => fig(kindSpec(k, 'a/4'), `<b>${k.name}</b><br>${k.calc} Schläge`)) },
      ],
      exercises: [
        { id: 'werte', title: 'Notenwerte üben', sub: 'Namen, Schläge und Rechnen',
          gens: [valueName, valueBeats, valuePicture, valueFits, valueCompare, valueSum] },
      ],
    },
    {
      id: 'pausen', title: 'Pausen', sub: 'Wenn die Musik still ist', color: '#2f9e87',
      learn: [
        { h: 'Pausen gehören zur Musik',
          html: `<p>In einer Pause ist es still – aber du <b>zählst weiter</b>. Für jeden Notenwert gibt es
            eine Pause, die genauso lange dauert.</p>`,
          figs: KINDS.map((k) => fig(restSpec(k), `<b>${k.rest}</b><br>${beatsText(k.beats)}`)) },
        { h: 'Ganze oder Halbe Pause?',
          html: `<p>Die beiden sehen sich sehr ähnlich.</p>
            <p class="merk">Die <b>Ganze Pause hängt</b> unter der 4. Linie.<br>
            Die <b>Halbe Pause liegt</b> auf der 3. Linie – wie ein Hut.</p>`,
          figs: [fig(restSpec(KINDS[0]), 'Ganze Pause: hängt'), fig(restSpec(KINDS[1]), 'Halbe Pause: liegt')] },
        { h: 'Note und Pause als Paar',
          html: '<p>Zu jeder Note gehört die Pause mit demselben Wert.</p>',
          figs: KINDS.slice(1, 4).map((k) => fig({ notes: [kindNote(k), R(k.dur)] }, `${k.name} und ${k.rest}`)) },
      ],
      exercises: [
        { id: 'pausen', title: 'Pausen üben', sub: 'erkennen und zählen',
          gens: [restName, restBeats, restPicture, restMatch, restSum, restFact] },
      ],
    },
    {
      id: 'takt', title: 'Takt & Taktarten', sub: 'Musik in gleich große Stücke teilen', color: '#3482d6',
      learn: [
        { h: 'Was ist ein Takt?',
          html: `<p>Musik wird in gleich lange Abschnitte geteilt: die <b>Takte</b>. Zwischen zwei Takten steht
            ein <b>Taktstrich</b>. Ganz am Ende steht der <b>Schlussstrich</b> – ein dünner und ein dicker Strich.</p>`,
          figs: [fig({ notes: [N(4, 'q'), N(5, 'q'), N(6, 'h'), BAR, N(5, 'h'), N(4, 'h')], time: '4/4', endBar: 'END' },
            'Zwei Takte mit Taktstrich und Schlussstrich')] },
        { h: 'Die Taktart',
          html: `<p>Am Anfang stehen zwei Zahlen übereinander. Die <b>obere</b> sagt, wie viele Schläge in
            jeden Takt passen. Die <b>untere</b> sagt, welcher Notenwert einen Schlag bekommt –
            die 4 steht für die Viertelnote.</p>`,
          figs: [fig({ notes: [N(4, 'q'), N(5, 'q')], time: '2/4' }, '<b>2/4-Takt</b><br>zwei Schläge'),
            fig({ notes: [N(4, 'q'), N(5, 'q'), N(6, 'q')], time: '3/4' }, '<b>3/4-Takt</b><br>drei Schläge'),
            fig({ notes: [N(4, 'q'), N(5, 'q'), N(6, 'q'), N(7, 'q')], time: '4/4' }, '<b>4/4-Takt</b><br>vier Schläge')] },
        { h: 'Jeder Takt muss voll sein',
          html: `<p>Noten und Pausen in einem Takt ergeben zusammen immer genau die Zahl der Schläge –
            nicht mehr und nicht weniger.</p>`,
          figs: [fig({ notes: [N(4, 'q'), N(5, 'q'), N(6, 'q'), BAR, N(7, 'h'), N(6, 'q'), BAR,
            N(5, 'q'), R('q'), N(5, '8'), N(4, '8'), BAR, N(4, 'h', { dots: 1 })], time: '3/4', endBar: 'END', scale: 1.4 },
            'Vier Takte im 3/4-Takt – jeder hat genau 3 Schläge')] },
        { h: 'Betonung',
          html: `<p>Der erste Schlag im Takt ist der wichtigste, er wird betont.</p>
            <p class="merk"><b>EINS</b> zwei drei vier · <b>EINS</b> zwei drei vier</p>` },
      ],
      exercises: [
        { id: 'takt', title: 'Takte üben', sub: 'zählen, füllen, Taktart finden',
          gens: [taktWhich, taktMissing, taktFull, taktCount, taktFact, taktMissing] },
      ],
    },
    {
      id: 'boegen', title: 'Bögen', sub: 'Haltebogen oder Bindebogen?', color: '#7b56e0',
      learn: [
        { h: 'Der Haltebogen',
          html: `<p>Der Haltebogen verbindet zwei Noten mit <b>derselben Tonhöhe</b>. Die zweite Note wird
            <b>nicht neu angeschlagen</b> – der Ton klingt einfach weiter. Die Notenwerte werden zusammengezählt.</p>`,
          figs: [fig({ notes: [N(5, 'h'), N(5, 'q')], ties: [[0, 1]] }, 'Halbe + Viertel<br>= 3 Schläge'),
            fig({ notes: [N(6, 'w'), BAR, N(6, 'h')], ties: [[0, 2]], time: '4/4' }, 'Der Ton klingt über den Taktstrich hinaus:<br>4 + 2 = 6 Schläge')] },
        { h: 'Der Bindebogen',
          html: `<p>Der Bindebogen verbindet Noten mit <b>verschiedenen Tonhöhen</b>. Er heißt auch
            <b>Legatobogen</b>. <i>Legato</i> bedeutet „gebunden": Die Töne gehen ohne Lücke ineinander über –
            beim Singen auf einem Atem, auf der Geige auf einem Bogenstrich.</p>`,
          figs: [fig({ notes: [N(4, 'q'), N(5, 'q'), N(6, 'q'), N(7, 'q')], slurs: [[0, 3]] }, 'Vier Töne, gebunden gespielt'),
            fig({ notes: [N(7, 'h'), N(5, 'h')], slurs: [[0, 1]] }, 'Zwei verschiedene Töne')] },
        { h: 'So unterscheidest du die beiden',
          html: `<p class="merk"><b>Gleiche Tonhöhe</b> → Haltebogen: Ton <b>halten</b>.<br>
            <b>Verschiedene Tonhöhen</b> → Bindebogen: Töne <b>binden</b>.</p>` },
      ],
      exercises: [
        { id: 'boegen', title: 'Bögen üben', sub: 'erkennen und Längen ausrechnen',
          gens: [bogenKind, bogenLength, bogenAttacks, bogenPicture, bogenFact, bogenKind] },
      ],
    },
    {
      id: 'vorzeichen', title: 'Vorzeichen', sub: 'Kreuz, Be und Auflösungszeichen', color: '#d6478e',
      learn: [
        { h: 'Drei Zeichen',
          html: '<p>Vor einer Note können drei verschiedene Zeichen stehen. Sie verändern die Tonhöhe.</p>',
          figs: [fig({ notes: [accNote('#')] }, '<b>Kreuz</b><br>einen Halbton höher'),
            fig({ notes: [accNote('b')] }, '<b>Be</b><br>einen Halbton tiefer'),
            fig({ notes: [accNote('n')] }, '<b>Auflösungszeichen</b><br>hebt Kreuz oder Be auf')] },
        { h: 'Neue Namen',
          html: `<p>Mit <b>Kreuz</b> bekommt der Ton die Endung <b>-is</b>: aus f wird fis, aus c wird cis.</p>
            <p>Mit <b>Be</b> bekommt er die Endung <b>-es</b>: aus d wird des, aus g wird ges.</p>
            <p class="merk">Ausnahmen: aus e wird <b>es</b>, aus a wird <b>as</b>, aus h wird <b>b</b>.</p>`,
          figs: [fig({ notes: [K('f#/4', 'q', { acc: '#', label: 'fis′' }), K('c#/5', 'q', { acc: '#', label: 'cis″' }),
            K('bb/4', 'q', { acc: 'b', label: 'b′' }), K('eb/5', 'q', { acc: 'b', label: 'es″' })] })] },
        { h: 'Wie lange gilt das Zeichen?',
          html: `<p>Steht das Zeichen <b>direkt vor einer Note</b>, gilt es bis zum nächsten Taktstrich
            (man nennt es dann Versetzungszeichen).</p>
            <p>Stehen Kreuze oder Bes <b>am Zeilenanfang</b> hinter dem Schlüssel, gelten sie für das ganze Stück.</p>`,
          figs: [fig({ notes: [K('f#/4', 'q', { acc: '#' }), N(4, 'q'), BAR, N(3, 'h')], time: '2/4' }, 'gilt nur in diesem Takt'),
            fig({ notes: [N(4, 'q'), N(5, 'q'), N(6, 'h')], key: 'G' }, 'gilt immer: jedes f wird zum fis')] },
      ],
      exercises: [
        { id: 'vorzeichen', title: 'Vorzeichen üben', sub: 'Zeichen und Tonnamen',
          gens: [vzName, vzEffect, vzTone, vzPicture, vzFact, vzTone] },
      ],
    },
    {
      id: 'zeichen', title: 'Zeichen & Lautstärke', sub: 'Was sonst noch in den Noten steht', color: '#4f9a3c',
      learn: [
        { h: 'Laut und leise',
          html: `<p>Wie laut gespielt wird, nennt man <b>Dynamik</b>. Die Zeichen sind Abkürzungen
            italienischer Wörter.</p>
            <table class="dyn-table">${DYN.map((d) => `<tr><td>${dynHtml(d, true)}</td><td><i>${d.name}</i></td><td>${d.de}</td></tr>`).join('')}</table>` },
        { h: 'Lauter und leiser werden',
          html: '<p>Die „Gabel" zeigt, dass sich die Lautstärke allmählich ändert.</p>',
          figs: [{ html: hairpin(true), cap: '<b>crescendo</b><br>lauter werden' },
            { html: hairpin(false), cap: '<b>decrescendo</b><br>leiser werden' }] },
        { h: 'Zeichen an der Note',
          html: '<p>Diese Zeichen sagen dir, <b>wie</b> du eine Note spielen sollst.</p>',
          figs: ['staccato', 'accent', 'fermata', 'dot'].map((id) => {
            const s = SIGNS.find((x) => x.id === id);
            return fig(s.spec, `<b>${s.name}</b><br>${s.meaning}`);
          }) },
        { h: 'Zeichen im Notensystem',
          html: '<p>Und diese Zeichen ordnen das ganze Stück.</p>',
          figs: ['clef', 'repeat', 'end'].map((id) => {
            const s = SIGNS.find((x) => x.id === id);
            return fig(s.spec, `<b>${s.name}</b><br>${s.meaning}`);
          }) },
      ],
      exercises: [
        { id: 'zeichen', title: 'Zeichen üben', sub: 'Dynamik und Spielzeichen',
          gens: [dynMeaning, dynWord, dynCompare, dynHairpin, signName, signMeaning] },
      ],
    },
  ];

  const MIX = {
    id: 'mix', title: 'Großes Mix-Quiz', sub: 'Fragen aus allen Kapiteln',
    gens: CHAPTERS.flatMap((c) => c.exercises.flatMap((e) => e.gens)),
  };

  return { CHAPTERS, MIX, stepName, MAX_STEP, shuffle };
})();
