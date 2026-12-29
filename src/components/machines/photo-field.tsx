import { useEffect, useRef, useState } from 'react';
import { Camera, Tractor, Trash2 } from 'lucide-react';
import type { Machine } from '@shared/machines';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { useMachinePhoto } from '@/hooks/use-machine-photo';
import { shrinkPhoto } from '@/lib/photo';

/** Foto elegida en el formulario: una nueva, null para quitar la que hay, o undefined si no se tocó. */
export type PhotoChange = Blob | null | undefined;

interface Props {
  machine: Machine | null;
  value: PhotoChange;
  onChange: (photo: PhotoChange) => void;
  error?: string;
}

/** Vista previa de la foto. En el celular, el selector de archivos ofrece también la cámara. */
export function PhotoField({ machine, value, onChange, error }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const saved = useMachinePhoto(machine);
  const [preview, setPreview] = useState<string | null>(null);
  const [readError, setReadError] = useState<string | null>(null);

  useEffect(() => {
    if (!value) return setPreview(null);
    const url = URL.createObjectURL(value);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  const shown = value === undefined ? saved : preview;
  const hasPhoto = value === undefined ? !!machine?.photoVersion : !!value;

  async function pick(file: File | undefined) {
    if (!file) return;
    setReadError(null);
    try {
      onChange(await shrinkPhoto(file));
    } catch (err) {
      setReadError((err as Error).message);
    }
  }

  return (
    <Field data-invalid={!!(error ?? readError)}>
      <FieldLabel htmlFor="machine-photo">Foto</FieldLabel>
      <div className="flex items-center gap-4">
        <span className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted text-muted-foreground">
          {shown ? <img src={shown} alt="Foto de la máquina" className="size-full object-cover" /> : <Tractor className="size-8" aria-hidden />}
        </span>
        <div className="grid gap-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}><Camera /> {hasPhoto ? 'Cambiar foto' : 'Agregar foto'}</Button>
            {hasPhoto && <Button type="button" variant="ghost" size="sm" onClick={() => onChange(machine?.photoVersion ? null : undefined)}><Trash2 /> Quitar</Button>}
          </div>
          <FieldDescription className="text-xs">Desde el celular podés sacarla en el momento.</FieldDescription>
        </div>
      </div>
      <input
        ref={input}
        id="machine-photo"
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          // Permite volver a elegir el mismo archivo.
          e.target.value = '';
        }}
      />
      <FieldError>{error ?? readError}</FieldError>
    </Field>
  );
}
