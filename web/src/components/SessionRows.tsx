import { Bike, Dumbbell } from 'lucide-react';
import type { SessionEval } from '../lib/engine';
import { fmtInt } from '../lib/format';
import type { ExerciseLog, Protocol } from '../lib/types';
import { Delta } from './ui';

export function exerciseName(protocol: Protocol, log: ExerciseLog): string {
  if (log.kind === 'spinning') return `Spinning · ${protocol.training.sessions[log.template ?? 'livre']?.name ?? 'livre'}`;
  return log.kind === 'musculacao' ? 'Musculação' : 'Cardio';
}

export function ExtraSessionRow({ log, dev, cf, sessionName, onClick }: { log: ExerciseLog; dev: number; cf: number; sessionName: string; onClick: () => void }) {
  return (
    <div className="session" onClick={onClick} role="button">
      <div className={`session-icon ${log.kind === 'musculacao' ? 'lift' : ''}`}>{log.kind === 'musculacao' ? <Dumbbell size={20} /> : <Bike size={20} />}</div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600 }} className="ellipsis">
          Extra · {sessionName}
        </div>
        <div className="tiny muted">{log.activeKcal ? `${fmtInt(log.activeKcal)} kcal ativas` : 'sem calorias ativas'}</div>
      </div>
      <Delta v={dev * cf} />
    </div>
  );
}

export function SessionRow({ s, cf, onClick }: { s: SessionEval; cf: number; onClick: () => void }) {
  const st = s.state;
  return (
    <div className="session" onClick={onClick} role="button">
      <div className={`session-icon ${s.planned.kind === 'musculacao' ? 'lift' : ''}`}>
        {s.planned.kind === 'musculacao' ? <Dumbbell size={20} /> : <Bike size={20} />}
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600 }}>
          <span className="num muted small">{s.planned.time}</span> {s.planned.label}
        </div>
        <div className="tiny muted ellipsis">
          {s.log && s.log.status !== 'missed'
            ? `${s.log.activeKcal ? `${fmtInt(s.log.activeKcal)} kcal ativas` : 'feito'}${s.log.avgHr ? ` · FC ${s.log.avgHr}` : ''}${s.log.rpe !== undefined ? ` · RPE ${s.log.rpe}` : ''}`
            : s.planned.detail}
        </div>
      </div>
      {st === 'pending' ? (
        <span className="chip">Registrar</span>
      ) : st === 'missed' ? (
        <span className="chip bad">Não fiz</span>
      ) : (
        <span className={`chip ${s.dev >= 0 ? 'ok' : 'warn'}`}>
          {s.dev === 0 ? 'Feito' : <Delta v={s.dev > 0 ? s.dev * cf : s.dev} unit="" />}
        </span>
      )}
    </div>
  );
}
