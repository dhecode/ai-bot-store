import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const BOT_CATALOG = [
  {
    id: 'support-concierge',
    name: '24/7 Support Concierge',
    category: 'Customer Support',
    price_inr: 14999,
    price_usd: 199,
    languages: ['en', 'hi', 'kn'],
    sla: '99.9% uptime • <1.2s response',
    capabilities: ['WhatsApp & Web Widget', 'Order Status Lookup', 'Human Handoff'],
  },
  {
    id: 'voice-receptionist',
    name: 'Multilingual Voice Receptionist',
    category: 'Voice AI',
    price_inr: 24999,
    price_usd: 349,
    languages: ['en', 'hi', 'kn'],
    sla: 'Sub-800ms voice latency',
    capabilities: ['Appointment Booking', 'EN/HI/KN Voice', 'CRM Sync'],
  },
  {
    id: 'lead-qualifier',
    name: 'Autonomous Lead Qualifier',
    category: 'Sales & Growth',
    price_inr: 19999,
    price_usd: 279,
    languages: ['en', 'hi'],
    sla: 'Instant CRM + Calendar sync',
    capabilities: ['Budget & Intent Scoring', 'Calendar Booking', 'Slack/Email Alerts'],
  },
];

const ORDERS_FILE = process.env.VERCEL
  ? path.join('/tmp', 'botforge_orders.json')
  : path.join(process.cwd(), 'data', 'orders.json');

function readLocalOrders() {
  try {
    if (!fs.existsSync(ORDERS_FILE)) return [];
    return JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function writeLocalOrders(orders) {
  const dir = path.dirname(ORDERS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2), 'utf8');
}

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key || url.includes('your-project-id')) return null;
  return { url: url.replace(/\/$/, ''), key };
}

export async function listOrders() {
  const sb = getSupabaseConfig();
  if (sb) {
    const resp = await fetch(`${sb.url}/rest/v1/bot_orders?select=*&order=created_at.desc`, {
      headers: { apikey: sb.key, Authorization: `Bearer ${sb.key}` },
    });
    if (resp.ok) return await resp.json();
  }
  return readLocalOrders();
}

