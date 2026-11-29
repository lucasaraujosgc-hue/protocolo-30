import { Bike, Check, ChevronLeft, ChevronRight, Dumbbell, Footprints, Repeat, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { addDays, fmtLong, fmtShort, parseISO, weekday } from '../lib/dates';
import { compensationToday, dayBlank, dayComplete, dayCuts, evalDay, makeMealLog, pendingDays, uid, type DayEval, type PendingDay, type SessionEval } from '../lib/engine';
import { fmtInt } from '../lib/format';
import { useStore } from '../lib/store';
import type { MealStatus } from '../lib/types';
import { ExerciseSheet } from './ExerciseSheet';
import { MealIcon, useMealActions } from './MealQuick';
import { MealLogSheet } from './MealSheets';
import { NumberField, Sheet } from './ui';

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const monthLabel = (iso: string) => {
  const d = parseISO(iso);
  const m = MONTHS[d.getMonth()];
  return `${m[0].toUpperCase()}${m.slice(1)} de ${d.getFullYear()}`;
};

/** Segunda-feira da semana de `iso`. */
export const mondayOf = (iso: string) => addDays(iso, -((weekday(iso) + 6) % 7));

export type DayMark = 'complete' | 'partial' | 'blank' | 'future' | 'before';

/** Situação do registro de um dia, para a faixa da semana e o calendário. */
export function dayMark(ev: DayEval | null, date: string, today: string, start: string): { mark: DayMark; frac: number } {
  if (date < start) return { mark: 'before', frac: 0 };
  if (date > today || !ev) return { mark: 'future', frac: 0 };
  const logged = ev.meals.filter((m) => m.log).length;
  const frac = ev.meals.length ? logged / ev.meals.length : 0;
  if (dayComplete(ev)) return { mark: 'complete', frac: 1 };
  if (dayBlank(ev)) return { mark: 'blank', frac: 0 };
  return { mark: 'partial', frac: Math.max(frac, 0.12) };
}

/* --------------------------------------------------------------- calendário */

export function CalendarSheet({ date, onPick, onClose }: { date: string; onPick: (d: string) => void; onClose: () => void }) {
  const { state, today, nowMin, samples } = useStore();
  const start = state.settings.startDate;
  const [month, setMonth] = useState(() => date.slice(0, 7) + '-01');
  const first = mondayOf(month);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  const marks = useMemo(() => {
    const out: Record<string, DayMark> = {};
    for (const d of cells) out[d] = dayMark(d <= today && d >= start ? evalDay(state, d, { today, nowMin, samples }) : null, d, today, start).mark;
    return out;
  }, [state, month, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const shift = (n: number) => {
    const d = parseISO(month);
    d.setMonth(d.getMonth() + n);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`);
  };
  return (
    <Sheet title="Escolher dia" onClose={onClose}>
      <div className="row between" style={{ marginBottom: 10 }}>
        <button className="icon-btn" onClick={() => shift(-1)} aria-label="Mês anterior">
          <ChevronLeft size={18} />
        </button>
        <b>{monthLabel(month)}</b>
        <button className="icon-btn" onClick={() => shift(1)} aria-label="Próximo mês">
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="month-grid">
        {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((l, i) => (
          <span key={i} className="cal-head">
            {l}
          </span>
        ))}
        {cells.map((d) => (
          <button
            key={d}
            className={`month-cell ${marks[d]} ${d === date ? 'sel' : ''} ${d === today ? 'today' : ''} ${d.slice(0, 7) !== month.slice(0, 7) ? 'out' : ''}`}
            onClick={() => {
              onPick(d);
              onClose();
            }}
          >
            {parseISO(d).getDate()}
          </button>
        ))}
      </div>
      <div className="legend-row tiny muted">
        <span>
          <i className="lg complete" /> tudo registrado
        </span>
        <span>
          <i className="lg partial" /> parcial
        </span>
        <span>
          <i className="lg blank" /> sem registro
        </span>
      </div>
    </Sheet>
  );
}

/* --------------------------------------------------------------- pendências */

/** Tudo o que falta registrar nos últimos 7 dias, com os mesmos atalhos do Diário. */
export function PendingSheet({ onOpenDay, onClose }: { onOpenDay: (d: string) => void; onClose: () => void }) {
  const { state, today, nowMin, samples, bank } = useStore();
  const list = useMemo(() => pendingDays(state, { today, nowMin, samples }, bank), [state, today, nowMin, samples, bank]);
  const { follow, skip, followRest } = useMealActions();
  const [detail, setDetail] = useState<{ date: string; i: number; status: MealStatus } | null>(null);
  const [ex, setEx] = useState<{ date: string; s: SessionEval } | null>(null);
  // Compensação ativa só corta o prato de hoje.
  const cutsOf = (p: PendingDay) => dayCuts(p.ev, p.ev.isToday ? compensationToday(state, today, bank.projected) : null);
  const total = list.reduce((a, p) => a + p.count, 0);
  const detailDay = detail ? list.find((p) => p.date === detail.date)?.ev : undefined;

  return (
    <Sheet title={total ? `Faltam ${total} registro${total > 1 ? 's' : ''}` : 'Tudo em dia'} onClose={onClose}>
      <div className="stack">
        {!total && <div className="hint">Nada pendente nos últimos 7 dias. Bom trabalho.</div>}
        {total > 0 && (
          <div className="tiny muted">
            No banco, refeição sem registro conta como seguida. Confirme o que de fato aconteceu: é isso que deixa o saldo e a análise honestos.
          </div>
        )}
        {list.map((p) => (
          <div key={p.date} className="pending-day">
            <div className="row between">
              <b>{p.date === today ? 'Hoje' : p.date === addDays(today, -1) ? 'Ontem' : fmtLong(p.date)}</b>
              <button className="btn sm ghost" onClick={() => onOpenDay(p.date)}>
                Abrir dia <ChevronRight size={14} />
              </button>
            </div>
            {p.meals.map((me) => {
              const i = p.ev.meals.indexOf(me);
              return (
                <div key={me.meal.id} className="pending-row">
                  <MealIcon meal={me.meal} size={32} />
                  <div className="grow">
                    <div>{me.meal.name}</div>
                    <div className="tiny muted num">{me.time} · sem registro</div>
                  </div>
                  <button className="mini-act ok" aria-label={`Segui: ${me.meal.name}`} onClick={() => follow(p.ev, i, cutsOf(p))}>
                    <Check size={16} strokeWidth={2.6} />
                  </button>
                  <button className="mini-act swap" aria-label={`Troquei: ${me.meal.name}`} onClick={() => setDetail({ date: p.date, i, status: 'swapped' })}>
                    <Repeat size={15} strokeWidth={2.4} />
                  </button>
                  <button className="mini-act skip" aria-label={`Pulei: ${me.meal.name}`} onClick={() => skip(p.ev, i)}>
                    <X size={16} strokeWidth={2.6} />
                  </button>
                </div>
              );
            })}
            {p.meals.length > 1 && (
              <button className="btn sm block" onClick={() => followRest(p.ev, cutsOf(p))}>
                <Check size={14} /> Segui todas ({p.meals.length})
              </button>
            )}
            {p.sessions.map((s) => (
              <div key={s.planned.key} className="pending-row">
                <span className="meal-icon" style={{ width: 32, height: 32, color: '#4f6ef7', background: 'rgba(79,110,247,.12)' }}>
                  {s.planned.kind === 'musculacao' ? <Dumbbell size={16} /> : <Bike size={16} />}
                </span>
                <div className="grow">
                  <div>{s.planned.label}</div>
                  <div className="tiny muted num">{s.planned.time} · sem registro</div>
                </div>
                <button className="btn sm" onClick={() => setEx({ date: p.date, s })}>
                  Registrar
                </button>
              </div>
            ))}
            {p.steps && (
              <div className="pending-row">
                <span className="meal-icon" style={{ width: 32, height: 32, color: '#0891b2', background: 'rgba(8,145,178,.12)' }}>
                  <Footprints size={16} />
                </span>
                <div className="grow">
                  <div>Passos do dia</div>
                  <div className="tiny muted">veja no app Atividade</div>
                </div>
                <button className="btn sm" onClick={() => onOpenDay(p.date)}>
                  Lançar
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      {detail && detailDay && (
        <MealLogSheet
          date={detail.date}
          plan={detailDay.plan}
          meal={detailDay.meals[detail.i].meal}
          log={detailDay.meals[detail.i].log}
          scheduled={detailDay.meals[detail.i].time}
          initial={detail.status}
          cuts={dayCuts(detailDay, detailDay.isToday ? compensationToday(state, today, bank.projected) : null).steps}
          onClose={() => setDetail(null)}
        />
      )}
      {ex && <ExerciseSheet date={ex.date} planned={ex.s.planned} log={ex.s.log} onClose={() => setEx(null)} />}
    </Sheet>
  );
}

/* ---------------------------------------------------------- dia fora do plano */

/**
 * Para o dia que saiu do cardápio e você não lembra os detalhes: as refeições sem registro
 * viram "pulei" e entra uma estimativa do que faltou nos lanches e outros.
 */
export function DayOffSheet({ ev, onClose }: { ev: DayEval; onClose: () => void }) {
  const { saveDay, state, toast } = useStore();
  const target = ev.target.kcal;
  const already = Math.round(ev.consumed.kcal);
  const round50 = (n: number) => Math.round(n / 50) * 50;
  const options = [
    { k: round50(target - 400), label: 'Menos que o plano' },
    { k: round50(target), label: 'Parecido com o plano' },
    { k: round50(target + 600), label: 'Um pouco mais' },
    { k: round50(target + 1200), label: 'Bem mais' },
    { k: round50(target + 2000), label: 'Exagerei' },
  ];
  const [total, setTotal] = useState<number | undefined>(undefined);
  const rest = total === undefined ? 0 : Math.max(0, Math.round(total - already));
  const unlogged = ev.meals.filter((m) => !m.log);

  const save = async () => {
    if (total === undefined) return;
    const prev = structuredClone(state.days[ev.date]);
    const ok = await saveDay(ev.date, (d) => {
      for (const me of unlogged) d.meals[me.meal.id] = makeMealLog(ev.plan, me.meal, 'skipped', { note: 'dia fora do plano' });
      if (rest > 0) {
        // Comida fora de casa costuma ter ~15% de proteína, ~45% de carboidrato e ~40% de gordura.
        d.extras.push({
          id: uid(),
          name: 'Dia fora do plano (estimativa)',
          kcal: rest,
          p: Math.round((rest * 0.15) / 4),
          c: Math.round((rest * 0.45) / 4),
          f: Math.round((rest * 0.4) / 9),
          at: new Date().toISOString(),
        });
      }
    });
    if (ok) {
      toast(`${fmtShort(ev.date)}: estimativa de ${fmtInt(total)} kcal registrada`, 'ok', {
        label: 'Desfazer',
        run: () => void saveDay(ev.date, () => prev ?? { meals: {}, extras: [], exercises: [] }),
      });
      onClose();
    }
  };

  return (
    <Sheet title="Dia fora do plano" onClose={onClose}>
      <div className="stack">
        <div className="small muted">
          Quanto você acha que comeu no dia todo? Vale chute: um número aproximado é melhor que o dia contar como “plano seguido”.
          {unlogged.length > 0 && ` As ${unlogged.length} refeições sem registro ficam como “pulei”`}
          {already > 0 ? ` e o que você já registrou (${fmtInt(already)} kcal) continua valendo.` : '.'}
        </div>
        <div className="choice-list">
          {options.map((o) => (
            <button key={o.k} className={`choice ${total === o.k ? 'on' : ''}`} onClick={() => setTotal(o.k)}>
              <span className="grow">
                <b>{o.label}</b>
                <span>~{fmtInt(o.k)} kcal no dia</span>
              </span>
              {total === o.k && <Check size={18} className="cyan" />}
            </button>
          ))}
        </div>
        <NumberField label="Ou digite o total do dia" value={total} onChange={setTotal} suffix="kcal" decimals={false} />
        {total !== undefined && (
          <div className="hint">
            {rest > 0
              ? `Entra “Dia fora do plano (estimativa)” com ${fmtInt(rest)} kcal nos lanches e outros (macros estimados).`
              : 'O que você já registrou cobre esse total: só as refeições sem registro viram “pulei”.'}
          </div>
        )}
        <button className="btn primary block" disabled={total === undefined || total < 500 || total > 12000} onClick={save}>
          Registrar estimativa
        </button>
      </div>
    </Sheet>
  );
}
