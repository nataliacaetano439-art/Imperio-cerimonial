// ============================================================
// CENTRAL DE CERIMONIAL — API (versão simplificada, um arquivo só)
// Node + Express + MySQL
// ============================================================
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mysql = require('mysql2/promise');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// ------------------------------------------------------------
// Conexão com o MySQL
// ------------------------------------------------------------
const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10
});

// ------------------------------------------------------------
// Autenticação (JWT) — funções pequenas, sem arquivo separado
// ------------------------------------------------------------
function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, name: user.name, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Token não fornecido.' });
  try {
    req.user = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido ou expirado.' });
  }
}

function only(...roles) {
  return (req, res, next) =>
    roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Acesso negado para este perfil.' });
}

// Encapsula async/await pra não precisar de try/catch em toda rota
const h = (fn) => (req, res) => fn(req, res).catch((err) => {
  console.error(err);
  res.status(500).json({ error: 'Erro interno no servidor.' });
});

app.get('/', (req, res) => res.json({ status: 'ok', service: 'Central de Cerimonial API' }));

// ============================================================
// AUTENTICAÇÃO
// ============================================================

app.post('/auth/register/client', h(async (req, res) => {
  const { name, email, phone, password, city, state } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Nome, e-mail e senha são obrigatórios.' });

  const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
  if (existing.length) return res.status(409).json({ error: 'Já existe uma conta com esse e-mail.' });

  const passwordHash = await bcrypt.hash(password, 10);
  const [userResult] = await db.query(
    `INSERT INTO users (name, email, phone, password_hash, role, status) VALUES (?, ?, ?, ?, 'client', 'active')`,
    [name, email, phone, passwordHash]
  );
  await db.query('INSERT INTO clients (user_id, city, state) VALUES (?, ?, ?)', [userResult.insertId, city, state]);

  const user = { id: userResult.insertId, role: 'client', name, email };
  res.status(201).json({ token: signToken(user), user });
}));

app.post('/auth/register/professional', h(async (req, res) => {
  const { name, email, phone, password, city, state, bio, serviceIds } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Nome, e-mail e senha são obrigatórios.' });

  const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
  if (existing.length) return res.status(409).json({ error: 'Já existe uma conta com esse e-mail.' });

  const passwordHash = await bcrypt.hash(password, 10);
  const [userResult] = await db.query(
    `INSERT INTO users (name, email, phone, password_hash, role, status) VALUES (?, ?, ?, ?, 'professional', 'pending')`,
    [name, email, phone, passwordHash]
  );
  const [profResult] = await db.query(
    `INSERT INTO professionals (user_id, bio, city, state, status) VALUES (?, ?, ?, ?, 'pending')`,
    [userResult.insertId, bio || null, city, state]
  );
  if (serviceIds?.length) {
    await db.query(
      'INSERT INTO professional_services (professional_id, service_id) VALUES ?',
      [serviceIds.map((sid) => [profResult.insertId, sid])]
    );
  }
  res.status(201).json({ message: 'Cadastro enviado! Seu perfil ficará pendente até aprovação do administrador.' });
}));

app.post('/auth/login', h(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'E-mail e senha são obrigatórios.' });

  const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'E-mail ou senha inválidos.' });
  }
  if (user.status === 'blocked') return res.status(403).json({ error: 'Sua conta está bloqueada.' });
  if (user.role === 'professional' && user.status === 'pending') {
    return res.status(403).json({ error: 'Seu cadastro ainda está em análise pelo administrador.' });
  }

  res.json({ token: signToken(user), user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}));

// ============================================================
// EVENTOS
// ============================================================

app.post('/events', auth, only('client'), h(async (req, res) => {
  const { eventType, eventDate, startTime, guestCount, address, city, state, notes, serviceIds } = req.body;
  if (!eventType || !eventDate) return res.status(400).json({ error: 'Tipo de evento e data são obrigatórios.' });

  const [[client]] = await db.query('SELECT id FROM clients WHERE user_id = ?', [req.user.id]);
  if (!client) return res.status(404).json({ error: 'Perfil de cliente não encontrado.' });

  const [result] = await db.query(
    `INSERT INTO events (client_id, event_type, event_date, start_time, guest_count, address, city, state, notes, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'solicitado')`,
    [client.id, eventType, eventDate, startTime || null, guestCount || null, address, city, state, notes || null]
  );
  if (serviceIds?.length) {
    await db.query('INSERT INTO event_services (event_id, service_id) VALUES ?', [serviceIds.map((sid) => [result.insertId, sid])]);
  }
  res.status(201).json({ id: result.insertId, message: 'Solicitação de evento enviada.' });
}));

app.get('/events/mine', auth, only('client'), h(async (req, res) => {
  const [rows] = await db.query(
    `SELECT e.* FROM events e JOIN clients c ON c.id = e.client_id WHERE c.user_id = ? ORDER BY e.event_date DESC`,
    [req.user.id]
  );
  res.json(rows);
}));

