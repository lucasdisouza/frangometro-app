/** Frases do aviso de fim de descanso (notificação e aviso dentro do app). Tom do Rael: ácido com o sofá e com ele mesmo, nunca com a pessoa ou o corpo. */
export const restMessages: readonly { title: string; body: string }[] = [
  { title: 'Descanso acabou', body: 'Hora da próxima série. O halter pediu sua presença.' },
  { title: 'Bora, pintinho!', body: 'O descanso acabou. A próxima série não se levanta sozinha.' },
  { title: 'Rael na linha', body: 'Já deu de ficar de bico aberto. Volta pro treino.' },
  { title: 'Fim do descanso', body: 'O sofá ficou longe. Continue assim e faça a próxima série.' },
  { title: 'Ei, galo alfa!', body: 'Seu descanso acabou. Eu ia esperar, mas o halter reclamou.' },
  { title: 'Chocou, voltou', body: 'Descanso encerrado. Bora pra mais uma, sem choramingar.' },
  { title: 'Tempo esgotado', body: 'O relógio zerou. A série espera por você, não o contrário.' },
  { title: 'Cocoricó!', body: 'Acabou o descanso. Hora de fazer o halter tremer.' },
  { title: 'Rael avisa', body: 'Descansou bonito. Agora levanta e faz a série.' },
  { title: 'Pausa encerrada', body: 'O halter está olhando pro relógio. Ele é dramático, mas tem razão.' },
  { title: 'Hora de agir', body: 'Eu fico de pé com perna fininha, você aguenta mais uma série.' },
  { title: 'Plim! Descanso fim', body: 'Já deu o tempo de respirar. Volta pro halter.' },
  { title: 'Próxima série', body: 'Eu cuido do relógio, você cuida do treino. Combinado?' },
  { title: 'Tá na hora', body: 'O frango tá pronto. Falta só você voltar pra grelha.' },
  { title: 'Saindo do ninho?', body: 'O descanso acabou. Bora mostrar pro halter quem manda aqui.' },
  { title: 'Psiu!', body: 'Seu descanso acabou. A série não vai se fazer sozinha, nem com minha torcida.' },
];

/** Sorteia o índice de uma frase diferente da anterior. */
export function pickRestMessageIndex(previous: number | null | undefined, random: () => number = Math.random): number {
  const total = restMessages.length;
  if (total < 2) return 0;
  const options = Array.from({ length: total }, (_, i) => i).filter(i => i !== previous);
  return options[Math.floor(random() * options.length)] ?? 0;
}

export function restMessageAt(index: number | null | undefined) {
  return restMessages[Number.isInteger(index) && index! >= 0 && index! < restMessages.length ? index! : 0]!;
}