export async function createOrder(input) {
  const clientName = String(input.client_name || '').trim();
  const businessName = String(input.business_name || '').trim();
  const phone = String(input.phone || '').trim();
  const packageName = String(input.package_name || '').trim();

  if (!clientName || !businessName || !phone || !packageName) {
    throw new Error('client_name, business_name, phone, and package_name are required.');
  }

  const order = {
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    client_name: clientName,
    business_name: businessName,
    phone,
    package_name: packageName,
    price: input.price ? String(input.price) : '',
    notes: input.notes ? String(input.notes) : '',
    status: 'pending',
  };

  const sb = getSupabaseConfig();
  if (sb) {
    const resp = await fetch(`${sb.url}/rest/v1/bot_orders`, {
      method: 'POST',
      headers: {
        apikey: sb.key,
        Authorization: `Bearer ${sb.key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify(order),
    });
    if (resp.ok) {
      const rows = await resp.json();
      return rows[0] || order;
    }
  }

  const orders = readLocalOrders();
  orders.unshift(order);
  writeLocalOrders(orders);
  return order;
}

export async function updateOrderStatus(id, status) {
  const allowed = new Set(['pending', 'contacted', 'completed', 'cancelled']);
  if (!allowed.has(status)) {
    throw new Error('Invalid status. Must be pending, contacted, completed, or cancelled.');
  }

  const orders = readLocalOrders();
  const idx = orders.findIndex((o) => o.id === id);
  if (idx === -1) throw new Error('Order not found.');
  orders[idx].status = status;
  writeLocalOrders(orders);
  return orders[idx];
}

export async function generateBotReply({ botId = 'support-concierge', mode = '', message = '', language = 'en' }) {
  const bot = BOT_CATALOG.find((b) => b.id === botId) || BOT_CATALOG[0];
  const cleanMsg = String(message).trim();
  if (!cleanMsg) throw new Error('Message is required.');

  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    try {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: `You are ${bot.name} (${mode || bot.category}) built by BotForge. Reply concisely in language code "${language}".`,
            },
            { role: 'user', content: cleanMsg },
          ],
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        return {
          bot: bot.name,
          mode: mode || bot.id,
          language,
          engine: 'openai-gpt-4o-mini',
          reply: data.choices[0].message.content,
        };
      }
    } catch {
      // Fallback to deterministic engine below
    }
  }

  const lower = cleanMsg.toLowerCase();
  let reply;
  if (language === 'hi') {
    reply = `[${bot.name}] नमस्ते! आपका संदेश "${cleanMsg}" प्राप्त हुआ। हम 48 घंटे में आपका कस्टम AI बॉट लाइव कर सकते हैं।`;
  } else if (language === 'kn') {
    reply = `[${bot.name}] ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಸಂದೇಶ "${cleanMsg}" ಸ್ವೀಕರಿಸಲಾಗಿದೆ. ನಾವು 48 ಗಂಟೆಗಳಲ್ಲಿ ನಿಮ್ಮ ಕಸ್ಟಮ್ AI ಬಾಟ್ ಅನ್ನು ಲೈವ್ ಮಾಡಬಹುದು.`;
  } else if (mode === 'auto') {
    if (lower.includes('price') || lower.includes('cost') || lower.includes('fee')) {
      reply = 'Full Ceramic Coating starts at $499 (₹18,000) and Express Interior/Exterior Detail is $129 (₹3,500). Would you like to reserve a slot?';
    } else if (lower.includes('timing') || lower.includes('hours') || lower.includes('open')) {
      reply = 'We are open Monday–Saturday, 9:00 AM to 7:00 PM. Morning and afternoon slots are available this week.';
    } else {
      reply = 'I can lock in your Apex Auto Detailing slot for tomorrow at 11:00 AM or 3:00 PM! Reply with your preferred time and car model.';
    }
  } else if (mode === 'clinic') {
    if (lower.includes('price') || lower.includes('cost') || lower.includes('fee')) {
      reply = 'Initial Dental Consultation & Digital X-Ray is $75 (₹800). Most major insurance plans are accepted.';
    } else if (lower.includes('timing') || lower.includes('hours') || lower.includes('open')) {
      reply = 'Clinic hours are 8:30 AM – 6:30 PM (Mon–Sat), with emergency slots available on Sundays.';
    } else {
      reply = 'We have an opening tomorrow at 10:30 AM with Dr. Sharma. Shall I confirm your WhatsApp appointment reminder?';
    }
  } else if (mode === 'realestate') {
    if (lower.includes('price') || lower.includes('cost') || lower.includes('fee')) {
      reply = 'Available luxury 2BHK & 3BHK units range from $420k–$890k (₹1.2Cr–₹3.5Cr) with flexible payment milestones.';
    } else if (lower.includes('timing') || lower.includes('hours') || lower.includes('where')) {
      reply = 'Private site tours run daily from 10:00 AM to 6:30 PM at Downtown Skyline & Koramangala Enclave.';
    } else {
      reply = 'Sunday at 2:00 PM is open for a private tour. Share your name and phone to receive the WhatsApp location pin!';
    }
  } else if (lower.includes('price') || lower.includes('cost')) {
    reply = `[${bot.name}] Our ${bot.name} package starts at ₹${bot.price_inr.toLocaleString('en-IN')} ($${bot.price_usd}) with ${bot.sla}.`;
  } else if (lower.includes('book') || lower.includes('demo') || lower.includes('appointment')) {
    reply = `[${bot.name}] I can book a live 15-minute setup call for you right now—just click "Deploy This Bot" or submit your phone number in the order form.`;
  } else {
    reply = `[${bot.name}] Got it! I handle ${bot.capabilities.join(', ')} with ${bot.sla}. Ask me about pricing, integrations, or booking a setup.`;
  }

  return {
    bot: bot.name,
    mode: mode || bot.id,
    language,
    engine: 'botforge-sandbox-engine',
    reply,
  };
}
