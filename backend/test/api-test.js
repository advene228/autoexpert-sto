const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');

const testDbPath = path.join(__dirname, '..', 'data', `test-api-${process.pid}.db`);
process.env.DB_PATH = testDbPath;

const app = require('../src/server');
const dbModule = require('../src/db');

const server = http.createServer(app);

async function cleanupTestDb() {
  try {
    await dbModule.close();
  } catch (e) {
  }
  for (const suffix of ['', '-wal', '-shm']) {
    const file = testDbPath + suffix;
    if (fs.existsSync(file)) {
      fs.rmSync(file, { force: true });
    }
  }
}

server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  async function request(reqPath, options = {}) {
    const url = `${baseUrl}${reqPath}`;
    const res = await fetch(url, options);
    let body;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      body = await res.json();
    } else {
      body = await res.text();
    }
    return { status: res.status, headers: res.headers, body };
  }

  function assert(condition, message) {
    if (!condition) {
      throw new Error(`Assert failed: ${message}`);
    }
  }

  let exitCode = 0;

  try {
    const health = await request('/api/health');
    assert(health.status === 200, 'GET /api/health returns 200');
    assert(health.body.status === 'ok', 'health status is ok');

    const services = await request('/api/services');
    assert(services.status === 200, 'GET /api/services returns 200');
    assert(Array.isArray(services.body) && services.body.length === 3, 'services has exactly 3 items');
    assert(typeof services.body[0].description === 'string' && services.body[0].description.length > 0, 'service includes description');

    const badServiceId = await request('/api/services/1abc');
    assert(badServiceId.status === 400, 'GET /api/services/1abc returns 400');

    const initialOrders = await request('/api/orders');
    assert(initialOrders.status === 200, 'GET /api/orders returns 200');
    assert(Array.isArray(initialOrders.body) && initialOrders.body.length >= 6, 'initial orders has 6 items');

    const emptyPost = await request('/api/orders', { method: 'POST' });
    assert(emptyPost.status === 400, 'Empty POST returns 400');

    const malformedJson = await request('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"bad":'
    });
    assert(malformedJson.status === 400, 'Malformed JSON returns 400');

    const badServiceCode = await request('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Тест',
        phone: '+7 (705) 999-88-77',
        car_model: 'Kia Rio',
        service_code: { invalid: true }
      })
    });
    assert(badServiceCode.status === 400, 'Non-string service_code returns 400');

    const created = await request('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Тестовый Клиент',
        phone: '+7 (705) 999-88-77',
        car_model: 'Subaru Forester',
        service_code: 'maintenance'
      })
    });
    assert(created.status === 201, 'POST /api/orders returns 201');
    assert(created.body.id > 0, 'created order has valid id');
    assert(created.body.service_code === 'maintenance', 'service_code resolved');
    const createdId = created.body.id;

    const fetched = await request(`/api/orders/${createdId}`);
    assert(fetched.status === 200, 'GET /api/orders/:id returns 200');
    assert(fetched.body.status === 'новая', 'initial status is новая');

    const updated = await request(`/api/orders/${createdId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'в работе' })
    });
    assert(updated.status === 200, 'PUT /api/orders/:id returns 200');
    assert(updated.body.status === 'в работе', 'updated status matches');

    const emptyPut = await request(`/api/orders/${createdId}`, { method: 'PUT' });
    assert(emptyPut.status === 400, 'Empty PUT returns 400');

    const invalidPost = await request('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_name: 'A', phone: '+7 (705) 123-45-6', car_model: '', service_id: 99999 })
    });
    assert(invalidPost.status === 400, 'Invalid POST with 10-digit incomplete phone returns 400');

    const deleted = await request(`/api/orders/${createdId}`, { method: 'DELETE' });
    assert(deleted.status === 200, 'DELETE /api/orders/:id returns 200');

    const checkDeleted = await request(`/api/orders/${createdId}`);
    assert(checkDeleted.status === 404, 'GET /api/orders/:id after delete returns 404');

    console.log('ALL TESTS PASSED: REST API CRUD and validation verified.');
  } catch (err) {
    console.error('TEST FAILED:', err.message);
    exitCode = 1;
  } finally {
    server.close(async () => {
      await cleanupTestDb();
      process.exit(exitCode);
    });
  }
});
