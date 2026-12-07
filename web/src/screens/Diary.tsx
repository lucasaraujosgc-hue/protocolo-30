import {
  Bed,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Cookie,
  Dumbbell,
  Flame,
  Footprints,
  GlassWater,
  Leaf,
  Minus,
  Pill,
  Plus,
  Repeat,
  Scale,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Trash2,
  TreePalm,
  X,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { DayOffSheet, dayMark, mondayOf, monthLabel } from '../components/DaySheets';
import { ExerciseSheet } from '../components/ExerciseSheet';
import { MealIcon, MealQuickSheet, useDay, useMealActions } from '../components/MealQuick';
import { MealItems } from '../components/MealItems';
import { ExtraSheet, MealLogSheet } from '../components/MealSheets';
import { MeasureSheet, RANGES } from '../components/MeasureSheet';
import { ExtraSessionRow, SessionRow, exerciseName } from '../components/SessionRows';
import { MacroChips, NumberField } from '../components/ui';
import { addDays, diffDays, fmtFull, fmtShort, nowHHMM, parseISO } from '../lib/dates';
import {
  compensationToday,
  currentMealIndex,
  currentWeight,
  dayComplete,
  evalDay,
  kcalPerStep,
  makeMealLog,
  SHIFT_MIN,
  uid,
  type DayCuts,
  type DayEval,
  type MealEval,
  type SessionEval,
} from '../lib/engine';
import { fmt1, fmtInt } from '../lib/format';
import type { HabitDay } from '../lib/habits';
import { useStore } from '../lib/store';
import type { ExerciseLog, HabitIcon, MealStatus } from '../lib/types';
import type { TabId } from '../App';

type SheetState =
  | { t: 'quick'; i: number }
  | { t: 'log'; i: number; status: MealStatus }
  | { t: 'extra' }
  | { t: 'ex'; session?: SessionEval; log?: ExerciseLog }
  | { t: 'measure' }
  | { t: 'dayoff' };

const LETTERS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

export function Diary({ date, setDate, go }: { date: string; setDate: (d: string) => void; go: (t: TabId) => void }) {
  const { today, nowMin } = useStore();
  const { ev, cuts } = useDay(date);
  const { follow, skip, followRest } = useMealActions();
  const [open, setOpen] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const isToday = date === today;
  const canLog = !ev.isFuture && ev.inProtocol;
  const current = isToday ? currentMealIndex(ev.meals.map((m) => m.time), nowMin) : null;
  const pending = ev.meals.filter((m) => m.passed && !m.log);

  return (
    <div className="screen diary">
      <div className="diary-head">
        <div>
          <h1>{isToday ? 'Hoje' : date === addDays(today, -1) ? 'Ontem' : 'Diário'}</h1>
          <div className="small muted">{fmtFull(date)}</div>
        </div>
        {ev.inProtocol ? (
          <span className="pill-tag">
            <span>Dia {ev.dayNumber}</span>
            {ev.dayNumber <= 30 ? <span className="pill-dim">de 30</span> : null}
          </span>
        ) : date < today ? (
          <span className="pill-tag muted-tag">Ciclo anterior</span>
        ) : (
          <span className="pill-tag">
            Começa em {1 - ev.dayNumber} dia{1 - ev.dayNumber > 1 ? 's' : ''}
          </span>
        )}
      </div>

      <GoalChip />

      <WeekCard date={date} onPick={setDate} />

      <SummaryCard ev={ev} cuts={cuts} onBank={() => go('banco')} />

      {isToday && <CompBanner go={go} />}

      {cuts.kcal > 0 && canLog && <CutsHint ev={ev} cuts={cuts} />}

      {ev.isFuture && <div className="hint">Dia futuro: dá para ver o cardápio, e os registros abrem no próprio dia.</div>}

      {canLog && pending.length > 1 && (
        <div className="hint row between">
          <span>
            {pending.length} refeições sem registro. Se seguiu o cardápio, marque todas de uma vez.
          </span>
          <button className="btn sm" onClick={() => followRest(ev, cuts)}>
            <Check size={14} /> Segui todas
          </button>
        </div>
      )}

      <div className="meal-list">
        {ev.meals.map((me, i) => (
          <MealCard
            key={me.meal.id}
            ev={ev}
            me={me}
            i={i}
            cuts={cuts}
            canLog={canLog}
            current={!!current && current.phase !== 'encerrado' && current.index === i}
            open={open === me.meal.id}
            onToggle={() => setOpen(open === me.meal.id ? null : me.meal.id)}
            onPlus={() => setSheet({ t: 'quick', i })}
            onFollow={() => follow(ev, i, cuts)}
            onSkip={() => skip(ev, i)}
            onDetail={(status) => setSheet({ t: 'log', i, status })}
          />
        ))}
        <ExtrasCard ev={ev} canLog={canLog} onAdd={() => setSheet({ t: 'extra' })} />
      </div>

      {ev.habits.length > 0 && <HabitsCards ev={ev} canLog={canLog} />}

      <TrainCard ev={ev} canLog={canLog} onSession={(s) => setSheet({ t: 'ex', session: s, log: s.log })} onLog={(log) => setSheet({ t: 'ex', log })} onAdd={() => setSheet({ t: 'ex' })} />

      {isToday && <WeightCard onMeasure={() => setSheet({ t: 'measure' })} />}

      {canLog && !dayComplete(ev) && (
        <button className="card dayoff" onClick={() => setSheet({ t: 'dayoff' })}>
          <span className="meal-icon" style={{ width: 40, height: 40, color: '#e0409f', background: 'rgba(224,64,159,.1)' }}>
            <Sparkles size={20} />
          </span>
          <span className="grow" style={{ textAlign: 'left' }}>
            <b>Dia fora do plano?</b>
            <span className="tiny muted" style={{ display: 'block' }}>
              Comeu aleatório e não lembra os detalhes: registre uma estimativa do dia em 2 toques.
            </span>
          </span>
          <ChevronRight size={18} className="dim" />
        </button>
      )}

      <Substitutions ev={ev} />

      {sheet?.t === 'quick' && (
        <MealQuickSheet ev={ev} index={sheet.i} cuts={cuts} onDetail={(status) => setSheet({ t: 'log', i: sheet.i, status })} onClose={() => setSheet(null)} />
      )}
      {sheet?.t === 'log' && (
        <MealLogSheet
          date={date}
          plan={ev.plan}
          meal={ev.meals[sheet.i].meal}
          log={ev.meals[sheet.i].log}
          scheduled={ev.meals[sheet.i].time}
          initial={sheet.status}
          cuts={cuts.steps}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.t === 'extra' && <ExtraSheet date={date} onClose={() => setSheet(null)} />}
      {sheet?.t === 'ex' && <ExerciseSheet date={date} planned={sheet.session?.planned} log={sheet.log} onClose={() => setSheet(null)} />}
      {sheet?.t === 'measure' && <MeasureSheet onClose={() => setSheet(null)} />}
      {sheet?.t === 'dayoff' && <DayOffSheet ev={ev} onClose={() => setSheet(null)} />}
    </div>
  );
}

/* --------------------------------------------------------------- marco */

function GoalChip() {
  const { state, today } = useStore();
  const g = state.settings.goal;
  if (!g || g.date < today) return null;
  const left = diffDays(g.date, today);
  return (
    <div className="goal-chip">
      <span className="goal-icon">
        <TreePalm size={17} />
      </span>
      <span className="grow">
        <b>{g.name}</b> <span className="muted">· {fmtShort(g.date)}</span>
      </span>
      <span className="goal-left num">{left === 0 ? 'é hoje!' : `faltam ${left} dia${left > 1 ? 's' : ''}`}</span>
    </div>
  );
}

/* ------------------------------------------------------------ semana */

function WeekCard({ date, onPick }: { date: string; onPick: (d: string) => void }) {
  const { state, today, nowMin, samples } = useStore();
  const start = state.settings.startDate;
  const monday = mondayOf(date);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const marks = useMemo(
    () => days.map((d) => dayMark(d <= today && d >= start ? evalDay(state, d, { today, nowMin, samples }) : null, d, today, start)),
    [state, monday, today, nowMin, samples], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const streak = useMemo(() => {
    let n = 0;
    let d = today;
    const opts = { today, nowMin, samples };
    if (!dayComplete(evalDay(state, d, opts))) d = addDays(d, -1);
    while (d >= start && n < 400) {
      if (!dayComplete(evalDay(state, d, opts))) break;
      n += 1;
      d = addDays(d, -1);
    }
    return n;
  }, [state, today, nowMin, samples, start]);
  const weekDone = marks.filter((m) => m.mark === 'complete').length;

  return (
    <div className="card week-card">
      <div className="row between">
        <div className="streak">
          <span className={`streak-flame ${streak > 0 ? 'on' : ''}`}>
            <Flame size={16} />
          </span>
          {streak > 0 ? (
            <span>
              <b>
                {streak} dia{streak > 1 ? 's' : ''} seguido{streak > 1 ? 's' : ''}
              </b>{' '}
              <span className="muted">com tudo registrado</span>
            </span>
          ) : (
            <span className="muted">Registre todas as refeições do dia para começar uma sequência</span>
          )}
        </div>
      </div>
      <div className="week-nav">
        <button className="icon-btn flat" onClick={() => onPick(addDays(date, -7))} aria-label="Semana anterior">
          <ChevronLeft size={18} />
        </button>
        <span className="week-title">
          {monthLabel(monday)} · {weekDone}/7
        </span>
        <button className="icon-btn flat" onClick={() => onPick(addDays(date, 7))} disabled={addDays(monday, 7) > today} aria-label="Próxima semana">
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="week-strip">
        {days.map((d, i) => {
          const { mark, frac } = marks[i];
          return (
            <button key={d} className={`wday ${mark} ${d === date ? 'sel' : ''} ${d === today ? 'today' : ''}`} onClick={() => onPick(d)} aria-label={d}>
              <span className="wday-letter">{LETTERS[i]}</span>
              <span className="wday-circle">
                <svg viewBox="0 0 36 36" aria-hidden>
                  <circle cx="18" cy="18" r="15.5" className="track" />
                  {frac > 0 && <circle cx="18" cy="18" r="15.5" className="prog" strokeDasharray={`${frac * 97.4} 97.4`} transform="rotate(-90 18 18)" />}
                </svg>
                <span className="wday-num">{mark === 'complete' && d !== date ? <Check size={14} strokeWidth={3} /> : parseISO(d).getDate()}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- resumo */

function SummaryCard({ ev, cuts, onBank }: { ev: DayEval; cuts: DayCuts; onBank: () => void }) {
  const { bank } = useStore();
  const target = ev.target.kcal - cuts.compFood;
  const eaten = Math.round(ev.consumed.kcal);
  const left = target - eaten;
  const pct = target > 0 ? Math.min(100, (eaten / target) * 100) : 0;
  const macro = (k: 'f' | 'c' | 'p', name: string) => {
    const v = ev.consumed[k];
    const t = ev.target[k];
    return (
      <div className="sum-col">
        <span className="sum-label">{name}</span>
        <span className="sum-val num">
          {fmtInt(v)}
          <small>g</small>
        </span>
        <span className={`mini-bar ${k}`}>
          <i style={{ width: `${t > 0 ? Math.min(100, (v / t) * 100) : 0}%` }} />
        </span>
        <span className="tiny dim num">de {fmtInt(t)}</span>
      </div>
    );
  };
  return (
    <div className="card summary-card">
      <div className="sum-grid">
        {macro('f', 'Gord')}
        {macro('c', 'Carb')}
        {macro('p', 'Prot')}
        <div className="sum-col sep">
          <span className="sum-label">Meta</span>
          <span className="sum-val num">{fmtInt(target)}</span>
          <span className="tiny dim">kcal</span>
        </div>
        <div className="sum-col">
          <span className="sum-label">Calorias</span>
          <span className={`sum-val num ${left < 0 ? 'neg' : 'pos'}`}>{fmtInt(eaten)}</span>
          <span className="tiny dim">registradas</span>
        </div>
      </div>
      <div className={`kcal-bar ${left < 0 ? 'over' : ''}`}>
        <i style={{ width: `${pct}%` }} />
      </div>
      <div className="row between small" style={{ marginTop: 8 }}>
        <span>
          {ev.isFuture ? (
            <span className="muted">Cardápio do dia: {fmtInt(ev.planned.kcal)} kcal</span>
          ) : left >= 0 ? (
            <>
              Restam <b className="num">{fmtInt(left)} kcal</b>
            </>
          ) : (
            <span className="neg">
              Passou <b className="num">{fmtInt(-left)} kcal</b>
            </span>
          )}
          {cuts.compFood > 0 && <span className="tiny warn-text"> · inclui −{fmtInt(cuts.compFood)} de compensação</span>}
        </span>
        {ev.inProtocol && (
          <button className="bank-chip" onClick={onBank}>
            Banco{' '}
            <b className={`num ${bank.projected >= 0 ? 'pos' : 'neg'}`}>
              {bank.projected >= 0 ? '+' : '−'}
              {fmtInt(Math.abs(bank.projected))}
            </b>
            <ChevronRight size={14} />
          </button>
        )}
      </div>
      {ev.flags.includes('proteina_baixa') && (
        <div className="hint warn" style={{ marginTop: 10 }}>
          Proteína abaixo de {fmtInt(ev.target.p * 0.75)} g. Para segurar músculo, complete com um shake de whey, ovos ou frango.
        </div>
      )}
      {ev.flags.includes('comeu_pouco') && (
        <div className="hint warn" style={{ marginTop: 10 }}>
          Bem abaixo do piso. Um dia assim não faz mal, mas repetido custa massa muscular.
        </div>
      )}
    </div>
  );
}

function CutsHint({ ev, cuts }: { ev: DayEval; cuts: DayCuts }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="hint warn">
      <button className="row between" style={{ width: '100%', textAlign: 'left' }} onClick={() => setOpen(!open)}>
        <span>
          Prato de hoje com <b>−{fmtInt(cuts.kcal)} kcal</b> de ajuste{cuts.compFood > 0 ? ' (compensação)' : ''}. O “Segui” já registra com o corte.
        </span>
        <ChevronDown size={16} style={{ transform: open ? 'rotate(180deg)' : undefined, flex: 'none' }} />
      </button>
      {open && (
        <div className="list" style={{ marginTop: 6 }}>
          {cuts.steps.map((r) => (
            <div key={`${r.meal}${r.food}`} className="row between tiny">
              <span>
                {r.mealName} · {r.foodName}: {r.fromG} → {r.toG} g
              </span>
              <span className="num">−{fmtInt(r.kcal)}</span>
            </div>
          ))}
          {cuts.planGap > 0 && <div className="tiny">A meta desta versão ({fmtInt(ev.target.kcal)}) está abaixo do cardápio ({fmtInt(ev.plan.kcal)}).</div>}
          {cuts.uncovered > 0 && <div className="tiny">A ordem de cortes não cobre {fmtInt(cuts.uncovered)} kcal: registre como “a menos”.</div>}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------- refeições */

const SHORT_STATUS: Record<MealStatus, string> = {
  planned: 'seguiu o plano',
  more: 'comeu a mais',
  less: 'comeu menos',
  skipped: 'pulou',
  swapped: 'trocou',
};

const STATUS_ICON: Record<MealStatus, ReactNode> = {
  planned: <Check size={18} strokeWidth={2.8} />,
  more: <SlidersHorizontal size={16} strokeWidth={2.4} />,
  less: <SlidersHorizontal size={16} strokeWidth={2.4} />,
  skipped: <X size={18} strokeWidth={2.8} />,
  swapped: <Repeat size={16} strokeWidth={2.4} />,
};

function MealCard({
  ev,
  me,
  i,
  cuts,
  canLog,
  current,
  open,
  onToggle,
  onPlus,
  onFollow,
  onSkip,
  onDetail,
}: {
  ev: DayEval;
  me: MealEval;
  i: number;
  cuts: DayCuts;
  canLog: boolean;
  current: boolean;
  open: boolean;
  onToggle: () => void;
  onPlus: () => void;
  onFollow: () => void;
  onSkip: () => void;
  onDetail: (s: MealStatus) => void;
}) {
  const { saveDay } = useStore();
  const log = me.log;
  const pending = me.passed && !log;
  const shifted = me.shift !== 0 && (!log || Math.abs(me.shift) >= SHIFT_MIN);
  const plateKcal = useMemo(() => makeMealLog(ev.plan, me.meal, 'planned', { cuts: cuts.steps }).kcal, [ev.plan, me.meal, cuts.steps]);
  const quick = canLog && !log && (current || pending);
  const isLast = i === ev.meals.length - 1;
  const status = log
    ? log.status === 'swapped' && log.items?.length
      ? `trocou: ${log.items[0].name.split(' · ')[0]}${log.items.length > 1 ? ` +${log.items.length - 1}` : ''}`
      : SHORT_STATUS[log.status]
    : pending
      ? 'sem registro'
      : current
        ? 'agora'
        : '';

  return (
    <div className={`card meal-card ${pending ? 'pending' : ''} ${current && !log ? 'current' : ''}`}>
      <div className="meal-head">
        <button className="meal-open" onClick={onToggle} aria-expanded={open}>
          <MealIcon meal={me.meal} />
          <span className="meal-text">
            <b>{me.meal.name}</b>
            <span className="meal-sub">
              <span className="num">{me.time}</span>
              {shifted && <span className="dim"> · era {me.meal.time}</span>}
              {status && <span className={`st ${log ? log.status : pending ? 'pending' : 'now'}`}> · {status}</span>}
            </span>
          </span>
        </button>
        <span className={`meal-kcal num ${log ? '' : 'muted'}`}>
          {fmtInt(log ? me.actual.kcal : plateKcal)}
          <small> kcal</small>
        </span>
        {canLog && (
          <button className={`plus-btn ${log ? `done ${log.status}` : ''}`} onClick={onPlus} aria-label={log ? `Mudar registro: ${me.meal.name}` : `Registrar ${me.meal.name}`}>
            {log ? STATUS_ICON[log.status] : <Plus size={28} strokeWidth={3} />}
          </button>
        )}
      </div>
      {me.tight && canLog && <div className="tiny warn-text meal-note">Ficou perto da refeição anterior: faça uma versão leve ou junte com ela.</div>}
      {quick && (
        <div className="quick-row">
          <button className="quick ok" onClick={onFollow}>
            <Check size={16} strokeWidth={2.6} /> Segui
          </button>
          <button className="quick swap" onClick={() => onDetail('swapped')}>
            <Repeat size={15} strokeWidth={2.4} /> Troquei
          </button>
          <button className="quick skip" onClick={onSkip}>
            <X size={16} strokeWidth={2.6} /> Pulei
          </button>
        </div>
      )}
      {open && (
        <div className="meal-body">
          {me.meal.hint && <div className="tiny muted">{me.meal.hint}</div>}
          <MealItems plan={ev.plan} meal={me.meal} cuts={cuts.steps} log={log} cutLabel={cuts.compFood > 0 ? 'Hoje (compensação)' : 'Hoje (meta do dia)'} />
          {log?.note && <div className="tiny muted" style={{ marginBottom: 8 }}>“{log.note}”</div>}
          <MacroChips t={log ? me.actual : makeMealLog(ev.plan, me.meal, 'planned', { cuts: cuts.steps })} />
          {log?.time && Math.abs(me.shift) >= SHIFT_MIN && !isLast && (
            <div className="hint" style={{ marginTop: 10 }}>
              Comeu às {log.time}, {Math.abs(me.shift)} min {me.shift > 0 ? 'depois' : 'antes'} do previsto: as próximas refeições se ajustaram.{' '}
              <button
                className="cyan"
                style={{ textDecoration: 'underline' }}
                onClick={() =>
                  saveDay(ev.date, (d) => {
                    const l = d.meals[me.meal.id];
                    if (l) l.time = me.meal.time;
                  })
                }
              >
                Comi às {me.meal.time}
              </button>
            </div>
          )}
          {canLog && (
            <div className="row" style={{ marginTop: 12, gap: 8 }}>
              <button className="btn sm" onClick={() => onDetail('less')}>
                <SlidersHorizontal size={14} /> A mais / a menos
              </button>
              <button className="btn sm" onClick={() => onDetail('swapped')}>
                <Repeat size={14} /> Troquei
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ExtrasCard({ ev, canLog, onAdd }: { ev: DayEval; canLog: boolean; onAdd: () => void }) {
  const { state, saveDay } = useStore();
  const extras = state.days[ev.date]?.extras ?? [];
  const orphanKcal = ev.orphanMeals.reduce((a, o) => a + o.log.kcal, 0);
  return (
    <div className="card meal-card">
      <div className="meal-head">
        <div className="meal-open">
          <span className="meal-icon" style={{ width: 40, height: 40, color: '#e0409f', background: 'rgba(224,64,159,.1)' }}>
            <Cookie size={20} />
          </span>
          <span className="meal-text">
            <b>Lanches e outros</b>
            <span className="meal-sub">{extras.length ? `${extras.length} registro${extras.length > 1 ? 's' : ''} fora das refeições` : 'beliscos, bebida, doce'}</span>
          </span>
        </div>
        <span className={`meal-kcal num ${ev.extras.kcal ? '' : 'muted'}`}>
          {fmtInt(ev.extras.kcal)}
          <small> kcal</small>
        </span>
        {canLog && (
          <button className="plus-btn" onClick={onAdd} aria-label="Adicionar lanche ou outro">
            <Plus size={28} strokeWidth={3} />
          </button>
        )}
      </div>
      {extras.length > 0 && (
        <div className="list meal-body">
          {extras.map((x) => (
            <div key={x.id} className="list-row">
              <div className="grow">
                <div className="ellipsis">{x.name}</div>
                <div className="tiny dim">
                  P {fmt1(x.p)} · C {fmt1(x.c)} · G {fmt1(x.f)}
                </div>
              </div>
              <span className="num">{fmtInt(x.kcal)}</span>
              {canLog && (
                <button
                  className="icon-btn flat"
                  aria-label={`Apagar ${x.name}`}
                  onClick={() =>
                    saveDay(ev.date, (d) => {
                      d.extras = d.extras.filter((e) => e.id !== x.id);
                    })
                  }
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {ev.orphanMeals.length > 0 && (
        <div className="hint warn meal-body">
          + {fmtInt(orphanKcal)} kcal registradas em refeições que saíram do cardápio desta versão.{' '}
          <button
            className="cyan"
            style={{ textDecoration: 'underline' }}
            onClick={() =>
              saveDay(ev.date, (d) => {
                for (const o of ev.orphanMeals) delete d.meals[o.id];
              })
            }
          >
            Apagar (se estiverem duplicadas)
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------- hábitos */

const HABIT_ICON: Record<HabitIcon, { Icon: typeof Leaf; color: string; bg: string }> = {
  agua: { Icon: GlassWater, color: '#0ea5e9', bg: 'rgba(14,165,233,.12)' },
  fibra: { Icon: Sprout, color: '#1fae62', bg: 'rgba(31,174,98,.12)' },
  cha: { Icon: Leaf, color: '#12a875', bg: 'rgba(18,168,117,.12)' },
  cafe: { Icon: Coffee, color: '#a0612d', bg: 'rgba(160,97,45,.12)' },
  suplemento: { Icon: Pill, color: '#8b6cf0', bg: 'rgba(139,108,240,.12)' },
  sono: { Icon: Bed, color: '#4f6ef7', bg: 'rgba(79,110,247,.12)' },
  outro: { Icon: Sparkles, color: '#e69a00', bg: 'rgba(245,165,36,.14)' },
};

function useHabitSetter(date: string) {
  const { saveDay } = useStore();
  return (id: string, n: number) =>
    saveDay(date, (d) => {
      const h = { ...(d.habits ?? {}) };
      if (n > 0) h[id] = Math.min(50, n);
      else delete h[id];
      d.habits = Object.keys(h).length ? h : undefined;
    });
}

function HabitsCards({ ev, canLog }: { ev: DayEval; canLog: boolean }) {
  const water = ev.habits.find((h) => h.habit.icon === 'agua' || h.habit.id === 'agua');
  const others = ev.habits.filter((h) => h !== water);
  return (
    <>
      {water && <WaterCard h={water} date={ev.date} canLog={canLog} />}
      {others.length > 0 && (
        <div className="card">
          <div className="card-title">
            <h3>Hábitos do plano</h3>
            <span className="tiny muted">
              {others.filter((h) => h.complete).length}/{others.length} hoje
            </span>
          </div>
          <div className="habit-list">
            {others.map((h) => (
              <HabitRow key={h.habit.id} h={h} date={ev.date} canLog={canLog} />
            ))}
          </div>
          <div className="tiny dim" style={{ marginTop: 8 }}>
            Não entram nas calorias. Para mudar, use Eu → Hábitos.
          </div>
        </div>
      )}
    </>
  );
}

function WaterCard({ h, date, canLog }: { h: HabitDay; date: string; canLog: boolean }) {
  const set = useHabitSetter(date);
  const ml = Number(h.habit.unit?.match(/(\d+)\s*ml/i)?.[1] ?? 250);
  const liters = (n: number) => fmt1((n * ml) / 1000).replace(/,0$/, '');
  const { Icon, color, bg } = HABIT_ICON.agua;
  return (
    <div className="card water-card">
      <div className="row between">
        <div className="row" style={{ gap: 10 }}>
          <span className="meal-icon" style={{ width: 40, height: 40, color, background: bg }}>
            <Icon size={20} />
          </span>
          <div>
            <b>Contador de água</b>
            <div className="tiny muted">
              {liters(h.done)} L de {liters(h.habit.target)} L · copo de {ml} ml
            </div>
          </div>
        </div>
        <span className="num water-count">
          {h.done}
          <small>/{h.habit.target}</small>
        </span>
      </div>
      <div className="glasses">
        {Array.from({ length: Math.max(h.habit.target, h.done) }, (_, k) => (
          <button
            key={k}
            className={`glass ${k < h.done ? 'full' : ''}`}
            disabled={!canLog}
            aria-label={`${k + 1} copo${k ? 's' : ''}`}
            onClick={() => set(h.habit.id, k < h.done ? k : k + 1)}
          >
            <GlassWater size={18} strokeWidth={2} />
          </button>
        ))}
      </div>
      {canLog && (
        <div className="row" style={{ gap: 8, marginTop: 10 }}>
          <button className="btn sm" disabled={h.done === 0} onClick={() => set(h.habit.id, h.done - 1)} aria-label="Menos um copo">
            <Minus size={15} />
          </button>
          <button className="btn sm primary grow" onClick={() => set(h.habit.id, h.done + 1)}>
            <Plus size={15} /> 1 copo
          </button>
        </div>
      )}
    </div>
  );
}

function HabitRow({ h, date, canLog }: { h: HabitDay; date: string; canLog: boolean }) {
  const set = useHabitSetter(date);
  const look = HABIT_ICON[h.habit.icon ?? 'outro'] ?? HABIT_ICON.outro;
  const multi = h.habit.target > 1;
  return (
    <div className={`habit-row ${h.complete ? 'done' : ''}`}>
      <span className="meal-icon" style={{ width: 36, height: 36, color: look.color, background: look.bg }}>
        <look.Icon size={18} />
      </span>
      <div className="grow">
        <div className="habit-name">{h.habit.name}</div>
        {h.habit.detail && <div className="tiny muted">{h.habit.detail}</div>}
      </div>
      {multi ? (
        <button className={`habit-count ${h.complete ? 'on' : ''}`} disabled={!canLog} onClick={() => set(h.habit.id, h.complete ? 0 : h.done + 1)}>
          {h.done}/{h.habit.target}
        </button>
      ) : (
        <button className={`habit-check ${h.complete ? 'on' : ''}`} disabled={!canLog} onClick={() => set(h.habit.id, h.complete ? 0 : 1)} aria-label={`${h.complete ? 'Desmarcar' : 'Marcar'} ${h.habit.name}`}>
          <Check size={16} strokeWidth={3} />
        </button>
      )}
    </div>
  );
}

/* --------------------------------------------------------------- treino */

function TrainCard({
  ev,
  canLog,
  onSession,
  onLog,
  onAdd,
}: {
  ev: DayEval;
  canLog: boolean;
  onSession: (s: SessionEval) => void;
  onLog: (l: ExerciseLog) => void;
  onAdd: () => void;
}) {
  const { state, saveDay, toast } = useStore();
  const [steps, setSteps] = useState<number | undefined>(undefined);
  const weight = currentWeight(state, ev.date);
  const save = async () => {
    if (steps === undefined) return;
    if (await saveDay(ev.date, (d) => void (d.steps = Math.round(steps)))) {
      toast('Passos atualizados');
      setSteps(undefined);
    }
  };
  return (
    <div className="card">
      <div className="card-title">
        <h3>Exercício e passos</h3>
        {canLog && (
          <button className="btn sm ghost" onClick={onAdd}>
            <Plus size={14} /> Exercício
          </button>
        )}
      </div>
      {ev.sessions.length === 0 && ev.extraSessions.length === 0 && (
        <div className="row small muted" style={{ gap: 8, padding: '4px 0 8px' }}>
          <Dumbbell size={16} /> Dia sem treino na agenda. Uma caminhada leve conta nos passos.
        </div>
      )}
      {ev.sessions.map((s) => (
        <SessionRow key={s.planned.key} s={s} cf={ev.creditFactor} onClick={() => canLog && onSession(s)} />
      ))}
      {ev.extraSessions.map(({ log, dev }) => (
        <ExtraSessionRow key={log.id} log={log} dev={dev} cf={ev.creditFactor} sessionName={exerciseName(ev.protocol, log)} onClick={() => canLog && onLog(log)} />
      ))}
      <div className="steps-row">
        <span className="meal-icon" style={{ width: 36, height: 36, color: '#0891b2', background: 'rgba(8,145,178,.12)' }}>
          <Footprints size={18} />
        </span>
        <div className="grow">
          <div>
            <b className="num">{ev.steps !== undefined ? fmtInt(ev.steps) : '—'}</b> <span className="muted small">/ {fmtInt(ev.stepsTarget)} passos</span>
          </div>
          <div className="mini-bar" style={{ marginTop: 4 }}>
            <i style={{ width: `${Math.min(100, ((ev.steps ?? 0) / Math.max(1, ev.stepsTarget)) * 100)}%` }} />
          </div>
          <div className="tiny muted" style={{ marginTop: 4 }}>
            {ev.steps !== undefined && ev.steps < ev.stepsTarget
              ? `Faltam ${fmtInt(ev.stepsTarget - ev.steps)} (~${fmtInt((ev.stepsTarget - ev.steps) * kcalPerStep(weight))} kcal)`
              : 'Lance à noite pelo app Atividade'}
          </div>
        </div>
      </div>
      {canLog && (
        <div className="row" style={{ gap: 6, marginTop: 8 }}>
          <NumberField value={steps} onChange={setSteps} placeholder="total de passos" decimals={false} />
          <button className="btn sm" disabled={steps === undefined} onClick={save}>
            Salvar
          </button>
        </div>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- peso */

function WeightCard({ onMeasure }: { onMeasure: () => void }) {
  const { state, today, saveMeasurement, toast } = useStore();
  const [w, setW] = useState<number | undefined>(undefined);
  const todays = state.measurements.filter((m) => m.date === today && m.weight);
  const last = todays[todays.length - 1];
  const save = async () => {
    if (!w) return;
    if (w < RANGES.weight[0] || w > RANGES.weight[1]) {
      toast(`Peso fora da faixa (${RANGES.weight[0]}–${RANGES.weight[1]} kg). Confira a vírgula.`, 'err');
      return;
    }
    const existing = state.measurements.find((m) => m.date === today && m.weight !== undefined);
    const ok = await saveMeasurement(
      existing ? { ...existing, weight: w } : { id: uid(), date: today, time: nowHHMM(), fasting: new Date().getHours() < 10, weight: w },
    );
    if (ok) setW(undefined);
  };
  return (
    <div className="card">
      <div className="row" style={{ gap: 10 }}>
        <span className="meal-icon" style={{ width: 40, height: 40, color: '#6b7280', background: 'rgba(107,114,128,.12)' }}>
          <Scale size={20} />
        </span>
        <div className="grow">
          <b>Peso de hoje</b>
          <div className="tiny muted">
            {last ? `${fmt1(last.weight!)} kg${last.fasting ? ' · em jejum' : ' · fora do jejum'}` : 'Em jejum, ao acordar, depois do banheiro'}
          </div>
        </div>
        <button className="btn sm ghost" onClick={onMeasure}>
          Medidas
        </button>
      </div>
      <div className="row" style={{ gap: 6, marginTop: 10 }}>
        <NumberField value={w} onChange={setW} placeholder={last ? 'corrigir (kg)' : 'kg'} />
        <button className="btn sm" disabled={!w} onClick={save}>
          Salvar
        </button>
      </div>
    </div>
  );
}

/* --------------------------------------------------------- compensação */

function CompBanner({ go }: { go: (t: TabId) => void }) {
  const { state, today, bank, saveCompensation } = useStore();
  const c = compensationToday(state, today, bank.projected);
  if (!c) return null;
  if (c.status === 'concluida') {
    return (
      <div className="card good">
        <div className="row between">
          <div>
            <div className="label">Compensação</div>
            <div style={{ fontWeight: 700, marginTop: 4 }}>Débito quitado. Banco no positivo.</div>
          </div>
          <button className="btn sm" onClick={() => saveCompensation(state.compensation ? { ...state.compensation, active: false } : null)}>
            Encerrar
          </button>
        </div>
      </div>
    );
  }
  return (
    <button className={`card ${c.status === 'expirada' ? 'bad' : 'warn'}`} style={{ textAlign: 'left', width: '100%' }} onClick={() => go('banco')}>
      <div className="row between">
        <span className="label">
          Compensação · {c.status === 'agendada' ? 'começa amanhã' : c.status === 'expirada' ? 'prazo encerrado' : `dia ${c.dayIndex} de ${c.of}`}
        </span>
        <span className="num small">{Math.round(c.progress * 100)}%</span>
      </div>
      <div className="bar" style={{ margin: '10px 0' }}>
        <i style={{ width: `${c.progress * 100}%` }} />
      </div>
      {c.status === 'expirada' ? (
        <div className="small">Ainda faltam {fmtInt(c.remainingDebt)} kcal. Abra o Banco para refazer o plano ou absorver.</div>
      ) : (
        <div className="small">
          {c.food > 0 && (
            <>
              Comida <b className="num">−{fmtInt(c.food)} kcal</b>
            </>
          )}
          {c.food > 0 && c.active > 0 && ' · '}
          {c.active > 0 && (
            <>
              +<b className="num">{fmtInt(c.steps)}</b> passos (~{c.walkMin} min de caminhada)
            </>
          )}
        </div>
      )}
    </button>
  );
}

/* -------------------------------------------------------- substituições */

function Substitutions({ ev }: { ev: DayEval }) {
  const subs = ev.protocol.substitutions;
  if (!subs.carbs.length && !subs.proteins.length) return null;
  return (
    <details className="card">
      <summary className="row between">
        <h3 style={{ margin: 0, fontSize: 15 }}>Trocas equivalentes</h3>
        <ChevronDown size={18} className="muted" />
      </summary>
      <div style={{ marginTop: 12 }}>
        <div className="tiny muted" style={{ marginBottom: 8 }}>
          Trocou o arroz pela batata, ou o frango pelo peixe? Use estas porções e marque “Segui”: o saldo fica igual.
        </div>
        {(
          [
            ['Carboidratos · cada linha ≈ 30 g', subs.carbs],
            ['Proteínas · cada linha ≈ 30 g', subs.proteins],
          ] as const
        ).map(([title, rows]) => (
          <div key={title} style={{ marginBottom: 10 }}>
            <div className="label">{title}</div>
            <table className="table" style={{ marginTop: 6 }}>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.food}>
                    <td>{s.food}</td>
                    <td className="num">{s.qty}</td>
                    <td className="num r">{s.kcal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </details>
  );
}
