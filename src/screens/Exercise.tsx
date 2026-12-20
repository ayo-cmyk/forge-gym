import { useMemo, useState } from 'react';
import { LineChart } from '../components/charts';
import { Back, Icon3D, Sheet, Toggle, useToast } from '../components/ui';
import { EQUIPMENT_ICON, EQUIPMENT_LABEL, MUSCLE_LABEL, PATTERN_LABEL } from '../data/types';
import { db, saveSettings, useCatalogue, useHistory, useSettings } from '../db';
import { fmtDate, fmtE1, fmtWeight, toDisplay } from '../lib/format';
import { exerciseSessions } from '../lib/stats';
import { useNav } from '../nav';

export default function ExerciseScreen({ id }: { id: string }) {
  const nav = useNav();
  const toast = useToast();
  const settings = useSettings();
  const history = useHistory();
  const { byId } = useCatalogue();
  const ex = byId.get(id);
  const sessions = useMemo(() => exerciseSessions(history, id), [history, id]);
  const [del, setDel] = useState(false);
  if (!ex) return <div className="empty">Exercise not found <button className="link" onClick={nav.pop}>Back</button></div>;

  const u = settings.units;
  const wr = ex.tracking === 'weight_reps';
  const best1 = Math.max(0, ...sessions.map(s => s.best1rm));
  const heaviest = sessions.reduce((a, s) => (s.top && (s.top.weight ?? 0) > (a?.weight ?? 0) ? s.top : a), null as null | { weight: number | null; reps: number | null });
  const excluded = settings.excluded.includes(ex.id);
  const metric = (s: (typeof sessions)[number]) => (wr ? toDisplay(s.best1rm, u) : ex.tracking === 'reps' ? s.bestReps : s.bestSeconds);

  return (
    <div className="stack-lg">
      <div className="topbar" style={{ marginBottom: 0 }}><Back onClick={nav.pop} /></div>
      <header className="row rise" style={{ alignItems: 'center' }}>
        <div className="grow">
          <div className="eyebrow">{MUSCLE_LABEL[ex.primary]}{ex.secondary.length ? ` + ${ex.secondary.map(m => MUSCLE_LABEL[m]).join(', ')}` : ''}</div>
          <h1 className="title" style={{ fontSize: 34 }}>{ex.name}</h1>
          <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
            <span className="badge plat">{EQUIPMENT_LABEL[ex.equipment]}</span>
            <span className="badge plat">{PATTERN_LABEL[ex.pattern]}</span>
            {ex.compound && <span className="badge">Compound</span>}
          </div>
        </div>
        <Icon3D name={EQUIPMENT_ICON[ex.equipment]} size={96} />
      </header>

      <section className="grid-3 rise">
        {wr ? <>
          <div className="card stat"><div className="v metal">{best1 ? fmtE1(best1, u, false) : '—'}</div><div className="l">Est. 1RM {u}</div></div>
          <div className="card stat"><div className="v metal">{heaviest?.weight ? `${fmtWeight(heaviest.weight, u, false)}` : '—'}</div><div className="l">Heaviest{heaviest?.reps ? ` ×${heaviest.reps}` : ''}</div></div>
        </> : <>
          <div className="card stat"><div className="v metal">{sessions.length ? Math.max(...sessions.map(metric)) : '—'}</div><div className="l">Best {ex.tracking === 'reps' ? 'reps' : 'sec'}</div></div>
          <div className="card stat"><div className="v metal">{sessions.reduce((a, s) => a + s.sets.length, 0)}</div><div className="l">Total sets</div></div>
        </>}
        <div className="card stat"><div className="v metal">{sessions.length}</div><div className="l">Sessions</div></div>
      </section>

      <section className="card rise">
        <div className="eyebrow" style={{ marginBottom: 8 }}>{wr ? `Estimated 1RM (${u})` : ex.tracking === 'reps' ? 'Best set reps' : 'Best set seconds'}</div>
        {sessions.length >= 1
          ? <LineChart points={sessions.map(s => ({ x: s.date, y: metric(s), label: fmtDate(s.date, { day: 'numeric', month: 'short' }) }))} format={v => String(Math.round(v))} />
          : <div className="empty small">Log this exercise to start the curve.</div>}
      </section>

      <section className="rise">
        <div className="section-head"><span className="eyebrow">History</span></div>
        {sessions.length === 0 ? <div className="card empty small">No sets logged yet.</div> : (
          <div className="card flush list">
            {[...sessions].reverse().slice(0, 20).map(s => (
              <button key={s.workoutId} className="list-row" style={{ alignItems: 'flex-start' }} onClick={() => nav.push({ name: 'workout', id: s.workoutId })}>
                <div style={{ width: 70 }} className="small muted">{fmtDate(s.date, { day: 'numeric', month: 'short' })}<div className="tiny dim">{new Date(s.date).getFullYear()}</div></div>
                <div className="grow small" style={{ color: 'var(--platinum)' }}>
                  {s.sets.map((x, i) => (
                    <span key={i} className="num" style={{ fontSize: 15, marginRight: 10, color: x === s.top ? 'var(--red)' : undefined }}>
                      {ex.tracking === 'time' ? `${x.seconds}s` : `${x.weight ? fmtWeight(x.weight, u, false) + '×' : ''}${x.reps}`}
                    </span>
                  ))}
                </div>
                {wr && <div className="tiny dim" style={{ textAlign: 'right' }}>{fmtE1(s.best1rm, u, false)}<br />e1RM</div>}
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="card rise">
        <div className="row between">
          <div><div className="h3" style={{ fontSize: 16 }}>Use in suggestions</div><div className="small dim">Turn off to keep it out of built sessions.</div></div>
          <Toggle on={!excluded} onChange={on => saveSettings({ excluded: on ? settings.excluded.filter(x => x !== ex.id) : [...settings.excluded, ex.id] })} />
        </div>
      </section>

      {ex.custom && <button className="btn ghost block" style={{ color: 'var(--red)' }} onClick={() => setDel(true)}>Delete exercise</button>}
      <Sheet open={del} onClose={() => setDel(false)}>
        <div className="stack">
          <div className="h2">Delete {ex.name}?</div>
          <div className="muted">Logged sets stay in your history but won’t show a name.</div>
          <button className="btn red block" onClick={async () => { await db.customExercises.delete(ex.id); toast('Deleted'); nav.pop(); }}>Delete</button>
          <button className="btn ghost block" onClick={() => setDel(false)}>Cancel</button>
        </div>
      </Sheet>
    </div>
  );
}
