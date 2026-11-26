/* Notensatz-Helfer: zeichnet kleine Notenbeispiele mit VexFlow.
 *
 * Notation.draw(element, spec) – spec:
 *   notes:  [{ keys:['g/4'], dur:'q', dots:1, rest:true, acc:'#', art:'staccato',
 *              color:'#c00', label:'g′' } | { bar:true } | { ghost:true, dur:'q', label:'?' }]
 *   clef:   false blendet den Violinschlüssel aus
 *   time:   '4/4' zeigt eine Taktart
 *   ties:   [[0,1]]  Haltebögen (Indizes in notes)
 *   slurs:  [[0,3]]  Bindebögen
 *   begBar / endBar: 'REPEAT_BEGIN' | 'REPEAT_END' | 'END' | 'DOUBLE'
 *   width, scale
 */
const Notation = (() => {
  const VF = Vex.Flow;
  const STEPS = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
  const NOTE_WIDTH = { w: 46, h: 40, q: 34, 8: 28, 16: 28 };
  const ARTICULATION = { staccato: 'a.', accent: 'a>', fermata: 'a@a' };

  // Stufe 0 = c′, 1 = d′, … 7 = c″ …
  function stepToKey(step) {
    return STEPS[((step % 7) + 7) % 7] + '/' + (4 + Math.floor(step / 7));
  }

  function keyToStep(key) {
    const [name, octave] = key.split('/');
    return STEPS.indexOf(name[0]) + (Number(octave) - 4) * 7;
  }

  function autoWidth(spec) {
    let w = 24 + (spec.clef === false ? 0 : 34) + (spec.time ? 26 : 0) + (spec.key ? 16 : 0);
    if (spec.begBar) w += 14;
    if (spec.endBar) w += 10;
    for (const n of spec.notes || []) {
      if (n.bar) w += 16;
      else w += (NOTE_WIDTH[n.dur] || 34) + (n.dots ? 8 : 0) + (n.acc ? 10 : 0);
    }
    return Math.max(w, spec.clef === false ? 70 : 96);
  }

  function makeNote(n) {
    if (n.ghost) {
      return new VF.GhostNote({ duration: n.dur, dots: n.dots || 0 });
    }
    const struct = {
      keys: n.rest ? [n.dur === 'w' ? 'd/5' : 'b/4'] : n.keys,
      duration: n.dur,
      dots: n.dots || 0,
      clef: 'treble',
    };
    if (n.rest) struct.type = 'r';
    if (n.stem) struct.stem_direction = n.stem;
    else struct.auto_stem = true;

    const note = new VF.StaveNote(struct);
    if (n.dots) VF.Dot.buildAndAttach([note], { all: true });
    if (n.acc) note.addModifier(new VF.Accidental(n.acc), 0);
    if (n.art && ARTICULATION[n.art]) {
      const art = new VF.Articulation(ARTICULATION[n.art]);
      if (n.art === 'fermata') {
        art.setPosition(VF.Modifier.Position.ABOVE);
      } else {
        // Staccato/Akzent stehen am Notenkopf, also gegenüber vom Hals
        const stemUp = note.getStemDirection() === VF.Stem.UP;
        art.setPosition(stemUp ? VF.Modifier.Position.BELOW : VF.Modifier.Position.ABOVE);
      }
      note.addModifier(art, 0);
    }
    if (n.color) {
      const style = { fillStyle: n.color, strokeStyle: n.color };
      note.setStyle(style);
      if (note.setLedgerLineStyle) note.setLedgerLineStyle(style);
      if (note.setFlagStyle) note.setFlagStyle(style);
    }
    return note;
  }

  function addText(svg, x, y, text, opts = {}) {
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    t.setAttribute('x', x);
    t.setAttribute('y', y);
    t.setAttribute('text-anchor', 'middle');
    t.setAttribute('font-family', "'Segoe UI', system-ui, sans-serif");
    t.setAttribute('font-size', opts.size || 13);
    t.setAttribute('font-weight', opts.weight || 700);
    t.setAttribute('fill', opts.color || '#3b3470');
    t.textContent = text;
    svg.appendChild(t);
    return t;
  }

  function noteCenterX(note, n) {
    if (n.ghost || !note.getNoteHeadBeginX) return note.getAbsoluteX();
    return (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2;
  }

  function draw(el, spec) {
    el.innerHTML = '';
    const list = (spec.notes || []).map((n) => ({ ...n }));
    // Unter einem Bindebogen zeigen alle Hälse in dieselbe Richtung,
    // damit der Bogen sauber an den Notenköpfen entlangläuft.
    (spec.slurs || []).forEach(([a, b]) => {
      const inside = list.slice(a, b + 1).filter((n) => n.keys);
      const avg = inside.reduce((s, n) => s + keyToStep(n.keys[0]), 0) / inside.length;
      inside.forEach((n) => { n.stem = avg >= 6 ? -1 : 1; });
    });
    const hasLabels = list.some((n) => n.label && !n.ghost);
    const width = spec.width || autoWidth(spec);
    const height = spec.height || (hasLabels ? 142 : 122);
    const scale = spec.scale || 1.5;

    const renderer = new VF.Renderer(el, VF.Renderer.Backends.SVG);
    renderer.resize(width, height);
    const ctx = renderer.getContext();

    const stave = new VF.Stave(2, spec.staveY || 0, width - 4);
    if (spec.clef !== false) stave.addClef('treble');
    if (spec.key) stave.addKeySignature(spec.key);
    if (spec.time) stave.addTimeSignature(spec.time);
    if (spec.begBar) stave.setBegBarType(VF.Barline.type[spec.begBar]);
    if (spec.endBar) stave.setEndBarType(VF.Barline.type[spec.endBar]);
    stave.setContext(ctx).draw();

    const objs = list.map((n) => (n.bar ? new VF.BarNote() : makeNote(n)));
    const staveNotes = objs.filter((o, i) => !list[i].bar && !list[i].ghost);

    if (objs.length) {
      const voice = new VF.Voice({ num_beats: 4, beat_value: 4 }).setMode(VF.Voice.Mode.SOFT);
      voice.addTickables(objs);
      const beams = spec.beam === false ? [] : VF.Beam.generateBeams(staveNotes, {
        maintain_stem_directions: !!(spec.slurs && spec.slurs.length),
      });
      const room = stave.getNoteEndX() - stave.getNoteStartX() - 14;
      new VF.Formatter().joinVoices([voice]).format([voice], room);
      voice.draw(ctx, stave);
      beams.forEach((b) => b.setContext(ctx).draw());

      (spec.ties || []).forEach(([a, b]) => {
        new VF.StaveTie({
          first_note: objs[a], last_note: objs[b],
          first_indices: [0], last_indices: [0],
        }).setContext(ctx).draw();
      });
      (spec.slurs || []).forEach(([a, b]) => {
        new VF.Curve(objs[a], objs[b], { thickness: 2 }).setContext(ctx).draw();
      });
    }

    const svg = el.querySelector('svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.removeAttribute('width');
    svg.removeAttribute('height');
    svg.style.width = Math.round(width * scale) + 'px';
    svg.style.height = 'auto';
    svg.style.maxWidth = '100%';
    svg.style.display = 'block';
    el.style.width = '';
    el.style.height = '';

    const midY = stave.getYForLine(2);
    const labelY = stave.getYForLine(4) + 42;
    list.forEach((n, i) => {
      if (!n.label) return;
      const x = noteCenterX(objs[i], n);
      if (n.ghost) addText(svg, x, midY + 9, n.label, { size: 26, weight: 800, color: '#e8590c' });
      else addText(svg, x, labelY, n.label, { color: n.labelColor });
    });

    const yC4 = stave.getYForLine(5);
    const half = stave.getSpacingBetweenLines() / 2;
    return {
      svg, width, height,
      // Bildschirm-Koordinate → Tonstufe (0 = c′)
      stepFromClientY(clientY) {
        const rect = svg.getBoundingClientRect();
        const y = ((clientY - rect.top) / rect.height) * height;
        return Math.round((yC4 - y) / half);
      },
    };
  }

  return { draw, stepToKey };
})();