app.get('/events', auth, only('admin'), h(async (req, res) => {
  const { status } = req.query;
  let query = `SELECT e.*, u.name AS client_name FROM events e
               JOIN clients c ON c.id = e.client_id JOIN users u ON u.id = c.user_id`;
  const params = [];
  if (status) { query += ' WHERE e.status = ?'; params.push(status); }
  query += ' ORDER BY e.event_date ASC';
  const [rows] = await db.query(query, params);
  res.json(rows);
}));

app.get('/events/:id', auth, h(async (req, res) => {
  const [[event]] = await db.query('SELECT * FROM events WHERE id = ?', [req.params.id]);
  if (!event) return res.status(404).json({ error: 'Evento não encontrado.' });

  if (req.user.role === 'client') {
    const [[client]] = await db.query('SELECT id FROM clients WHERE user_id = ?', [req.user.id]);
    if (!client || client.id !== event.client_id) return res.status(403).json({ error: 'Acesso negado.' });
  }

  const [services] = await db.query(
    `SELECT es.*, s.name AS service_name FROM event_services es JOIN services s ON s.id = es.service_id WHERE es.event_id = ?`,
    [event.id]
  );
  const [staff] = await db.query(
    `SELECT est.*, u.name AS professional_name, s.name AS service_name
     FROM event_staff est
     JOIN professionals p ON p.id = est.professional_id
     JOIN users u ON u.id = p.user_id
     JOIN services s ON s.id = est.service_id
     WHERE est.event_id = ?`,
    [event.id]
  );
  res.json({ ...event, services, staff });
}));

app.patch('/events/:id/status', auth, only('admin'), h(async (req, res) => {
  const valid = ['solicitado','em_analise','orcamento_enviado','aguardando_cliente','aprovado','equipe_sendo_montada','equipe_confirmada','em_andamento','finalizado','cancelado'];
  if (!valid.includes(req.body.status)) return res.status(400).json({ error: 'Status inválido.' });
  await db.query('UPDATE events SET status = ? WHERE id = ?', [req.body.status, req.params.id]);
  res.json({ message: 'Status atualizado.' });
}));

// ============================================================
// ORÇAMENTOS
// ============================================================

app.post('/quotes', auth, only('admin'), h(async (req, res) => {
  const { eventId, discount = 0, validUntil, items } = req.body;
  if (!eventId || !items?.length) return res.status(400).json({ error: 'Evento e itens do orçamento são obrigatórios.' });

  const subtotal = items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
  const total = subtotal - discount;

  const [quote] = await db.query(
    `INSERT INTO quotes (event_id, subtotal, discount, total, status, valid_until) VALUES (?, ?, ?, ?, 'enviado', ?)`,
    [eventId, subtotal, discount, total, validUntil || null]
  );
  await db.query(
    'INSERT INTO quote_items (quote_id, description, quantity, unit_price, total) VALUES ?',
    [items.map((i) => [quote.insertId, i.description, i.quantity, i.unitPrice, i.quantity * i.unitPrice])]
  );
  await db.query(`UPDATE events SET status = 'orcamento_enviado' WHERE id = ?`, [eventId]);

  res.status(201).json({ id: quote.insertId, total, message: 'Orçamento enviado ao cliente.' });
}));

app.get('/quotes', auth, only('admin'), h(async (req, res) => {
  const [rows] = await db.query(
    `SELECT q.*, e.event_type, e.event_date, u.name AS client_name
     FROM quotes q JOIN events e ON e.id = q.event_id
     JOIN clients c ON c.id = e.client_id JOIN users u ON u.id = c.user_id
     ORDER BY q.created_at DESC`
  );
  res.json(rows);
}));

app.get('/quotes/event/:eventId', auth, h(async (req, res) => {
  const [quotes] = await db.query('SELECT * FROM quotes WHERE event_id = ? ORDER BY created_at DESC', [req.params.eventId]);
  for (const q of quotes) {
    const [items] = await db.query('SELECT * FROM quote_items WHERE quote_id = ?', [q.id]);
    q.items = items;
  }
  res.json(quotes);
}));

app.patch('/quotes/:id/decision', auth, only('client'), h(async (req, res) => {
  const { decision } = req.body;
  if (!['aceito', 'alteracao_solicitada', 'recusado'].includes(decision)) {
    return res.status(400).json({ error: 'Decisão inválida.' });
  }
  const [[quote]] = await db.query('SELECT * FROM quotes WHERE id = ?', [req.params.id]);
  if (!quote) return res.status(404).json({ error: 'Orçamento não encontrado.' });

  await db.query('UPDATE quotes SET status = ? WHERE id = ?', [decision, quote.id]);
  const eventStatus = decision === 'aceito' ? 'aprovado' : decision === 'recusado' ? 'cancelado' : 'aguardando_cliente';
  await db.query('UPDATE events SET status = ? WHERE id = ?', [eventStatus, quote.event_id]);

  res.json({ message: 'Decisão registrada.' });
}));

// ============================================================
// PROFISSIONAIS
// ============================================================

