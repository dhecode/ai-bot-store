import { BOT_CATALOG } from '../lib/store.js';

export default function handler(req, res) {
  res.status(200).json({ bots: BOT_CATALOG });
}
