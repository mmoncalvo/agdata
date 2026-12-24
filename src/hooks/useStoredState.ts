import { useEffect, useState } from 'react';

/** Lista de textos que se recuerda en este navegador. */
export function useStoredState(key: string, initial: string[]) {
  const [value, setValue] = useState<string[]>(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
      return Array.isArray(stored) ? stored.filter((item) => typeof item === 'string') : initial;
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* almacenamiento no disponible */
    }
  }, [key, value]);

  return [value, setValue] as const;
}
