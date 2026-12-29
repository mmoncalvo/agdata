// Inventario de ejemplo de un contratista rural (siembra, cosecha y pulverización), para la demo.
// Son repuestos e insumos de uso interno. Cantidades, máquinas y movimientos son inventados.
import type { ItemType, UNITS } from '../../shared/inventory.js';
import { sequelize } from '../db.js';
import { InventoryItem, InventoryMovement, type User } from '../models/index.js';
import { registerMovement } from './inventory.js';

type Unit = (typeof UNITS)[number];
/** Nombre, unidad, stock inicial, stock mínimo y movimientos posteriores, del más viejo al más nuevo. */
type SeedItem = [name: string, unit: Unit, initial: number, minStock: number, ...moves: SeedMove[]];
/** Hace cuántos días, cantidad (negativa = salida) y detalle. */
type SeedMove = [daysAgo: number, change: number, note: string];

interface SeedGroup {
  type: ItemType;
  category: string;
  location: string;
  items: SeedItem[];
}

/** El stock inicial se cargó hace estos días: los movimientos son todos posteriores. */
const INITIAL_DAYS_AGO = 60;

export const DEMO_INVENTORY: SeedGroup[] = [
  {
    type: 'part', category: 'Filtros', location: 'Taller',
    items: [
      ['Filtro de aceite de motor - cosechadora', 'unidad', 12, 6, [41, -2, 'Service de 250 h, cosechadora 1'], [12, -2, 'Service de 250 h, cosechadora 2']],
      ['Filtro de aceite de motor - tractor', 'unidad', 16, 8, [35, -3, 'Service de tractores de siembra'], [9, -2, 'Service, tractor 4']],
      ['Filtro de aceite de motor - pulverizadora', 'unidad', 8, 4, [20, -1, 'Service, pulverizadora 1']],
      ['Filtro de combustible primario', 'unidad', 18, 10, [38, -4, 'Cambio en cosechadoras 1 y 2'], [6, -6, 'Cambio por combustible con agua']],
      ['Filtro de combustible secundario', 'unidad', 18, 8, [38, -4, 'Cambio en cosechadoras 1 y 2']],
      ['Filtro separador de agua', 'unidad', 10, 6, [22, -3, 'Tractores 2, 3 y 4'], [5, -3, 'Cosechadoras']],
      ['Filtro de aire primario - cosechadora', 'unidad', 6, 4, [28, -2, 'Cambio en plena cosecha, mucho polvo'], [8, -2, 'Cosechadora 3']],
      ['Filtro de aire secundario - cosechadora', 'unidad', 5, 2, [28, -1, 'Cosechadora 1']],
      ['Filtro de aire primario - tractor', 'unidad', 9, 4, [31, -2, 'Tractores 1 y 2']],
      ['Filtro de aire secundario - tractor', 'unidad', 6, 2],
      ['Filtro hidráulico de retorno', 'unidad', 10, 5, [26, -2, 'Service de 500 h, cosechadora 2']],
      ['Filtro hidráulico de succión', 'unidad', 6, 3, [26, -1, 'Service de 500 h, cosechadora 2']],
      ['Filtro de transmisión hidrostática', 'unidad', 5, 3, [15, -3, 'Service, pulverizadoras 1 y 2']],
      ['Filtro de cabina', 'unidad', 14, 6, [24, -4, 'Pulverizadoras, antes de aplicar']],
      ['Filtro de cabina con carbón activado', 'unidad', 6, 4, [24, -3, 'Pulverizadoras 1, 2 y 3']],
      ['Filtro secador de aire del compresor', 'unidad', 3, 1],
      ['Filtro de línea para pulverizadora, malla 80', 'unidad', 12, 6, [17, -4, 'Barral, pulverizadora 2']],
    ],
  },
  {
    type: 'part', category: 'Retenes y juntas', location: 'Taller',
    items: [
      ['Retén de cigüeñal delantero', 'unidad', 4, 2],
      ['Retén de cigüeñal trasero', 'unidad', 3, 2, [33, -2, 'Reparación de motor, tractor 3']],
      ['Retén de maza de rueda', 'unidad', 12, 6, [19, -2, 'Eje delantero, tractor 2']],
      ['Retén de palier', 'unidad', 8, 4, [30, -2, 'Cosechadora 1']],
      ['Retén de caja de mando final', 'unidad', 6, 4, [11, -3, 'Pérdida de aceite, cosechadora 3']],
      ['Retén de toma de fuerza', 'unidad', 5, 2, [21, -1, 'Tractor 4']],
      ['Retén para eje de sembradora 35 x 52 x 7', 'unidad', 30, 12, [44, -8, 'Puesta a punto, sembradora 1']],
      ['Surtido de O-rings métricos', 'caja', 3, 1, [16, -1, 'Repuesto del camión de servicio']],
      ['Juego de sellos para cilindro hidráulico', 'juego', 10, 5, [27, -3, 'Cilindros de plataforma'], [7, -3, 'Cilindros de barral, pulverizadora 1']],
      ['Junta de tapa de válvulas', 'unidad', 4, 2],
      ['Junta de tapa de cilindros', 'unidad', 2, 1, [33, -1, 'Reparación de motor, tractor 3']],
    ],
  },
  {
    type: 'part', category: 'Hidráulica', location: 'Taller',
    items: [
      ['Manguera hidráulica 1/2"', 'metro', 40, 15, [29, -6.5, 'Plataforma, cosechadora 2'], [10, -4, 'Tractor 1']],
      ['Manguera hidráulica 3/8"', 'metro', 35, 15, [13, -22.5, 'Cambio de líneas, sembradora 2']],
      ['Terminal prensable 1/2"', 'unidad', 40, 20, [29, -6, 'Plataforma, cosechadora 2'], [10, -4, 'Tractor 1']],
      ['Acople rápido hidráulico 1/2" macho', 'unidad', 14, 6, [18, -3, 'Sembradoras']],
      ['Acople rápido hidráulico 1/2" hembra', 'unidad', 10, 6, [18, -5, 'Tractores 1 y 2']],
      ['Bomba hidráulica de engranajes', 'unidad', 1, 1],
      ['Motor hidráulico orbital', 'unidad', 2, 1, [23, -1, 'Turbina, sembradora 1']],
      ['Electroválvula de sección de barral', 'unidad', 6, 3, [14, -2, 'Pulverizadora 3']],
    ],
  },
  {
    type: 'part', category: 'Correas y cadenas', location: 'Taller',
    items: [
      ['Correa del ventilador - cosechadora', 'unidad', 4, 2, [25, -1, 'Cosechadora 2']],
      ['Correa del alternador', 'unidad', 7, 3, [20, -1, 'Tractor 2']],
      ['Correa del picador de paja', 'unidad', 3, 2, [11, -2, 'Cosechadoras 1 y 3']],
      ['Correa de aire acondicionado', 'unidad', 5, 2],
      ['Cadena de rodillos ASA 50', 'metro', 20, 8, [42, -6, 'Transmisión, sembradora 1']],
      ['Cadena del acarreador', 'unidad', 1, 1, [9, -1, 'Rotura en el lote, cosechadora 1']],
      ['Unión para cadena ASA 50', 'unidad', 25, 10, [42, -4, 'Sembradora 1']],
    ],
  },
  {
    type: 'part', category: 'Rodamientos', location: 'Taller',
    items: [
      ['Rodamiento 6205 2RS', 'unidad', 24, 10, [40, -6, 'Puesta a punto, sembradora 2']],
      ['Rodamiento 6206 2RS', 'unidad', 20, 8, [22, -3, 'Acarreador, cosechadora 2']],
      ['Rodamiento 6308 2RS', 'unidad', 8, 4],
      ['Rodamiento cónico 30206', 'unidad', 10, 6, [19, -5, 'Mazas de acoplado y tractor 2']],
      ['Soporte con rodamiento UCP 208', 'unidad', 6, 3, [32, -1, 'Sinfín, tolva autodescargable']],
    ],
  },
  {
    type: 'part', category: 'Siembra', location: 'Depósito central',
    items: [
      ['Disco de corte turbo 18"', 'unidad', 30, 16, [45, -16, 'Cambio de tren de corte, sembradora 1']],
      ['Disco doble plantador 15"', 'unidad', 40, 20, [45, -12, 'Sembradora 1']],
      ['Rueda tapadora', 'unidad', 16, 8, [43, -4, 'Sembradora 2']],
      ['Placa de siembra para soja', 'unidad', 32, 16],
      ['Placa de siembra para maíz', 'unidad', 32, 16],
      ['Tubo de bajada de semilla', 'unidad', 20, 10, [36, -5, 'Sembradora 2']],
      ['Sensor de semilla', 'unidad', 8, 5, [36, -4, 'Monitor de siembra, sembradora 2']],
    ],
  },
  {
    type: 'part', category: 'Cosecha', location: 'Depósito central',
    items: [
      ['Sección de cuchilla para plataforma', 'unidad', 120, 50, [30, -25, 'Plataforma, cosechadora 1'], [10, -18, 'Plataforma, cosechadora 3']],
      ['Puntón doble para plataforma', 'unidad', 40, 20, [30, -8, 'Plataforma, cosechadora 1'], [10, -14, 'Golpe con piedra, cosechadora 3']],
      ['Dedo retráctil de sinfín', 'unidad', 30, 12, [30, -6, 'Cosechadora 1']],
      ['Cuchilla del picador de paja', 'unidad', 48, 24, [16, -12, 'Cosechadora 2']],
      ['Bulón fusible con tuerca', 'unidad', 100, 40, [21, -15, 'Cajas de herramientas de cosechadoras']],
    ],
  },
  {
    type: 'part', category: 'Picos y boquillas', location: 'Depósito central',
    items: [
      ['Pico abanico plano 110-015', 'unidad', 80, 40, [23, -30, 'Barral, pulverizadora 1']],
      ['Pico abanico plano 110-02', 'unidad', 80, 40, [14, -48, 'Barral completo, pulverizadora 3']],
      ['Pico antideriva con inducción de aire 110-02', 'unidad', 60, 30],
      ['Portapico con antigoteo', 'unidad', 30, 12, [14, -7, 'Pulverizadora 3']],
      ['Membrana antigoteo', 'unidad', 100, 50, [23, -20, 'Pulverizadora 1']],
      ['Kit de reparación de bomba de pulverización', 'juego', 2, 1, [17, -1, 'Pulverizadora 2']],
    ],
  },
  {
    type: 'part', category: 'Eléctrico', location: 'Taller',
    items: [
      ['Batería 12 V 180 Ah', 'unidad', 4, 2, [18, -2, 'Cosechadora 3']],
      ['Batería 12 V 100 Ah', 'unidad', 2, 1],
      ['Faro de trabajo LED', 'unidad', 10, 4, [27, -4, 'Cosecha nocturna, cosechadora 2']],
      ['Lámpara H4 12 V', 'unidad', 15, 6, [12, -2, 'Tractor 1']],
      ['Surtido de fusibles de cuchilla', 'caja', 4, 2, [20, -1, 'Camión de servicio']],
      ['Relé 12 V 40 A', 'unidad', 12, 5, [20, -2, 'Pulverizadora 2']],
    ],
  },
  {
    type: 'part', category: 'Neumáticos', location: 'Depósito central',
    items: [
      ['Cubierta 11L-15 para acoplado', 'unidad', 4, 2, [34, -1, 'Tolva autodescargable']],
      ['Cámara 11L-15', 'unidad', 5, 2, [34, -1, 'Tolva autodescargable']],
      ['Kit de reparación de pinchaduras', 'juego', 3, 1, [15, -1, 'Camión de servicio']],
    ],
  },
  {
    type: 'supply', category: 'Lubricantes', location: 'Depósito central',
    items: [
      ['Aceite de motor 15W-40', 'litro', 820, 400, [41, -76, 'Service de 250 h, cosechadora 1'], [35, -57, 'Service de tractores de siembra'], [12, -76, 'Service de 250 h, cosechadora 2']],
      ['Aceite hidráulico ISO 68', 'litro', 600, 300, [29, -45, 'Reposición por rotura de manguera, cosechadora 2'], [26, -160, 'Service de 500 h, cosechadora 2'], [7, -120, 'Pulverizadora 1']],
      ['Aceite hidráulico ISO 46', 'litro', 400, 200, [15, -60, 'Service, pulverizadoras 1 y 2']],
      ['Aceite UTTO para transmisión e hidráulico', 'litro', 410, 200, [31, -85, 'Service, tractor 1']],
      ['Aceite para engranajes 80W-90', 'litro', 205, 80, [30, -18, 'Mandos finales, cosechadora 1'], [11, -12.5, 'Mando final, cosechadora 3']],
      ['Grasa de litio multipropósito EP2', 'kg', 90, 40, [39, -18, 'Engrase de cosechadoras'], [13, -16, 'Engrase de cosechadoras']],
      ['Grasa para alta temperatura', 'kg', 20, 8, [19, -3.5, 'Mazas y rodamientos']],
    ],
  },
  {
    type: 'supply', category: 'Fluidos y aditivos', location: 'Depósito central',
    items: [
      ['Refrigerante orgánico listo para usar', 'litro', 120, 60, [33, -38, 'Reparación de motor, tractor 3'], [8, -30, 'Reposición, cosechadoras']],
      ['Urea automotriz (DEF / AdBlue)', 'litro', 1000, 400, [32, -260, 'Cosechadoras'], [15, -240, 'Tractores y cosechadoras']],
      ['Líquido de frenos DOT 4', 'litro', 8, 4, [20, -1, 'Camión de servicio']],
      ['Limpiador de contactos en aerosol', 'unidad', 9, 4, [27, -2, 'Taller']],
      ['Lubricante penetrante en aerosol', 'unidad', 15, 6, [22, -4, 'Taller y camión de servicio']],
    ],
  },
  {
    type: 'supply', category: 'Combustibles', location: 'Tanque principal',
    items: [
      ['Gasoil grado 3', 'litro', 9000, 4000, [37, -5200, 'Carga del carro tanque, cosecha'], [30, 10_000, 'Compra a granel'], [18, -5800, 'Carga del carro tanque, cosecha'], [4, -4600, 'Carga del carro tanque, pulverización']],
      ['Nafta súper', 'litro', 200, 80, [25, -45, 'Camioneta y motobombas']],
    ],
  },
  {
    type: 'supply', category: 'Taller y seguridad', location: 'Taller',
    items: [
      ['Estopa y trapos de limpieza', 'kg', 25, 10, [28, -6, 'Consumo del taller']],
      ['Electrodo 6013 de 2,5 mm', 'kg', 12, 5, [24, -3.5, 'Reparación de chasis, sembradora 1']],
      ['Disco de corte para amoladora 115 mm', 'unidad', 40, 15, [24, -8, 'Consumo del taller']],
      ['Precinto plástico 300 mm', 'bolsa', 6, 2, [20, -1, 'Camión de servicio']],
      ['Sellador de roscas', 'unidad', 5, 2],
      ['Guantes de nitrilo', 'caja', 12, 6, [23, -4, 'Carga de pulverizadoras'], [6, -4, 'Carga de pulverizadoras']],
      ['Filtro para máscara de vapores orgánicos', 'juego', 8, 4, [23, -3, 'Operarios de pulverización']],
      ['Mameluco descartable para aplicación', 'unidad', 30, 15, [23, -8, 'Operarios de pulverización']],
    ],
  },
];

