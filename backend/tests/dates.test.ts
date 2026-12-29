import { describe, expect, it } from "vitest";
import { istDay, istRange } from "../src/lib/dates.js";

describe("IST day helpers", () => {
  it("a late-evening UTC instant is already tomorrow in IST", () => expect(istDay(new Date("2026-06-01T20:00:00Z"))).toBe("2026-06-02"));
  it("range starts at IST midnight", () => { const r = istRange("2026-06-02", "2026-06-02"); expect(r.start.toISOString()).toBe("2026-06-01T18:30:00.000Z"); expect(r.end.toISOString()).toBe("2026-06-02T18:30:00.000Z"); });
});
