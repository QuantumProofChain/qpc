// Local development: a local Elysium (anvil, chain 99901) + QpcSettlement + the QPC node, with small batches so settlement is visible quickly.
//   npm run dev        then open http://localhost:8368
import path from 'node:path'; import os from 'node:os';
import { startElysium, startNode, SEQ } from './local.mjs';
const el = await startElysium(8568); console.log('local Elysium on', el.url, '· QpcSettlement at', el.contract);
const node = startNode({ port: process.env.PORT || 8368, dataPath: process.env.DATA_PATH || path.join(os.tmpdir(), 'qpc-dev-' + Date.now() + '.json'),
  env: { ELYSIUM_RPC: el.url, SETTLEMENT_ADDR: el.contract, SETTLE_KEY: SEQ.key, BATCH_BLOCKS: process.env.BATCH_BLOCKS || '5', ELYSIUM_EXPLORER: '' } });
node.child.stdout.pipe(process.stdout); node.child.stderr.pipe(process.stderr);
const stop = () => { node.child.kill(); el.stop(); process.exit(0); }; process.on('SIGINT', stop); process.on('SIGTERM', stop); node.child.on('exit', stop);
