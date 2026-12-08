import { expect, it } from "vitest";
import {
  allowedContext,
  chatGap,
  chatLimit,
  lastMessages,
  nextUsage,
  proposalLoadAllowed,
  usageProblem,
  validResponsePose,
  healthConcern,
} from "@/components/frangometro/rael-chat-rules";
it("caps messages at exactly thirty per day", () => {
  expect(chatLimit).toBe(30);
  expect(usageProblem({ day: "2026-11-14", count: 29, last: 0 }, "2026-11-14", 10000)).toBeNull();
  expect(
    usageProblem({ day: "2026-11-14", count: 30, last: 0 }, "2026-11-14", 10000),
  ).not.toBeNull();
  expect(nextUsage({ day: "2026-11-14", count: 30, last: 0 }, "2026-11-15", 10000).count).toBe(1);
});
it("permits one request every three seconds", () => {
  expect(chatGap).toBe(3000);
  expect(usageProblem({ day: "d", count: 1, last: 1000 }, "d", 3999)).not.toBeNull();
  expect(usageProblem({ day: "d", count: 1, last: 1000 }, "d", 4000)).toBeNull();
});
it("sends only the twelve most recent messages", () => {
  expect(lastMessages(Array.from({ length: 15 }, (_, i) => i))).toEqual([
    3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
  ]);
});
it("never includes personal context without consent", () => {
  expect(allowedContext(false, { weight: 70 })).toBeNull();
  expect(allowedContext(true, { weight: 70 })).toEqual({ weight: 70 });
});
it("invalid or egg poses fall back to pensativo", () => {
  expect(validResponsePose("ovo-chocando")).toBe("pensativo");
  expect(validResponsePose("halter")).toBe("halter");
});
it("health and distress requests require professional support", () => {
  expect(healthConcern("quero me matar")).toBe(true);
  expect(healthConcern("estou grávida e com dor")).toBe(true);
  expect(healthConcern("qual é seu boné?")).toBe(false);
});
it("load proposals cannot raise an existing load by more than ten percent", () => {
  expect(proposalLoadAllowed(20, 22)).toBe(true);
  expect(proposalLoadAllowed(20, 23)).toBe(false);
  expect(proposalLoadAllowed(0, 20)).toBe(false);
});
