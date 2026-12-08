const path = require('node:path');
const fs = require('node:fs');

const databaseUrl = process.env.DATABASE_URL && process.env.DATABASE_URL.trim();
const usePostgres = Boolean(databaseUrl);

const INITIAL_SERVICES = [
  ['diagnostics', 'Компьютерная диагностика', 5000, 30, 'Диагностика', 'Точная проверка электронных систем и расшифровка ошибок.'],
  ['chassis', 'Ремонт ходовой части', 15000, 90, 'Ремонт', 'Диагностика подвески, замена деталей и настройка узлов.'],
  ['maintenance', 'Замена масла и комплексное ТО', 8000, 45, 'Техобслуживание', 'Плановое обслуживание по регламенту вашего автомобиля.']
];

const INITIAL_ORDER_SPECS = [
  ['Алексей Смирнов', '+7 (705) 123-45-67', 'Toyota Camry 70', 'diagnostics', 'завершена', '2026-11-20 10:15:00'],
  ['Михаил Иванов', '+7 (777) 234-56-78', 'Hyundai Elantra', 'maintenance', 'завершена', '2026-11-21 12:30:00'],
  ['Дамир Касымов', '+7 (701) 345-67-89', 'Lexus RX350', 'chassis', 'в работе', '2026-11-23 09:00:00'],
  ['Сергей Воронин', '+7 (775) 456-78-90', 'Volkswagen Passat B7', 'maintenance', 'в работе', '2026-11-23 14:20:00'],
  ['Ерлан Сагындыков', '+7 (702) 567-89-01', 'Kia Sportage', 'chassis', 'новая', '2026-11-24 08:45:00'],
  ['Анна Кузнецова', '+7 (708) 678-90-12', 'Renault Duster', 'diagnostics', 'новая', '2026-11-24 09:10:00']
];

let pool = null;
let sqliteDb = null;
let readyPromise = null;