app.get('/professionals', auth, only('admin'), h(async (req, res) => {
  const { status, city, serviceId } = req.query;
  let query = `SELECT p.*, u.name, u.email, u.phone FROM professionals p JOIN users u ON u.id = p.user_id`;
  const conditions = [], params = [];
  if (status) { conditions.push('p.status = ?'); params.push(status); }
  if (city) { conditions.push('p.city = ?'); params.push(city); }
  if (serviceId) {
    query += ' JOIN professional_services ps ON ps.professional_id = p.id';
    conditions.push('ps.service_id = ?'); params.push(serviceId);
  }
  if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');
  const [rows] = await db.query(query, params);
  res.json(rows);
}));

app.patch('/professionals/:id/approve', auth, only('admin'), h(async (req, res) => {
  const [[prof]] = await db.query('SELECT * FROM professionals WHERE id = ?', [req.params.id]);
  if (!prof) return res.status(404).json({ error: 'Profissional não encontrado.' });

  const status = req.body.approve ? 'active' : 'blocked';
  await db.query('UPDATE professionals SET status = ? WHERE id = ?', [status, prof.id]);
  await db.query('UPDATE users SET status = ? WHERE id = ?', [status, prof.user_id]);
  res.json({ message: req.body.approve ? 'Profissional aprovado.' : 'Cadastro recusado.' });
}));

app.get('/professionals/me/jobs', auth, only('professional'), h(async (req, res) => {
  const [[prof]] = await db.query('SELECT id FROM professionals WHERE user_id = ?', [req.user.id]);
  if (!prof) return res.status(404).json({ error: 'Perfil não encontrado.' });

  const [jobs] = await db.query(
    `SELECT est.*, e.event_type, e.event_date, e.city, s.name AS service_name
     FROM event_staff est JOIN events e ON e.id = est.event_id JOIN services s ON s.id = est.service_id
     WHERE est.professional_id = ? ORDER BY e.event_date ASC`,
    [prof.id]
  );
  res.json(jobs);
}));

app.patch('/professionals/me/jobs/:staffId', auth, only('professional'), h(async (req, res) => {
  const { decision } = req.body;
  if (!['confirmado', 'recusado'].includes(decision)) return res.status(400).json({ error: 'Decisão inválida.' });
  await db.query('UPDATE event_staff SET status = ?, confirmed_at = ? WHERE id = ?',
    [decision, decision === 'confirmado' ? new Date() : null, req.params.staffId]);
  res.json({ message: 'Resposta registrada.' });
}));

app.post('/professionals/me/availability', auth, only('professional'), h(async (req, res) => {
  const { date, status, startTime, endTime } = req.body;
  const [[prof]] = await db.query('SELECT id FROM professionals WHERE user_id = ?', [req.user.id]);
  if (!prof) return res.status(404).json({ error: 'Perfil não encontrado.' });

  await db.query(
    `INSERT INTO availability (professional_id, date, start_time, end_time, status) VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE start_time = VALUES(start_time), end_time = VALUES(end_time), status = VALUES(status)`,
    [prof.id, date, startTime || null, endTime || null, status || 'disponivel']
  );
  res.json({ message: 'Disponibilidade atualizada.' });
}));

app.post('/professionals/invite', auth, only('admin'), h(async (req, res) => {
  const { eventId, professionalId, serviceId, role, agreedPrice } = req.body;
  if (!eventId || !professionalId || !serviceId) return res.status(400).json({ error: 'Evento, profissional e serviço são obrigatórios.' });

  const [result] = await db.query(
    `INSERT INTO event_staff (event_id, professional_id, service_id, role, agreed_price, status) VALUES (?, ?, ?, ?, ?, 'convidado')`,
    [eventId, professionalId, serviceId, role || null, agreedPrice || null]
  );
  res.status(201).json({ id: result.insertId, message: 'Convite enviado ao profissional.' });
}));

// ============================================================
// ADMIN — DASHBOARD
// ============================================================

app.get('/admin/dashboard', auth, only('admin'), h(async (req, res) => {
  const q = (sql) => db.query(sql).then(([[row]]) => row.total);
  res.json({
    eventsToday: await q(`SELECT COUNT(*) AS total FROM events WHERE event_date = CURDATE()`),
    upcomingEvents: await q(`SELECT COUNT(*) AS total FROM events WHERE event_date >= CURDATE() AND status NOT IN ('finalizado','cancelado')`),
    professionalsActive: await q(`SELECT COUNT(*) AS total FROM professionals WHERE status = 'active'`),
    pendingRequests: await q(`SELECT COUNT(*) AS total FROM events WHERE status = 'solicitado'`),
    revenue: await q(`SELECT COALESCE(SUM(total),0) AS total FROM quotes WHERE status = 'aceito'`)
  });
}));

app.get('/admin/professionals/pending', auth, only('admin'), h(async (req, res) => {
  const [rows] = await db.query(
    `SELECT p.*, u.name, u.email, u.phone FROM professionals p JOIN users u ON u.id = p.user_id WHERE p.status = 'pending'`
  );
  res.json(rows);
}));

// ------------------------------------------------------------
app.use((req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`API rodando na porta ${PORT}`));
