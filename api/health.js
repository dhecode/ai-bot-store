export default function handler(req, res) {
  res.status(200).json({
    status: 'ok',
    service: 'botforge-api',
    engine: process.env.OPENAI_API_KEY ? 'openai-gpt-4o-mini' : 'botforge-sandbox-engine',
  });
}
