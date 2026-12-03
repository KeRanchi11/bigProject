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

function normalize_usage_code(mixed $v): string {
  if (!is_string($v) && !is_numeric($v)) return '';
  $s = trim((string)$v);
  $fa = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹','٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
  $en = ['0','1','2','3','4','5','6','7','8','9','0','1','2','3','4','5','6','7','8','9'];
  $s = str_replace($fa, $en, $s);
  $s = (string)preg_replace('/\s+/', '', $s);
  return strtoupper($s);
}

function valid_usage_code(string $code): bool {
  return (bool)preg_match('/^[A-Z0-9\-_]{4,32}$/', $code);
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

function clean_css_color(mixed $v): string {
  if (!is_string($v)) return '';
  $s = trim($v);
  if ($s === '' || $s === 'transparent') return $s;
  if (preg_match('/^#[0-9a-fA-F]{3,8}$/', $s)) return $s;
  if (preg_match('/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/', $s)) return $s;
  if (in_array($s, ['var(--acc)', 'var(--acc2)', 'var(--ink)', 'var(--mut)', 'var(--bg)', 'var(--card)', 'var(--line)'], true)) return $s;
  return '';
}

function clamp_float(mixed $v, float $min, float $max, float $def): float {
  if (!is_numeric($v)) return $def;
  $n = (float)$v;
  if (!is_finite($n)) return $def;
  return max($min, min($max, round($n, 2)));
}

function clean_live_design(mixed $raw): ?string {
  $data = is_string($raw) ? json_decode($raw, true) : $raw;
  if (!is_array($data)) return null;

  $allowedSections = ['header', 'hero', 'slider', 'gallery', 'ai-design', 'about', 'contact', 'footer', 'price', 'fonts'];
  $allowedAligns = ['', 'right', 'center', 'left'];

  $customOut = [];
  $rawCustom = $data['customElements'] ?? [];
  if (is_array($rawCustom)) {
    foreach ($rawCustom as $el) {
      if (!is_array($el)) continue;
      $id = clean_str($el['id'] ?? '', 80);
      if ($id === '' || !preg_match('/^[A-Za-z0-9_.\-]{1,80}$/', $id)) continue;
      $type = (string)($el['type'] ?? '');
      if ($type !== 'text' && $type !== 'icon') continue;
      $section = (string)($el['section'] ?? 'hero');
      if (!in_array($section, $allowedSections, true)) $section = 'hero';

      $item = [
        'id' => $id,
        'type' => $type,
        'section' => $section,
        'xPct' => clamp_float($el['xPct'] ?? 50, -50, 150, 50),
        'yPx' => clamp_float($el['yPx'] ?? 40, -500, 10000, 40),
        'width' => isset($el['width']) && is_numeric($el['width']) ? clamp_float($el['width'], 16, 2000, 200) : null,
        'height' => isset($el['height']) && is_numeric($el['height']) ? clamp_float($el['height'], 16, 2000, 40) : null,
        'rotation' => clamp_float($el['rotation'] ?? 0, -360, 360, 0),
        'zIndex' => (int)clamp_float($el['zIndex'] ?? 25, 1, 45, 25),
        'color' => clean_css_color($el['color'] ?? ''),
        'bgColor' => clean_css_color($el['bgColor'] ?? ''),
        'glow' => !empty($el['glow']),
        'opacity' => clamp_float($el['opacity'] ?? 1, 0.05, 1, 1),
      ];

      if ($type === 'text') {
        $align = (string)($el['textAlign'] ?? 'center');
        $fontFam = clean_str($el['fontFamily'] ?? '', 60);
        if (!preg_match('/^[A-Za-z0-9 _\-]{0,60}$/', $fontFam)) $fontFam = '';
        $item['text'] = clean_str($el['text'] ?? '', 2000);
        $item['fontSize'] = clamp_float($el['fontSize'] ?? 20, 8, 240, 20);
        $item['fontWeight'] = (int)clamp_float($el['fontWeight'] ?? 700, 100, 900, 700);
        $item['textAlign'] = in_array($align, $allowedAligns, true) ? $align : 'center';
        $item['fontFamily'] = $fontFam;
      } else {
        $iconName = clean_str($el['iconName'] ?? 'Sparkles', 50);
        if (!preg_match('/^[A-Za-z0-9]{1,50}$/', $iconName)) $iconName = 'Sparkles';
        $item['iconName'] = $iconName;
        $item['size'] = clamp_float($el['size'] ?? 40, 8, 400, 40);
        $item['strokeWidth'] = clamp_float($el['strokeWidth'] ?? 2, 0.5, 5, 2);
      }

      $customOut[] = $item;
      if (count($customOut) >= 150) break;
    }
  }

  $overridesOut = [];
  $rawOverrides = $data['overrides'] ?? [];
  if (is_array($rawOverrides)) {
    foreach ($rawOverrides as $k => $ov) {
      if (!is_string($k) || !preg_match('/^[A-Za-z0-9_.\-]{1,80}$/', $k)) continue;
      if (!is_array($ov)) continue;

      $cleanOv = [];
      if (!empty($ov['deleted'])) $cleanOv['deleted'] = true;
      if (isset($ov['offsetX']) && is_numeric($ov['offsetX']) && (float)$ov['offsetX'] != 0.0) {
        $cleanOv['offsetX'] = clamp_float($ov['offsetX'], -2000, 2000, 0);
      }
      if (isset($ov['offsetY']) && is_numeric($ov['offsetY']) && (float)$ov['offsetY'] != 0.0) {
        $cleanOv['offsetY'] = clamp_float($ov['offsetY'], -2000, 2000, 0);
      }
      if (isset($ov['width']) && is_numeric($ov['width'])) {
        $cleanOv['width'] = clamp_float($ov['width'], 16, 2000, 120);
      }
      if (isset($ov['height']) && is_numeric($ov['height'])) {
        $cleanOv['height'] = clamp_float($ov['height'], 16, 2000, 40);
      }
      if (isset($ov['rotation']) && is_numeric($ov['rotation']) && (float)$ov['rotation'] != 0.0) {
        $cleanOv['rotation'] = clamp_float($ov['rotation'], -360, 360, 0);
      }
      if (isset($ov['fontSize']) && is_numeric($ov['fontSize'])) {
        $cleanOv['fontSize'] = clamp_float($ov['fontSize'], 8, 240, 16);
      }
      if (isset($ov['fontWeight']) && is_numeric($ov['fontWeight'])) {
        $cleanOv['fontWeight'] = (int)clamp_float($ov['fontWeight'], 100, 900, 700);
      }
      if (isset($ov['color'])) {
        $c = clean_css_color($ov['color']);
        if ($c !== '') $cleanOv['color'] = $c;
      }
      if (isset($ov['bgColor'])) {
        $bg = clean_css_color($ov['bgColor']);
        if ($bg !== '') $cleanOv['bgColor'] = $bg;
      }
      if (isset($ov['textAlign']) && in_array((string)$ov['textAlign'], $allowedAligns, true) && $ov['textAlign'] !== '') {
        $cleanOv['textAlign'] = (string)$ov['textAlign'];
      }
      if (isset($ov['opacity']) && is_numeric($ov['opacity']) && (float)$ov['opacity'] < 1.0) {
        $cleanOv['opacity'] = clamp_float($ov['opacity'], 0.05, 1, 1);
      }
      if (array_key_exists('glow', $ov) && $ov['glow'] !== null) {
        $cleanOv['glow'] = (bool)$ov['glow'];
      }
      if (isset($ov['fontFamily']) && is_string($ov['fontFamily'])) {
        $ff = clean_str($ov['fontFamily'], 60);
        if ($ff !== '' && preg_match('/^[A-Za-z0-9 _\-]{1,60}$/', $ff)) $cleanOv['fontFamily'] = $ff;
      }
      if (isset($ov['iconName']) && is_string($ov['iconName'])) {
        $in = clean_str($ov['iconName'], 50);
        if ($in !== '' && preg_match('/^[A-Za-z0-9]{1,50}$/', $in)) $cleanOv['iconName'] = $in;
      }
      if (isset($ov['size']) && is_numeric($ov['size'])) {
        $cleanOv['size'] = clamp_float($ov['size'], 8, 400, 20);
      }
      if (isset($ov['strokeWidth']) && is_numeric($ov['strokeWidth'])) {
        $cleanOv['strokeWidth'] = clamp_float($ov['strokeWidth'], 0.5, 5, 2);
      }

      if ($cleanOv !== []) {
        $overridesOut[$k] = $cleanOv;
        if (count($overridesOut) >= 300) break;
      }
    }
  }

  $out = [
    'customElements' => $customOut,
    'overrides' => $overridesOut === [] ? new stdClass() : $overridesOut,
  ];
  $json = json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  if ($json === false || mb_strlen($json) > 200000) return null;
  return $json;
}
