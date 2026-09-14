-- ============================================================
-- CENTRAL DE CERIMONIAL - Schema MySQL (MVP)
-- ============================================================
CREATE DATABASE IF NOT EXISTS cerimonial_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE cerimonial_db;

-- ------------------------------------------------------------
-- USERS (base para client / professional / admin)
-- ------------------------------------------------------------
CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(150) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  phone         VARCHAR(30),
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('admin','client','professional') NOT NULL,
  status        ENUM('active','pending','blocked') NOT NULL DEFAULT 'active',
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------
-- CLIENTS
-- ------------------------------------------------------------
CREATE TABLE clients (
  id       INT AUTO_INCREMENT PRIMARY KEY,
  user_id  INT NOT NULL UNIQUE,
  city     VARCHAR(100),
  state    VARCHAR(2),
  notes    TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- PROFESSIONALS
-- ------------------------------------------------------------
CREATE TABLE professionals (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL UNIQUE,
  bio         TEXT,
  city        VARCHAR(100),
  state       VARCHAR(2),
  rating      DECIMAL(3,2) DEFAULT 0,
  total_jobs  INT DEFAULT 0,
  -- pending = aguardando aprovação do admin (conforme definido)
  status      ENUM('pending','active','inactive','blocked') NOT NULL DEFAULT 'pending',
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- SERVICES (catálogo: cerimonial, garçom, fotografia, etc.)
-- ------------------------------------------------------------
CREATE TABLE services (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  description TEXT,
  base_price  DECIMAL(10,2) DEFAULT 0,
  active      BOOLEAN DEFAULT TRUE
);

-- ------------------------------------------------------------
-- PROFESSIONAL_SERVICES (N:N)
-- ------------------------------------------------------------
CREATE TABLE professional_services (
  professional_id INT NOT NULL,
  service_id      INT NOT NULL,
  PRIMARY KEY (professional_id, service_id),
  FOREIGN KEY (professional_id) REFERENCES professionals(id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- EVENTS
-- ------------------------------------------------------------
CREATE TABLE events (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  client_id   INT NOT NULL,
  event_type  VARCHAR(50) NOT NULL, -- casamento, aniversario, formatura...
  event_date  DATE NOT NULL,
  start_time  TIME,
  end_time    TIME,
  guest_count INT,
  address     VARCHAR(255),
  city        VARCHAR(100),
  state       VARCHAR(2),
  notes       TEXT,
  status ENUM(
    'solicitado','em_analise','orcamento_enviado','aguardando_cliente',
    'aprovado','equipe_sendo_montada','equipe_confirmada',
    'em_andamento','finalizado','cancelado'
  ) NOT NULL DEFAULT 'solicitado',
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- EVENT_SERVICES (serviços solicitados pelo cliente no evento)
-- ------------------------------------------------------------
CREATE TABLE event_services (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  event_id    INT NOT NULL,
  service_id  INT NOT NULL,
  quantity    INT DEFAULT 1,
  unit_price  DECIMAL(10,2),
  total_price DECIMAL(10,2),
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- QUOTES (orçamentos)
-- ------------------------------------------------------------
CREATE TABLE quotes (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  event_id   INT NOT NULL,
  subtotal   DECIMAL(10,2) NOT NULL DEFAULT 0,
  discount   DECIMAL(10,2) NOT NULL DEFAULT 0,
  total      DECIMAL(10,2) NOT NULL DEFAULT 0,
  status     ENUM('rascunho','enviado','aceito','alteracao_solicitada','recusado') DEFAULT 'rascunho',
  valid_until DATE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);

CREATE TABLE quote_items (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  quote_id    INT NOT NULL,
  description VARCHAR(255) NOT NULL,
  quantity    INT DEFAULT 1,
  unit_price  DECIMAL(10,2) NOT NULL,
  total       DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- EVENT_STAFF (escala: quem trabalha em qual evento)
-- ------------------------------------------------------------
CREATE TABLE event_staff (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  event_id        INT NOT NULL,
  professional_id INT NOT NULL,
  service_id      INT NOT NULL,
  role            VARCHAR(100),
  agreed_price    DECIMAL(10,2),
  status          ENUM('convidado','confirmado','recusado','cancelado') DEFAULT 'convidado',
  confirmed_at    DATETIME NULL,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (professional_id) REFERENCES professionals(id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- AVAILABILITY (agenda do profissional)
-- ------------------------------------------------------------
CREATE TABLE availability (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  professional_id INT NOT NULL,
  date            DATE NOT NULL,
  start_time      TIME,
  end_time        TIME,
  status          ENUM('disponivel','indisponivel','reservado') NOT NULL DEFAULT 'disponivel',
  UNIQUE KEY uniq_prof_date (professional_id, date),
  FOREIGN KEY (professional_id) REFERENCES professionals(id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- NOTIFICATIONS
-- ------------------------------------------------------------
CREATE TABLE notifications (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  title      VARCHAR(150) NOT NULL,
  message    VARCHAR(255) NOT NULL,
  type       VARCHAR(50),
  read_at    DATETIME NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- Seed inicial de serviços (catálogo padrão)
-- ------------------------------------------------------------
INSERT INTO services (name, description, base_price) VALUES
('Cerimonial', 'Coordenação geral da cerimônia', 1500.00),
('Recepcionista', 'Recepção de convidados', 250.00),
('Garçom', 'Serviço de garçom', 200.00),
('Segurança', 'Segurança do evento', 300.00),
('Fotografia', 'Cobertura fotográfica', 1200.00),
('Filmagem', 'Cobertura em vídeo', 1500.00),
('Decoração', 'Decoração do espaço', 2000.00),
('Som', 'Sonorização do evento', 800.00),
('Iluminação', 'Iluminação decorativa/técnica', 700.00);
