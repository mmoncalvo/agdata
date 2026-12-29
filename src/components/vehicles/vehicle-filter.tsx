import { CheckboxFilter } from '@/components/checkbox-filter';

interface Props {
  names: string[];
  /** Vacío: se ven todos los vehículos. */
  selected: string[];
  onChange: (names: string[]) => void;
}

export const VehicleFilter = (props: Props) => <CheckboxFilter label="Vehículo" emptyText="No hay vehículos con ese nombre." {...props} />;
