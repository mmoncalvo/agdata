// Convierte el reporte de SmartWay en filas y columnas sin depender de los nombres de sus campos.
export type Row = Record<string, unknown>;

const isObject = (value: unknown): value is Row => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Aplana objetos anidados: { position: { lat } } pasa a "position.lat". */
function flatten(value: Row, prefix = ''): Row {
  const row: Row = {};
  for (const [key, item] of Object.entries(value)) {
    if (isObject(item) && Object.keys(item).length) Object.assign(row, flatten(item, `${prefix}${key}.`));
    else row[prefix + key] = item;
  }
  return row;
}

/** Acepta una lista, una lista dentro de un objeto ({ results: [...] }), un objeto por vehículo o un solo reporte. */
function findItems(report: unknown): unknown[] {
  if (Array.isArray(report)) return report;
  if (!isObject(report)) return [];
  const values = Object.values(report);
  const lists = values.filter((value) => Array.isArray(value) && value.some(isObject));
  if (lists.length === 1) return lists[0] as unknown[];
  const entries = Object.entries(report);
  // Claves numéricas: { "1": {...}, "2": {...} }, una por vehículo.
  if (entries.length && entries.every(([key, value]) => /^\d+$/.test(key) && isObject(value))) {
    return entries.map(([key, value]) => ({ vehicle: key, ...(value as Row) }));
  }
  // Un solo objeto que envuelve al resto ({ data: {...} }).
  if (values.length === 1 && isObject(values[0])) return findItems(values[0]);
  return entries.length ? [report] : [];
}

export function toTable(report: unknown): { columns: string[]; rows: Row[] } {
  const rows = findItems(report).map((item) => (isObject(item) ? flatten(item) : { value: item }));
  return { columns: [...new Set(rows.flatMap((row) => Object.keys(row)))], rows };
}

export function formatCell(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}
