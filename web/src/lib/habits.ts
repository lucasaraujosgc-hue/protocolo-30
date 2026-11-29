import type { PlannedSession } from './schedule';
import { HABIT_ICONS, HABIT_WHEN, type DayLog, type Habit, type HabitWhen, type Protocol } from './types';

/** Água: vale para qualquer versão do protocolo, inclusive as salvas antes de existirem hábitos. */
export const WATER: Habit = {
  id: 'agua',
  name: 'Água',
  detail: '12 copos de 250 ml (3 L) ao longo do dia. Um copo antes de cada refeição.',
  target: 12,
  unit: 'copo de 250 ml',
  when: 'todos',
  icon: 'agua',
};

/** Hábitos do plano: nada aqui entra nas calorias, são só lembretes que você marca no Diário. */
export const DEFAULT_HABITS: Habit[] = [
  WATER,
  {
    id: 'fibra',
    name: 'Fibra antes do almoço',
    detail: 'Psyllium 5 g em 300 ml de água, 15 a 30 min antes, ou um prato de folhas antes de comer. Longe 2 h de remédios.',
    target: 1,
    unit: 'dose',
    when: 'todos',
    icon: 'fibra',
  },
  {
    id: 'cafe_spin',
    name: 'Café preto antes do spinning',
    detail: '1 a 2 xícaras sem açúcar, uns 40 min antes. Cafeína (café, chá verde, mate) só até as 14h.',
    target: 1,
    unit: 'vez',
    when: 'spinning',
    icon: 'cafe',
  },
  {
    id: 'cha_noite',
    name: 'Chá depois do jantar',
    detail: 'Camomila, erva-cidreira ou hortelã, sem açúcar. Fecha a cozinha e segura a vontade de doce.',
    target: 1,
    unit: 'xícara',
    when: 'todos',
    icon: 'cha',
  },
  {
    id: 'sono',
    name: 'Na cama às 21:00',
    detail: 'Dá 7 h até as 04:00. Dormir pouco em dieta faz perder mais músculo e menos gordura.',
    target: 1,
    unit: 'vez',
    when: 'todos',
    icon: 'sono',
  },
];

export const WHEN_LABEL: Record<HabitWhen, string> = {
  todos: 'todo dia',
  spinning: 'dias de spinning',
  musculacao: 'dias de musculação',
  descanso: 'dias sem treino',
};

const ID_RE = /^[a-z0-9_-]{1,30}$/;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function slug(s: string): string {
  return (
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 30) || 'habito'
  );
}

const WHEN_ALIASES: Record<string, HabitWhen> = {
  todos: 'todos',
  todo_dia: 'todos',
  sempre: 'todos',
  spinning: 'spinning',
  spin: 'spinning',
  musculacao: 'musculacao',
  'musculação': 'musculacao',
  descanso: 'descanso',
  folga: 'descanso',
};

/** Lê um hábito vindo de arquivo (aceita nomes em português). Devolve null se faltar o essencial. */
export function normHabit(raw: unknown): Habit | null {
  if (!isObj(raw)) return null;
  const name = [raw.name, raw.nome].find((v): v is string => typeof v === 'string' && !!v.trim())?.trim();
  if (!name) return null;
  const idRaw = typeof raw.id === 'string' ? raw.id : slug(name);
  const target = [raw.target, raw.meta, raw.vezes].find((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const detail = [raw.detail, raw.detalhe, raw.descricao, raw['descrição']].find((v): v is string => typeof v === 'string' && !!v.trim());
  const unit = [raw.unit, raw.unidade].find((v): v is string => typeof v === 'string' && !!v.trim());
  const whenRaw = [raw.when, raw.quando].find((v): v is string => typeof v === 'string');
  const when = whenRaw ? (WHEN_ALIASES[whenRaw.trim().toLowerCase()] ?? (HABIT_WHEN.includes(whenRaw as HabitWhen) ? (whenRaw as HabitWhen) : undefined)) : undefined;
  const iconRaw = [raw.icon, raw.icone, raw['ícone']].find((v): v is string => typeof v === 'string');
  const icon = iconRaw && (HABIT_ICONS as string[]).includes(iconRaw) ? (iconRaw as Habit['icon']) : undefined;
  return {
    id: idRaw.slice(0, 30),
    name: name.slice(0, 60),
    detail: detail?.trim().slice(0, 240),
    target: target === undefined ? 1 : Math.round(target),
    unit: unit?.trim().slice(0, 30),
    when: when ?? 'todos',
    icon: icon ?? guessIcon(name),
  };
}

function guessIcon(name: string): Habit['icon'] {
  const n = name.toLowerCase();
  if (/água|agua/.test(n)) return 'agua';
  if (/fibra|psyllium|salada/.test(n)) return 'fibra';
  if (/chá|cha\b|mate/.test(n)) return 'cha';
  if (/café|cafe/.test(n)) return 'cafe';
  if (/sono|dormir|cama/.test(n)) return 'sono';
  if (/creatina|whey|vitamina|suplement/.test(n)) return 'suplemento';
  return 'outro';
}

/** Problemas que impedem salvar os hábitos de uma versão. */
export function habitErrors(list: Habit[]): string[] {
  const errors: string[] = [];
  if (list.length > 12) errors.push('No máximo 12 hábitos por versão.');
  const ids = new Set<string>();
  for (const h of list) {
    const where = `Hábito "${h.name}"`;
    if (!ID_RE.test(h.id)) errors.push(`${where}: id inválido ("${h.id}"). Use letras minúsculas, números, - ou _.`);
    if (ids.has(h.id)) errors.push(`${where}: id repetido ("${h.id}").`);
    ids.add(h.id);
    if (!Number.isInteger(h.target) || h.target < 1 || h.target > 30) errors.push(`${where}: a meta precisa ser de 1 a 30 vezes por dia.`);
  }
  return errors;
}

/** Hábitos que valem num dia, pelo tipo de treino agendado. */
export function habitsFor(protocol: Protocol, sessions: PlannedSession[]): Habit[] {
  const spin = sessions.some((s) => s.kind === 'spinning');
  const lift = sessions.some((s) => s.kind === 'musculacao');
  return (protocol.habits ?? []).filter((h) => {
    switch (h.when ?? 'todos') {
      case 'spinning':
        return spin;
      case 'musculacao':
        return lift;
      case 'descanso':
        return !spin && !lift;
      default:
        return true;
    }
  });
}

export interface HabitDay {
  habit: Habit;
  done: number;
  complete: boolean;
}

export function habitDay(habits: Habit[], day: DayLog | undefined): HabitDay[] {
  return habits.map((habit) => {
    const done = Math.max(0, Math.round(day?.habits?.[habit.id] ?? 0));
    return { habit, done, complete: done >= habit.target };
  });
}
