// A fake Adaption server for testing SENSE without spending credits.
//   Terminal A:  node scripts/mock-adaption.js
//   In server/.env:  ADAPTION_API_BASE_URL=http://localhost:9999  (any key, model gemma-4-31b-it)
import express from 'express';

const app = express();
app.use(express.json({ limit: '5mb' }));

app.get('/api/v1/models', (_req, res) => res.json({ data: [{ id: 'gemma-4-31b-it' }, { id: 'gemma-4-26b-a4b-it' }] }));

app.post('/api/v1/chat/completions', (req, res) => {
  const last = req.body.messages?.at(-1)?.content ?? '';
  const isVision = Array.isArray(last) && last.some((p) => p.type === 'image_url');
  const text = Array.isArray(last) ? last.filter((p) => p.type === 'text').map((p) => p.text).join('\n') : last;
  const ask = text.includes('FROM_DOCUMENT:');
  const content = isVision
    ? text.includes('SEEN:')
      ? 'SEEN:\nA mock diagram with three boxes joined by lines.\nLABELS:\nBattery 9V\nResistor 100 ohm\nBulb\nMEANING:\nThis appears to show a mock series circuit.\nUNSURE:\nNone.'
      : 'ANSWER:\nI can see mock details in the image.\nUNSURE:\nThe mock cannot really see.'
    : ask
    ? 'FROM_DOCUMENT:\nThis is a mock answer based on the passages [1].\nADDED_EXPLANATION:\nThis is mock background knowledge.\nSOURCES:\n1'
    : 'This is a mock result for your request.';
  console.log(`mock: ${isVision ? 'vision' : ask ? 'ask' : 'transform'} request, ${text.length} chars`);
  res.json({
    id: 'mock',
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model: req.body.model,
    choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }],
    usage: { prompt_tokens: Math.ceil(text.length / 4), completion_tokens: 40, total_tokens: Math.ceil(text.length / 4) + 40 },
  });
});

app.listen(9999, () => console.log('Mock Adaption server on http://localhost:9999 (no credits used)'));
