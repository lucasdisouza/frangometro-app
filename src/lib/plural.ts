/** "1 treino" / "2 treinos": concordância de número para textos da interface. */
export function pl(n: number, singular: string, plural: string = singular + 's'): string {
  return `${n} ${n === 1 ? singular : plural}`;
}
