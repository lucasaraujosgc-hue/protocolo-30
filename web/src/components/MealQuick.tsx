import { Apple, Check, Coffee, Moon, Repeat, SlidersHorizontal, Sun, Trash2, Utensils, UtensilsCrossed, X, Zap } from 'lucide-react';
import { useMemo, useState } from 'react';
import { minutesOf } from '../lib/dates';
import {
  compensationToday,
  dayCuts,
  defaultMealTime,
  evalDay,
  makeMealLog,
  SHIFT_MIN,
  type DayCuts,
  type DayEval,
  type MealEval,
} from '../lib/engine';
import { fmtInt } from '../lib/format';
import type { Meal } from '../lib/plan';
import { useStore } from '../lib/store';
import type { MealLog, MealStatus } from '../lib/types';
import { STATUS_LABEL } from './MealSheets';
import { Sheet } from './ui';

/** Avaliação do dia + cortes (compensação só vale hoje). */
export function useDay(date: string): { ev: DayEval; cuts: DayCuts } {
  const { state, today, nowMin, samples, bank } = useStore();
  return useMemo(() => {
    const ev = date === today ? bank.today : evalDay(state, date, { today, nowMin, samples });
    const comp = date === today ? compensationToday(state, today, bank.projected) : null;
    return { ev, cuts: dayCuts(ev, comp) };
  }, [state, date, today, nowMin, samples, bank]);
}

/** Registros de um toque (Segui, Pulei, Segui o resto), todos com Desfazer. */
export function useMealActions() {
  const { state, saveDay, toast, today, nowMin } = useStore();

  const restore = (date: string, prev: Record<string, MealLog | undefined>) => () => {
    void saveDay(date, (d) => {
      for (const [id, log] of Object.entries(prev)) {
        if (log) d.meals[id] = log;
        else delete d.meals[id];
      }
    });
  };

  const follow = async (ev: DayEval, i: number, cuts: DayCuts, time?: string) => {
    const me = ev.meals[i];
    const m = me.meal;
    const prev = { [m.id]: state.days[ev.date]?.meals[m.id] };
    const t = time ?? defaultMealTime(me, ev.date === today, nowMin);
    const ok = await saveDay(ev.date, (d) => {
      d.meals[m.id] = makeMealLog(ev.plan, m, 'planned', { cuts: cuts.steps, time: t });
    });
    if (!ok) return false;
    const shift = minutesOf(t) - minutesOf(m.time);
    const moved = Math.abs(shift) >= SHIFT_MIN && i < ev.meals.length - 1;
    toast(moved ? `${m.short} às ${t}: próximas refeições ajustadas` : `${m.short}: seguiu o plano`, 'ok', { label: 'Desfazer', run: restore(ev.date, prev) });
    return true;
  };

  const skip = async (ev: DayEval, i: number) => {
    const m = ev.meals[i].meal;
    const prev = { [m.id]: state.days[ev.date]?.meals[m.id] };
    const ok = await saveDay(ev.date, (d) => {
      d.meals[m.id] = makeMealLog(ev.plan, m, 'skipped');
    });
    if (ok) toast(`${m.short}: pulou (0 kcal)`, 'info', { label: 'Desfazer', run: restore(ev.date, prev) });
    return ok;
  };

  /** Marca como seguidas todas as refeições que já passaram sem registro, no horário do dia. */
  const followRest = async (ev: DayEval, cuts: DayCuts) => {
    const todo = ev.meals.filter((m) => m.passed && !m.log);
    if (!todo.length) return false;
    const prev = Object.fromEntries(todo.map((m) => [m.meal.id, undefined]));
    const ok = await saveDay(ev.date, (d) => {
      for (const me of todo) d.meals[me.meal.id] = makeMealLog(ev.plan, me.meal, 'planned', { cuts: cuts.steps, time: me.time });
    });
    if (ok) toast(`${todo.length} refeiç${todo.length > 1 ? 'ões' : 'ão'} marcada${todo.length > 1 ? 's' : ''} como seguida${todo.length > 1 ? 's' : ''}`, 'ok', { label: 'Desfazer', run: restore(ev.date, prev) });
    return ok;
  };

  const remove = async (date: string, mealId: string, short: string) => {
    const prev = { [mealId]: state.days[date]?.meals[mealId] };
    const ok = await saveDay(date, (d) => {
      delete d.meals[mealId];
    });
    if (ok) toast(`${short}: registro removido`, 'info', { label: 'Desfazer', run: restore(date, prev) });
    return ok;
  };

  return { follow, skip, followRest, remove };
}

/* ------------------------------------------------------------ aparência */

export interface MealLook {
  Icon: typeof Sun;
  color: string;
  bg: string;
}

const LOOKS: Record<string, MealLook> = {
  cafe: { Icon: Sun, color: '#e69a00', bg: 'rgba(245,165,36,.14)' },
  lanche: { Icon: Apple, color: '#1fae62', bg: 'rgba(31,174,98,.12)' },
  almoco: { Icon: UtensilsCrossed, color: '#f0643a', bg: 'rgba(240,100,58,.12)' },
  pre: { Icon: Zap, color: '#8b6cf0', bg: 'rgba(139,108,240,.13)' },
  jantar: { Icon: Moon, color: '#4f6ef7', bg: 'rgba(79,110,247,.12)' },
  ceia: { Icon: Coffee, color: '#9b51e0', bg: 'rgba(155,81,224,.12)' },
};

