require('dotenv').config({ path: require('node:path').join(__dirname, '..', '.env') });
const express = require('express');
const cors = require('cors');
const path = require('node:path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const frontendPath = path.join(__dirname, '..', '..', 'frontend');

app.use(express.static(frontendPath));
app.use('/site', express.static(frontendPath));

app.get('/admin', (req, res) => {
  res.sendFile(path.join(frontendPath, 'admin.html'));
});

function parsePositiveInt(value) {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return null;
  }
  const str = String(value).trim();
  if (!/^\d+$/.test(str)) {
    return null;
  }
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

app.get('/api/health', async (req, res) => {
  await db.ensureReady();
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

app.get('/api/services', async (req, res) => {
  const services = await db.getAllServices();
  res.json(services);
});

app.get('/api/services/:id', async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Некорректный ID услуги' });
  }
  const service = await db.getServiceById(id);
  if (!service) {
    return res.status(404).json({ error: 'Услуга не найдена' });
  }
  res.json(service);
});

app.get('/api/orders', async (req, res) => {
  const orders = await db.getAllOrders();
  res.json(orders);
});

app.get('/api/orders/:id', async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Некорректный ID заявки' });
  }
  const order = await db.getOrderById(id);
  if (!order) {
    return res.status(404).json({ error: 'Заявка не найдена' });
  }
  res.json(order);
});

app.post('/api/orders', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const { client_name, phone, car_model } = body;
  let { service_id, service_code } = body;

  if (!client_name || typeof client_name !== 'string' || client_name.trim().length < 2) {
    return res.status(400).json({ error: 'Укажите корректное имя клиента (не менее 2 символов)' });
  }

  if (!phone || typeof phone !== 'string' || phone.replace(/\D/g, '').length < 11) {
    return res.status(400).json({ error: 'Укажите корректный номер телефона полностью' });
  }

  if (!car_model || typeof car_model !== 'string' || car_model.trim().length < 2) {
    return res.status(400).json({ error: 'Укажите марку и модель автомобиля' });
  }

  if (!service_id && typeof service_code === 'string' && service_code.trim()) {
    const s = await db.getServiceByCode(service_code.trim());
    if (s) {
      service_id = s.id;
    }
  }

  const parsedServiceId = parsePositiveInt(service_id);
  if (!parsedServiceId) {
    return res.status(400).json({ error: 'Выберите корректную услугу автосервиса' });
  }

  const existingService = await db.getServiceById(parsedServiceId);
  if (!existingService) {
    return res.status(400).json({ error: 'Выбранная услуга не существует' });
  }

  const newOrder = await db.createOrder({
    client_name: client_name.trim(),
    phone: phone.trim(),
    car_model: car_model.trim(),
    service_id: parsedServiceId
  });

  res.status(201).json(newOrder);
});

app.put('/api/orders/:id', async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Некорректный ID заявки' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const { status } = body;
  const validStatuses = ['новая', 'в работе', 'завершена', 'отменена'];
  if (!status || typeof status !== 'string' || !validStatuses.includes(status)) {
    return res.status(400).json({
      error: `Некорректный статус. Допустимые значения: ${validStatuses.join(', ')}`
    });
  }

  const updated = await db.updateOrderStatus(id, status);
  if (!updated) {
    return res.status(404).json({ error: 'Заявка не найдена' });
  }

  res.json(updated);
});

app.delete('/api/orders/:id', async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Некорректный ID заявки' });
  }

  const deleted = await db.deleteOrder(id);
  if (!deleted) {
    return res.status(404).json({ error: 'Заявка не найдена' });
  }

  res.json({
    message: 'Заявка успешно удалена',
    deleted
  });
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Эндпоинт API не существует' });
});

app.use((err, req, res, next) => {
  if (err && (err.type === 'entity.parse.failed' || (err.status >= 400 && err.status < 500))) {
    return res.status(err.status || 400).json({ error: 'Некорректный формат данных в запросе' });
  }
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

if (require.main === module) {
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`AutoExpert REST API сервер запущен на http://localhost:${PORT}`);
  });
  server.on('error', (err) => {
    console.error('Ошибка запуска сервера:', err.message);
    process.exit(1);
  });
}

module.exports = app;
