import { useState } from 'react';
import { ExerciseIcon, Icon3D } from '../components/ui';
import type { Focus, Goal } from '../data/types';
import { FOCUS_LABEL, GOAL_LABEL } from '../data/types';
import { useActiveWorkout, useCatalogue, useHistory, useSettings } from '../db';
import { startWorkout } from '../lib/actions';
import { fmtWeight } from '../lib/format';
import { generateSession, GOALS, type GenResult } from '../lib/generator';
import { useNav } from '../nav';

const TIMES = [30, 45, 60, 75, 90];
const GOAL_META: Record<Goal, { icon: string; blurb: string }> = {
  strength: { icon: 'plate', blurb: 'Heavy, low reps, long rest' },
  hypertrophy: { icon: 'dumbbell', blurb: 'Moderate load, 6–15 reps' },
  endurance: { icon: 'stopwatch', blurb: 'Light, high reps, short rest' },
  fatloss: { icon: 'flame', blurb: 'Dense work + finisher' }
};

export default function GenerateScreen() {
  const nav = useNav();
  const settings = useSettings();
  const history = useHistory();
  const active = useActiveWorkout();
  const { list, byId } = useCatalogue();
  const [minutes, setMinutes] = useState(60);
  const [goal, setGoal] = useState<Goal>('hypertrophy');
  const [focus, setFocus] = useState<Focus>('auto');
  const [plan, setPlan] = useState<GenResult | null>(null);

  const build = () => setPlan(generateSession({ minutes, goal, focus, seed: Date.now() }, history, list, byId, settings));

  async function start() {
    if (!plan) return;
    const id = await startWorkout({ name: plan.name, items: plan.items, goal, focus: plan.focus, plannedMinutes: minutes });
    setPlan(null);
    nav.push({ name: 'workout', id });
  }

  return (
    <div className="stack-lg">
      <header className="row between rise">
        <div>
          <div className="eyebrow">Session builder</div>
          <h1 className="title">Build</h1>
        </div>
        <Icon3D name="bolt" size={64} />
      </header>

      <section className="rise" style={{ animationDelay: '40ms' }}>
        <div className="section-head"><span className="eyebrow">Time available</span><span className="num metal" style={{ fontSize: 20 }}>{minutes} min</span></div>
        <div className="seg">
          {TIMES.map(t => <button key={t} className={minutes === t ? 'on' : ''} onClick={() => { setMinutes(t); setPlan(null); }}>{t}</button>)}
        </div>
      </section>

      <section className="rise" style={{ animationDelay: '80ms' }}>
        <div className="section-head"><span className="eyebrow">Outcome</span></div>
        <div className="grid-2">
          {(Object.keys(GOAL_META) as Goal[]).map(g => (
            <button key={g} className={`goal-card ${goal === g ? 'on' : ''}`} onClick={() => { setGoal(g); setPlan(null); }}>
              <Icon3D name={GOAL_META[g].icon} size={44} />
              <div className="h3" style={{ marginTop: 8 }}>{GOAL_LABEL[g]}</div>
              <div className="tiny dim">{GOAL_META[g].blurb}</div>
            </button>
          ))}
        </div>
      </section>

      <section className="rise" style={{ animationDelay: '120ms' }}>
        <div className="section-head"><span className="eyebrow">Focus</span></div>
        <div className="chips">
          {(Object.keys(FOCUS_LABEL) as Focus[]).map(f => (
            <button key={f} className={`chip ${focus === f ? 'on' : ''}`} onClick={() => { setFocus(f); setPlan(null); }}>{FOCUS_LABEL[f]}</button>
          ))}
        </div>
        {focus === 'auto' && <div className="small dim" style={{ marginTop: 8 }}>Picks the muscles you’ve rested longest.</div>}
      </section>

      {!plan && <button className="btn red block" onClick={build}><span>Build session</span></button>}

      {plan && (
        <section className="stack rise">
          <div className="card hero indexed">
            <div className="eyebrow red">Your session</div>
            <div className="h2" style={{ fontSize: 26, marginTop: 2 }}>{plan.name}</div>
            <div className="small muted" style={{ marginTop: 4 }}>{plan.why}</div>
            <div className="row" style={{ marginTop: 10, gap: 16 }}>
              <div><span className="num metal" style={{ fontSize: 22 }}>~{plan.minutes}</span> <span className="tiny dim">MIN</span></div>
              <div><span className="num metal" style={{ fontSize: 22 }}>{plan.items.length}</span> <span className="tiny dim">EXERCISES</span></div>
              <div><span className="num metal" style={{ fontSize: 22 }}>{plan.items.reduce((a, i) => a + (i.target?.sets ?? 0), 0)}</span> <span className="tiny dim">SETS</span></div>
            </div>
          </div>
          <div className="card flush list">
            {plan.items.map((it, i) => {
              const ex = byId.get(it.exerciseId)!;
              const t = it.target!;
              return (
                <div key={it.uid} className="list-row" style={{ alignItems: 'flex-start' }}>
                  <div className="num dim" style={{ width: 16, fontSize: 16, paddingTop: 12 }}>{i + 1}</div>
                  <ExerciseIcon ex={ex} size={28} />
                  <div className="grow">
                    <div className="h3" style={{ fontSize: 16 }}>{ex.name}</div>
                    <div className="small" style={{ color: 'var(--platinum)' }}>
                      {t.seconds ? `${t.sets} × ${t.seconds}s` : `${t.sets} × ${t.repsMin === t.repsMax ? t.repsMax : `${t.repsMin}–${t.repsMax}`}`}
                      {t.weight ? ` @ ${fmtWeight(t.weight, settings.units)}` : ''}
                      <span className="dim"> · {t.restSec}s rest</span>
                    </div>
                    {t.reason && <div className="reason">{t.reason}</div>}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="small dim">Rep ranges for {GOAL_LABEL[goal].toLowerCase()}: compounds {GOALS[goal].compound.repsMin}–{GOALS[goal].compound.repsMax}, accessories {GOALS[goal].isolation.repsMin}–{GOALS[goal].isolation.repsMax}. Warm-up of ~5 min included.</div>
          <div className="grid-2">
            <button className="btn ghost" onClick={build}>Shuffle</button>
            <button className="btn red" onClick={start} disabled={!!active}>Start</button>
          </div>
          {active && <div className="small red">Finish your current session before starting a new one.</div>}
        </section>
      )}
    </div>
  );
}
