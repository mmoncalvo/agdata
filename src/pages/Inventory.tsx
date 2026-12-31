import { useState } from 'react';
import { Package, Plus, TriangleAlert } from 'lucide-react';
import type { InventoryItem } from '@shared/inventory';
import { canManageItems } from '@shared/roles';
import { DeleteItemDialog } from '@/components/inventory/delete-item-dialog';
import { InventoryTable } from '@/components/inventory/inventory-table';
import { ItemDialog } from '@/components/inventory/item-dialog';
import { ItemSheet } from '@/components/inventory/item-sheet';
import { MovementDialog } from '@/components/inventory/movement-dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/AuthContext';
import { useFetch } from '@/hooks/useFetch';
import { toast } from '@/lib/toast';

/** Inventario de insumos y repuestos: listado, alta, edición y borrado, y movimientos de stock. */
export default function Inventory() {
  const { user } = useAuth();
  const canManage = !!user && canManageItems(user.role);
  const { data: items, setData, error, reload } = useFetch<InventoryItem[]>('/inventory');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [movingId, setMovingId] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const find = (id: number | null) => items?.find((item) => item.id === id);

  const onSaved = (saved: InventoryItem) =>
    setData((current) => {
      const others = (current ?? []).filter((item) => item.id !== saved.id);
      return [...others, saved].sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
    });

  const onDeleted = (id: number) => setData((current) => current && current.filter((item) => item.id !== id));

  return (
    <div className="space-y-6">
      <title>Inventario · Agdata</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Inventario</h1>
          <p className="text-sm text-muted-foreground">Insumos y repuestos de la empresa.</p>
        </div>
        {canManage && <Button onClick={() => setEditing('new')} disabled={!items}><Plus /> Nuevo ítem</Button>}
      </div>

      {error && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertTitle>No se pudo cargar el inventario</AlertTitle>
          <AlertDescription>
            {error}
            <Button variant="outline" size="sm" className="mt-2" onClick={reload}>Reintentar</Button>
          </AlertDescription>
        </Alert>
      )}
      {!items && !error && <Skeleton className="h-64 w-full" />}
      {items?.length === 0 && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Package /></EmptyMedia>
            <EmptyTitle>Todavía no hay ítems</EmptyTitle>
            <EmptyDescription>{canManage ? 'Cargá el primer insumo o repuesto con su stock actual.' : 'Un administrador tiene que cargar los insumos y repuestos.'}</EmptyDescription>
          </EmptyHeader>
          {canManage && (
            <EmptyContent>
              <Button onClick={() => setEditing('new')}><Plus /> Nuevo ítem</Button>
            </EmptyContent>
          )}
        </Empty>
      )}
      {!!items?.length && <InventoryTable items={items} onSelect={setSelectedId} onMove={setMovingId} onEdit={canManage ? setEditing : undefined} onDelete={canManage ? setDeletingId : undefined} />}

      <ItemSheet item={find(selectedId)} onClose={() => setSelectedId(null)} onMove={setMovingId} onEdit={canManage ? setEditing : undefined} onDelete={canManage ? setDeletingId : undefined} />
      <MovementDialog item={find(movingId)} onClose={() => setMovingId(null)} onSaved={(saved) => { onSaved(saved); toast.success('Movimiento registrado', { description: saved.name }); }} />
      <ItemDialog target={editing === 'new' ? 'new' : (find(editing) ?? null)} items={items ?? []} onClose={() => setEditing(null)} onSaved={(saved) => { onSaved(saved); toast.success(items?.some((item) => item.id === saved.id) ? 'Ítem actualizado' : 'Ítem creado', { description: saved.name }); }} />
      <DeleteItemDialog item={find(deletingId)} onClose={() => setDeletingId(null)} onDeleted={(id) => { toast.success('Ítem eliminado', { description: items?.find((item) => item.id === id)?.name }); onDeleted(id); }} />
    </div>
  );
}
