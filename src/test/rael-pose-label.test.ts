import { describe, expect, it } from "vitest";
import { poseLabel } from "@/components/frangometro/rael-art";

describe("poseLabel", () => {
  it("escreve a pose do Rael com acento e sem hífen", () => {
    expect(poseLabel("preguicoso")).toBe("preguiçoso");
    expect(poseLabel("maos-na-cintura")).toBe("mãos na cintura");
    expect(poseLabel("bebendo-agua")).toBe("bebendo água");
    expect(poseLabel("idle")).toBe("parado");
  });
});
