// End-to-end checks against a real, empty database. Never point this at live data.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PORT = 5099;
const BASE = `http://127.0.0.1:${PORT}/api`;
let server;

const call = async (method, path, token, body) => {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};

const ok = async (...args) => {
  const r = await call(...args);
  assert.ok(r.status < 300, `${args[0]} ${args[1]} -> ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
};

const register = tag => ok('POST', '/auth/register', null, {
  businessName: tag, name: tag, email: `${tag}@test.local`, password: 'test-only-pass',
});

let a, b, product, customer;

const stock = async () => {
  const p = await ok('GET', `/products/${product.id}`, a.token);
  return Number(p.inventory[0].quantity);
};

const sell = (token, { qty = 1, discount = 0, amount, method = 'CASH', branchId, customerId } = {}) =>
  call('POST', '/sales', token, {
    branchId: branchId ?? a.branch.id,
    customerId,
    discount,
    items: [{ productId: product.id, quantity: qty }],
    payments: [{ method, amount: amount ?? 116 * qty }],
  });

before(async () => {
  server = spawn('node', [fileURLToPath(new URL('../src/index.js', import.meta.url))], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: 'inherit',
  });
  for (let i = 0; i < 50; i++) {
    try { await fetch(`${BASE}/health`); break; } catch { await new Promise(r => setTimeout(r, 200)); }
  }
  a = await register('alpha');
  b = await register('beta');
  product = await ok('POST', '/products', a.token, {
    name: 'Cement', sku: 'T-1', unit: 'BAG', buyingPrice: 80, sellingPrice: 100, initialStock: 10,
  });
  customer = await ok('POST', '/customers', a.token, { name: 'Jane' });
});

after(() => server?.kill());

test('another business cannot sell from your branch', async () => {
  assert.equal((await sell(b.token)).status, 404);
  assert.equal(await stock(), 10);
});

test('another business cannot be given your branch for its staff', async () => {
  const r = await call('POST', '/users', b.token, {
    name: 'x', email: 'x@test.local', password: 'test-only-pass', role: 'CASHIER', branchIds: [a.branch.id],
  });
  assert.equal(r.status, 404);
});

test('negative and zero quantities are rejected', async () => {
  assert.equal((await sell(a.token, { qty: -5 })).status, 400);
  assert.equal((await sell(a.token, { qty: 0 })).status, 400);
  assert.equal(await stock(), 10);
});

test('VAT is charged on the discounted amount', async () => {
  const r = await sell(a.token, { discount: 50, amount: 58 });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(Number(r.body.vatAmount), 8);
  assert.equal(Number(r.body.total), 58);
  assert.equal(await stock(), 9);
});

test('credit sale needs a customer', async () => {
  const r = await sell(a.token, { method: 'CREDIT' });
  assert.equal(r.status, 400);
  assert.match(r.body.error, /customer/i);
});

test('simultaneous sales cannot oversell', async () => {
  const results = await Promise.all([sell(a.token, { qty: 9 }), sell(a.token, { qty: 9 })]);
  assert.equal(results.filter(r => r.status === 201).length, 1);
  assert.equal(await stock(), 0);
});

test('part deliveries are billed once each, and over-receiving is rejected', async () => {
  const supplier = await ok('POST', '/suppliers', a.token, { name: 'Bamburi' });
  const order = await ok('POST', `/suppliers/${supplier.id}/orders`, a.token, {
    branchId: a.branch.id, items: [{ productId: product.id, qtyOrdered: 10, unitCost: 80 }],
  });
  const receive = qty => call('PUT', `/suppliers/orders/${order.id}/receive`, a.token, {
    items: [{ poItemId: order.items[0].id, qtyReceived: qty }],
  });
  assert.equal((await receive(4)).status, 200);
  assert.equal((await receive(7)).status, 400);
  assert.equal((await receive(6)).status, 200);
  const [saved] = await ok('GET', '/suppliers', a.token);
  assert.equal(Number(saved.balanceOwed), 800);
  assert.equal(await stock(), 10);
});

test('cashiers only see their own sales', async () => {
  await ok('POST', '/users', a.token, {
    name: 'Till', email: 'till@test.local', password: 'test-only-pass', role: 'CASHIER', branchIds: [a.branch.id],
  });
  const till = await ok('POST', '/auth/login', null, { email: 'till@test.local', password: 'test-only-pass' });
  const ownerSales = await ok('GET', '/sales', a.token);
  assert.ok(ownerSales.length > 0);
  assert.equal((await ok('GET', '/sales', till.token)).length, 0);
  assert.equal((await call('GET', `/sales/${ownerSales[0].id}`, till.token)).status, 404);
  assert.equal((await sell(till.token)).status, 201);
  assert.equal((await ok('GET', '/sales', till.token)).length, 1);
});

test('dashboard overview reports today and is limited to report roles', async () => {
  const overview = await ok('GET', '/reports/overview?days=7', a.token);
  assert.equal(overview.trend.length, 7);
  assert.ok(overview.today.revenue > 0);
  assert.equal(overview.today.salesCount, overview.trend[6].salesCount);
  assert.ok(Array.isArray(overview.recentSales) && overview.recentSales.length > 0);

  const till = await ok('POST', '/auth/login', null, { email: 'till@test.local', password: 'test-only-pass' });
  assert.equal((await call('GET', '/reports/overview', till.token)).status, 403);
});
