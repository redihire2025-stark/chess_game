import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { handle } from '../netlify/lib/rooms.mjs';

const db = new PGlite();
const q = async (t, p) => (await db.query(t, p)).rows;
const code = 'ABC234', ids = { a: 'aaaaaaaaaaaa', b: 'bbbbbbbbbbbb', c: 'cccccccccccc' };
const send = (op, who, patch) => handle(q, { op, code, id: ids[who], patch });

test('two players, turn order, rematch', async () => {
  const made = await send('create', 'a');
  assert.equal(made.status, 200);
  assert.equal((await send('create', 'b')).status, 409);
  const joined = await send('join', 'b');
  assert.equal(joined.body.data.guest, ids.b);
  assert.equal(joined.body.data.host, 'other'); // secret stays secret
  assert.equal((await send('join', 'c')).body.data.guest, 'other');
  assert.equal((await send('update', 'c', { offer: null })).status, 403);
  const [w, b] = made.body.data.hostColor === 'w' ? ['a', 'b'] : ['b', 'a'];
  assert.equal((await send('update', b, { moves: ['e2e4'] })).status, 409);
  assert.equal((await send('update', w, { moves: ['e2e4'] })).status, 200);
  assert.equal((await send('update', w, { moves: ['e2e4', 'd2d4'] })).status, 409);
  assert.equal((await send('update', b, { moves: [] })).status, 409);
  await send('update', w, { offer: { type: 'draw' } });
  assert.equal((await send('update', w, { result: { type: 'agreed' } })).status, 409);
  assert.equal((await send('update', b, { result: { type: 'agreed' } })).status, 200);
  await send('update', w, { offer: { type: 'rematch' } });
  const again = await send('update', b, { moves: [] });
  assert.equal(again.body.data.gen, 2);
  assert.deepEqual(again.body.data.moves, []);
});
