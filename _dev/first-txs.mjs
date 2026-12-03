// Makes two fresh wallets on a QPC node, claims the faucet, sends signed transfers and swaps.   node _dev/first-txs.mjs [base url]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), { ml_dsa44 } = require('../../kyber/node_modules/@noble/post-quantum/ml-dsa.js'), { sha3_256 } = require('../../kyber/node_modules/@noble/hashes/sha3.js');
const BASE = process.argv[2] || 'https://quantumproofchain.xyz', CHAIN = 'qpc-l3-1', FEE = 0.001;
const hex = (u) => Buffer.from(u).toString('hex'), canon = (o) => JSON.stringify(o, Object.keys(o).sort()), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wallet = () => { const k = ml_dsa44.keygen(crypto.getRandomValues(new Uint8Array(32))), pub = hex(k.publicKey); return { pub, address: 'qpc1' + hex(sha3_256(k.publicKey)).slice(0, 40), sign: (m) => hex(ml_dsa44.sign(k.secretKey, new TextEncoder().encode(m))) }; };
let id = 0; const rpc = async (method, ...params) => { const r = await (await fetch(BASE + '/rpc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) })).json(); if (r.error) throw new Error(method + ': ' + r.error.message); return r.result; };
const send = async (w, to, amount) => { const { nonce } = await rpc('qpc_getAccount', w.address), t = { from: w.address, to, amount, nonce, fee: FEE, pub: w.pub }; t.sig = w.sign(canon({ amount, chain: CHAIN, fee: FEE, from: t.from, nonce, to })); const r = await rpc('qpc_sendTransaction', t);
  for (let i = 0; i < 40; i++) { if (await rpc('qpc_getTransaction', r.hash)) return r.hash; await sleep(1500); } throw new Error('transfer not finalized: ' + r.hash); };
const swap = async (w, side, amount) => { const ac = await (await fetch(BASE + '/api/dex/account/' + w.address)).json(), o = { kind: 'swap', side, amount, minOut: 0, dnonce: ac.dnonce, from: w.address, pub: w.pub }; o.sig = w.sign(canon({ amount, chain: CHAIN, dnonce: o.dnonce, fee: FEE, from: o.from, kind: o.kind, minOut: 0, side }));
  const r = await fetch(BASE + '/api/dex', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) }), j = await r.json(); if (!r.ok) throw new Error('swap: ' + j.error); return j; };
const stats = async () => { const s = await (await fetch(BASE + '/api/stats')).json(); return `height ${s.height} · totalTx ${s.totalTx} · accounts ${s.accounts} · sigsVerified ${s.sigsVerified}`; };
console.log('before  ', await stats());
const a = wallet(), b = wallet(); await rpc('qpc_requestFaucet', a.address); await rpc('qpc_requestFaucet', b.address); console.log('wallets ', a.address, b.address);
console.log('transfer', await send(a, b.address, 25)); console.log('transfer', await send(b, a.address, 10)); console.log('transfer', await send(a, b.address, 5));
console.log('swap    ', JSON.stringify(await swap(a, 'sell', 100)).slice(0, 140)); console.log('swap    ', JSON.stringify(await swap(b, 'buy', 20)).slice(0, 140));
await sleep(6000); console.log('after   ', await stats());
