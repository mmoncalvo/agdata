// Los tests no inician sesión de verdad en SmartWay: el token falso lo entrega este mock.
import { vi } from 'vitest';

vi.mock('../server/services/smartwayLogin.js', () => ({
  getSmartwayToken: async () => 'test-token',
  clearSmartwayToken: () => {},
}));
