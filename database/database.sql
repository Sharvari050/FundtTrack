-- ============================================================
-- FundtTrack - database structure
-- Run this file first, then seed.sql (or just: npm run db:setup)
--
-- Fund flow:
--   Institution -> Department -> Project -> Vendor -> Transaction -> Utilization
--
-- Safe to re-run: it only creates what is missing, it never deletes data.
-- ============================================================

CREATE DATABASE IF NOT EXISTS fundttrack_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE fundttrack_db;

-- People who can log in. Passwords are stored only as bcrypt hashes.
CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  role          ENUM('public','admin') NOT NULL DEFAULT 'public',
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS departments (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(10)  NOT NULL UNIQUE,
  name        VARCHAR(120) NOT NULL UNIQUE,
  head_name   VARCHAR(100) NOT NULL,
  description VARCHAR(500) NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Institution -> Department: money granted to a department.
-- A department can receive several grants, so they get their own table.
CREATE TABLE IF NOT EXISTS fund_allocations (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  department_id  INT UNSIGNED NOT NULL,
  financial_year CHAR(7) NOT NULL COMMENT 'For example 2026-27',
  source         VARCHAR(120) NOT NULL COMMENT 'Where the money came from',
  amount         DECIMAL(15,2) NOT NULL,
  allocated_on   DATE NOT NULL,
  notes          VARCHAR(255) NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_alloc_department FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT,
  CONSTRAINT chk_alloc_amount CHECK (amount > 0)
) ENGINE=InnoDB;

-- Department -> Project: approved_budget is the share given to the project.
CREATE TABLE IF NOT EXISTS projects (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_code    VARCHAR(40) NOT NULL UNIQUE,
  department_id   INT UNSIGNED NOT NULL,
  name            VARCHAR(150) NOT NULL,
  description     VARCHAR(500) NULL,
  approved_budget DECIMAL(15,2) NOT NULL,
  status          ENUM('planned','active','on_hold','completed') NOT NULL DEFAULT 'planned',
  start_date      DATE NOT NULL,
  end_date        DATE NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_project_department FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT,
  CONSTRAINT chk_project_budget CHECK (approved_budget > 0),
  CONSTRAINT chk_project_dates CHECK (end_date IS NULL OR end_date >= start_date),
  INDEX idx_project_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vendors (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vendor_code    VARCHAR(40) NOT NULL UNIQUE,
  name           VARCHAR(150) NOT NULL UNIQUE,
  category       VARCHAR(80) NOT NULL,
  contact_person VARCHAR(100) NULL,
  email          VARCHAR(150) NULL,
  phone          VARCHAR(20) NULL,
  address        VARCHAR(255) NULL,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Project -> Vendor payment. The department is NOT stored here because it is
-- already known from the project (storing it twice could let the two disagree).
CREATE TABLE IF NOT EXISTS transactions (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  transaction_code    VARCHAR(40) NOT NULL UNIQUE,
  transaction_date    DATE NOT NULL,
  project_id          INT UNSIGNED NOT NULL,
  vendor_id           INT UNSIGNED NOT NULL,
  amount              DECIMAL(15,2) NOT NULL,
  description         VARCHAR(255) NOT NULL,
  utilization_note    VARCHAR(255) NULL COMMENT 'What the money actually delivered',
  payment_status      ENUM('pending','paid','failed') NOT NULL DEFAULT 'pending',
  -- Current status, kept here for fast filtering. The full history is in
  -- verification_records; the API always writes both in one SQL transaction.
  verification_status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  created_by          INT UNSIGNED NULL,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_txn_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT,
  CONSTRAINT fk_txn_vendor  FOREIGN KEY (vendor_id)  REFERENCES vendors(id)  ON DELETE RESTRICT,
  CONSTRAINT fk_txn_user    FOREIGN KEY (created_by) REFERENCES users(id)    ON DELETE SET NULL,
  CONSTRAINT chk_txn_amount CHECK (amount > 0),
  INDEX idx_txn_date (transaction_date),
  INDEX idx_txn_payment (payment_status),
  INDEX idx_txn_verification (verification_status)
) ENGINE=InnoDB;

-- One row per status change. Rows are only ever added, never edited.
CREATE TABLE IF NOT EXISTS verification_records (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  transaction_id  INT UNSIGNED NOT NULL,
  previous_status ENUM('pending','verified','rejected') NOT NULL,
  new_status      ENUM('pending','verified','rejected') NOT NULL,
  remarks         VARCHAR(500) NULL,
  verified_by     INT UNSIGNED NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ver_txn  FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ver_user FOREIGN KEY (verified_by)    REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS feedback (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reference_code VARCHAR(20) NOT NULL UNIQUE COMMENT 'Random code used to check the status',
  user_id        INT UNSIGNED NULL COMMENT 'NULL when sent without logging in',
  name           VARCHAR(100) NULL,
  email          VARCHAR(150) NULL,
  type           ENUM('feedback','suggestion','questionable_transaction') NOT NULL,
  transaction_id INT UNSIGNED NULL,
  subject        VARCHAR(150) NOT NULL,
  message        TEXT NOT NULL,
  status         ENUM('submitted','under_review','resolved','dismissed') NOT NULL DEFAULT 'submitted',
  admin_response VARCHAR(1000) NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_fb_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_fb_txn  FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE RESTRICT,
  INDEX idx_fb_status (status)
) ENGINE=InnoDB;

-- ============================================================
-- VIEWS: saved queries that calculate totals.
-- Rule used everywhere: "utilized" = transactions with payment_status 'paid'.
-- A paid but rejected transaction still counts, because the money has left.
-- ============================================================

CREATE OR REPLACE VIEW v_project_summary AS
SELECT p.id, p.project_code, p.name, p.description, p.status, p.start_date, p.end_date,
       p.department_id, d.name AS department_name, d.code AS department_code,
       p.approved_budget,
       COALESCE(t.utilized, 0)                     AS utilized_amount,
       p.approved_budget - COALESCE(t.utilized, 0) AS remaining_budget,
       ROUND(COALESCE(t.utilized, 0) / p.approved_budget * 100, 1) AS utilization_percent,
       COALESCE(t.transaction_count, 0)            AS transaction_count
FROM projects p
JOIN departments d ON d.id = p.department_id
LEFT JOIN (
  SELECT project_id,
         SUM(CASE WHEN payment_status = 'paid' THEN amount ELSE 0 END) AS utilized,
         COUNT(*) AS transaction_count
  FROM transactions GROUP BY project_id
) t ON t.project_id = p.id;

-- Each total is grouped BEFORE joining, otherwise rows would multiply.
CREATE OR REPLACE VIEW v_department_summary AS
SELECT d.id, d.code, d.name, d.head_name, d.description,
       COALESCE(a.allocated, 0)     AS allocated_amount,
       COALESCE(p.committed, 0)     AS committed_amount,
       COALESCE(p.utilized, 0)      AS utilized_amount,
       COALESCE(a.allocated, 0) - COALESCE(p.utilized, 0)  AS remaining_amount,
       COALESCE(a.allocated, 0) - COALESCE(p.committed, 0) AS uncommitted_amount,
       COALESCE(p.project_count, 0) AS project_count
FROM departments d
LEFT JOIN (SELECT department_id, SUM(amount) AS allocated
           FROM fund_allocations GROUP BY department_id) a ON a.department_id = d.id
LEFT JOIN (SELECT department_id, SUM(approved_budget) AS committed,
                  SUM(utilized_amount) AS utilized, COUNT(*) AS project_count
           FROM v_project_summary GROUP BY department_id) p ON p.department_id = d.id;

CREATE OR REPLACE VIEW v_vendor_summary AS
SELECT v.id, v.vendor_code, v.name, v.category, v.contact_person, v.email, v.phone,
       v.address, v.is_active,
       COALESCE(t.total_paid, 0)        AS total_paid,
       COALESCE(t.project_count, 0)     AS project_count,
       COALESCE(t.transaction_count, 0) AS transaction_count
FROM vendors v
LEFT JOIN (
  SELECT vendor_id,
         SUM(CASE WHEN payment_status = 'paid' THEN amount ELSE 0 END) AS total_paid,
         COUNT(DISTINCT project_id) AS project_count,
         COUNT(*) AS transaction_count
  FROM transactions GROUP BY vendor_id
) t ON t.vendor_id = v.id;

CREATE OR REPLACE VIEW v_transaction_details AS
SELECT t.id, t.transaction_code, t.transaction_date, t.amount, t.description,
       t.utilization_note, t.payment_status, t.verification_status,
       t.project_id, p.name AS project_name, p.project_code,
       p.department_id, d.name AS department_name,
       t.vendor_id, v.name AS vendor_name
FROM transactions t
JOIN projects p    ON p.id = t.project_id
JOIN departments d ON d.id = p.department_id
JOIN vendors v     ON v.id = t.vendor_id;
