import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Back, ExerciseIcon, Icon3D, Sheet, exerciseMeta } from '../components/ui';
import type { Exercise, SetLog, Settings, Workout, WorkoutItem } from '../data/types';
import { db, uid, useCatalogue, useHistory, useSettings } from '../db';
import { deleteWorkout, finishWorkout, updateWorkout } from '../lib/actions';
import { fmtDate, fmtDuration, fmtNum, fmtWeight, fromDisplay, toDisplay } from '../lib/format';
import { exerciseSessions } from '../lib/stats';
import { useNav } from '../nav';
import { ExerciseList } from './Library';

/** Numeric input that keeps its own text while typing and commits parsed numbers. */
function NumCell({ value, placeholder, onCommit, decimal = true }: { value: number | null; placeholder?: string; onCommit: (v: number | null) => void; decimal?: boolean }) {
  const [text, setText] = useState(value === null ? '' : fmtNum(value, 2).replace(/,/g, ''));
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setText(value === null ? '' : String(Math.round(value * 100) / 100)); }, [value]);
  return (
    <input
      className="cell-in"
      inputMode={decimal ? 'decimal' : 'numeric'}
      placeholder={placeholder}
      value={text}
      onFocus={e => { focused.current = true; e.target.select(); }}
      onBlur={() => { focused.current = false; }}
      onChange={e => {
        const t = e.target.value.replace(',', '.');
        if (!/^\d*\.?\d*$/.test(t)) return;
        setText(t);
        onCommit(t === '' || t === '.' ? null : Number(t));
      }}
    />
  );
}

function RestTimer({ endsAt, total, onAdd, onSkip }: { endsAt: number; total: number; onAdd: () => void; onSkip: () => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, []);
  const left = endsAt - now;
  useEffect(() => { if (left <= -1500) onSkip(); }, [left, onSkip]);
  return (
    <div className="rest-pill">
      <div className="bar" style={{ width: `${Math.max(0, Math.min(1, left / (total * 1000))) * 100}%` }} />
      <div className="grow">
        <div className="eyebrow" style={{ color: left <= 0 ? 'var(--red)' : undefined }}>{left <= 0 ? 'Go' : 'Rest'}</div>
        <div className="num metal" style={{ fontSize: 30, lineHeight: 1 }}>{fmtDuration(Math.max(0, left))}</div>
      </div>
      <button className="btn ghost small" onClick={onAdd}>+15s</button>
      <button className="btn primary small" onClick={onSkip}>Skip</button>
    </div>
  );
}

