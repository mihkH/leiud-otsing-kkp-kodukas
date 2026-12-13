import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { installShutdownHandlers } from '../../src/server/shutdown.js';

function fakes(close: () => Promise<void> = async () => {}) {
  const proc = Object.assign(new EventEmitter(), { exit: vi.fn() });
  const app = { close: vi.fn(close), log: { info: vi.fn(), error: vi.fn() } };

  return { proc, app };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('installShutdownHandlers', () => {
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    it(`closes the server and exits 0 on ${signal}`, async () => {
      const { proc, app } = fakes();

      installShutdownHandlers(app, proc);
      proc.emit(signal);
      await tick();
      expect(app.close).toHaveBeenCalledOnce();
      expect(proc.exit).toHaveBeenCalledWith(0);
    });
  }

  it('exits 1 if closing fails', async () => {
    const { proc, app } = fakes(async () => {
      throw new Error('boom');
    });

    installShutdownHandlers(app, proc);
    proc.emit('SIGTERM');
    await tick();
    expect(proc.exit).toHaveBeenCalledWith(1);
  });

  it('forces exit 1 when closing hangs past the timeout', async () => {
    vi.useFakeTimers();
    const { proc, app } = fakes(() => new Promise<void>(() => {}));

    installShutdownHandlers(app, proc, 5000);
    proc.emit('SIGTERM');
    vi.advanceTimersByTime(5000);
    expect(proc.exit).toHaveBeenCalledWith(1);
    vi.useRealTimers();
  });

  it('a second signal exits immediately', async () => {
    const { proc, app } = fakes(() => new Promise<void>(() => {}));

    installShutdownHandlers(app, proc);
    proc.emit('SIGINT');
    proc.emit('SIGINT');
    expect(app.close).toHaveBeenCalledOnce();
    expect(proc.exit).toHaveBeenCalledWith(1);
  });
});
