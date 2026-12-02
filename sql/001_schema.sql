-- bigProject schema — MySQL 5.7+/8, utf8mb4, InnoDB
-- Compatible with cPanel shared hosting. Run via backend/install.php or mysql import.
-- PHP 8.1 + PDO, no framework required.

CREATE TABLE IF NOT EXISTS admins (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS projects (
  id VARCHAR(64) PRIMARY KEY,
  share_code VARCHAR(32) NULL,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL DEFAULT 'نئون',
  image TEXT NOT NULL,
  thumbnail_url TEXT NULL,
  portrait TINYINT(1) NOT NULL DEFAULT 0,
  featured TINYINT(1) NOT NULL DEFAULT 0,
  tags JSON NULL,
  lat DOUBLE NULL,
  lng DOUBLE NULL,
  address VARCHAR(500) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  likes_count INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE INDEX uq_projects_share_code (share_code),
  INDEX idx_category (category),
  INDEX idx_featured (featured),
  INDEX idx_sort (sort_order),
  INDEX idx_created (created_at),
  INDEX idx_sort_created (sort_order, created_at),
  INDEX idx_cat_sort_created (category, sort_order, created_at),
  INDEX idx_featured_sort (featured, sort_order, created_at),
  INDEX idx_likes_sort (likes_count, sort_order, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_likes (
  project_id VARCHAR(64) NOT NULL,
  visitor_id VARCHAR(64) NOT NULL,
  ip_address VARCHAR(45) NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (project_id, visitor_id),
  INDEX idx_project (project_id),
  INDEX idx_visitor (visitor_id),
  INDEX idx_ip (ip_address),
  CONSTRAINT fk_likes_project FOREIGN KEY (project_id)
    REFERENCES projects (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_content (
  `key` VARCHAR(100) PRIMARY KEY,
  `value` LONGTEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_limits (
  `key` VARCHAR(128) PRIMARY KEY,
  attempts INT NOT NULL DEFAULT 1,
  reset_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dedicated single-row table for the About Us section (one section, one table).
CREATE TABLE IF NOT EXISTS about_content (
  id TINYINT UNSIGNED PRIMARY KEY,
  eyebrow VARCHAR(255) NOT NULL DEFAULT '',
  headline1 VARCHAR(255) NOT NULL DEFAULT '',
  headline2 VARCHAR(255) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  image TEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_about_single CHECK (id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dedicated single-row table for the Contact section (one section, one table).
CREATE TABLE IF NOT EXISTS contact_content (
  id TINYINT UNSIGNED PRIMARY KEY,
  eyebrow VARCHAR(255) NOT NULL DEFAULT '',
  headline1 VARCHAR(255) NOT NULL DEFAULT '',
  headline2 VARCHAR(255) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  whatsapp VARCHAR(20) NOT NULL DEFAULT '',
  instagram TEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_contact_single CHECK (id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dedicated single-row table for the Hero section (one section, one table).
CREATE TABLE IF NOT EXISTS hero_content (
  id TINYINT UNSIGNED PRIMARY KEY,
  eyebrow VARCHAR(255) NOT NULL DEFAULT '',
  headline1 VARCHAR(255) NOT NULL DEFAULT '',
  headline2 VARCHAR(255) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  cta VARCHAR(255) NOT NULL DEFAULT '',
  proof_number VARCHAR(50) NOT NULL DEFAULT '',
  proof_text VARCHAR(255) NOT NULL DEFAULT '',
  neon_small VARCHAR(120) NOT NULL DEFAULT '',
  neon_line1 VARCHAR(120) NOT NULL DEFAULT '',
  neon_line2 VARCHAR(120) NOT NULL DEFAULT '',
  chip1 VARCHAR(120) NOT NULL DEFAULT '',
  chip2 VARCHAR(120) NOT NULL DEFAULT '',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_hero_single CHECK (id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dedicated single-row table for the footer contact block (one section, one table).
CREATE TABLE IF NOT EXISTS footer_content (
  id TINYINT UNSIGNED PRIMARY KEY,
  phone VARCHAR(120) NOT NULL DEFAULT '',
  phone_link VARCHAR(120) NOT NULL DEFAULT '',
  insta_label VARCHAR(120) NOT NULL DEFAULT '',
  insta_link TEXT NOT NULL,
  address VARCHAR(500) NOT NULL DEFAULT '',
  map_link TEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_footer_single CHECK (id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dedicated single-row table for AI Sign Designer configuration (backend-only, never exposed publicly).
CREATE TABLE IF NOT EXISTS ai_settings (
  id TINYINT UNSIGNED PRIMARY KEY,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  provider VARCHAR(100) NOT NULL DEFAULT 'gemini',
  protocol VARCHAR(40) NOT NULL DEFAULT 'gemini_native',
  capability_mode VARCHAR(40) NOT NULL DEFAULT 'auto',
  model VARCHAR(200) NOT NULL DEFAULT 'gemini-2.5-flash-image',
  base_url VARCHAR(500) NOT NULL DEFAULT '',
  api_key_enc TEXT NOT NULL,
  api_key_hint VARCHAR(32) NOT NULL DEFAULT '',
  allow_no_key TINYINT(1) NOT NULL DEFAULT 0,
  auth_header VARCHAR(100) NOT NULL DEFAULT '',
  auth_prefix VARCHAR(40) NOT NULL DEFAULT '',
  ref_mode VARCHAR(40) NOT NULL DEFAULT 'auto',
  extra_headers_json TEXT NOT NULL,
  extra_body_json TEXT NOT NULL,
  custom_request_template LONGTEXT NOT NULL,
  custom_image_path VARCHAR(255) NOT NULL DEFAULT '',
  custom_text_path VARCHAR(255) NOT NULL DEFAULT '',
  secondary_enabled TINYINT(1) NOT NULL DEFAULT 0,
  secondary_provider VARCHAR(100) NOT NULL DEFAULT '',
  secondary_protocol VARCHAR(40) NOT NULL DEFAULT 'openai_images',
  secondary_model VARCHAR(200) NOT NULL DEFAULT '',
  secondary_base_url VARCHAR(500) NOT NULL DEFAULT '',
  secondary_api_key_enc TEXT NOT NULL,
  secondary_api_key_hint VARCHAR(32) NOT NULL DEFAULT '',
  secondary_auth_header VARCHAR(100) NOT NULL DEFAULT '',
  secondary_auth_prefix VARCHAR(40) NOT NULL DEFAULT '',
  secondary_ref_mode VARCHAR(40) NOT NULL DEFAULT 'auto',
  secondary_extra_body_json TEXT NOT NULL,
  system_prompt TEXT NOT NULL,
  daily_limit INT UNSIGNED NOT NULL DEFAULT 20,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_ai_single CHECK (id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
