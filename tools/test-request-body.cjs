const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { readBody } = require('../server/server.cjs');

(async () => {
  const cancelled = new EventEmitter();
  const pending = readBody(cancelled);
  cancelled.emit('data', Buffer.from('{"method":'));
  cancelled.emit('close');
  await assert.rejects(pending, /Przerwano/);

  const complete = new EventEmitter();
  const result = readBody(complete);
  complete.emit('data', Buffer.from('{"method":"test"}'));
  complete.emit('end');
  complete.emit('close');
  assert.deepEqual(await result, { method: 'test' });
  console.log('PASS: client disconnect settles body read, completed body survives socket close.');
})().catch((error) => { console.error(error); process.exitCode = 1; });
