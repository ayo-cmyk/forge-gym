import { createContext, useContext } from 'react';

export type Tab = 'train' | 'library' | 'generate' | 'progress' | 'profile';
export type Route =
  | { name: 'workout'; id: string }
  | { name: 'exercise'; id: string }
  | { name: 'summary'; id: string };

export interface Nav {
  tab: Tab;
  setTab: (t: Tab) => void;
  push: (r: Route) => void;
  pop: () => void;
  replace: (r: Route) => void;
}

export const NavCtx = createContext<Nav>(null as unknown as Nav);
export const useNav = () => useContext(NavCtx);
