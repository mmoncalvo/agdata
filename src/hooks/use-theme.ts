import { useEffect, useState } from 'react';

type Theme = 'light' | 'dark';

/** Misma clave que lee el script de index.html, que aplica el modo antes de que cargue React. */
const STORAGE_KEY = 'theme';

const currentTheme = (): Theme => (document.documentElement.classList.contains('dark') ? 'dark' : 'light');

/** Modo de color de la app. Sigue al del sistema hasta que la persona elige uno, que queda guardado en el navegador. */
export function useTheme() {
  const [theme, setTheme] = useState(currentTheme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Sin almacenamiento disponible el modo cambia igual, pero no se recuerda.
    }
  }

  return { theme, toggleTheme };
}
