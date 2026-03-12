#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  generateSecretKey,
  getPublicKey,
  finalizeEvent,
  nip17,
  nip59,
  nip19,
  nip42,
} from 'nostr-tools';

const RELAY = process.env.NIP17_RELAY || 'wss://nip17.tomdwyer.uk';
const OWNER_PUB = process.env.OWNER_PUBKEY || '2f5759825226f1d57ef1652ba66114b2f938f7f5c50dc505708e5d8b31e4f3c9';
const STATE_PATH = process.env.AGENT_STATE || path.resolve('.agent-nip17-state.json');
const gift = nip17 || nip59;

if (!gift?.wrapEvent || !gift?.unwrapEvent) {
  throw new Error('nostr-tools gift-wrap unavailable');
}

const state = fs.existsSync(STATE_PATH)
  ? JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'))
  : (() => {
      const sk = generateSecretKey();
      const skHex = Buffer.from(sk).toString('hex');
      const pub = getPublicKey(sk);
      const npub = nip19.npubEncode(pub);
      const s = { skHex, pub, npub, createdAt: Math.floor(Date.now() / 1000) };
      fs.writeFileSync(STATE_PATH, JSON.stringify(s, null, 2));
      return s;
    })();

const sk = new Uint8Array(Buffer.from(state.skHex, 'hex'));
const pub = state.pub;

function now() { return Math.floor(Date.now() / 1000); }

function wrapToOwner(obj) {
  const content = JSON.stringify(obj);
  try {
    return gift.wrapEvent(sk, { publicKey: OWNER_PUB, relays: [RELAY] }, content);
  } catch {
    const rumor = finalizeEvent({ kind: 14, created_at: now(), tags: [], content, pubkey: pub }, sk);
    return gift.wrapEvent(rumor, sk, OWNER_PUB);
  }
}

async function publish(ws, event) {
  ws.send(JSON.stringify(['EVENT', event]));
}

function connect() {
  const ws = new WebSocket(RELAY);
  let subId = `agent-${Date.now()}`;
  let authed = false;
  const sendReq = () => ws.send(JSON.stringify(['REQ', subId, { kinds: [1059], '#p': [pub], since: now() - 86400, limit: 200 }]));

  ws.onopen = async () => {
    const hello = wrapToOwner({
      type: 'agent_online',
      agent: 'blossom-merkle-audit',
      npub: state.npub,
      ts: now(),
      note: 'Persistent project agent online',
    });
    await publish(ws, hello);
    sendReq();
  };

  ws.onmessage = async (m) => {
    let msg;
    try { msg = JSON.parse(m.data); } catch { return; }

    if (msg[0] === 'AUTH') {
      const unsigned = { ...nip42.makeAuthEvent(RELAY, msg[1]), pubkey: pub };
      const auth = finalizeEvent(unsigned, sk);
      ws.send(JSON.stringify(['AUTH', auth]));
      authed = true;
      subId = `agent-${Date.now()}-a`;
      setTimeout(() => { try { sendReq(); } catch {} }, 80);
      return;
    }

    if (msg[0] === 'CLOSED' && authed) {
      subId = `agent-${Date.now()}-r`;
      setTimeout(() => { try { sendReq(); } catch {} }, 80);
      return;
    }

    if (msg[0] !== 'EVENT') return;
    const ev = msg[2];
    try {
      const inner = gift.unwrapEvent(ev, sk);
      const senderPub = inner.pubkey;
      let payload = null;
      try { payload = JSON.parse(inner.content || '{}'); } catch {}
      const text = payload?.text || payload?.msg || payload?.command || payload?.content || inner.content || '';
      const content = `blossom-merkle-audit: ${text ? `Ack: ${text}` : 'Ack: message received'}`;
      let reply;
      try {
        reply = gift.wrapEvent(sk, { publicKey: senderPub, relays: [RELAY] }, content);
      } catch {
        const rumor = finalizeEvent({ kind: 14, created_at: now(), tags: [], content, pubkey: pub }, sk);
        reply = gift.wrapEvent(rumor, sk, senderPub);
      }
      await publish(ws, reply);
      console.log('replied to', senderPub.slice(0, 12));
    } catch (e) { console.error('unwrap/reply error', e?.message || e); }
  };

  ws.onclose = () => setTimeout(connect, 2000);
  ws.onerror = () => {
    try { ws.close(); } catch {}
  };
}

console.log('project agent starting', { relay: RELAY, npub: state.npub, state: STATE_PATH });
connect();
