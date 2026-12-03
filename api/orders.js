import { createOrder, listOrders, updateOrderStatus } from '../lib/store.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const orders = await listOrders();
      return res.status(200).json({ orders });
    }
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    if (req.method === 'POST') {
      const order = await createOrder(body);
      return res.status(201).json({ order });
    }
    if (req.method === 'PATCH') {
      const order = await updateOrderStatus(body.id, body.status);
      return res.status(200).json({ order });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}
