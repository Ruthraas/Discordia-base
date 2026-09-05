const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { RecordingFiles } = require('../electron/recordings');

test('grava blocos concorrentes em ordem e fecha arquivos ao encerrar', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'discordia-recording-'));
  const recordings = new RecordingFiles();
  t.after(async () => { await recordings.finishAll(); await fs.rm(directory, { recursive: true, force: true }); });
  const output = path.join(directory, 'video.webm');
  const id = await recordings.open(output);
  await Promise.all([recordings.append(id, [1, 2]), recordings.append(id, [3, 4]), recordings.append(id, [5])]);
  await recordings.finishAll();
  assert.deepEqual([...await fs.readFile(output)], [1, 2, 3, 4, 5]);
  assert.equal(recordings.files.size, 0);
  await assert.rejects(recordings.append(id, [6]), /encerrada/);
});
