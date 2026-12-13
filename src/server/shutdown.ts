interface Closable {
  close(): Promise<unknown>;
  log: { info(obj: unknown, msg?: string): void; error(obj: unknown, msg?: string): void };
}

interface ProcessLike {
  on(event: 'SIGINT' | 'SIGTERM', listener: () => void): unknown;
  exit(code: number): void;
}

/**
 * Graceful shutdown on Ctrl+C (SIGINT) and `podman stop` (SIGTERM).
 * Needed because in a container Node runs as PID 1, which gets no default
 * signal handling: without this the process ignores both signals.
 * A second signal, or a close that hangs past `timeoutMs`, exits immediately.
 */
export function installShutdownHandlers(app: Closable, proc: ProcessLike = process, timeoutMs = 5000): void {
  let stopping = false;
  const onSignal = (signal: string) => {
    if (stopping) {
      proc.exit(1);

      return;
    }

    stopping = true;
    app.log.info({ signal }, 'Sulgen serveri');
    const force = setTimeout(() => {
      app.log.error({ timeoutMs }, 'Server ei sulgunud õigel ajal, väljun jõuga');
      proc.exit(1);
    }, timeoutMs);

    force.unref?.();
    app
      .close()
      .then(() => proc.exit(0))
      .catch((err: unknown) => {
        app.log.error({ err }, 'Serveri sulgemine ebaõnnestus');
        proc.exit(1);
      })
      .finally(() => clearTimeout(force));
  };

  proc.on('SIGINT', () => onSignal('SIGINT'));
  proc.on('SIGTERM', () => onSignal('SIGTERM'));
}
