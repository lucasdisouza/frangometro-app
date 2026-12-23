import { describe, expect, it } from 'vitest';
import { finishCheckinTargets, type FinishCheckinGroup } from '@/components/frangometro/workout-finish-checkin-rules';

const group = (challenges: FinishCheckinGroup['challenges']): FinishCheckinGroup =>
  ({ id: 'g1', name: 'Frangada da firma', challenges });
const challenge = (patch: Partial<FinishCheckinGroup['challenges'][number]> = {}) => ({
  id: 'c1', title: '21 dias sem fugir', status: 'rolando',
  myParticipation: { weeklyGoal: 3 }, recentCheckins: [], ...patch,
});

describe('check-in ao finalizar treino', () => {
  it('oferece só desafio rolando em que a pessoa participa e sem check-in de hoje', () => {
    expect(finishCheckinTargets([group([challenge()])], 'me', '2026-12-23')).toEqual([
      { challengeId: 'c1', groupName: 'Frangada da firma', challengeTitle: '21 dias sem fugir' },
    ]);
    expect(finishCheckinTargets([group([challenge({ status: 'aguardando' })])], 'me', '2026-12-23')).toEqual([]);
    expect(finishCheckinTargets([group([challenge({ myParticipation: null })])], 'me', '2026-12-23')).toEqual([]);
    expect(finishCheckinTargets([group([challenge({
      recentCheckins: [{ userId: 'me', localDate: '2026-12-23', invalidated: false }],
    })])], 'me', '2026-12-23')).toEqual([]);
  });

  it('check-in invalidado ou de outra pessoa não bloqueia o de hoje', () => {
    const targets = finishCheckinTargets([group([challenge({
      recentCheckins: [
        { userId: 'me', localDate: '2026-12-23', invalidated: true },
        { userId: 'outra', localDate: '2026-12-23', invalidated: false },
        { userId: 'me', localDate: '2026-12-22', invalidated: false },
      ],
    })])], 'me', '2026-12-23');
    expect(targets).toHaveLength(1);
  });
});
