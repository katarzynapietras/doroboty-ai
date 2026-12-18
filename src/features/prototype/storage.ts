import { initialState, stateSchema, type State } from "./model";
export const STORAGE_KEY = "doroboty.prototype.v1";
export const MAX_SCENARIO_BYTES = 2_000_000;
const encoder = new TextEncoder();
export const STORAGE_UNAVAILABLE =
  "Bezpieczny zapis w przeglądarce jest niedostępny. Wyeksportuj zmiany przed zamknięciem strony.";
export interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export function parseState(raw: string): State {
  if (encoder.encode(raw).length > MAX_SCENARIO_BYTES)
    throw new Error("Plik jest za duży (maksymalnie 2 MB).");
  try {
    return stateSchema.parse(JSON.parse(raw));
  } catch {
    throw new Error(
      "Nieprawidłowy plik lub nieobsługiwana wersja danych. Dotychczasowy stan pozostaje bez zmian.",
    );
  }
}
export function serializeState(state: State) {
  const raw = JSON.stringify(state);
  if (encoder.encode(raw).length > MAX_SCENARIO_BYTES)
    throw new Error(
      "Ta zmiana przekroczyłaby limit 2 MB. Skróć treść lub usuń zbędne dane i spróbuj ponownie.",
    );
  return raw;
}
export function readState(storage: StoragePort | null) {
  if (!storage)
    return {
      state: initialState(),
      issue: STORAGE_UNAVAILABLE,
      blocked: false,
      original: null,
      snapshot: undefined,
    };
  let raw: string | null | undefined;
  try {
    raw = storage.getItem(STORAGE_KEY);
    const state = raw ? parseState(raw) : initialState();
    serializeState(state);
    return {
      state,
      issue: "",
      blocked: false,
      original: null,
      snapshot: raw,
    };
  } catch {
    return {
      state: initialState(),
      issue:
        "Nie udało się odczytać zapisu. Dotychczasowe dane nie zostaną nadpisane. Pobierz je w ustawieniach, a następnie zaimportuj poprawny plik lub zresetuj scenariusz.",
      blocked: true,
      original: raw ?? null,
      snapshot: raw,
    };
  }
}
// Call while holding the exclusive browser lock for this storage key.
export function saveState(
  storage: StoragePort | null,
  snapshot: string | null | undefined,
  raw: string,
) {
  if (!storage) throw new Error(STORAGE_UNAVAILABLE);
  try {
    if (storage.getItem(STORAGE_KEY) === snapshot) {
      storage.setItem(STORAGE_KEY, raw);
      return;
    }
  } catch {
    throw new Error(
      "Nie udało się zapisać zmian w przeglądarce. Wyeksportuj dane przed zamknięciem strony.",
    );
  }
  throw new Error(
    "Zapis zmienił się w innej karcie. Zmiany z tej karty możesz wyeksportować w ustawieniach. Następnie odśwież stronę, aby wczytać aktualny zapis.",
  );
}
