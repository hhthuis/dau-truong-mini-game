import { spawn } from 'node:child_process';

export function startNode(args, options = {}) {
  const stdio = options.stdio === 'inherit' ? ['inherit', 'inherit', 'inherit', 'ipc']
    : [...(options.stdio || ['pipe', 'pipe', 'pipe']), 'ipc'];
  return spawn(process.execPath, args, { windowsHide: true, ...options, stdio });
}

export async function stopProcess(child) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise(resolve => child.once('exit', resolve));
  if (child.connected) child.send({ type: 'game.shutdown' }, () => {});
  if (process.platform !== 'win32') child.kill('SIGTERM');
  const timeout = setTimeout(() => {
    if (process.platform === 'win32') {
      // Kill only the child we started, including watch-mode descendants.
      spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    } else child.kill('SIGKILL');
  }, 5000);
  timeout.unref();
  try { await exited; }
  finally { clearTimeout(timeout); }
}
