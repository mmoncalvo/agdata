import { useEffect, useState } from 'react';
import { formatAgo } from '@/lib/format';

/** "hace 12 s", y sigue contando solo. */
export function TimeAgo({ iso, everyMs = 1_000 }: { iso: string; everyMs?: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(timer);
  }, [everyMs]);
  return <time dateTime={iso}>{formatAgo(iso, now)}</time>;
}
