import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server.js';

async function startTestServer() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

test('GET /api/health returns ok', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.status, 'ok');
    assert.equal(data.service, 'botforge-api');
  } finally {
    server.close();
  }
});

test('GET /api/bots returns catalog', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/bots`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data.bots));
    assert.ok(data.bots.length >= 3);
  } finally {
    server.close();
  }
});

test('POST /api/chat returns bot reply in selected language', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ botId: 'support-concierge', message: 'What is the price?', language: 'en' }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.match(data.reply, /24\/7 Support Concierge/);
  } finally {
    server.close();
  }
});

test('POST /api/orders creates and lists order', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const createRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Utkarsh',
        business_name: 'Acme AI',
        phone: '+91-9999999999',
        package_name: '24/7 Support Concierge',
        price: '₹14,999',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.order.status, 'pending');

    const listRes = await fetch(`${baseUrl}/api/orders`);
    assert.equal(listRes.status, 200);
    const list = await listRes.json();
    assert.ok(list.orders.some((o) => o.id === created.order.id));
  } finally {
    server.close();
  }
});

test('POST /api/whatsapp processes WhatsApp webhook message', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/whatsapp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: '+91-9876543210', mode: 'auto', text: 'What is the price?' }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.channel, 'whatsapp');
    assert.equal(data.delivered, true);
    assert.match(data.reply, /Ceramic Coating/);
  } finally {
    server.close();
  }
});
