import { z } from "zod";
import { riskSignal } from "./journal-data";
export const chatStoragePrefix = "frangometro:rael-local:";
export const contextConsentKey = chatStoragePrefix + "data-consent";
export const chatLimit = 30;
export const chatGap = 3000;
export type ChatUsage = { day: string; count: number; last: number };
export function usageProblem(usage: ChatUsage, day: string, now: number) {
  if (usage.day === day && usage.count >= chatLimit)
    return "Meu boné encerrou os 30 papos de hoje. Amanhã a conversa continua.";
  if (usage.last && now - usage.last < chatGap)
    return "Dá 3 segundos para meu boné respirar antes da próxima mensagem.";
  return null;
}
export function nextUsage(usage: ChatUsage, day: string, now: number): ChatUsage {
  return { day, count: (usage.day === day ? usage.count : 0) + 1, last: now };
}
export const responsePoses = [
  "comemorando",
  "pensativo",
  "acolhendo",
  "preocupado",
  "provocando",
  "halter",
  "comendo",
  "bebendo-agua",
] as const;
export type ResponsePose = (typeof responsePoses)[number];
export function validResponsePose(value: unknown): ResponsePose {
  return responsePoses.find((p) => p === value) ?? "pensativo";
}
export function healthConcern(text: string) {
  return (
    riskSignal(text) ||
    /dor|les[aã]o|gravidez|gestante|doen[cç]a|rem[eé]dio|medica[cç][aã]o|dose|transtorno alimentar/i.test(
      text,
    )
  );
}
const proposal = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("load"),
    exerciseId: z.string(),
    setIndex: z.number().int().min(0).max(50),
    kg: z.number().min(0).max(500),
    reason: z.string().max(500),
  }),
  z.object({
    kind: z.literal("meal"),
    mealId: z.string(),
    factor: z.number().min(0.5).max(1.5),
    reason: z.string().max(500),
  }),
]);
export type RaelProposal = z.infer<typeof proposal>;
export const chatResponse = z.object({
  text: z.string().min(1).max(12000),
  pose: z.unknown().optional(),
  proposal: proposal.nullable().optional(),
});
export const reportResponse = z.object({
  summary: z.string().min(1).max(6000),
  strengths: z.array(z.string().max(1000)).max(8),
  attention: z.array(z.string().max(1000)).max(8),
  suggestions: z.array(z.string().max(1000)).length(3),
});
export function lastMessages<T>(messages: T[]) {
  return messages.slice(-12);
}
export function allowedContext<T>(consent: boolean, context: T) {
  return consent ? context : null;
}
export function proposalLoadAllowed(current: number, next: number) {
  return (
    Number.isFinite(next) &&
    next >= 0 &&
    next <= 500 &&
    (current === 0 ? next === 0 : next <= current * 1.1)
  );
}