/** Carga el ejemplo si no hay ningún ítem. Devuelve cuántos creó. */
export async function seedInventoryIfEmpty(username: string, userId: string | null = null, now = Date.now()): Promise<number> {
  // Los eliminados cuentan: vaciar el inventario a propósito no debe traer de vuelta el ejemplo.
  if (await InventoryItem.count({ paranoid: false })) return 0;
  const daysAgo = (days: number) => new Date(now - days * 86_400_000);
  let created = 0;

  await sequelize.transaction(async (transaction) => {
    for (const { type, category, location, items } of DEMO_INVENTORY) {
      for (const [name, unit, initial, minStock, ...moves] of items) {
        let stock = 0;
        const history = ([[INITIAL_DAYS_AGO, initial, 'Stock inicial'], ...moves] as SeedMove[]).map(([days, change, note]) => {
          stock = Math.round((stock + change) * 1000) / 1000;
          return { type: change > 0 ? 'in' : 'out', quantity: Math.abs(change), stockAfter: stock, note, username, userId, createdAt: daysAgo(days) };
        });
        const item = await InventoryItem.create({ name, type, category, unit, location, minStock, stock }, { transaction });
        await InventoryMovement.bulkCreate(history.map((movement) => ({ ...movement, itemId: item.id })), { transaction });
        created += 1;
      }
    }
  });
  return created;
}