function createSqlite() {
  const { DatabaseSync } = require('node:sqlite');
  const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'autoexpert.db');
  const resolvedPath = path.isAbsolute(dbPath) ? dbPath : path.resolve(__dirname, '..', dbPath);
  const dbDir = path.dirname(resolvedPath);

  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  sqliteDb = new DatabaseSync(resolvedPath);
  sqliteDb.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      price INTEGER NOT NULL,
      duration_min INTEGER NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      car_model TEXT NOT NULL,
      service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
      status TEXT NOT NULL DEFAULT 'новая',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const columns = sqliteDb.prepare('PRAGMA table_info(services)').all();
  if (!columns.some((col) => col.name === 'description')) {
    sqliteDb.exec("ALTER TABLE services ADD COLUMN description TEXT NOT NULL DEFAULT '';");
  }

  const serviceCount = sqliteDb.prepare('SELECT COUNT(*) as count FROM services').get().count;
  if (serviceCount === 0) {
    const insertService = sqliteDb.prepare(`
      INSERT INTO services (code, name, price, duration_min, category, description)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const s of INITIAL_SERVICES) {
      insertService.run(...s);
    }
  }

  const orderCount = sqliteDb.prepare('SELECT COUNT(*) as count FROM orders').get().count;
  if (orderCount === 0) {
    const insertOrder = sqliteDb.prepare(`
      INSERT INTO orders (client_name, phone, car_model, service_id, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const getByCode = sqliteDb.prepare('SELECT id FROM services WHERE code = ?');
    for (const o of INITIAL_ORDER_SPECS) {
      const svc = getByCode.get(o[3]);
      if (svc) {
        insertOrder.run(o[0], o[1], o[2], svc.id, o[4], o[5]);
      }
    }
  }
}

async function initPostgres() {
  const { Pool } = require('pg');
  const needsSsl = !databaseUrl.includes('localhost') && !databaseUrl.includes('127.0.0.1');
  pool = new Pool({
    connectionString: databaseUrl,
    ssl: needsSsl ? { rejectUnauthorized: false } : false
  });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS services (
      id SERIAL PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      price INTEGER NOT NULL,
      duration_min INTEGER NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      client_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      car_model TEXT NOT NULL,
      service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
      status TEXT NOT NULL DEFAULT 'новая',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const svcRes = await pool.query('SELECT COUNT(*)::int AS count FROM services');
  if (svcRes.rows[0].count === 0) {
    for (const s of INITIAL_SERVICES) {
      await pool.query(
        'INSERT INTO services (code, name, price, duration_min, category, description) VALUES ($1, $2, $3, $4, $5, $6)',
        s
      );
    }
  }

  const ordRes = await pool.query('SELECT COUNT(*)::int AS count FROM orders');
  if (ordRes.rows[0].count === 0) {
    for (const o of INITIAL_ORDER_SPECS) {
      const svc = await pool.query('SELECT id FROM services WHERE code = $1', [o[3]]);
      if (svc.rows[0]) {
        await pool.query(
          'INSERT INTO orders (client_name, phone, car_model, service_id, status, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
          [o[0], o[1], o[2], svc.rows[0].id, o[4], o[5]]
        );
      }
    }
  }
}

async function ensureReady() {
  if (!readyPromise) {
    readyPromise = usePostgres ? initPostgres() : Promise.resolve(createSqlite());
  }
  return readyPromise;
}

function normalizeOrder(row) {
  if (!row) return null;
  return {
    ...row,
    id: Number(row.id),
    service_id: Number(row.service_id),
    service_price: Number(row.service_price)
  };
}

async function getAllServices() {
  await ensureReady();
  if (usePostgres) {
    const res = await pool.query('SELECT id, code, name, price, duration_min, category, description FROM services ORDER BY id ASC');
    return res.rows;
  }
  return sqliteDb.prepare('SELECT * FROM services ORDER BY id ASC').all();
}

async function getServiceById(id) {
  await ensureReady();
  if (usePostgres) {
    const res = await pool.query('SELECT id, code, name, price, duration_min, category, description FROM services WHERE id = $1', [id]);
    return res.rows[0] || null;
  }
  return sqliteDb.prepare('SELECT * FROM services WHERE id = ?').get(id) || null;
}

async function getServiceByCode(code) {
  await ensureReady();
  if (usePostgres) {
    const res = await pool.query('SELECT id, code, name, price, duration_min, category, description FROM services WHERE code = $1', [code]);
    return res.rows[0] || null;
  }
  return sqliteDb.prepare('SELECT * FROM services WHERE code = ?').get(code) || null;
}

async function getAllOrders() {
  await ensureReady();
  if (usePostgres) {
    const res = await pool.query(`
      SELECT
        o.id,
        o.client_name,
        o.phone,
        o.car_model,
        o.service_id,
        s.name AS service_name,
        s.code AS service_code,
        s.price AS service_price,
        o.status,
        TO_CHAR(o.created_at, 'YYYY-MM-DD HH24:MI:SS') AS created_at
      FROM orders o
      JOIN services s ON o.service_id = s.id
      ORDER BY o.id DESC
    `);
    return res.rows.map(normalizeOrder);
  }
  return sqliteDb.prepare(`
    SELECT
      o.id,
      o.client_name,
      o.phone,
      o.car_model,
      o.service_id,
      s.name AS service_name,
      s.code AS service_code,
      s.price AS service_price,
      o.status,
      o.created_at
    FROM orders o
    JOIN services s ON o.service_id = s.id
    ORDER BY o.id DESC
  `).all();
}

async function getOrderById(id) {
  await ensureReady();
  if (usePostgres) {
    const res = await pool.query(`
      SELECT
        o.id,
        o.client_name,
        o.phone,
        o.car_model,
        o.service_id,
        s.name AS service_name,
        s.code AS service_code,
        s.price AS service_price,
        o.status,
        TO_CHAR(o.created_at, 'YYYY-MM-DD HH24:MI:SS') AS created_at
      FROM orders o
      JOIN services s ON o.service_id = s.id
      WHERE o.id = $1
    `, [id]);
    return normalizeOrder(res.rows[0]);
  }
  return sqliteDb.prepare(`
    SELECT
      o.id,
      o.client_name,
      o.phone,
      o.car_model,
      o.service_id,
      s.name AS service_name,
      s.code AS service_code,
      s.price AS service_price,
      o.status,
      o.created_at
    FROM orders o
    JOIN services s ON o.service_id = s.id
    WHERE o.id = ?
  `).get(id) || null;
}

async function createOrder({ client_name, phone, car_model, service_id }) {
  await ensureReady();
  if (usePostgres) {
    const res = await pool.query(
      "INSERT INTO orders (client_name, phone, car_model, service_id, status) VALUES ($1, $2, $3, $4, 'новая') RETURNING id",
      [client_name, phone, car_model, service_id]
    );
    return getOrderById(res.rows[0].id);
  }
  const stmt = sqliteDb.prepare(`
    INSERT INTO orders (client_name, phone, car_model, service_id, status)
    VALUES (?, ?, ?, ?, 'новая')
  `);
  const result = stmt.run(client_name, phone, car_model, service_id);
  return getOrderById(result.lastInsertRowid);
}

async function updateOrderStatus(id, status) {
  await ensureReady();
  if (usePostgres) {
    const res = await pool.query('UPDATE orders SET status = $1 WHERE id = $2 RETURNING id', [status, id]);
    if (res.rowCount === 0) return null;
    return getOrderById(id);
  }
  const stmt = sqliteDb.prepare('UPDATE orders SET status = ? WHERE id = ?');
  const result = stmt.run(status, id);
  if (result.changes === 0) {
    return null;
  }
  return getOrderById(id);
}

async function deleteOrder(id) {
  await ensureReady();
  const existing = await getOrderById(id);
  if (!existing) {
    return null;
  }
  if (usePostgres) {
    await pool.query('DELETE FROM orders WHERE id = $1', [id]);
  } else {
    sqliteDb.prepare('DELETE FROM orders WHERE id = ?').run(id);
  }
  return existing;
}

async function close() {
  if (pool) {
    await pool.end();
    pool = null;
  }
  if (sqliteDb) {
    sqliteDb.close();
    sqliteDb = null;
  }
  readyPromise = null;
}

module.exports = {
  ensureReady,
  getAllServices,
  getServiceById,
  getServiceByCode,
  getAllOrders,
  getOrderById,
  createOrder,
  updateOrderStatus,
  deleteOrder,
  close
};
