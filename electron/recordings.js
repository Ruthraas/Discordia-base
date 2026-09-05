const fs = require('node:fs/promises');
const crypto = require('node:crypto');

// Files are selected by the native dialog; renderer code receives only opaque IDs.
class RecordingFiles {
  constructor() { this.files = new Map(); }

  async open(filePath) {
    if (this.files.size >= 6) throw new Error('Limite de seis gravações simultâneas.');
    const file = await fs.open(filePath, 'w');
    const id = crypto.randomUUID();
    this.files.set(id, { file, filePath, tail: Promise.resolve(), queued: 0, error: null });
    return id;
  }

  async append(id, bytes) {
    const entry = this.files.get(id);
    if (!entry) throw new Error('Gravação encerrada.');
    const buffer = Buffer.from(bytes);
    if (buffer.length > 16 * 1024 * 1024 || entry.queued + buffer.length > 32 * 1024 * 1024) {
      throw new Error('O disco não acompanhou a gravação.');
    }
    entry.queued += buffer.length;
    entry.tail = entry.tail.then(async () => {
      if (entry.error) throw entry.error;
      let offset = 0;
      while (offset < buffer.length) {
        const { bytesWritten } = await entry.file.write(buffer, offset, buffer.length - offset);
        if (!bytesWritten) throw new Error('Falha ao gravar no disco.');
        offset += bytesWritten;
      }
    }).catch((error) => { entry.error = error; }).finally(() => { entry.queued -= buffer.length; });
    await entry.tail;
    if (entry.error) throw entry.error;
  }

  async finish(id) {
    const entry = this.files.get(id);
    if (!entry) return;
    this.files.delete(id);
    await entry.tail;
    await entry.file.close();
    if (entry.error) throw entry.error;
    return entry.filePath;
  }

  async finishAll() { await Promise.allSettled([...this.files.keys()].map((id) => this.finish(id))); }
}

module.exports = { RecordingFiles };
