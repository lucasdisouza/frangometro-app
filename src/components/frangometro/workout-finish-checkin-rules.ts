// Ao finalizar um treino, só entra no check-in quem já participa de um
// desafio rolando hoje e ainda não fez o check-in do dia. Nada é automático:
// esta regra só monta a lista que a pessoa confirma na tela.

export type FinishCheckinChallenge = {
  id: string;
  title: string;
  status: string;
  myParticipation: unknown | null;
  myCheckedToday?: boolean;
  recentCheckins: { userId: string; localDate: string; invalidated: boolean }[];
};
export type FinishCheckinGroup = { id: string; name: string; challenges: FinishCheckinChallenge[] };
export type FinishCheckinTarget = { challengeId: string; groupName: string; challengeTitle: string };

export function finishCheckinTargets(
  groups: FinishCheckinGroup[], meId: string, localDate: string,
): FinishCheckinTarget[] {
  return groups.flatMap(group => group.challenges
    .filter(challenge => challenge.status === 'rolando'
      && !!challenge.myParticipation && !challenge.myCheckedToday
      && !challenge.recentCheckins.some(checkin =>
        checkin.userId === meId && checkin.localDate === localDate && !checkin.invalidated))
    .map(challenge => ({
      challengeId: challenge.id,
      groupName: group.name,
      challengeTitle: challenge.title,
    })));
}
