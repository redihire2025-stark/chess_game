import { neon } from '@neondatabase/serverless';
import { handle } from '../lib/rooms.mjs';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
};
const reply = (status, body) => Response.json(body, { status, headers });
let sql;

export default async req => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return reply(405, { code: 'invalid_request' });
  try {
    // DATABASE_URL is set in the Netlify dashboard. Never commit it.
    sql ||= neon(process.env.DATABASE_URL);
    const text = await req.text();
    if (text.length > 20000) return reply(413, { code: 'invalid_request' });
    const r = await handle((t, p) => sql.query(t, p), JSON.parse(text));
    return reply(r.status, r.body);
  } catch (e) {
    console.error(e.message);
    return reply(500, { code: 'server_error' });
  }
};

export const config = { path: '/api/rooms' };
