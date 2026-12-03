<?php
// PDO singleton + version-gated auto-migrate (handy for cPanel shared where SSH is unavailable).
// PHP 8.1 compatible.
declare(strict_types=1);

const SCHEMA_VERSION = '1.7.0';

function schema_storage_dir(): string {
  $dir = __DIR__ . '/../storage';
  if (!is_dir($dir)) {
    @mkdir($dir, 0755, true);
  }
  if (is_dir($dir) && is_writable($dir)) {
    $htaccess = $dir . '/.htaccess';
    if (!is_file($htaccess)) {
      @file_put_contents(
        $htaccess,
        "# Deny all direct web access to runtime storage/lock files\n"
        . "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n"
        . "<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n"
      );
    }
    return $dir;
  }
  $fallback = rtrim(sys_get_temp_dir(), '/\\') . DIRECTORY_SEPARATOR . 'bigproject_storage_' . substr(sha1(__FILE__), 0, 12);
  if (!is_dir($fallback)) {
    @mkdir($fallback, 0755, true);
  }
  return $fallback;
}

function schema_version_matches(string $versionFile): bool {
  if (!is_file($versionFile)) return false;
  $stored = @file_get_contents($versionFile);
  return $stored !== false && trim($stored) === SCHEMA_VERSION;
}

function write_schema_version_atomically(string $versionFile, string $version): void {
  $dir = dirname($versionFile);
  $tmp = $dir . '/.schema_version.tmp.' . getmypid() . '.' . bin2hex(random_bytes(4));
  if (@file_put_contents($tmp, $version . "\n", LOCK_EX) !== false) {
    @chmod($tmp, 0640);
    if (@rename($tmp, $versionFile)) {
      return;
    }
    @unlink($versionFile);
    if (@rename($tmp, $versionFile)) {
      return;
    }
    @unlink($tmp);
  }
  @file_put_contents($versionFile, $version . "\n", LOCK_EX);
}

function ensure_schema_initialized(bool $force = false): void {
  $dir = schema_storage_dir();
  $versionFile = $dir . '/.schema_version';

  if (!$force && schema_version_matches($versionFile)) {
    return;
  }

  $lockFile = $dir . '/.schema_version.lock';
  $fp = @fopen($lockFile, 'c+');
  if ($fp !== false) {
    flock($fp, LOCK_EX);
  }

  try {
    if (!$force && schema_version_matches($versionFile)) {
      return;
    }
    db_init_tables();
    write_schema_version_atomically($versionFile, SCHEMA_VERSION);
  } finally {
    if ($fp !== false) {
      flock($fp, LOCK_UN);
      fclose($fp);
    }
  }
}

function load_config(): array {
  static $cfg = null;
  if ($cfg !== null) return $cfg;
  $try = [
    __DIR__ . '/../config/config.php',
    __DIR__ . '/../../config/config.php', // when api/ is copied alone to public_html/api
  ];
  foreach ($try as $f) {
    if (is_file($f)) { $cfg = require $f; return $cfg; }
  }
  $ex = __DIR__ . '/../config/config.example.php';
  $base = is_file($ex) ? require $ex : [];
  $cfg = $base;
  return $cfg;
}

function pdo(): PDO {
  static $pdo = null;
  if ($pdo instanceof PDO) return $pdo;
  $c = load_config();
  $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $c['db_host'], $c['db_port'], $c['db_name']);
  $pdo = new PDO($dsn, $c['db_user'], $c['db_pass'], [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
  ]);
  $pdo->exec("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");
  return $pdo;
}

function db_init_tables(): void {
  $sqlFile = __DIR__ . '/../../sql/001_schema.sql';
  if (!is_file($sqlFile)) {
    // fallback when only api/ was uploaded: inline minimal schema
    $sql = inline_schema();
  } else {
    $sql = (string)file_get_contents($sqlFile);
  }
  $db = pdo();
  // split on ";\n" boundaries — schema file has one statement per block
  $stmts = array_filter(array_map('trim', explode(';', $sql)));
  foreach ($stmts as $s) {
    if ($s === '') continue;
    $db->exec($s);
  }
  migrate_about_once();
  migrate_contact_once();
  migrate_hero_once();
  migrate_footer_once();
  migrate_likes_ip_once();
  migrate_projects_thumbnail_once();
  migrate_projects_perf_once();
  migrate_projects_share_code_once();
  migrate_ai_settings_once();
  migrate_ai_settings_v2_once();
  migrate_ai_quota_cleanup_once();
}

