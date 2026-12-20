import { useMemo } from 'react';
import { BarChart, HBars, Sparkline } from '../components/charts';
import { ExerciseIcon, Icon3D, Stat } from '../components/ui';
import { GROUP_LABEL, MUSCLE_GROUP, type Group } from '../data/types';
import { useCatalogue, useHistory, useSettings } from '../db';
import { fmtCompact, fmtE1, fmtWeight, relDay, toDisplay } from '../lib/format';
import { allPRs, exerciseSessions, setsPerMuscle, weekStart, weekStreak, weeklyVolume } from '../lib/stats';
import { useNav } from '../nav';

export default function ProgressScreen() {
  const nav = useNav();
  const settings = useSettings();
  const history = useHistory();
  const { list, byId } = useCatalogue();
  const u = settings.units;

  const weeks = useMemo(() => weeklyVolume(history, 8), [history]);
  const prs = useMemo(() => allPRs(history, byId).slice(0, 6), [history, byId]);
  const split = useMemo(() => {
    const m = setsPerMuscle(history, byId, weekStart(Date.now()));
    const g = new Map<Group, number>();
    for (const [muscle, n] of m) g.set(MUSCLE_GROUP[muscle], (g.get(MUSCLE_GROUP[muscle]) ?? 0) + n);
    return (Object.keys(GROUP_LABEL) as Group[]).filter(k => k !== 'cardio').map(k => ({ label: GROUP_LABEL[k], value: g.get(k) ?? 0 }));
  }, [history, byId]);
  const lifts = useMemo(() => list
    .filter(e => e.tracking === 'weight_reps')
    .map(e => ({ ex: e, s: exerciseSessions(history, e.id) }))
    .filter(x => x.s.length > 0)
    .sort((a, b) => b.s.length - a.s.length || b.s[b.s.length - 1].best1rm - a.s[a.s.length - 1].best1rm)
    .slice(0, 8), [list, history]);

  const thisW = weeks[weeks.length - 1], lastW = weeks[weeks.length - 2];
  const delta = lastW?.volume ? ((thisW.volume - lastW.volume) / lastW.volume) * 100 : null;
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);

  if (!history.length) {
    return (
      <div className="stack-lg">
        <header className="rise"><div className="eyebrow">Analytics</div><h1 className="title">Progress</h1></header>
        <div className="card hero empty rise">
          <Icon3D name="progress" size={96} className="" />
          <div className="h3" style={{ marginTop: 12 }}>No sessions yet</div>
          <div className="small dim" style={{ marginTop: 4 }}>Finish a workout and your strength curves, volume and records show up here.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="stack-lg">
      <header className="row between rise">
        <div><div className="eyebrow">Analytics</div><h1 className="title">Progress</h1></div>
        <Icon3D name="progress" size={60} />
      </header>

      <section className="grid-3 rise">
        <Stat value={history.filter(w => w.startedAt >= monthStart.getTime()).length} label="This month" />
        <Stat value={weekStreak(history)} label="Week streak" />
        <Stat value={history.length} label="All time" />
      </section>

      <section className="card rise">
        <div className="row between">
          <div>
            <div className="eyebrow">Weekly volume</div>
            <div className="num metal" style={{ fontSize: 30 }}>{fmtCompact(thisW.volume, u)} <span className="small dim">{u}</span></div>
          </div>
          {delta !== null && <span className={`badge ${delta >= 0 ? 'plat' : ''}`}>{delta >= 0 ? '▲' : '▼'} {Math.abs(Math.round(delta))}% vs last wk</span>}
        </div>
        <BarChart data={weeks.map(w => ({ label: new Date(w.start).toLocaleDateString(undefined, { day: 'numeric', month: 'numeric' }), value: toDisplay(w.volume, u) }))}
          format={v => (v >= 10000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v)))} />
      </section>

      <section className="card rise">
        <div className="eyebrow" style={{ marginBottom: 12 }}>Sets this week by muscle</div>
        <HBars data={split} />
        <div className="tiny dim" style={{ marginTop: 10 }}>Secondary muscles count as half a set. 10–20 hard sets per muscle per week is a solid growth range.</div>
      </section>

      <section className="rise">
        <div className="section-head"><span className="eyebrow">Main lifts · est. 1RM</span></div>
        <div className="card flush list">
          {lifts.map(({ ex, s }) => {
            const vals = s.slice(-10).map(x => toDisplay(x.best1rm, u));
            const cur = s[s.length - 1].best1rm, first = s[0].best1rm;
            return (
              <button key={ex.id} className="list-row" onClick={() => nav.push({ name: 'exercise', id: ex.id })}>
                <ExerciseIcon ex={ex} size={28} />
                <div className="grow">
                  <div className="h3 ellipsis" style={{ fontSize: 16 }}>{ex.name}</div>
                  <div className="tiny dim">{s.length} sessions{cur > first ? ` · +${fmtE1(cur - first, u)}` : ''}</div>
                </div>
                <Sparkline values={vals} />
                <div className="num" style={{ fontSize: 18, width: 58, textAlign: 'right' }}>{fmtE1(Math.max(...s.map(x => x.best1rm)), u, false)}</div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="rise">
        <div className="section-head"><span className="eyebrow">Recent records</span></div>
        {prs.length === 0 ? <div className="card empty small">Beat a previous best and it lands here.</div> : (
          <div className="card flush list">
            {prs.map((p, i) => {
              const ex = byId.get(p.exerciseId);
              return (
                <div key={i} className="list-row">
                  <Icon3D name="trophy" size={34} />
                  <div className="grow">
                    <div className="h3 ellipsis" style={{ fontSize: 16 }}>{ex?.name}</div>
                    <div className="tiny dim">{relDay(p.date)} · {p.kind === 'e1rm' ? 'Est. 1RM' : p.kind === 'weight' ? 'Heaviest' : p.kind === 'reps' ? 'Most reps' : 'Longest'}</div>
                  </div>
                  <div className="num red" style={{ fontSize: 18 }}>
                    {p.kind === 'reps' ? `${p.value} reps` : p.kind === 'time' ? `${p.value}s` : p.kind === 'e1rm' ? fmtE1(p.value, u) : fmtWeight(p.value, u)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
