import { useRef, useState } from 'react';
import { Icon3D, Sheet, Toggle, useToast } from '../components/ui';
import type { Equipment } from '../data/types';
import { EQUIPMENT_ICON, EQUIPMENT_LABEL } from '../data/types';
import { eraseAll, exportAll, importAll, saveSettings, useCatalogue, useHistory, useSettings, type Backup } from '../db';
import { fmtNum, fromDisplay, toDisplay } from '../lib/format';

export default function ProfileScreen() {
  const settings = useSettings();
  const history = useHistory();
  const { byId } = useCatalogue();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [erase, setErase] = useState(false);
  const [bwText, setBwText] = useState<string | null>(null);
  const u = settings.units;

  async function doExport() {
    const data = JSON.stringify(await exportAll(), null, 1);
    const name = `forge-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([data], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Forge backup' }); return; } catch { /* cancelled → fall back */ }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  async function doImport(f: File) {
    try {
      const data = JSON.parse(await f.text()) as Backup;
      await importAll(data);
      toast(`Imported ${data.workouts.length} sessions`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Import failed');
    }
  }

  const eq = (e: Equipment) => settings.equipment.includes(e);

  return (
    <div className="stack-lg">
      <header className="row between rise">
        <div><div className="eyebrow">Profile</div><h1 className="title">{settings.name || 'You'}</h1></div>
        <Icon3D name="profile" size={64} />
      </header>

      <section className="card stack rise">
        <div className="field"><label>Name</label>
          <input className="input" value={settings.name} placeholder="What should Forge call you?" onChange={e => saveSettings({ name: e.target.value })} />
        </div>
        <div className="grid-2">
          <div className="field"><label>Units</label>
            <div className="seg">
              {(['kg', 'lb'] as const).map(x => <button key={x} className={u === x ? 'on' : ''} onClick={() => saveSettings({ units: x })}>{x.toUpperCase()}</button>)}
            </div>
          </div>
          <div className="field"><label>Bodyweight ({u})</label>
            <input className="input" inputMode="decimal"
              value={bwText ?? (settings.bodyweight ? fmtNum(toDisplay(settings.bodyweight, u), 1) : '')}
              onFocus={e => setBwText(e.target.value)}
              onBlur={() => setBwText(null)}
              onChange={e => { setBwText(e.target.value); const v = parseFloat(e.target.value.replace(',', '.')); saveSettings({ bodyweight: Number.isFinite(v) ? fromDisplay(v, u) : null }); }} />
          </div>
        </div>
        <div className="field"><label>Default rest</label>
          <div className="seg">
            {[60, 90, 120, 180].map(s => <button key={s} className={settings.defaultRest === s ? 'on' : ''} onClick={() => saveSettings({ defaultRest: s })}>{s}s</button>)}
          </div>
        </div>
      </section>

      <section className="rise">
        <div className="section-head"><span className="eyebrow">My gym has</span><span className="tiny dim">Used by the session builder</span></div>
        <div className="card flush list">
          {(Object.keys(EQUIPMENT_LABEL) as Equipment[]).map(e => (
            <div key={e} className="list-row">
              <div className="tile-icon" style={{ width: 42, height: 42 }}><img className="icon3d" src={`${import.meta.env.BASE_URL}icons3d/${EQUIPMENT_ICON[e]}.png`} width={30} height={30} alt="" /></div>
              <div className="grow h3" style={{ fontSize: 16 }}>{EQUIPMENT_LABEL[e]}</div>
              <Toggle on={eq(e)} onChange={on => saveSettings({ equipment: on ? [...settings.equipment, e] : settings.equipment.filter(x => x !== e) })} />
            </div>
          ))}
        </div>
      </section>

      {settings.excluded.length > 0 && (
        <section className="rise">
          <div className="section-head"><span className="eyebrow">Excluded from suggestions</span></div>
          <div className="card flush list">
            {settings.excluded.map(id => (
              <div key={id} className="list-row">
                <div className="grow">{byId.get(id)?.name ?? id}</div>
                <button className="link" onClick={() => saveSettings({ excluded: settings.excluded.filter(x => x !== id) })}>Restore</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="rise">
        <div className="section-head"><span className="eyebrow">Your data</span><span className="tiny dim">{history.length} sessions on this phone</span></div>
        <div className="card stack">
          <div className="small muted">Everything lives on this phone only. Export a backup regularly; save it to Files or iCloud Drive.</div>
          <div className="grid-2">
            <button className="btn primary" onClick={doExport}>Export</button>
            <button className="btn ghost" onClick={() => fileRef.current?.click()}>Import</button>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={e => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = ''; }} />
          <button className="link" style={{ color: 'var(--red)', alignSelf: 'flex-start' }} onClick={() => setErase(true)}>Erase all data</button>
        </div>
      </section>

      <div className="tiny dim" style={{ textAlign: 'center' }}>Forge · v0.1</div>

      <Sheet open={erase} onClose={() => setErase(false)}>
        <div className="stack">
          <div className="h2">Erase everything?</div>
          <div className="muted">All sessions, custom exercises and settings on this phone are deleted. Export first if you want a copy.</div>
          <button className="btn red block" onClick={async () => { await eraseAll(); setErase(false); toast('All data erased'); }}>Erase</button>
          <button className="btn ghost block" onClick={() => setErase(false)}>Cancel</button>
        </div>
      </Sheet>
    </div>
  );
}
