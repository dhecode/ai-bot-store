import { generateBotReply } from '../lib/store.js';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    // WhatsApp Cloud API webhook verification challenge support
    const url = new URL(req.url, 'http://localhost');
    const challenge = url.searchParams.get('hub.challenge');
    if (challenge) return res.status(200).end(challenge);
    return res.status(200).json({ status: 'whatsapp-webhook-ready' });
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const from = body.from || '+91-9999999999';
    const text = body.text || body.message || '';
    const mode = body.mode || 'auto';
    const result = await generateBotReply({ botId: 'support-concierge', mode, message: text, language: body.language || 'en' });
    return res.status(200).json({
      channel: 'whatsapp',
      to: from,
      delivered: true,
      ...result,
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}