function ExerciseCard({ w, item, ex, settings, prev, onRest, onChange, onRemove }: {
  w: Workout; item: WorkoutItem; ex: Exercise; settings: Settings; prev: SetLog[];
  onRest: (sec: number) => void; onChange: (fn: (it: WorkoutItem) => void) => void; onRemove: () => void;
}) {
  const nav = useNav();
  const t = item.target;
  const isTime = ex.tracking === 'time';
  const units = settings.units;
  const repsHint = t ? (t.repsMin === t.repsMax ? `${t.repsMax}` : `${t.repsMin}–${t.repsMax}`) : '';
  const allDone = item.sets.length > 0 && item.sets.every(s => s.done);
  const live = w.endedAt === null;

  function toggle(i: number) {
    onChange(it => {
      const s = it.sets[i];
      if (!s.done) {
        const p = prev[i] ?? prev[prev.length - 1];
        if (isTime) s.seconds = s.seconds ?? t?.seconds ?? p?.seconds ?? 30;
        else {
          if (s.weight === null && ex.tracking === 'weight_reps') s.weight = t?.weight ?? p?.weight ?? null;
          if (s.reps === null) s.reps = t?.repsMax || p?.reps || null;
        }
        s.done = true; s.at = Date.now();
        if (live) onRest(t?.restSec ?? settings.defaultRest);
      } else s.done = false;
    });
  }

  return (
    <div className={`card ${allDone ? '' : 'indexed'}`} style={{ padding: 14 }}>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <button onClick={() => nav.push({ name: 'exercise', id: ex.id })}><ExerciseIcon ex={ex} size={30} /></button>
        <div className="grow">
          <div className="h3">{ex.name}</div>
          <div className="small dim">
            {t ? (isTime ? `${t.sets} × ${t.seconds}s · ${t.restSec}s rest` : `${t.sets} × ${repsHint}${t.weight ? ` @ ${fmtWeight(t.weight, units)}` : ''} · ${t.restSec}s rest`) : exerciseMeta(ex)}
          </div>
          {t?.reason && <div className="reason">{t.reason}</div>}
        </div>
        <button className="icon-btn" style={{ width: 34, height: 34, fontSize: 16 }} onClick={onRemove} aria-label="Remove exercise">✕</button>
      </div>

      <div style={{ marginTop: 12 }}>
        <div className={`set-grid set-head ${isTime ? 'time' : ''}`}>
          <div style={{ textAlign: 'center' }}>Set</div><div>Previous</div>
          {isTime ? <div style={{ textAlign: 'center' }}>Sec</div> : <><div style={{ textAlign: 'center' }}>{ex.tracking === 'reps' ? `+${units}` : units}</div><div style={{ textAlign: 'center' }}>Reps</div></>}
          <div />
        </div>
        {item.sets.map((s, i) => {
          const p = prev[i];
          const prevText = p ? (isTime ? `${p.seconds ?? '—'}s` : `${p.weight ? fmtWeight(p.weight, units, false) + ' × ' : ''}${p.reps ?? '—'}`) : '—';
          return (
            <div key={i} className={`set-grid set-row ${isTime ? 'time' : ''} ${s.done ? 'done' : ''}`}>
              <div className="set-idx">{i + 1}</div>
              <div className="prev">{prevText}</div>
              {isTime ? (
                <NumCell value={s.seconds ?? null} placeholder={String(t?.seconds ?? p?.seconds ?? '')} decimal={false} onCommit={v => onChange(it => { it.sets[i].seconds = v; })} />
              ) : (
                <>
                  <NumCell
                    value={s.weight === null ? null : Math.round(toDisplay(s.weight, units) * 100) / 100}
                    placeholder={t?.weight ? fmtWeight(t.weight, units, false) : p?.weight ? fmtWeight(p.weight, units, false) : ex.tracking === 'reps' ? 'BW' : '—'}
                    onCommit={v => onChange(it => { it.sets[i].weight = v === null ? null : fromDisplay(v, units); })}
                  />
                  <NumCell value={s.reps} placeholder={repsHint || (p?.reps ? String(p.reps) : '')} decimal={false} onCommit={v => onChange(it => { it.sets[i].reps = v; })} />
                </>
              )}
              <button className={`check ${s.done ? 'on' : ''}`} onClick={() => toggle(i)} aria-label="Complete set">✓</button>
            </div>
          );
        })}
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn ghost small grow" onClick={() => onChange(it => {
          const last = it.sets[it.sets.length - 1];
          it.sets.push({ weight: last?.weight ?? t?.weight ?? null, reps: null, seconds: null, done: false });
        })}>+ Set</button>
        {item.sets.length > 0 && <button className="btn ghost small" onClick={() => onChange(it => { it.sets.pop(); })}>− Set</button>}
      </div>
    </div>
  );
}

