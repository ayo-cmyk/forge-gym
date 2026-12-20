import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Exercise } from '../data/types';
import { EQUIPMENT_ICON, EQUIPMENT_LABEL, MUSCLE_LABEL } from '../data/types';

const BASE = import.meta.env.BASE_URL;

export function Icon3D({ name, size = 40, className = '' }: { name: string; size?: number; className?: string }) {
  return <img className={`icon3d ${className}`} src={`${BASE}icons3d/${name}.png`} width={size} height={size} alt="" draggable={false} />;
}

export function ExerciseIcon({ ex, size = 34 }: { ex: Exercise; size?: number }) {
  return (
    <div className="tile-icon" style={{ width: size + 14, height: size + 14 }}>
      <Icon3D name={EQUIPMENT_ICON[ex.equipment]} size={size} />
    </div>
  );
}

export const exerciseMeta = (ex: Exercise) => `${MUSCLE_LABEL[ex.primary]} · ${EQUIPMENT_LABEL[ex.equipment]}`;

export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  if (!open) return null;
  return (
    <>
      <div className="sheet-back" onClick={onClose} />
      <div className="sheet" role="dialog">
        <div className="grabber" />
        {children}
      </div>
    </>
  );
}

export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return <button className={`toggle ${on ? 'on' : ''}`} onClick={() => onChange(!on)} aria-pressed={on} />;
}

export function Back({ onClick, label = 'Back' }: { onClick: () => void; label?: string }) {
  return (
    <button className="icon-btn" onClick={onClick} aria-label={label}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
    </button>
  );
}

export function Stat({ value, label, delta, deltaClass }: { value: ReactNode; label: string; delta?: ReactNode; deltaClass?: string }) {
  return (
    <div className="card stat">
      <div className="v metal">{value}</div>
      <div className="l">{label}</div>
      {delta !== undefined && <div className={`d ${deltaClass ?? 'muted'}`}>{delta}</div>}
    </div>
  );
}

/* ---------- Toast ---------- */
const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2200);
    return () => clearTimeout(t);
  }, [msg]);
  return (
    <ToastCtx.Provider value={setMsg}>
      {children}
      {msg && <div className="toast">{msg}</div>}
    </ToastCtx.Provider>
  );
}
