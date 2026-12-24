/** Para buscar sin distinguir mayúsculas ni tildes. */
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** true si el texto contiene todas las palabras buscadas, en cualquier orden. */
export function matches(text: string, search: string) {
  const target = normalize(text);
  return normalize(search).split(/\s+/).every((word) => target.includes(word));
}

/** Ordena los valores de SmartWay por su número ("9.5 %" antes que "52 %") y los que son texto, alfabéticamente. */
export function compareValues(a: string, b: string) {
  const difference = Number.parseFloat(a) - Number.parseFloat(b);
  return Number.isNaN(difference) ? a.localeCompare(b, 'es', { numeric: true }) : difference;
}

const dateFormat = new Intl.DateTimeFormat('es', { dateStyle: 'short', timeStyle: 'short' });
export const formatDate = (iso: string) => dateFormat.format(new Date(iso));

const agoFormat = new Intl.RelativeTimeFormat('es', { style: 'short' });
/** "hace 12 s", "hace 5 min", "hace 3 h" o "hace 6 d". */
export function formatAgo(iso: string, now: number) {
  // Si el reloj del navegador está atrasado respecto del servidor, no muestra tiempos futuros.
  const seconds = Math.max(0, Math.floor((now - Date.parse(iso)) / 1000));
  if (seconds < 60) return `hace ${seconds} s`;
  if (seconds < 3600) return agoFormat.format(-Math.floor(seconds / 60), 'minute');
  if (seconds < 86_400) return agoFormat.format(-Math.floor(seconds / 3600), 'hour');
  return `hace ${Math.floor(seconds / 86_400)} d`;
}

/** Antigüedad del último mensaje: hasta una hora, hasta un día, o más (también sin mensajes). */
export function freshnessOf(iso: string | null, now = Date.now()): 'recent' | 'today' | 'old' {
  if (!iso) return 'old';
  const hours = (now - Date.parse(iso)) / 3_600_000;
  if (hours <= 1) return 'recent';
  return hours <= 24 ? 'today' : 'old';
}
