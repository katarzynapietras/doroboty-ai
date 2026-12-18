import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { initialState, transition, type Action, type State } from "./model";
import {
  parseState,
  readState,
  saveState,
  serializeState,
  STORAGE_KEY,
  STORAGE_UNAVAILABLE,
  type StoragePort,
} from "./storage";
function browserStorage(): StoragePort | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
function useStore() {
  const [loaded] = useState(() => readState(browserStorage()));
  const [state, setState] = useState(loaded.state);
  const [issue, setIssue] = useState(loaded.issue);
  const [error, setError] = useState("");
  const [scenarioMessage, setScenarioMessage] = useState("");
  const persisted = useRef({ snapshot: loaded.snapshot, blocked: loaded.blocked });
  const latest = useRef(state);
  async function persist(raw: string, replace: boolean) {
    try {
      if (!navigator.locks) throw new Error(STORAGE_UNAVAILABLE);
      return await navigator.locks.request(STORAGE_KEY, () => {
        const current = persisted.current;
        if (current.blocked && !replace) return false;
        saveState(browserStorage(), current.snapshot, raw);
        current.snapshot = raw;
        current.blocked = false;
        setIssue("");
        return true;
      });
    } catch (e) {
      setIssue(
        e instanceof Error && !(e instanceof DOMException) ? e.message : STORAGE_UNAVAILABLE,
      );
      return false;
    }
  }
  async function commit(next: State, replace = false, onAccepted?: () => void) {
    const raw = serializeState(next);
    latest.current = next;
    setError("");
    const saved = await persist(raw, replace);
    onAccepted?.();
    setState(next);
    return saved;
  }
  async function run(action: Action, onAccepted?: () => void) {
    try {
      await commit(transition(latest.current, action), false, onAccepted);
      return true;
    } catch (e) {
      setError(
        e instanceof Error && e.name !== "ZodError"
          ? e.message
          : "Sprawdź poprawność i długość wprowadzonych danych.",
      );
      return false;
    }
  }
  async function importState(raw: string) {
    try {
      const next = parseState(raw);
      return await commit(next, true);
    } catch (e) {
      setError((e as Error).message);
      return null;
    }
  }
  useEffect(() => {
    document.documentElement.classList.remove("dark");
  }, []);
  return {
    state,
    issue,
    error,
    original: loaded.original,
    scenarioMessage,
    setScenarioMessage,
    run,
    importState,
    clearError: () => {
      setError("");
      setScenarioMessage("");
    },
    reset: () => commit(initialState(), true),
  };
}
type Store = ReturnType<typeof useStore>;
const Context = createContext<Store | null>(null);
export function PrototypeProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function usePrototype() {
  const store = useContext(Context);
  if (!store) throw new Error("PrototypeProvider is required");
  return store;
}
