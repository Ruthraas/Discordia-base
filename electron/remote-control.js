const { spawn } = require('node:child_process');

const POWERSHELL_INPUT_BRIDGE = String.raw`
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class DiscordiaInput {
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr context);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint data, UIntPtr extraInfo);
  [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extraInfo);
}
'@
[DiscordiaInput]::SetProcessDpiAwarenessContext([IntPtr](-4)) | Out-Null
while (($line = [Console]::In.ReadLine()) -ne $null) {
  try {
    $inputEvent = $line | ConvertFrom-Json
    if ($inputEvent.type -eq 'move') {
      [DiscordiaInput]::SetCursorPos([int]$inputEvent.x, [int]$inputEvent.y) | Out-Null
    } elseif ($inputEvent.type -eq 'mouse') {
      $flag = if ($inputEvent.button -eq 'right') {
        if ($inputEvent.down) { 0x0008 } else { 0x0010 }
      } else {
        if ($inputEvent.down) { 0x0002 } else { 0x0004 }
      }
      [DiscordiaInput]::mouse_event($flag, 0, 0, 0, [UIntPtr]::Zero)
    } elseif ($inputEvent.type -eq 'key') {
      $flag = if ($inputEvent.down) { 0 } else { 2 }
      [DiscordiaInput]::keybd_event([byte]$inputEvent.keyCode, 0, $flag, [UIntPtr]::Zero)
    }
  } catch {}
}
`;

class RemoteInputController {
  constructor() {
    this.process = null;
    this.pressedKeys = new Set();
    this.pressedButtons = new Set();
  }

  send(input, bounds) {
    if (process.platform !== 'win32' || !input || !bounds) return false;
    const safe = normalizeInput(input, bounds);
    if (!safe) return false;
    const bridge = this.ensureBridge();
    if (!bridge?.stdin?.writable) return false;
    if (safe.type === 'key') safe.down ? this.pressedKeys.add(safe.keyCode) : this.pressedKeys.delete(safe.keyCode);
    if (safe.type === 'mouse') safe.down ? this.pressedButtons.add(safe.button) : this.pressedButtons.delete(safe.button);
    bridge.stdin.write(`${JSON.stringify(safe)}\n`);
    return true;
  }

  ensureBridge() {
    if (this.process && !this.process.killed) return this.process;
    const command = Buffer.from(POWERSHELL_INPUT_BRIDGE, 'utf16le').toString('base64');
    this.process = spawn('powershell.exe', [
      '-NoLogo', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', command
    ], { windowsHide: true, stdio: ['pipe', 'ignore', 'ignore'] });
    const child = this.process;
    child.stdin.on('error', () => { if (this.process === child) this.stop(); });
    child.once('exit', () => { if (this.process === child) this.process = null; });
    child.once('error', () => { if (this.process === child) this.process = null; });
    return this.process;
  }

  stop() {
    if (!this.process) return;
    for (const keyCode of this.pressedKeys) this.process.stdin?.write(`${JSON.stringify({ type: 'key', keyCode, down: false })}\n`);
    for (const button of this.pressedButtons) this.process.stdin?.write(`${JSON.stringify({ type: 'mouse', button, down: false })}\n`);
    this.pressedKeys.clear();
    this.pressedButtons.clear();
    const child = this.process;
    child.stdin?.end();
    const shutdown = setTimeout(() => child.kill(), 5_000);
    shutdown.unref();
    child.once('exit', () => clearTimeout(shutdown));
    this.process = null;
  }
}

function normalizeInput(input, bounds) {
  if (input.type === 'move') {
    if (!Number.isFinite(Number(input.x)) || !Number.isFinite(Number(input.y))) return null;
    const x = clamp(Number(input.x), 0, 1);
    const y = clamp(Number(input.y), 0, 1);
    return {
      type: 'move',
      x: Math.round(bounds.x + x * Math.max(1, bounds.width - 1)),
      y: Math.round(bounds.y + y * Math.max(1, bounds.height - 1))
    };
  }
  if (input.type === 'mouse') {
    return { type: 'mouse', button: input.button === 'right' ? 'right' : 'left', down: Boolean(input.down) };
  }
  if (input.type === 'key') {
    const keyCode = Math.round(Number(input.keyCode));
    if (!Number.isInteger(keyCode) || keyCode < 8 || keyCode > 255 || [91, 92].includes(keyCode)) return null;
    return { type: 'key', keyCode, down: Boolean(input.down) };
  }
  return null;
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, Number.isFinite(value) ? value : minimum));
}

module.exports = { RemoteInputController, normalizeInput };
