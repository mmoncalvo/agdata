import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getSmartwayFaults, getSmartwayVehicles } from '../server/services/smartway.js';
import { POLL_MS, refreshSmartway, startSmartwayPolling, stopSmartwayPolling } from '../server/services/smartwayLive.js';

vi.mock('../server/services/smartway.js', () => ({ getSmartwayVehicles: vi.fn(), getSmartwayFaults: vi.fn() }));

const data = { vehicles: [], fetchedAt: '2026-12-23T00:00:00.000Z', stale: false };
const faults = { faults: [], fetchedAt: '2026-12-23T00:00:00.000Z', stale: false };

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(getSmartwayVehicles).mockReset().mockResolvedValue(data);
  vi.mocked(getSmartwayFaults).mockReset().mockResolvedValue(faults);
});
afterEach(() => {
  stopSmartwayPolling();
  vi.useRealTimers();
});

it('queries once per interval, counting from a manual refresh', async () => {
  startSmartwayPolling();
  await vi.advanceTimersByTimeAsync(0);
  expect(getSmartwayVehicles).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(POLL_MS);
  expect(getSmartwayVehicles).toHaveBeenCalledTimes(2);

  await vi.advanceTimersByTimeAsync(POLL_MS / 2);
  await refreshSmartway();
  expect(getSmartwayVehicles).toHaveBeenCalledTimes(3);
  await vi.advanceTimersByTimeAsync(POLL_MS - 1);
  expect(getSmartwayVehicles).toHaveBeenCalledTimes(3);
  await vi.advanceTimersByTimeAsync(1);
  expect(getSmartwayVehicles).toHaveBeenCalledTimes(4);
  expect(getSmartwayFaults).toHaveBeenCalledTimes(4);
});

it('shares one query between simultaneous refreshes', async () => {
  await Promise.all([refreshSmartway(), refreshSmartway(), refreshSmartway()]);
  expect(getSmartwayVehicles).toHaveBeenCalledTimes(1);
});

it('keeps the last data and keeps polling after an unexpected error', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  startSmartwayPolling();
  await vi.advanceTimersByTimeAsync(0);
  vi.mocked(getSmartwayVehicles).mockRejectedValueOnce(new Error('database is locked'));
  expect((await refreshSmartway()).vehicles).toEqual({ data, error: 'Error interno' });
  await vi.advanceTimersByTimeAsync(POLL_MS);
  expect((await refreshSmartway()).vehicles).toEqual({ data, error: null });
  vi.mocked(console.error).mockRestore();
});
