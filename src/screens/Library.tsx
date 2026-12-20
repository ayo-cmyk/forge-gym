import { useMemo, useState } from 'react';
import { ExerciseIcon, Sheet, exerciseMeta, useToast } from '../components/ui';
import type { Equipment, Exercise, Group, Muscle, Pattern, Tracking } from '../data/types';
import { EQUIPMENT_LABEL, GROUP_LABEL, MUSCLE_GROUP, MUSCLE_LABEL, PATTERN_LABEL } from '../data/types';
import { db, uid, useCatalogue, useHistory, useSettings } from '../db';
import { fmtE1 } from '../lib/format';
import { exerciseSessions } from '../lib/stats';
import { useNav } from '../nav';

export function ExerciseList({ onPick, picked }: { onPick: (ex: Exercise) => void; picked?: Set<string> }) {
  const { list } = useCatalogue();
  const history = useHistory();
  const settings = useSettings();
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<Group | 'all' | 'mine'>('all');

  const used = useMemo(() => {
    const m = new Map<string, { n: number; best: number }>();
    for (const ex of list) {
      const s = exerciseSessions(history, ex.id);
      if (s.length) m.set(ex.id, { n: s.length, best: Math.max(...s.map(x => x.best1rm)) });
    }
    return m;
  }, [list, history]);

  const shown = list.filter(ex => {
    if (q && !ex.name.toLowerCase().includes(q.toLowerCase())) return false;
    if (group === 'mine') return used.has(ex.id) || ex.custom;
    if (group !== 'all' && MUSCLE_GROUP[ex.primary] !== group) return false;
    return true;
  });

  return (
    <div className="stack">
      <div className="search">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6b6a68" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input placeholder={`Search ${list.length} exercises`} value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <div className="chips">
        {(['all', 'mine', ...Object.keys(GROUP_LABEL)] as (Group | 'all' | 'mine')[]).map(g => (
          <button key={g} className={`chip ${group === g ? 'on' : ''}`} onClick={() => setGroup(g)}>
            {g === 'all' ? 'All' : g === 'mine' ? 'My lifts' : GROUP_LABEL[g as Group]}
          </button>
        ))}
      </div>
      <div className="card flush list">
        {shown.map(ex => {
          const u = used.get(ex.id);
          const isPicked = picked?.has(ex.id);
          return (
            <button key={ex.id} className="list-row" onClick={() => onPick(ex)} style={{ position: 'relative' }}>
              {isPicked && <span style={{ position: 'absolute', left: 0, top: 12, bottom: 12, width: 3, background: 'var(--red)', borderRadius: '0 3px 3px 0' }} />}
              <ExerciseIcon ex={ex} size={30} />
              <div className="grow">
                <div className="h3 ellipsis" style={{ fontSize: 16 }}>{ex.name}</div>
                <div className="small dim">{exerciseMeta(ex)}{ex.custom ? ' · Custom' : ''}{settings.excluded.includes(ex.id) ? ' · Excluded' : ''}</div>
              </div>
              {u && u.best > 0 ? (
                <div style={{ textAlign: 'right' }}>
                  <div className="num" style={{ fontSize: 17 }}>{fmtE1(u.best, settings.units, false)}</div>
                  <div className="tiny dim">e1RM</div>
                </div>
              ) : u ? <span className="badge plat">{u.n}×</span> : <span className="chev">›</span>}
            </button>
          );
        })}
        {shown.length === 0 && <div className="empty">No matches</div>}
      </div>
    </div>
  );
}

export function NewExerciseSheet({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated?: (ex: Exercise) => void }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [primary, setPrimary] = useState<Muscle>('chest');
  const [equipment, setEquipment] = useState<Equipment>('dumbbell');
  const [pattern, setPattern] = useState<Pattern>('isolation');
  const [tracking, setTracking] = useState<Tracking>('weight_reps');
  async function save() {
    if (!name.trim()) return;
    const ex: Exercise = {
      id: `custom-${uid()}`, name: name.trim(), primary, secondary: [], equipment, pattern,
      compound: !['isolation', 'core'].includes(pattern), tracking, custom: true
    };
    await db.customExercises.add(ex);
    toast('Exercise added');
    setName('');
    onCreated?.(ex);
    onClose();
  }
  return (
    <Sheet open={open} onClose={onClose}>
      <div className="stack">
        <div className="h2">New exercise</div>
        <div className="field"><label>Name</label><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Smith Machine Incline Press" /></div>
        <div className="grid-2">
          <div className="field"><label>Main muscle</label>
            <select className="input" value={primary} onChange={e => setPrimary(e.target.value as Muscle)}>
              {Object.entries(MUSCLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select></div>
          <div className="field"><label>Equipment</label>
            <select className="input" value={equipment} onChange={e => setEquipment(e.target.value as Equipment)}>
              {Object.entries(EQUIPMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select></div>
          <div className="field"><label>Movement</label>
            <select className="input" value={pattern} onChange={e => setPattern(e.target.value as Pattern)}>
              {Object.entries(PATTERN_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select></div>
          <div className="field"><label>Track by</label>
            <select className="input" value={tracking} onChange={e => setTracking(e.target.value as Tracking)}>
              <option value="weight_reps">Weight × reps</option>
              <option value="reps">Reps only</option>
              <option value="time">Time</option>
            </select></div>
        </div>
        <button className="btn primary block" onClick={save} disabled={!name.trim()}>Add exercise</button>
      </div>
    </Sheet>
  );
}

export default function LibraryScreen() {
  const nav = useNav();
  const [adding, setAdding] = useState(false);
  return (
    <div className="stack-lg">
      <header className="row between rise">
        <div>
          <div className="eyebrow">Catalogue</div>
          <h1 className="title">Library</h1>
        </div>
        <button className="icon-btn" onClick={() => setAdding(true)} aria-label="Add exercise">＋</button>
      </header>
      <ExerciseList onPick={ex => nav.push({ name: 'exercise', id: ex.id })} />
      <NewExerciseSheet open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
