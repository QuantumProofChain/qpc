// Deploys QpcSettlement on Elysium. Dry run unless --yes.   node _dev/deploy-settlement.mjs [--yes]
// Keys are read from a local file outside the repo (QPC_KEYS, default C:/Users/efrai/qpc-keys.txt) and never printed.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), { ethers } = require('../../kore/node_modules/ethers');
const KEYS = Object.fromEntries(readFileSync(process.env.QPC_KEYS || 'C:/Users/efrai/qpc-keys.txt', 'utf8').split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const RPC = process.env.ELYSIUM_RPC || 'https://rpc.elysium.kinetiq.xyz', GENESIS = ethers.keccak256(ethers.toUtf8Bytes('qpc-l3-1')), go = process.argv.includes('--yes');
const art = JSON.parse(readFileSync(new URL('../contracts/out/QpcSettlement.sol/QpcSettlement.json', import.meta.url), 'utf8'));
const p = new ethers.JsonRpcProvider(RPC, 99901, { staticNetwork: true }), w = new ethers.Wallet(KEYS.DEPLOYER_KEY, p), seq = KEYS.SEQUENCER_ADDRESS;
if (new ethers.Wallet(KEYS.SEQUENCER_KEY).address !== seq || w.address !== KEYS.DEPLOYER_ADDRESS) throw new Error('key file addresses do not match their keys');
const f = new ethers.ContractFactory(art.abi, art.bytecode.object, w), tx = await f.getDeployTransaction(seq, GENESIS), fee = await p.getFeeData();
const [bal, sbal, nonce] = await Promise.all([p.getBalance(w.address), p.getBalance(seq), p.getTransactionCount(w.address)]);
let gas = 0n; try { gas = await p.estimateGas({ ...tx, from: w.address }); } catch (e) { gas = 1_500_000n; console.log('gas estimate failed (' + (e.shortMessage || e.message) + '), assuming 1.5M'); }
const cost = gas * (fee.maxFeePerGas || fee.gasPrice || 0n);
console.log(`chain      99901 (Elysium)\ndeployer   ${w.address}  ${ethers.formatEther(bal)} HYPE\nsequencer  ${seq}  ${ethers.formatEther(sbal)} HYPE\ngenesis    ${GENESIS}\nwill be at ${ethers.getCreateAddress({ from: w.address, nonce })}\ngas        ${gas}  about ${ethers.formatEther(cost)} HYPE`);
if (bal < cost) { console.log('\nDeployer needs more HYPE. Nothing was sent.'); process.exit(go ? 1 : 0); }
if (!go) { console.log('\nDry run. Nothing was sent. Re-run with --yes to deploy.'); process.exit(0); }
const c = await f.deploy(seq, GENESIS); await c.waitForDeployment(); const addr = await c.getAddress();
console.log(`\nDEPLOYED   ${addr}\ntx         ${c.deploymentTransaction().hash}`);
