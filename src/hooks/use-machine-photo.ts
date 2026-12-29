import { useEffect, useState } from 'react';
import type { Machine } from '@shared/machines';
import { apiBlob } from '@/api';

/** Una sola descarga por foto, aunque se vea a la vez en el listado, en la ficha y en el selector. */
const urls = new Map<string, Promise<string>>();

function load(path: string) {
  let url = urls.get(path);
  if (!url) {
    url = apiBlob(path).then((blob) => URL.createObjectURL(blob));
    urls.set(path, url);
    // Si falla, se vuelve a intentar la próxima vez que se muestre.
    url.catch(() => urls.delete(path));
  }
  return url;
}

/** Dirección para mostrar la foto de una máquina, o null si no tiene o todavía no cargó. */
export function useMachinePhoto(machine: Pick<Machine, 'id' | 'photoVersion'> | null): string | null {
  const path = machine?.photoVersion ? `/machines/${machine.id}/photo?v=${machine.photoVersion}` : null;
  const [loaded, setLoaded] = useState<{ path: string; url: string } | null>(null);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    load(path).then((url) => !cancelled && setLoaded({ path, url }), () => {});
    return () => {
      cancelled = true;
    };
  }, [path]);

  return loaded && loaded.path === path ? loaded.url : null;
}