// One-time, non-destructive: copy About texts into the dedicated table on first run.
// Old site_content rows are left untouched as fallback; reads/writes use about_content.
function migrate_about_once(): void {
  $db = pdo();
  $n = (int)$db->query('SELECT COUNT(*) AS c FROM about_content')->fetch()['c'];
  if ($n > 0) return;
  $map = ['aboutEyebrow' => 'eyebrow', 'aboutHeadline1' => 'headline1', 'aboutHeadline2' => 'headline2', 'aboutDescription' => 'description', 'aboutImage' => 'image'];
  $vals = ['eyebrow' => '', 'headline1' => '', 'headline2' => '', 'description' => '', 'image' => ''];
  $q = $db->prepare('SELECT `value` FROM site_content WHERE `key` = ?');
  foreach ($map as $k => $col) {
    $q->execute([$k]);
    $r = $q->fetch();
    if ($r) $vals[$col] = (string)$r['value'];
  }
  if (implode('', $vals) === '') {
    $vals = ['eyebrow' => 'داستان ما', 'headline1' => 'ما فقط تابلو', 'headline2' => 'نمی‌سازیم.', 'description' => 'کمک می‌کنیم برند شما دیده و به یاد سپرده شود.', 'image' => ''];
  }
  $ins = $db->prepare('INSERT INTO about_content (id, eyebrow, headline1, headline2, description, image) VALUES (1, ?, ?, ?, ?, ?)');
  $ins->execute([$vals['eyebrow'], $vals['headline1'], $vals['headline2'], $vals['description'], $vals['image']]);
}

// One-time, non-destructive: copy Contact texts into the dedicated table on first run.
// Old site_content rows are left untouched as fallback; reads/writes use contact_content.
function migrate_contact_once(): void {
  $db = pdo();
  $n = (int)$db->query('SELECT COUNT(*) AS c FROM contact_content')->fetch()['c'];
  if ($n > 0) return;
  $map = ['contactEyebrow' => 'eyebrow', 'contactHeadline1' => 'headline1', 'contactHeadline2' => 'headline2', 'contactDescription' => 'description', 'whatsapp' => 'whatsapp', 'instagram' => 'instagram'];
  $vals = ['eyebrow' => '', 'headline1' => '', 'headline2' => '', 'description' => '', 'whatsapp' => '', 'instagram' => ''];
  $q = $db->prepare('SELECT `value` FROM site_content WHERE `key` = ?');
  foreach ($map as $k => $col) {
    $q->execute([$k]);
    $r = $q->fetch();
    if ($r) $vals[$col] = (string)$r['value'];
  }
  if (implode('', $vals) === '') {
    $vals = ['eyebrow' => 'وقتشه بدرخشید', 'headline1' => 'برای دیده شدن', 'headline2' => 'آماده‌ید؟', 'description' => 'یک تماس کوتاه، شروع یک اتفاق بزرگ است.', 'whatsapp' => '989121234567', 'instagram' => ''];
  }
  $ins = $db->prepare('INSERT INTO contact_content (id, eyebrow, headline1, headline2, description, whatsapp, instagram) VALUES (1, ?, ?, ?, ?, ?, ?)');
  $ins->execute([$vals['eyebrow'], $vals['headline1'], $vals['headline2'], $vals['description'], $vals['whatsapp'], $vals['instagram']]);
}

