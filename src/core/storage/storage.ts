const PREFIX = 'party-arcade:v1:';
const memory = new Map<string, string>();

function raw(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  try {
    const probe = `${PREFIX}probe`;
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return localStorage;
  } catch {
    // Navigazione privata o iframe bloccato: si gioca lo stesso, ma non resta salvato nulla.
    return {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => void memory.set(k, v),
      removeItem: (k) => void memory.delete(k),
    };
  }
}
const store = raw();

export interface GameStorage {
  get<T>(key: string, fallback: T): T;
  set(key: string, value: unknown): void;
  remove(key: string): void;
}

export function storageFor(scope: string): GameStorage {
  const k = (key: string) => `${PREFIX}${scope}:${key}`;
  return {
    get<T>(key: string, fallback: T): T {
      try {
        const v = store.getItem(k(key));
        return v === null ? fallback : (JSON.parse(v) as T);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        store.setItem(k(key), JSON.stringify(value));
      } catch {
        /* spazio finito: meglio perdere un salvataggio che la partita */
      }
    },
    remove(key) {
      store.removeItem(k(key));
    },
  };
}
