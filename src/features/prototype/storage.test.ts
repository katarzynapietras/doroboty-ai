import { describe, expect, it } from "vitest";
import { initialState } from "./model";
import {
  MAX_SCENARIO_BYTES,
  parseState,
  readState,
  saveState,
  serializeState,
  STORAGE_KEY,
} from "./storage";
function memory(raw: string | null = null) {
  const values = new Map(raw === null ? [] : [[STORAGE_KEY, raw]]);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}
describe("browser persistence and recovery", () => {
  it("round-trips a complete valid scenario", () => {
    const storage = memory();
    const s = initialState();
    saveState(storage, null, serializeState(s));
    expect(readState(storage).state).toEqual(s);
    expect(parseState(serializeState(s))).toEqual(s);
  });
  it("protects incompatible/corrupt original saves", () => {
    for (const raw of ["{", JSON.stringify({ ...initialState(), version: 2 })]) {
      const storage = memory(raw);
      const loaded = readState(storage);
      expect(loaded.blocked).toBe(true);
      expect(loaded.original).toBe(raw);
      expect(storage.getItem(STORAGE_KEY)).toBe(raw);
    }
  });
  it("does not fail startup when storage access is denied", () => {
    expect(readState(null).state.jobs.length).toBeGreaterThan(0);
    expect(
      readState({
        getItem() {
          throw new Error("Denied");
        },
        setItem() {},
      }).blocked,
    ).toBe(true);
  });
  it("reports quota/write failure without altering the original", () => {
    const old = "old";
    const storage = {
      getItem: () => old,
      setItem() {
        throw new Error("QuotaExceededError");
      },
    };
    expect(() => saveState(storage, old, serializeState(initialState()))).toThrow("Wyeksportuj");
    expect(storage.getItem()).toBe(old);
  });
  it("does not replace a save made after another tab loaded the same scenario", () => {
    const storage = memory();
    const first = readState(storage);
    const second = readState(storage);
    first.state.activePersonId = "candidate-anna";
    second.state.activePersonId = "candidate-marek";
    const firstSave = serializeState(first.state);
    saveState(storage, first.snapshot, firstSave);

    expect(() => saveState(storage, second.snapshot, serializeState(second.state))).toThrow(
      "Zapis zmienił się w innej karcie",
    );
    expect(storage.getItem(STORAGE_KEY)).toBe(firstSave);
    expect(parseState(serializeState(second.state)).activePersonId).toBe("candidate-marek");
  });
  it("can replace an unreadable save only while it is still the original", () => {
    const storage = memory("{");
    const loaded = readState(storage);
    const repaired = serializeState(loaded.state);
    saveState(storage, loaded.snapshot, repaired);

    expect(readState(storage).state).toEqual(loaded.state);
    expect(() => saveState(storage, loaded.snapshot, repaired)).toThrow("innej karcie");
  });
  it("rejects invalid references and oversized files", () => {
    const s = initialState();
    s.saved = [{ candidateId: "missing", jobId: s.jobs[0].id }];
    expect(() => parseState(JSON.stringify(s))).toThrow("Dotychczasowy stan");
    expect(() => parseState(" ".repeat(MAX_SCENARIO_BYTES + 1))).toThrow("za duży");
  });
  it("accepts a round-trippable backup at the byte limit and rejects an edit beyond it", () => {
    const state = initialState();
    const job = state.jobs[0];
    for (let index = 0; index < 72; index++) {
      state.jobs.push({
        ...job,
        id: `size-${index}`,
        slug: `size-${index}`,
        description: "ą".repeat(12_000),
        sourceBrief: "",
      });
    }
    const encoder = new TextEncoder();
    let remaining = MAX_SCENARIO_BYTES - encoder.encode(serializeState(state)).length;
    for (const added of state.jobs.slice(-72)) {
      const characters = Math.min(remaining, 12_000);
      added.sourceBrief = "a".repeat(characters);
      remaining -= characters;
      if (remaining === 0) break;
    }
    const raw = serializeState(state);
    expect(encoder.encode(raw).length).toBe(MAX_SCENARIO_BYTES);
    expect(parseState(raw)).toEqual(state);
    state.jobs[0].description += "ą";
    expect(() => serializeState(state)).toThrow("przekroczyłaby limit 2 MB");
  });
  it("accepts legacy appearance preferences without changing scenario data", () => {
    const state = initialState();
    for (const theme of ["dark", "system", "light"]) {
      expect(parseState(JSON.stringify({ ...state, theme }))).toEqual(state);
    }
  });
});
