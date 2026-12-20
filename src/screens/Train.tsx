import { useEffect, useState } from 'react';
import { Icon3D, Sheet } from '../components/ui';
import { useActiveWorkout, useCatalogue, useHistory, useSettings } from '../db';
import { startWorkout } from '../lib/actions';
import { fmtCompact, fmtDuration, fmtMinutes, relDay } from '../lib/format';
import { weekStart, workoutSetCount, workoutVolume } from '../lib/stats';
import { useNav } from '../nav';

/** yyyy-MM-ddTHH:mm in local time, for datetime-local inputs */
function localInput(ts: number) {
  const d = new Date(ts - new Date(ts).getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}

export default function TrainScreen() {
  const nav = useNav();
  const settings = useSettings();
  const history = useHistory();
  const active = useActiveWorkout();
  const { byId } = useCatalogue();
  const [pastOpen, setPastOpen] = useState(false);
  const [pastDate, setPastDate] = useState(() => localInput(Date.now() - 86400000));
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t); }, []);

  const thisWeek = history.filter(w => w.startedAt >= weekStart(Date.now()));
  const recent = [...history].reverse().slice(0, 8);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  async function startEmpty() {
    const id = await startWorkout();
    nav.push({ name: 'workout', id });
  }
  async function logPast() {
    const id = await startWorkout({ startedAt: new Date(pastDate).getTime(), past: true, name: 'Logged session' });
    setPastOpen(false);
    nav.push({ name: 'workout', id });
  }

  return (
    <div className="stack-lg">
      <header className="rise">
        <div className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <h1 className="title">{settings.name ? `${greet}, ${settings.name}` : 'Train'}</h1>
      </header>

      {active && (
        <button className="card hero indexed row rise" style={{ width: '100%', textAlign: 'left' }} onClick={() => nav.push({ name: 'workout', id: active.id })}>
          <Icon3D name="stopwatch" size={56} />
          <div className="grow">
            <div className="eyebrow red">In progress</div>
            <div className="h3 ellipsis">{active.name}</div>
            <div className="small muted">{active.items.length} exercises · {active.items.reduce((a, i) => a + i.sets.filter(s => s.done).length, 0)} sets done</div>
          </div>
          <div className="num metal" style={{ fontSize: 26 }}>{fmtDuration(Date.now() - active.startedAt)}</div>
        </button>
      )}

      <section className="col rise" style={{ animationDelay: '60ms' }}>
        <button className="card hero row" style={{ width: '100%', textAlign: 'left', padding: 18 }} onClick={() => nav.setTab('generate')}>
          <div className="grow">
            <div className="eyebrow">Session builder</div>
            <div className="h2" style={{ fontSize: 26, marginTop: 4 }}>Build my session</div>
            <div className="small muted" style={{ marginTop: 4 }}>Time + goal in, a plan with your weights out.</div>
          </div>
          <Icon3D name="bolt" size={74} />
        </button>
        <div className="grid-2">
          <button className="card row" style={{ textAlign: 'left' }} onClick={startEmpty} disabled={!!active}>
            <Icon3D name="dumbbell" size={36} />
            <div className="h3" style={{ fontSize: 16 }}>Empty<br />workout</div>
          </button>
          <button className="card row" style={{ textAlign: 'left' }} onClick={() => setPastOpen(true)}>
            <Icon3D name="plate" size={36} />
            <div className="h3" style={{ fontSize: 16 }}>Log past<br />session</div>
          </button>
        </div>
      </section>

      <section className="rise" style={{ animationDelay: '120ms' }}>
        <div className="section-head"><span className="eyebrow">This week</span></div>
        <div className="grid-3">
          <div className="card stat"><div className="v metal">{thisWeek.length}</div><div className="l">Sessions</div></div>
          <div className="card stat"><div className="v metal">{thisWeek.reduce((a, w) => a + workoutSetCount(w), 0)}</div><div className="l">Sets</div></div>
          <div className="card stat"><div className="v metal">{fmtCompact(thisWeek.reduce((a, w) => a + workoutVolume(w), 0), settings.units)}</div><div className="l">Volume {settings.units}</div></div>
        </div>
      </section>

      <section className="rise" style={{ animationDelay: '180ms' }}>
        <div className="section-head"><span className="eyebrow">Recent sessions</span></div>
        {recent.length === 0 ? (
          <div className="card empty">
            <Icon3D name="trophy" size={64} className="" />
            <div style={{ marginTop: 10 }}>Your sessions will stack up here.</div>
          </div>
        ) : (
          <div className="card flush list">
            {recent.map(w => (
              <button key={w.id} className="list-row" onClick={() => nav.push({ name: 'workout', id: w.id })}>
                <div className="grow">
                  <div className="h3 ellipsis" style={{ fontSize: 16 }}>{w.name}</div>
                  <div className="small dim ellipsis">{w.items.map(i => byId.get(i.exerciseId)?.name).filter(Boolean).join(', ')}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="small muted">{relDay(w.startedAt)}</div>
                  <div className="tiny dim">{w.endedAt ? fmtMinutes(w.endedAt - w.startedAt) : ''} · {workoutSetCount(w)} sets</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <Sheet open={pastOpen} onClose={() => setPastOpen(false)}>
        <div className="stack">
          <div className="h2">Log a past session</div>
          <div className="small muted">Add a session you did without the app. It counts towards progress and suggestions.</div>
          <div className="field">
            <label>Date & time</label>
            <input className="input" type="datetime-local" value={pastDate} max={localInput(Date.now())} onChange={e => setPastDate(e.target.value)} />
          </div>
          <button className="btn primary block" onClick={logPast}>Continue</button>
        </div>
      </Sheet>
    </div>
  );
}
