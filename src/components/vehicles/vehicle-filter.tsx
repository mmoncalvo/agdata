import { CheckboxFilter } from '@/components/checkbox-filter';

interface Props {
  names: string[];
  /** Vacío: se ven todas las máquinas. */
  selected: string[];
  onChange: (names: string[]) => void;
}

export const VehicleFilter = (props: Props) => <CheckboxFilter label="Máquina" emptyText="No hay máquinas con ese nombre." {...props} />;
