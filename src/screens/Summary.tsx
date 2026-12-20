import { useLiveQuery } from 'dexie-react-hooks';
import { Icon3D, Stat } from '../components/ui';
import { db, useCatalogue, useHistory, useSettings } from '../db';
import { fmtCompact, fmtE1, fmtMinutes, fmtWeight } from '../lib/format';
import { prsInWorkout, workoutSetCount, workoutVolume } from '../lib/stats';
import { useNav } from '../nav';

export default function SummaryScreen({ id }: { id: string }) {
  const nav = useNav();
  const settings = useSettings();
  const history = useHistory();
  const { byId } = useCatalogue();
  const w = useLiveQuery(() => db.workouts.get(id), [id]);
  if (!w) return null;
  const prs = prsInWorkout(w, history, byId);
  const u = settings.units;

  return (
    <div className="stack-lg" style={{ paddingTop: 20 }}>
      <div className="col rise" style={{ alignItems: 'center', textAlign: 'center' }}>
        <Icon3D name="trophy" size={150} />
        <div className="eyebrow red" style={{ marginTop: 12 }}>Session complete</div>
        <h1 className="title">{w.name}</h1>
      </div>
      <section className="grid-3 rise" style={{ animationDelay: '80ms' }}>
        <Stat value={fmtMinutes((w.endedAt ?? Date.now()) - w.startedAt)} label="Duration" />
        <Stat value={workoutSetCount(w)} label="Sets" />
        <Stat value={fmtCompact(workoutVolume(w), u)} label={`Volume ${u}`} />
      </section>
      <section className="rise" style={{ animationDelay: '140ms' }}>
        <div className="section-head"><span className="eyebrow">{prs.length ? `${prs.length} new record${prs.length > 1 ? 's' : ''}` : 'Records'}</span></div>
        {prs.length === 0 ? (
          <div className="card empty small">No records this time. Consistency is what builds them.</div>
        ) : (
          <div className="card flush list">
            {prs.map((p, i) => (
              <div key={i} className="list-row">
                <Icon3D name="trophy" size={34} />
                <div className="grow">
                  <div className="h3" style={{ fontSize: 16 }}>{byId.get(p.exerciseId)?.name}</div>
                  <div className="tiny dim">{p.kind === 'e1rm' ? `Est. 1RM from ${fmtWeight(p.set.weight, u)} × ${p.set.reps}` : p.kind === 'weight' ? 'Heaviest set' : p.kind === 'reps' ? 'Most reps' : 'Longest hold'}</div>
                </div>
                <div className="num red" style={{ fontSize: 19 }}>{p.kind === 'reps' ? p.value : p.kind === 'time' ? `${p.value}s` : p.kind === 'e1rm' ? fmtE1(p.value, u) : fmtWeight(p.value, u)}</div>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="card flush list rise" style={{ animationDelay: '200ms' }}>
        {w.items.map(it => (
          <div key={it.uid} className="list-row">
            <div className="grow h3" style={{ fontSize: 15 }}>{byId.get(it.exerciseId)?.name}</div>
            <div className="small muted num" style={{ fontSize: 14 }}>
              {it.sets.map(s => (s.seconds ? `${s.seconds}s` : `${s.weight ? fmtWeight(s.weight, u, false) + '×' : ''}${s.reps ?? ''}`)).join('  ')}
            </div>
          </div>
        ))}
      </section>
      <button className="btn primary block" onClick={() => { nav.pop(); nav.setTab('progress'); }}>See progress</button>
      <button className="btn ghost block" onClick={nav.pop}>Done</button>
    </div>
  );
}
