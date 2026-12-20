import { useCallback, useMemo, useState } from 'react';
import { Icon3D, ToastProvider } from './components/ui';
import { NavCtx, type Nav, type Route, type Tab } from './nav';
import TrainScreen from './screens/Train';
import LibraryScreen from './screens/Library';
import GenerateScreen from './screens/Generate';
import ProgressScreen from './screens/Progress';
import ProfileScreen from './screens/Profile';
import WorkoutScreen from './screens/Workout';
import ExerciseScreen from './screens/Exercise';
import SummaryScreen from './screens/Summary';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'train', label: 'Train', icon: 'barbell' },
  { id: 'library', label: 'Library', icon: 'library' },
  { id: 'generate', label: 'Build', icon: 'bolt' },
  { id: 'progress', label: 'Progress', icon: 'progress' },
  { id: 'profile', label: 'You', icon: 'profile' }
];

export default function App() {
  const [tab, setTabState] = useState<Tab>('train');
  const [stack, setStack] = useState<Route[]>([]);

  const setTab = useCallback((t: Tab) => { setStack([]); setTabState(t); }, []);
  const nav: Nav = useMemo(() => ({
    tab,
    setTab,
    push: r => setStack(s => [...s, r]),
    pop: () => setStack(s => s.slice(0, -1)),
    replace: r => setStack(s => [...s.slice(0, -1), r])
  }), [tab, setTab]);

  const top = stack[stack.length - 1];

  return (
    <NavCtx.Provider value={nav}>
      <ToastProvider>
        <div className="app">
          <div className="screen" key={tab}>
            {tab === 'train' && <TrainScreen />}
            {tab === 'library' && <LibraryScreen />}
            {tab === 'generate' && <GenerateScreen />}
            {tab === 'progress' && <ProgressScreen />}
            {tab === 'profile' && <ProfileScreen />}
          </div>
          {top && (
            <div className="screen overlay" key={`${stack.length}-${top.name}-${top.id}`}>
              {top.name === 'workout' && <WorkoutScreen id={top.id} />}
              {top.name === 'exercise' && <ExerciseScreen id={top.id} />}
              {top.name === 'summary' && <SummaryScreen id={top.id} />}
            </div>
          )}
          {!top && (
            <nav className="tabbar">
              {TABS.map(t => (
                <button key={t.id} className={`tab ${tab === t.id ? 'on' : ''} ${t.id === 'generate' ? 'center' : ''}`} onClick={() => setTab(t.id)}>
                  <Icon3D name={t.icon} size={t.id === 'generate' ? 38 : 30} />
                  <span>{t.label}</span>
                </button>
              ))}
            </nav>
          )}
        </div>
      </ToastProvider>
    </NavCtx.Provider>
  );
}
