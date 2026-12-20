// Safe first test of your Adaption setup.
//   npm run check            lists models (no text generation) and checks your model is available.
//   npm run check -- --chat  also sends ONE tiny message (a few dozen tokens; a tiny credit cost).
//   npm run check -- --vision  sends ONE tiny generated picture (red left, blue right) and asks for its colours.
import 'dotenv/config';
import zlib from 'node:zlib';
import { chatCompletion, listModels } from '../src/adaption.js';
import { aiConfigured, getConfig } from '../src/config.js';

if (!aiConfigured()) {
  console.log('Missing settings. Fill in ADAPTION_API_KEY, ADAPTION_API_BASE_URL and ADAPTION_MODEL in server/.env.');
  process.exit(1);
}
const { model, baseUrl } = getConfig();
/** A 64x64 PNG made here, so the test needs no files: left half red, right half blue. */
function tinyPng() {
  const W = 64, H = 64;
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = y * (W * 3 + 1) + 1 + x * 3;
    raw[o] = x < W / 2 ? 255 : 0;
    raw[o + 2] = x < W / 2 ? 0 : 255;
  }
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

console.log(`Host: ${baseUrl}\nModel: ${model}\n`);

try {
  const models = await listModels();
  console.log(`Models available to this key (${models.length}):`);
  models.forEach((m) => console.log(`  ${m === model ? '*' : ' '} ${m}`));
  console.log(models.includes(model) ? `\nOK: "${model}" is available.` : `\nWARNING: "${model}" is not in the list. Pick one from above for ADAPTION_MODEL.`);

  if (process.argv.includes('--chat')) {
    console.log('\nSending one tiny test message...');
    const out = await chatCompletion({ messages: [{ role: 'user', content: 'Reply with the single word OK.' }], maxTokens: 30, temperature: 0 });
    console.log(`Reply: ${out.text.trim()}`);
    console.log('Token usage:', out.usage);
  } else if (!process.argv.includes('--vision')) {
    console.log('\nSkipped the chat test. Add --chat to send one tiny message.');
  }

  if (process.argv.includes('--vision')) {
    console.log('\nSending one tiny test picture...');
    const url = `data:image/png;base64,${tinyPng().toString('base64')}`;
    const out = await chatCompletion({
      messages: [{ role: 'user', content: [{ type: 'text', text: 'Which two colours are in this picture, and which is on the left? Answer in one short sentence.' }, { type: 'image_url', image_url: { url } }] }],
      maxTokens: 120,
      temperature: 0,
    });
    console.log(`Reply: ${out.text.trim()}`);
    console.log('Token usage:', out.usage);
    console.log(/red/i.test(out.text) && /blue/i.test(out.text) ? '\nOK: the model read the picture (red and blue mentioned).' : '\nCHECK: the reply does not mention red and blue. The model may not accept images.');
  }
} catch (e) {
  console.log(`\nFAILED: ${e.message}`);
  process.exit(1);
}
