// Online room rules. `q(text, params)` runs SQL and resolves to an array of rows.
const CODE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const PLAYER = /^[a-z0-9]{8,40}$/;
const MOVE = /^[a-h][1-8][a-h][1-8][nbrq]?$/;
const opp = c => (c === 'w' ? 'b' : 'w');

let ready;
export function setup(q) {
  return (ready ||= q(`CREATE TABLE IF NOT EXISTS rooms (
    code text PRIMARY KEY, host text NOT NULL, guest text,
    state jsonb NOT NULL, version integer NOT NULL DEFAULT 1,
    updated_at timestamptz NOT NULL DEFAULT now())`, []).catch(e => { ready = null; throw e; }));
}

// The other player's secret id is never sent to the client.
function view(row, id) {
  const mask = v => (v === null ? null : v === id ? id : 'other');
  return { exists: true, version: row.version, data: { ...row.state, host: mask(row.host), guest: mask(row.guest) } };
}
const fail = (status, code) => ({ status, body: { code } });
const ok = body => ({ status: 200, body });

function nextState(state, color, patch) {
  const o = state.offer;
  if (Array.isArray(patch.moves)) {
    const m = patch.moves;
    if (m.length === 0) { // rematch accepted
      if (o?.type !== 'rematch' || o.by === color) return null;
      return { moves: [], result: null, offer: null, hostColor: opp(state.hostColor), gen: state.gen + 1 };
    }
    const turn = state.moves.length % 2 ? 'b' : 'w';
    const extends_ = m.length === state.moves.length + 1 && state.moves.every((x, i) => x === m[i]);
    if (state.result || turn !== color || m.length > 1200 || !extends_ || !MOVE.test(m.at(-1))) return null;
    return { ...state, moves: m, offer: null };
  }
  if (patch.result) {
    if (state.result) return null;
    if (patch.result.type === 'resign') return { ...state, result: { type: 'resign', winner: opp(color) }, offer: null };
    if (patch.result.type === 'agreed' && o?.type === 'draw' && o.by !== color)
      return { ...state, result: { type: 'agreed', winner: null }, offer: null };
    return null;
  }
  if (patch.offer === null) return { ...state, offer: null };
  if (patch.offer && ['draw', 'rematch'].includes(patch.offer.type))
    return { ...state, offer: { type: patch.offer.type, by: color } };
  return null;
}

export async function handle(q, msg) {
  const { op, code, id } = msg || {};
  if (!CODE.test(code || '') || !PLAYER.test(id || '')) return fail(400, 'invalid_request');
  await setup(q);
  const load = async () => (await q('SELECT * FROM rooms WHERE code = $1', [code]))[0];

  if (op === 'create') {
    await q(`DELETE FROM rooms WHERE updated_at < now() - interval '7 days'`, []);
    const state = { moves: [], result: null, offer: null, gen: 1, hostColor: Math.random() < 0.5 ? 'w' : 'b' };
    const rows = await q('INSERT INTO rooms (code, host, state) VALUES ($1, $2, $3::jsonb) ON CONFLICT (code) DO NOTHING RETURNING *',
      [code, id, JSON.stringify(state)]);
    return rows[0] ? ok(view(rows[0], id)) : fail(409, 'code_taken');
  }
  if (op === 'join') { // one statement, so only one person can take the second seat
    await q(`UPDATE rooms SET guest = $2, version = version + 1, updated_at = now()
             WHERE code = $1 AND guest IS NULL AND host <> $2`, [code, id]);
  }
  const row = await load();
  if (!row) return ok({ exists: false });
  if (op === 'get' || op === 'join') return ok(view(row, id));
  if (op !== 'update') return fail(400, 'invalid_request');
  if (id !== row.host && id !== row.guest) return fail(403, 'not_a_player');

  const color = id === row.host ? row.state.hostColor : opp(row.state.hostColor);
  const state = nextState(row.state, color, msg.patch || {});
  if (!state) return fail(409, 'rejected');
  const rows = await q(`UPDATE rooms SET state = $2::jsonb, version = version + 1, updated_at = now()
                        WHERE code = $1 AND version = $3 RETURNING *`, [code, JSON.stringify(state), row.version]);
  return rows[0] ? ok(view(rows[0], id)) : fail(409, 'rejected');
}