/** Ícone e cor de cada refeição (pelo id; refeições novas usam o horário). */
export function mealLook(meal: Meal): MealLook {
  if (LOOKS[meal.id]) return LOOKS[meal.id];
  const h = minutesOf(meal.time) / 60;
  if (h < 9) return LOOKS.cafe;
  if (h < 11.5) return LOOKS.lanche;
  if (h < 14.5) return LOOKS.almoco;
  if (h < 17.5) return LOOKS.pre;
  if (h < 21) return LOOKS.jantar;
  return { Icon: Utensils, color: '#6b7280', bg: 'rgba(107,114,128,.12)' };
}

export function MealIcon({ meal, size = 40 }: { meal: Meal; size?: number }) {
  const { Icon, color, bg } = mealLook(meal);
  return (
    <span className="meal-icon" style={{ width: size, height: size, color, background: bg }}>
      <Icon size={Math.round(size * 0.5)} strokeWidth={2} />
    </span>
  );
}

/* --------------------------------------------------------- folha rápida */

/**
 * O "+" da refeição: quatro caminhos grandes. Segui e Pulei salvam na hora (com Desfazer);
 * Comi outra coisa e A mais/a menos abrem a folha detalhada já no modo certo.
 */
export function MealQuickSheet({
  ev,
  index,
  cuts,
  onDetail,
  onClose,
}: {
  ev: DayEval;
  index: number;
  cuts: DayCuts;
  onDetail: (status: MealStatus) => void;
  onClose: () => void;
}) {
  const { today, nowMin } = useStore();
  const { follow, skip, remove } = useMealActions();
  const me: MealEval = ev.meals[index];
  const m = me.meal;
  const [time, setTime] = useState(() => defaultMealTime(me, ev.date === today, nowMin));
  const withCut = cuts.steps.some((c) => c.meal === m.id);
  const plateKcal = makeMealLog(ev.plan, m, 'planned', { cuts: cuts.steps }).kcal;
  const log = me.log;

  const run = async (p: Promise<boolean>) => {
    if (await p) onClose();
  };

  return (
    <Sheet
      title={
        <span className="row" style={{ gap: 10 }}>
          <MealIcon meal={m} size={34} />
          <span>
            {m.name}
            <span className="sheet-sub">
              {me.time}
              {me.shift !== 0 && !log ? ` · era ${m.time}` : ''} · plano {fmtInt(plateKcal)} kcal
            </span>
          </span>
        </span>
      }
      onClose={onClose}
    >
      <div className="stack">
        {log && (
          <div className="hint">
            Registrado: <b>{STATUS_LABEL[log.status]}</b> · {fmtInt(log.kcal)} kcal{log.time ? ` às ${log.time}` : ''}. Escolha abaixo para trocar.
          </div>
        )}
        <div className="choice-list">
          <div className="choice ok">
            <button className="choice-main" onClick={() => run(follow(ev, index, cuts, /^\d{2}:\d{2}$/.test(time) ? time : undefined))}>
              <span className="choice-icon">
                <Check size={20} strokeWidth={2.4} />
              </span>
              <span className="grow">
                <b>Segui o plano</b>
                <span>
                  {fmtInt(plateKcal)} kcal{withCut ? ' · já com o corte de hoje' : ''}
                </span>
              </span>
            </button>
            <label className="choice-time">
              <span>às</span>
              <input type="time" value={time} onChange={(e) => e.target.value && setTime(e.target.value)} aria-label="Horário em que comeu" />
            </label>
          </div>
          <button className="choice swap" onClick={() => onDetail('swapped')}>
            <span className="choice-icon">
              <Repeat size={19} strokeWidth={2.2} />
            </span>
            <span className="grow">
              <b>Comi outra coisa</b>
              <span>Escolha na lista (lanche, pizza, marmita…) ou digite as calorias</span>
            </span>
          </button>
          <button className="choice adjust" onClick={() => onDetail('less')}>
            <span className="choice-icon">
              <SlidersHorizontal size={19} strokeWidth={2.2} />
            </span>
            <span className="grow">
              <b>Comi a mais ou a menos</b>
              <span>Item por item: sem o feijão, metade do arroz, + um copo de refri</span>
            </span>
          </button>
          <button className="choice skip" onClick={() => run(skip(ev, index))}>
            <span className="choice-icon">
              <X size={20} strokeWidth={2.4} />
            </span>
            <span className="grow">
              <b>Pulei</b>
              <span>Conta 0 kcal. Melhor comer menos do que pular</span>
            </span>
          </button>
        </div>
        {log && (
          <button className="btn ghost block" onClick={() => run(remove(ev.date, m.id, m.short))}>
            <Trash2 size={15} /> Apagar registro
          </button>
        )}
      </div>
    </Sheet>
  );
}