export default function WorkoutScreen({ id }: { id: string }) {
  const nav = useNav();
  const settings = useSettings();
  const history = useHistory();
  const { byId } = useCatalogue();
  const w = useLiveQuery(() => db.workouts.get(id), [id]);
  const [picker, setPicker] = useState(false);
  const [confirm, setConfirm] = useState<null | 'finish' | 'discard'>(null);
  const [rest, setRest] = useState<{ endsAt: number; total: number } | null>(null);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t); }, []);

  const prevById = useMemo(() => {
    const m = new Map<string, SetLog[]>();
    if (!w) return m;
    const before = history.filter(h => h.id !== w.id && h.startedAt < w.startedAt);
    for (const it of w.items) {
      const s = exerciseSessions(before, it.exerciseId);
      m.set(it.exerciseId, s.length ? s[s.length - 1].sets : []);
    }
    return m;
  }, [w, history]);

  if (w === undefined) return null;
  if (!w) return <div className="empty">Session not found <button className="link" onClick={nav.pop}>Back</button></div>;

  const live = w.endedAt === null;
  const change = (fn: (w: Workout) => void) => updateWorkout(w.id, fn);
  const doneSets = w.items.reduce((a, i) => a + i.sets.filter(s => s.done).length, 0);
  const totalSets = w.items.reduce((a, i) => a + i.sets.length, 0);

  async function finish() {
    await finishWorkout(w!.id);
    setConfirm(null);
    nav.replace({ name: 'summary', id: w!.id });
  }
  async function discard() {
    await deleteWorkout(w!.id);
    setConfirm(null);
    nav.pop();
  }

  return (
    <div>
      <div className="topbar">
        <Back onClick={nav.pop} />
        <div className="grow" style={{ textAlign: 'center' }}>
          <div className={`eyebrow ${live ? 'red' : ''}`}>{live ? 'Live session' : fmtDate(w.startedAt, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</div>
          <div className="num metal" style={{ fontSize: 24, lineHeight: 1.1 }}>{live ? fmtDuration(Date.now() - w.startedAt) : `${doneSets} sets`}</div>
        </div>
        {live
          ? <button className="btn red small" onClick={() => (doneSets === totalSets ? finish() : setConfirm('finish'))} disabled={doneSets === 0}>Finish</button>
          : <div style={{ width: 40 }} />}
      </div>

      <input className="input" style={{ width: '100%', background: 'transparent', boxShadow: 'none', padding: 0, fontFamily: 'var(--display)', fontSize: 30, fontWeight: 700, textTransform: 'uppercase', height: 40 }}
        value={w.name} onChange={e => change(x => { x.name = e.target.value; })} />
      {w.plannedMinutes && <div className="small dim" style={{ marginBottom: 6 }}>Planned {w.plannedMinutes} min · {doneSets}/{totalSets} sets done</div>}

      <div className="stack" style={{ marginTop: 12 }}>
        {w.items.map((it, idx) => {
          const ex = byId.get(it.exerciseId);
          if (!ex) return null;
          return (
            <ExerciseCard key={it.uid} w={w} item={it} ex={ex} settings={settings} prev={prevById.get(it.exerciseId) ?? []}
              onRest={sec => setRest({ endsAt: Date.now() + sec * 1000, total: sec })}
              onChange={fn => change(x => fn(x.items[idx]))}
              onRemove={() => change(x => { x.items.splice(idx, 1); })} />
          );
        })}
        {w.items.length === 0 && (
          <div className="card empty">
            <Icon3D name="dumbbell" size={70} className="" />
            <div style={{ marginTop: 8 }}>Add your first exercise.</div>
          </div>
        )}
        <button className="btn primary block" onClick={() => setPicker(true)}>+ Add exercise</button>
        {live
          ? <button className="btn ghost block" onClick={() => setConfirm('discard')}>Discard session</button>
          : <button className="btn ghost block" style={{ color: 'var(--red)' }} onClick={() => setConfirm('discard')}>Delete session</button>}
      </div>

      {rest && live && <RestTimer endsAt={rest.endsAt} total={rest.total} onAdd={() => setRest(r => r && { endsAt: r.endsAt + 15000, total: r.total + 15 })} onSkip={() => setRest(null)} />}

      <Sheet open={picker} onClose={() => setPicker(false)}>
        <div className="h2" style={{ marginBottom: 12 }}>Add exercise</div>
        <ExerciseList picked={new Set(w.items.map(i => i.exerciseId))} onPick={ex => {
          change(x => { x.items.push({ uid: uid(), exerciseId: ex.id, sets: [{ weight: null, reps: null, seconds: null, done: false }] }); });
          setPicker(false);
        }} />
      </Sheet>

      <Sheet open={confirm !== null} onClose={() => setConfirm(null)}>
        {confirm === 'finish' ? (
          <div className="stack">
            <div className="h2">Finish session?</div>
            <div className="muted">{totalSets - doneSets} unchecked set{totalSets - doneSets === 1 ? '' : 's'} will be dropped.</div>
            <button className="btn red block" onClick={finish}>Finish</button>
            <button className="btn ghost block" onClick={() => setConfirm(null)}>Keep training</button>
          </div>
        ) : (
          <div className="stack">
            <div className="h2">{live ? 'Discard session?' : 'Delete session?'}</div>
            <div className="muted">This can’t be undone.</div>
            <button className="btn red block" onClick={discard}>{live ? 'Discard' : 'Delete'}</button>
            <button className="btn ghost block" onClick={() => setConfirm(null)}>Cancel</button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