// One-time, non-destructive: copy Hero texts into the dedicated table on first run.
// Old site_content rows are left untouched as fallback; reads/writes use hero_content.
function migrate_hero_once(): void {
  $db = pdo();
  $n = (int)$db->query('SELECT COUNT(*) AS c FROM hero_content')->fetch()['c'];
  if ($n > 0) return;
  $map = ['heroEyebrow' => 'eyebrow', 'heroHeadline1' => 'headline1', 'heroHeadline2' => 'headline2', 'heroDescription' => 'description', 'heroCta' => 'cta', 'heroProofNumber' => 'proof_number', 'heroProofText' => 'proof_text'];
  $vals = ['eyebrow' => '', 'headline1' => '', 'headline2' => '', 'description' => '', 'cta' => '', 'proof_number' => '', 'proof_text' => '', 'neon_small' => 'GOOD IDEAS', 'neon_line1' => 'SHINE', 'neon_line2' => 'BRIGHT', 'chip1' => 'از ایده', 'chip2' => 'تا اجرا'];
  $q = $db->prepare('SELECT `value` FROM site_content WHERE `key` = ?');
  foreach ($map as $k => $col) {
    $q->execute([$k]);
    $r = $q->fetch();
    if ($r) $vals[$col] = (string)$r['value'];
  }
  if (implode('', array_slice($vals, 0, 7)) === '') {
    $vals['eyebrow'] = 'طراحی شده برای دیده شدن';
    $vals['headline1'] = 'تابلوی شما،';
    $vals['headline2'] = 'امضای ماست.';
    $vals['description'] = 'ما برای برندهایی تابلو می‌سازیم که می‌خواهند در ذهن‌ها بمانند. از ایده تا اجرا، کنار شما هستیم.';
    $vals['cta'] = 'شروع یک همکاری';
    $vals['proof_number'] = '+۱۲۰';
    $vals['proof_text'] = 'پروژه موفق در سراسر ایران';
  }
  $ins = $db->prepare('INSERT INTO hero_content (id, eyebrow, headline1, headline2, description, cta, proof_number, proof_text, neon_small, neon_line1, neon_line2, chip1, chip2) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  $ins->execute([$vals['eyebrow'], $vals['headline1'], $vals['headline2'], $vals['description'], $vals['cta'], $vals['proof_number'], $vals['proof_text'], $vals['neon_small'], $vals['neon_line1'], $vals['neon_line2'], $vals['chip1'], $vals['chip2']]);
}

// One-time, non-destructive: create the (empty) footer row on first run.
// The footer shows only what the admin fills in; old data is untouched.
function migrate_footer_once(): void {
  $db = pdo();
  $n = (int)$db->query('SELECT COUNT(*) AS c FROM footer_content')->fetch()['c'];
  if ($n > 0) return;
  $db->exec("INSERT INTO footer_content (id, phone, phone_link, insta_label, insta_link, address, map_link) VALUES (1, '', '', '', '', '', '')");
}

// One-time, non-destructive: add ip_address column to project_likes if missing (cross-device like sync).
function migrate_likes_ip_once(): void {
  try {
    $db = pdo();
    $cols = $db->query("SHOW COLUMNS FROM project_likes LIKE 'ip_address'")->fetchAll();
    if (empty($cols)) {
      $db->exec("ALTER TABLE project_likes ADD COLUMN ip_address VARCHAR(45) NULL DEFAULT '' AFTER visitor_id, ADD INDEX idx_ip (ip_address)");
    }
  } catch (Throwable $e) {}
}

// One-time, non-destructive: add thumbnail_url column to projects if missing.
function migrate_projects_thumbnail_once(): void {
  try {
    $db = pdo();
    $cols = $db->query("SHOW COLUMNS FROM projects LIKE 'thumbnail_url'")->fetchAll();
    if (empty($cols)) {
      $db->exec("ALTER TABLE projects ADD COLUMN thumbnail_url TEXT NULL AFTER image");
    }
  } catch (Throwable $e) {}
}

// One-time, non-destructive: add cached likes_count + composite indexes for fast pagination & filtering.
function migrate_projects_perf_once(): void {
  try {
    $db = pdo();
    $cols = $db->query("SHOW COLUMNS FROM projects LIKE 'likes_count'")->fetchAll();
    if (empty($cols)) {
      $db->exec("ALTER TABLE projects ADD COLUMN likes_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER sort_order");
      $db->exec("UPDATE projects p SET likes_count = (SELECT COUNT(*) FROM project_likes l WHERE l.project_id = p.id)");
    }

    $ensureIndex = static function (PDO $db, string $table, string $idxName, string $colsSql): void {
      $st = $db->prepare("SHOW INDEX FROM `$table` WHERE Key_name = ?");
      $st->execute([$idxName]);
      if (empty($st->fetchAll())) {
        $db->exec("ALTER TABLE `$table` ADD INDEX `$idxName` ($colsSql)");
      }
    };

    $ensureIndex($db, 'projects', 'idx_sort_created', 'sort_order, created_at');
    $ensureIndex($db, 'projects', 'idx_cat_sort_created', 'category, sort_order, created_at');
    $ensureIndex($db, 'projects', 'idx_featured_sort', 'featured, sort_order, created_at');
    $ensureIndex($db, 'projects', 'idx_likes_sort', 'likes_count, sort_order, created_at');
    $ensureIndex($db, 'project_likes', 'idx_project', 'project_id');
  } catch (Throwable $e) {}
}

function generate_unique_share_code(PDO $db): string {
  $chk = $db->prepare('SELECT 1 FROM projects WHERE share_code = ? OR id = ? LIMIT 1');
  for ($i = 0; $i < 16; $i++) {
    $code = bin2hex(random_bytes(5));
    $chk->execute([$code, $code]);
    if (!$chk->fetch()) return $code;
  }
  return bin2hex(random_bytes(8));
}

// One-time, non-destructive: give every project (old and new) a unique share_code permalink.
function migrate_projects_share_code_once(): void {
  try {
    $db = pdo();
    $cols = $db->query("SHOW COLUMNS FROM projects LIKE 'share_code'")->fetchAll();
    if (empty($cols)) {
      $db->exec("ALTER TABLE projects ADD COLUMN share_code VARCHAR(32) NULL AFTER id");
    }
    $idx = $db->prepare("SHOW INDEX FROM projects WHERE Key_name = ?");
    $idx->execute(['uq_projects_share_code']);
    if (empty($idx->fetchAll())) {
      $db->exec("ALTER TABLE projects ADD UNIQUE INDEX uq_projects_share_code (share_code)");
    }
    $rows = $db->query("SELECT id FROM projects WHERE share_code IS NULL OR share_code = ''")->fetchAll();
    if (!empty($rows)) {
      $upd = $db->prepare('UPDATE projects SET share_code = ? WHERE id = ?');
      foreach ($rows as $row) {
        $upd->execute([generate_unique_share_code($db), (string)$row['id']]);
      }
    }
  } catch (Throwable $e) {}
}

// One-time, non-destructive: initialize singleton row in ai_settings (without any hardcoded API key).
function migrate_ai_settings_once(): void {
  try {
    $db = pdo();
    $n = (int)$db->query('SELECT COUNT(*) AS c FROM ai_settings')->fetch()['c'];
    if ($n > 0) return;
    $defaultPrompt = 'طراحی رئال و حرفه‌ای تابلوی تبلیغاتی قابل ساخت در کارگاه تابلوسازی ملکی با جزئیات دقیق نورپردازی، متریال باکیفیت و نصب واقعی روی نما یا فضای داخلی.';
    $ins = $db->prepare("INSERT INTO ai_settings (id, enabled, provider, model, base_url, api_key_enc, api_key_hint, extra_headers_json, extra_body_json, custom_request_template, secondary_api_key_enc, secondary_extra_body_json, system_prompt, daily_limit) VALUES (1, 1, 'gemini', 'gemini-2.5-flash-image', '', '', '', '', '', '', '', '', ?, 1)");
    $ins->execute([$defaultPrompt]);
  } catch (Throwable $e) {}
}

// One-time, non-destructive: extend ai_settings for provider-agnostic protocols, reasoning/multimodal outputs, custom templates, and pipelines.
function migrate_ai_settings_v2_once(): void {
  try {
    $db = pdo();
    $db->exec("ALTER TABLE ai_settings MODIFY COLUMN provider VARCHAR(100) NOT NULL DEFAULT 'gemini', MODIFY COLUMN model VARCHAR(200) NOT NULL DEFAULT ''");
    $cols = [
      'protocol' => "VARCHAR(40) NOT NULL DEFAULT 'gemini_native' AFTER provider",
      'capability_mode' => "VARCHAR(40) NOT NULL DEFAULT 'auto' AFTER protocol",
      'allow_no_key' => "TINYINT(1) NOT NULL DEFAULT 0 AFTER api_key_hint",
      'auth_header' => "VARCHAR(100) NOT NULL DEFAULT '' AFTER allow_no_key",
      'auth_prefix' => "VARCHAR(40) NOT NULL DEFAULT '' AFTER auth_header",
      'ref_mode' => "VARCHAR(40) NOT NULL DEFAULT 'auto' AFTER auth_prefix",
      'extra_headers_json' => "TEXT NOT NULL AFTER ref_mode",
      'extra_body_json' => "TEXT NOT NULL AFTER extra_headers_json",
      'custom_request_template' => "LONGTEXT NOT NULL AFTER extra_body_json",
      'custom_image_path' => "VARCHAR(255) NOT NULL DEFAULT '' AFTER custom_request_template",
      'custom_text_path' => "VARCHAR(255) NOT NULL DEFAULT '' AFTER custom_image_path",
      'secondary_enabled' => "TINYINT(1) NOT NULL DEFAULT 0 AFTER custom_text_path",
      'secondary_provider' => "VARCHAR(100) NOT NULL DEFAULT '' AFTER secondary_enabled",
      'secondary_protocol' => "VARCHAR(40) NOT NULL DEFAULT 'openai_images' AFTER secondary_provider",
      'secondary_model' => "VARCHAR(200) NOT NULL DEFAULT '' AFTER secondary_protocol",
      'secondary_base_url' => "VARCHAR(500) NOT NULL DEFAULT '' AFTER secondary_model",
      'secondary_api_key_enc' => "TEXT NOT NULL AFTER secondary_base_url",
      'secondary_api_key_hint' => "VARCHAR(32) NOT NULL DEFAULT '' AFTER secondary_api_key_enc",
      'secondary_auth_header' => "VARCHAR(100) NOT NULL DEFAULT '' AFTER secondary_api_key_hint",
      'secondary_auth_prefix' => "VARCHAR(40) NOT NULL DEFAULT '' AFTER secondary_auth_header",
      'secondary_ref_mode' => "VARCHAR(40) NOT NULL DEFAULT 'auto' AFTER secondary_auth_prefix",
      'secondary_extra_body_json' => "TEXT NOT NULL AFTER secondary_ref_mode",
    ];
    $addedProtocol = false;
    foreach ($cols as $name => $def) {
      $st = $db->query("SHOW COLUMNS FROM ai_settings LIKE " . $db->quote($name))->fetchAll();
      if (empty($st)) {
        $db->exec("ALTER TABLE ai_settings ADD COLUMN `$name` $def");
        if ($name === 'protocol') $addedProtocol = true;
      }
    }
    if ($addedProtocol) {
      $row = $db->query('SELECT provider FROM ai_settings WHERE id = 1')->fetch();
      $prov = strtolower((string)($row['provider'] ?? ''));
      $proto = match ($prov) {
        'openai' => 'openai_images',
        'openrouter' => 'openai_chat',
        default => 'gemini_native',
      };
      $up = $db->prepare('UPDATE ai_settings SET protocol = ? WHERE id = 1');
      $up->execute([$proto]);
    }
  } catch (Throwable $e) {}
}

// One-time cleanup: remove old user-account access columns/table in favor of daily quota + usage codes.
function migrate_ai_quota_cleanup_once(): void {
  try {
    $db = pdo();
    foreach (['require_auth', 'allow_registration'] as $col) {
      $st = $db->query("SHOW COLUMNS FROM ai_settings LIKE " . $db->quote($col))->fetchAll();
      if (!empty($st)) {
        $db->exec("ALTER TABLE ai_settings DROP COLUMN `$col`");
      }
    }
    $db->exec("DROP TABLE IF EXISTS users");
  } catch (Throwable $e) {}
}

function inline_schema(): string {
  return <<<SQL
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
  reset_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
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
CREATE TABLE IF NOT EXISTS ai_daily_usage (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  usage_date DATE NOT NULL,
  ip_address VARCHAR(45) NOT NULL DEFAULT '',
  visitor_id VARCHAR(64) NOT NULL DEFAULT '',
  device_token VARCHAR(64) NOT NULL DEFAULT '',
  used_count INT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_date_ip (usage_date, ip_address),
  INDEX idx_date_visitor (usage_date, visitor_id),
  INDEX idx_date_token (usage_date, device_token)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS ai_usage_codes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  note VARCHAR(120) NOT NULL DEFAULT '',
  total_credits INT UNSIGNED NOT NULL,
  remaining_credits INT UNSIGNED NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  wallet_id VARCHAR(64) NOT NULL DEFAULT '',
  redeemed_at DATETIME NULL,
  redeemed_by_ip VARCHAR(45) NOT NULL DEFAULT '',
  redeemed_by_visitor VARCHAR(64) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_wallet_active (wallet_id, is_active, remaining_credits),
  INDEX idx_visitor_active (redeemed_by_visitor, is_active, remaining_credits),
  INDEX idx_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL;
}
