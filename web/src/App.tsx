import { Activity, BookOpen, Bell, CalendarDays, Dumbbell, Search, User, Wallet } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarSheet, PendingSheet } from './components/DaySheets';
import { ExtraSheet } from './components/MealSheets';
import { Avatar } from './components/ui';
import { api, ApiError } from './lib/api';
import { pendingDays } from './lib/engine';
import { StoreProvider, useStore } from './lib/store';
import type { RawState } from './lib/types';
import { Bank } from './screens/Bank';
import { Diary } from './screens/Diary';
import { Login } from './screens/Login';
import { MeScreen } from './screens/Settings';
import { Progress } from './screens/Progress';
import { Setup } from './screens/Setup';
import { Training } from './screens/Training';

export type TabId = 'diario' | 'treino' | 'banco' | 'progresso' | 'eu';

const TABS: { id: TabId; label: string; icon: typeof BookOpen }[] = [
  { id: 'diario', label: 'Diário', icon: BookOpen },
  { id: 'treino', label: 'Treino', icon: Dumbbell },
  { id: 'banco', label: 'Banco', icon: Wallet },
  { id: 'progresso', label: 'Progresso', icon: Activity },
  { id: 'eu', label: 'Eu', icon: User },
];

const TAB_IDS = TABS.map((t) => t.id);

export function App() {
  const [phase, setPhase] = useState<'loading' | 'login' | 'ready' | 'offline'>('loading');
  const [raw, setRaw] = useState<RawState | null>(null);

  const load = useCallback(async () => {
    try {
      const s = await api.state();
      setRaw(s);
      setPhase('ready');
    } catch (e) {
      setPhase(e instanceof ApiError && e.status === 401 ? 'login' : 'offline');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onUnauthorized = useCallback(() => setPhase('login'), []);

  if (phase === 'loading') {
    return (
      <div className="center-screen">
        <div className="spinner" />
      </div>
    );
  }
  if (phase === 'login') return <Login onDone={load} />;
  if (phase === 'offline' || !raw) {
    return (
      <div className="center-screen">
        <div className="card" style={{ maxWidth: 360, textAlign: 'center' }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Sem conexão com o servidor</div>
          <div className="small muted" style={{ marginBottom: 14 }}>
            Verifique a internet e tente de novo.
          </div>
          <button className="btn primary block" onClick={load}>
            Tentar de novo
          </button>
        </div>
      </div>
    );
  }
  if (!raw.profile || !raw.settings) return <Setup onDone={(s) => setRaw(s)} />;

  return (
    <StoreProvider initial={raw} onUnauthorized={onUnauthorized}>
      <Shell />
    </StoreProvider>
  );
}

function savedTab(): TabId {
  try {
    const t = sessionStorage.getItem('p30-tab');
    return t && (TAB_IDS as string[]).includes(t) ? (t as TabId) : 'diario';
  } catch {
    return 'diario';
  }
}

function Shell() {
  const { state, today, nowMin, samples, bank } = useStore();
  const [tab, setTab] = useState<TabId>(savedTab);
  // Dia aberto no Diário; null = hoje (acompanha a virada do dia).
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked && picked !== today ? picked : today;
  const [sheet, setSheet] = useState<'pending' | 'calendar' | 'search' | null>(null);
  const pending = useMemo(() => pendingDays(state, { today, nowMin, samples }, bank), [state, today, nowMin, samples, bank]);
  const count = pending.reduce((a, p) => a + p.count, 0);

  const go = useCallback((t: TabId) => {
    setTab(t);
    try {
      sessionStorage.setItem('p30-tab', t);
    } catch {
      /* armazenamento indisponível */
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openDay = (d: string) => {
    setPicked(d);
    setSheet(null);
    go('diario');
  };

  return (
    <>
      <div className="app">
        <header className="appbar">
          <button className={`bell-pill ${count ? 'on' : ''}`} onClick={() => setSheet('pending')} aria-label={count ? `${count} registros pendentes` : 'Sem pendências'}>
            <Bell size={17} strokeWidth={2.3} />
            <span className="num">{count}</span>
          </button>
          <div className="appbar-right">
            <div className="tool-pill">
              <button onClick={() => setSheet('search')} aria-label="Buscar alimento">
                <Search size={18} strokeWidth={2.2} />
              </button>
              <span className="tool-sep" />
              <button onClick={() => setSheet('calendar')} aria-label="Escolher dia">
                <CalendarDays size={18} strokeWidth={2.2} />
              </button>
            </div>
            <button className="avatar-btn" onClick={() => go('eu')} aria-label="Eu">
              <Avatar name={state.profile?.name} />
            </button>
          </div>
        </header>
        <main key={tab}>
          {tab === 'diario' && <Diary date={date} setDate={setPicked} go={go} />}
          {tab === 'treino' && <Training />}
          {tab === 'banco' && <Bank />}
          {tab === 'progresso' && <Progress />}
          {tab === 'eu' && <MeScreen />}
        </main>
      </div>
      <nav className="tabbar">
        <div className="tabbar-inner">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`tab ${tab === id ? 'on' : ''}`}
              onClick={() => {
                if (id === 'diario' && tab === 'diario') setPicked(null);
                go(id);
              }}
              aria-current={tab === id ? 'page' : undefined}
            >
              <Icon size={20} strokeWidth={tab === id ? 2.4 : 2} />
              {label}
            </button>
          ))}
        </div>
      </nav>
      {sheet === 'pending' && <PendingSheet onOpenDay={openDay} onClose={() => setSheet(null)} />}
      {sheet === 'calendar' && <CalendarSheet date={date} onPick={openDay} onClose={() => setSheet(null)} />}
      {sheet === 'search' && <ExtraSheet date={tab === 'diario' && date <= today ? date : today} title="Buscar alimento" onClose={() => setSheet(null)} />}
    </>
  );
}