/** Movimientos de cada operador de ejemplo: ítem del inventario de ejemplo, cambio y detalle. */
const OPERATOR_MOVES: Record<string, [string, number, string][]> = {
  red: [['Aceite de motor 15W-40', -38, 'Service de 250 h, cosechadora 3'], ['Filtro de aceite de motor - cosechadora', -1, 'Service de 250 h, cosechadora 3']],
  green: [['Gasoil grado 3', 6000, 'Compra a granel'], ['Guantes de nitrilo', 10, 'Compra']],
  blue: [['Disco de corte para amoladora 115 mm', -4, 'Consumo del taller'], ['Correa del alternador', -1, 'Tractor 4']],
};

/** Ajusta el stock igual que la web. Omite los ítems que no estén o no alcancen. Devuelve cuántos registró. */
export async function seedOperatorMovements(operators: User[]): Promise<number> {
  let created = 0;
  for (const user of operators) {
    for (const [name, change, note] of OPERATOR_MOVES[user.username] ?? []) {
      const item = await InventoryItem.findOne({ where: { name } });
      if (!item || Number(item.stock) + change < 0) continue;
      await registerMovement(item.id, { type: change > 0 ? 'in' : 'out', quantity: Math.abs(change), note }, user);
      created += 1;
    }
  }
  return created;
}
