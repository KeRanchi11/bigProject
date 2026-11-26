<?php
// Input validators. PHP 8.1 compatible.
declare(strict_types=1);

const VISITOR_RE = '/^[A-Za-z0-9_\-]{8,64}$/';
const ALLOWED_CATEGORIES = ['نئون', 'سردر فروشگاه', 'حروف برجسته', 'بیلبورد'];
const ALLOWED_SORTS = ['new', 'popular'];
const ALLOWED_PALETTES = ['ember', 'ocean', 'forest', 'violet', 'gold', 'rose', 'teal', 'midnight'];

function valid_categories(mixed $v, int $maxCount = 20): bool {
  $arr = is_string($v) ? json_decode($v, true) : $v;
  if (!is_array($arr) || $arr === [] || count($arr) > $maxCount) return false;
  foreach ($arr as $c) {
    if (!is_string($c)) return false;
    $c = trim($c);
    if ($c === '' || mb_strlen($c) > 60) return false;
  }
  return true;
}

function valid_visitor(?string $id): bool {
  return is_string($id) && (bool)preg_match(VISITOR_RE, $id);
}

function valid_project_id(?string $id): bool {
  return is_string($id) && $id !== '' && strlen($id) <= 64 && (bool)preg_match('/^[A-Za-z0-9_\-]+$/u', $id);
}

function clean_str(mixed $v, int $max = 500): string {
  if (!is_string($v)) return '';
  $v = trim($v);
  // strip control chars, keep Persian/unicode
  $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v);
  if ($v === null) $v = '';
  if (mb_strlen($v) > $max) $v = mb_substr($v, 0, $max);
  return $v;
}

function clean_url(mixed $v, int $max = 2000): string {
  $s = clean_str($v, $max);
  if ($s === '') return '';
  // Allow relative uploads/fonts + https http. Block javascript:/data: to prevent XSS.
  if (str_starts_with($s, '/uploads/') || str_starts_with($s, '/fonts/')) return $s;
  if (str_starts_with($s, 'https://') || str_starts_with($s, 'http://')) {
    if (preg_match('/^https?:\/\/[^\s<>"\']+$/u', $s)) return $s;
    return '';
  }
  return '';
}

function as_bool(mixed $v): int {
  return $v ? 1 : 0;
}

function page_int(mixed $v, int $def, int $min, int $max): int {
  $n = (int)$v;
  if ($n < $min) return $def;
  if ($n > $max) return $max;
  return $n;
}

function get_client_ip(): string {
  $headers = ['HTTP_CF_CONNECTING_IP', 'HTTP_X_REAL_IP', 'HTTP_X_FORWARDED_FOR', 'REMOTE_ADDR'];
  foreach ($headers as $k) {
    if (!empty($_SERVER[$k])) {
      $ip = trim(explode(',', (string)$_SERVER[$k])[0]);
      if (filter_var($ip, FILTER_VALIDATE_IP)) {
        if ($ip === '::1' || $ip === 'localhost') return '127.0.0.1';
        return $ip;
      }
    }
  }
  $ip = (string)($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
  if ($ip === '::1' || $ip === 'localhost') return '127.0.0.1';
  return $ip;
}
