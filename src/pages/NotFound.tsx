import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';

export default function NotFound() {
  return (
    <Empty className="py-16">
      <title>Página no encontrada · Agdata</title>
      <EmptyHeader>
        <EmptyTitle>Página no encontrada</EmptyTitle>
        <EmptyDescription>La dirección no existe o cambió.</EmptyDescription>
      </EmptyHeader>
      <Link to="/vehicles" className={buttonVariants({ variant: 'outline' })}>Ir a los vehículos</Link>
    </Empty>
  );
}
