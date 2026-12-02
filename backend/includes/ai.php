<?php
// Image-Generation AI Sign Designer service.
// Supports any OpenAI-compatible Images API (e.g. GPT Image 2.5 / 2.6, DALL-E, Flux),
// Multimodal Image-Output Chat APIs (e.g. OpenRouter), and Google Gemini Image models.
// Pure PHP 8.1+ (cURL + OpenSSL + GD/Imagick), zero Composer dependencies.
declare(strict_types=1);

const AI_PROTOCOLS = ['openai_images', 'openai_chat', 'gemini_native'];
const AI_MAX_REFERENCES = 2;
const AI_MAX_GENERATED_FILES = 60;
const AI_REF_MAX_WIDTH = 512;

function ai_protocol_default_base(string $protocol): string {
  return match ($protocol) {
    'gemini_native' => 'https://generativelanguage.googleapis.com/v1beta',
    default => 'https://api.openai.com/v1',
  };
}

function ai_app_secret(): string {
  $cfg = load_config();
  $configured = (string)($cfg['ai_secret'] ?? getenv('AI_SECRET_KEY') ?: '');
  if ($configured !== '') {
    return hash('sha256', $configured, true);
  }
  $dir = schema_storage_dir();
  $file = $dir . '/.ai_secret';
  if (is_file($file)) {
    $raw = @file_get_contents($file);
    if (is_string($raw) && strlen(trim($raw)) >= 32) {
      return hash('sha256', trim($raw), true);
    }
  }
  $secret = bin2hex(random_bytes(32));
  @file_put_contents($file, $secret . "\n", LOCK_EX);
  @chmod($file, 0600);
  return hash('sha256', $secret, true);
}

function ai_encrypt_key(string $plain): string {
  $plain = trim($plain);
  if ($plain === '') return '';
  $key = ai_app_secret();
  if (function_exists('openssl_encrypt') && in_array('aes-256-gcm', openssl_get_cipher_methods(), true)) {
    $iv = random_bytes(12);
    $tag = '';
    $cipher = openssl_encrypt($plain, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, '', 16);
    if ($cipher !== false && strlen($tag) === 16) {
      return 'v1:' . base64_encode($iv . $tag . $cipher);
    }
  }
  if (function_exists('openssl_encrypt')) {
    $iv = random_bytes(16);
    $cipher = openssl_encrypt($plain, 'aes-256-cbc', $key, OPENSSL_RAW_DATA, $iv);
    if ($cipher !== false) {
      $mac = hash_hmac('sha256', $iv . $cipher, $key, true);
      return 'v2:' . base64_encode($iv . $mac . $cipher);
    }
  }
  throw new RuntimeException('openssl_unavailable');
}

function ai_decrypt_key(string $stored): string {
  $stored = trim($stored);
  if ($stored === '') return '';
  $key = ai_app_secret();
  if (str_starts_with($stored, 'v1:')) {
    $bin = base64_decode(substr($stored, 3), true);
    if (!is_string($bin) || strlen($bin) <= 28) return '';
    $iv = substr($bin, 0, 12);
    $tag = substr($bin, 12, 16);
    $cipher = substr($bin, 28);
    $out = openssl_decrypt($cipher, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag);
    return is_string($out) ? $out : '';
  }
  if (str_starts_with($stored, 'v2:')) {
    $bin = base64_decode(substr($stored, 3), true);
    if (!is_string($bin) || strlen($bin) <= 48) return '';
    $iv = substr($bin, 0, 16);
    $mac = substr($bin, 16, 32);
    $cipher = substr($bin, 48);
    $calc = hash_hmac('sha256', $iv . $cipher, $key, true);
    if (!hash_equals($mac, $calc)) return '';
    $out = openssl_decrypt($cipher, 'aes-256-cbc', $key, OPENSSL_RAW_DATA, $iv);
    return is_string($out) ? $out : '';
  }
  return '';
}

function ai_mask_key(string $plain): string {
  $plain = trim($plain);
  $len = strlen($plain);
  if ($len === 0) return '';
  if ($len <= 8) return str_repeat('•', $len);
  return substr($plain, 0, 4) . '••••' . substr($plain, -4);
}

function ai_valid_api_key(string $key): bool {
  return strlen($key) >= 4 && strlen($key) <= 512 && (bool)preg_match('/^[\x21-\x7E]+$/', $key);
}

function ai_parse_imported_key(string $raw): array {
  $raw = trim((string)preg_replace('/^\xEF\xBB\xBF/', '', $raw));
  if ($raw === '' || strlen($raw) > 65536) {
    json_err('invalid_key_file', 400);
  }
  $key = '';
  $protocol = null;
  $model = null;
  $baseUrl = null;

  $json = json_decode($raw, true);
  if (is_array($json)) {
    foreach (['apiKey', 'api_key', 'key', 'token', 'OPENAI_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_API_KEY', 'OPENROUTER_API_KEY', 'AI_API_KEY'] as $cand) {
      if (!empty($json[$cand]) && is_string($json[$cand])) {
        $key = trim($json[$cand]);
        if ($cand === 'GEMINI_API_KEY' || $cand === 'GOOGLE_API_KEY') $protocol = 'gemini_native';
        elseif ($cand === 'OPENROUTER_API_KEY') $protocol = 'openai_chat';
        elseif ($cand === 'OPENAI_API_KEY') $protocol = 'openai_images';
        break;
      }
    }
    if (!empty($json['protocol']) && is_string($json['protocol']) && in_array($json['protocol'], AI_PROTOCOLS, true)) {
      $protocol = $json['protocol'];
    }
    if (!empty($json['model']) && is_string($json['model'])) {
      $model = clean_str($json['model'], 200);
    }
    if (!empty($json['baseUrl']) && is_string($json['baseUrl'])) {
      $baseUrl = clean_url($json['baseUrl'], 500);
    } elseif (!empty($json['base_url']) && is_string($json['base_url'])) {
      $baseUrl = clean_url($json['base_url'], 500);
    }
  }

  if ($key === '') {
    $lines = preg_split('/\r\n|\r|\n/', $raw) ?: [];
    $envKeys = ['OPENAI_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_API_KEY', 'OPENROUTER_API_KEY', 'AI_API_KEY', 'API_KEY'];
    foreach ($lines as $line) {
      $line = trim($line);
      if ($line === '' || str_starts_with($line, '#')) continue;
      if (preg_match('/^(?:export\s+)?([A-Za-z0-9_]+)\s*=\s*(.+)$/', $line, $m)) {
        $kName = strtoupper($m[1]);
        $val = trim($m[2]);
        if ((str_starts_with($val, '"') && str_ends_with($val, '"')) || (str_starts_with($val, "'") && str_ends_with($val, "'"))) {
          $val = substr($val, 1, -1);
        }
        $val = trim($val);
        if (in_array($kName, $envKeys, true) && $val !== '') {
          $key = $val;
          if ($kName === 'GEMINI_API_KEY' || $kName === 'GOOGLE_API_KEY') $protocol ??= 'gemini_native';
          elseif ($kName === 'OPENROUTER_API_KEY') $protocol ??= 'openai_chat';
          elseif ($kName === 'OPENAI_API_KEY') $protocol ??= 'openai_images';
        } elseif ($kName === 'AI_PROTOCOL' && in_array(strtolower($val), AI_PROTOCOLS, true)) {
          $protocol = strtolower($val);
        } elseif ($kName === 'AI_MODEL' && $val !== '') {
          $model = clean_str($val, 200);
        } elseif ($kName === 'AI_BASE_URL' && $val !== '') {
          $baseUrl = clean_url($val, 500);
        }
      }
    }
  }

  if ($key === '') {
    $lines = preg_split('/\r\n|\r|\n/', $raw) ?: [];
    foreach ($lines as $line) {
      $line = trim($line);
      if ($line === '' || str_starts_with($line, '#')) continue;
      $key = $line;
      break;
    }
  }

  if (!ai_valid_api_key($key)) {
    json_err('invalid_api_key', 400);
  }
  if ($protocol === null) {
    if (str_starts_with($key, 'AIza')) $protocol = 'gemini_native';
    elseif (str_starts_with($key, 'sk-or-')) $protocol = 'openai_chat';
  }

  return [
    'key' => $key,
    'protocol' => $protocol,
    'model' => $model,
    'baseUrl' => $baseUrl,
  ];
}

function ai_get_settings_row(PDO $db): array {
  $r = $db->query('SELECT * FROM ai_settings WHERE id = 1 LIMIT 1')->fetch();
  if (!$r) {
    return [
      'id' => 1,
      'enabled' => 1,
      'provider' => 'openai',
      'protocol' => 'openai_images',
      'model' => 'gpt-image-2.6',
      'base_url' => '',
      'api_key_enc' => '',
      'api_key_hint' => '',
      'daily_limit' => 20,
      'updated_at' => '',
    ];
  }
  return $r;
}

function ai_is_configured_row(array $r): bool {
  if ((int)($r['enabled'] ?? 1) !== 1) return false;
  if (trim((string)($r['model'] ?? '')) === '') return false;
  return ai_decrypt_key((string)($r['api_key_enc'] ?? '')) !== '';
}

function ai_settings_for_admin(array $r): array {
  $plain = ai_decrypt_key((string)($r['api_key_enc'] ?? ''));
  $hasKey = $plain !== '';
  $protocol = in_array((string)($r['protocol'] ?? ''), AI_PROTOCOLS, true) ? (string)$r['protocol'] : 'openai_images';
  return [
    'enabled' => (int)($r['enabled'] ?? 1) === 1,
    'protocol' => $protocol,
    'model' => (string)($r['model'] ?? ''),
    'baseUrl' => (string)($r['base_url'] ?? ''),
    'defaultBaseUrl' => ai_protocol_default_base($protocol),
    'hasKey' => $hasKey,
    'keyHint' => $hasKey ? ((string)($r['api_key_hint'] ?? '') ?: ai_mask_key($plain)) : '',
    'dailyLimit' => (int)($r['daily_limit'] ?? 20),
    'configured' => ai_is_configured_row($r),
    'updatedAt' => (string)($r['updated_at'] ?? ''),
  ];
}

function ai_build_stage_config(array $row): array {
  $proto = in_array((string)($row['protocol'] ?? ''), AI_PROTOCOLS, true) ? (string)$row['protocol'] : 'openai_images';
  $base = rtrim((string)($row['base_url'] ?? ''), '/');
  if ($base === '') $base = ai_protocol_default_base($proto);
  return [
    'protocol' => $proto,
    'model' => trim((string)($row['model'] ?? '')),
    'baseUrl' => $base,
    'apiKey' => ai_decrypt_key((string)($row['api_key_enc'] ?? '')),
  ];
}

function ai_build_endpoint_url(string $baseUrl, string $suffix, string $model): string {
  $base = rtrim(trim($baseUrl), '/');
  if (str_contains($base, '{{model}}')) {
    return str_replace('{{model}}', rawurlencode($model), $base);
  }
  $resolvedSuffix = str_replace('{{model}}', rawurlencode($model), $suffix);
  if ($resolvedSuffix === '') return $base;
  foreach (['/chat/completions', '/images/generations', '/images/edits', ':generateContent', '/models'] as $tail) {
    if (str_ends_with(strtolower($base), strtolower($tail))) {
      return $base;
    }
  }
  return $base . $resolvedSuffix;
}

function ai_build_headers(array $cfg, array $extra = []): array {
  $headers = $extra;
  $apiKey = (string)($cfg['apiKey'] ?? '');
  if ($apiKey !== '') {
    $headers[] = ($cfg['protocol'] === 'gemini_native')
      ? ('x-goog-api-key: ' . $apiKey)
      : ('Authorization: Bearer ' . $apiKey);
  }
  $headers[] = 'Expect:';
  return $headers;
}

function ai_http_request(string $method, string $url, array $headers = [], mixed $body = null, int $timeout = 90): array {
  if (!function_exists('curl_init')) {
    return ['status' => 0, 'body' => '', 'error' => 'curl_unavailable'];
  }
  $ch = curl_init($url);
  if ($ch === false) {
    return ['status' => 0, 'body' => '', 'error' => 'curl_init_failed'];
  }
  $opts = [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_HTTP_VERSION => CURL_HTTP_VERSION_1_1,
    CURLOPT_CONNECTTIMEOUT => 15,
    CURLOPT_TIMEOUT => $timeout,
    CURLOPT_SSL_VERIFYPEER => true,
    CURLOPT_SSL_VERIFYHOST => 2,
    CURLOPT_HTTPHEADER => $headers,
    CURLOPT_CUSTOMREQUEST => strtoupper($method),
  ];
  if ($body !== null) {
    $opts[CURLOPT_POSTFIELDS] = $body;
  }
  curl_setopt_array($ch, $opts);
  $resp = curl_exec($ch);
  $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
  $err = curl_error($ch);
  curl_close($ch);
  return [
    'status' => $status,
    'body' => is_string($resp) ? $resp : '',
    'error' => $err !== '' ? clean_str($err, 120) : '',
  ];
}

function ai_encode_reference_jpeg(string $filePath): ?string {
  if (!is_file($filePath)) return null;
  $info = @getimagesize($filePath);
  if ($info === false) return null;
  $mime = (string)($info['mime'] ?? '');

  if (extension_loaded('gd')) {
    $src = gd_load_image($filePath, $mime);
    if ($src instanceof GdImage) {
      $oriented = gd_auto_orient($src, $filePath, $mime);
      if ($oriented !== $src) {
        imagedestroy($src);
        $src = $oriented;
      }
      $resized = gd_resize_proportional($src, AI_REF_MAX_WIDTH);
      $w = imagesx($resized);
      $h = imagesy($resized);
      $flat = imagecreatetruecolor($w, $h);
      $bg = imagecolorallocate($flat, 18, 16, 20);
      imagefilledrectangle($flat, 0, 0, $w, $h, $bg);
      imagealphablending($flat, true);
      imagecopy($flat, $resized, 0, 0, 0, 0, $w, $h);
      if ($resized !== $src) imagedestroy($resized);
      imagedestroy($src);
      ob_start();
      imagejpeg($flat, null, 76);
      $bytes = ob_get_clean();
      imagedestroy($flat);
      if (is_string($bytes) && $bytes !== '') return $bytes;
    }
  }

  if (extension_loaded('imagick') && class_exists('Imagick')) {
    try {
      $im = new Imagick($filePath);
      imagick_auto_orient($im);
      $im->stripImage();
      [$w, $h] = img_proportional_size($im->getImageWidth(), $im->getImageHeight(), AI_REF_MAX_WIDTH);
      if ($w !== $im->getImageWidth()) {
        $im->resizeImage($w, $h, Imagick::FILTER_LANCZOS, 1, false);
      }
      $im->setImageBackgroundColor(new ImagickPixel('#121014'));
      $im = $im->mergeImageLayers(Imagick::LAYERMETHOD_FLATTEN);
      $im->setImageFormat('jpeg');
      $im->setImageCompressionQuality(76);
      $bytes = $im->getImageBlob();
      $im->clear();
      if (is_string($bytes) && $bytes !== '') return $bytes;
    } catch (Throwable $e) {}
  }

  return null;
}

function ai_resolve_upload_file(string $urlPath): ?string {
  if (!str_starts_with($urlPath, '/uploads/')) return null;
  $upDir = realpath(uploads_dir());
  if ($upDir === false) return null;
  $candidate = realpath($upDir . DIRECTORY_SEPARATOR . basename($urlPath));
  if ($candidate === false || !is_file($candidate)) return null;
  if (!str_starts_with($candidate, $upDir . DIRECTORY_SEPARATOR)) return null;
  return $candidate;
}

function ai_select_reference_projects(PDO $db, string $prompt): array {
  $all = $db->query('SELECT * FROM projects ORDER BY featured DESC, likes_count DESC, sort_order ASC, created_at DESC LIMIT 40')->fetchAll();
  $tokens = array_values(array_filter(preg_split('/[\s،,.;:!?]+/u', mb_strtolower($prompt)) ?: [], static fn($w) => mb_strlen($w) >= 2));
  $scored = [];
  foreach ($all as $idx => $row) {
    $score = (int)$row['featured'] * 6 + min(5, (int)$row['likes_count']);
    $hay = mb_strtolower((string)$row['title'] . ' ' . (string)$row['category'] . ' ' . (string)($row['tags'] ?? ''));
    foreach ($tokens as $tok) {
      if (mb_stripos($hay, $tok) !== false) $score += 10;
    }
    $scored[] = ['score' => $score, 'idx' => $idx, 'row' => $row];
  }
  usort($scored, static fn($a, $b) => $b['score'] <=> $a['score'] ?: $a['idx'] <=> $b['idx']);

  $refs = [];
  foreach ($scored as $item) {
    $r = $item['row'];
    $file = ai_resolve_upload_file((string)$r['image']);
    if ($file === null && !empty($r['thumbnail_url'])) {
      $file = ai_resolve_upload_file((string)$r['thumbnail_url']);
    }
    if ($file === null) continue;
    $jpeg = ai_encode_reference_jpeg($file);
    if ($jpeg === null) continue;
    $tags = json_decode((string)($r['tags'] ?? '[]'), true);
    $refs[] = [
      'id' => (string)$r['id'],
      'title' => (string)$r['title'],
      'category' => (string)$r['category'],
      'tags' => is_array($tags) ? $tags : [],
      'jpeg' => $jpeg,
      'base64' => base64_encode($jpeg),
    ];
    if (count($refs) >= AI_MAX_REFERENCES) break;
  }
  return $refs;
}

function ai_build_image_prompt(string $userPrompt, array $refs): string {
  $parts = [];
  $parts[] = 'Create a realistic, high-detail architectural photograph of a custom fabricated commercial sign for Tablosazi Maleki (تابلوسازی ملکی).';
  if (!empty($refs)) {
    $refLines = [];
    foreach ($refs as $i => $r) {
      $tagStr = !empty($r['tags']) ? ' [' . implode(', ', $r['tags']) . ']' : '';
      $refLines[] = sprintf('#%d "%s" (%s%s)', $i + 1, $r['title'], $r['category'], $tagStr);
    }
    $parts[] = 'Draw visual craftsmanship, lighting glow quality, 3D letter depth, and material finish inspiration from these workshop portfolio projects: '
      . implode(' | ', $refLines)
      . '. Produce a brand-new original sign design inspired by the workshop style without copying any reference verbatim.';
  }
  $parts[] = 'Client Request: ' . $userPrompt;
  $parts[] = 'Ensure clean, legible lettering, realistic storefront or interior wall mounting, natural ambient reflections, and authentic signage fabrication materials (channel letters, neon flex, acrylic, brushed metal, LED lighting).';
  return implode("\n\n", $parts);
}

function ai_extract_error_detail(string $body, string $apiKey): string {
  $j = json_decode($body, true);
  $msg = '';
  if (is_array($j)) {
    $msg = $j['error']['message'] ?? ($j['message'] ?? ($j['msg'] ?? ($j['error'] ?? '')));
    if (is_array($msg)) $msg = json_encode($msg, JSON_UNESCAPED_UNICODE);
  }
  if (!is_string($msg) || $msg === '') {
    $msg = trim(strip_tags($body));
  }
  if ($apiKey !== '') {
    $msg = str_replace($apiKey, '[REDACTED]', $msg);
  }
  $msg = (string)preg_replace('/(AIza[A-Za-z0-9_\-]{8,}|sk-[A-Za-z0-9_\-]{8,})/', '[REDACTED]', $msg);
  return clean_str($msg, 260);
}

function ai_download_remote_image(string $url): ?string {
  if (!preg_match('#^https?://#i', $url)) return null;
  $res = ai_http_request('GET', $url, ['Accept: image/*'], null, 30);
  if ($res['status'] < 200 || $res['status'] >= 300 || $res['body'] === '') return null;
  if (strlen($res['body']) > 15 * 1024 * 1024) return null;
  return $res['body'];
}

function ai_decode_data_url(string $dataUrl): ?string {
  if (preg_match('#^data:image/(?:png|jpeg|jpg|webp|gif);base64,(.+)$#is', $dataUrl, $m)) {
    $bin = base64_decode(preg_replace('/\s+/', '', $m[1]), true);
    return is_string($bin) && $bin !== '' ? $bin : null;
  }
  return null;
}

function ai_find_image_deep(mixed $node, int $depth = 0): ?string {
  if ($depth > 7 || !is_array($node)) return null;
  foreach (['b64_json', 'image_base64', 'base64'] as $k) {
    if (!empty($node[$k]) && is_string($node[$k])) {
      $dec = base64_decode((string)$node[$k], true);
      if (is_string($dec) && strlen($dec) > 100) return $dec;
    }
  }
  foreach (['image_url', 'url', 'image'] as $k) {
    if (!empty($node[$k])) {
      if (is_string($node[$k])) {
        $v = $node[$k];
        if (str_starts_with($v, 'data:image/')) {
          $dec = ai_decode_data_url($v);
          if ($dec !== null) return $dec;
        } elseif (preg_match('#^https?://#i', $v)) {
          $dl = ai_download_remote_image($v);
          if ($dl !== null) return $dl;
        }
      } elseif (is_array($node[$k])) {
        $found = ai_find_image_deep($node[$k], $depth + 1);
        if ($found !== null) return $found;
      }
    }
  }
  foreach ($node as $v) {
    if (is_array($v)) {
      $found = ai_find_image_deep($v, $depth + 1);
      if ($found !== null) return $found;
    }
  }
  return null;
}

function ai_call_openai_images(array $cfg, string $prompt, array $refs): array {
  $tmpFiles = [];
  try {
    // 1. Try /images/edits multipart when portfolio reference images are present
    if (!empty($refs) && class_exists('CURLFile')) {
      $editUrl = ai_build_endpoint_url($cfg['baseUrl'], '/images/edits', $cfg['model']);
      $post = [
        'model' => $cfg['model'],
        'prompt' => mb_substr($prompt, 0, 32000),
        'size' => '1024x1024',
      ];
      foreach ($refs as $idx => $r) {
        $tmp = tempnam(sys_get_temp_dir(), 'airef_');
        if ($tmp === false) continue;
        $jpgPath = $tmp . '.jpg';
        @rename($tmp, $jpgPath);
        file_put_contents($jpgPath, $r['jpeg']);
        $tmpFiles[] = $jpgPath;
        $post[$idx === 0 && count($refs) === 1 ? 'image' : "image[$idx]"] = new CURLFile($jpgPath, 'image/jpeg', "ref_{$idx}.jpg");
      }
      $res = ai_http_request('POST', $editUrl, ai_build_headers($cfg), $post, 90);
      if ($res['status'] >= 200 && $res['status'] < 300) {
        $j = json_decode($res['body'], true);
        $bytes = ai_find_image_deep($j);
        if (is_string($bytes) && $bytes !== '') {
          return ['ok' => true, 'bytes' => $bytes];
        }
      }
    }

    // 2. Fallback / primary /images/generations endpoint
    $genUrl = ai_build_endpoint_url($cfg['baseUrl'], '/images/generations', $cfg['model']);
    $headers = ai_build_headers($cfg, ['Content-Type: application/json']);
    $payload = [
      'model' => $cfg['model'],
      'prompt' => mb_substr($prompt, 0, 32000),
      'n' => 1,
      'size' => '1024x1024',
    ];
    if (!empty($refs)) {
      $withRef = $payload;
      $withRef['image_url'] = 'data:image/jpeg;base64,' . $refs[0]['base64'];
      $res = ai_http_request('POST', $genUrl, $headers, json_encode($withRef, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), 90);
      if ($res['status'] >= 200 && $res['status'] < 300) {
        $bytes = ai_find_image_deep(json_decode($res['body'], true));
        if (is_string($bytes) && $bytes !== '') {
          return ['ok' => true, 'bytes' => $bytes];
        }
      }
      // Retry cleanly without image_url if the provider only accepts prompt on /images/generations (or reset on large body)
      if ($res['status'] === 0 || $res['status'] >= 400) {
        $res = ai_http_request('POST', $genUrl, $headers, json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), 90);
      }
    } else {
      $res = ai_http_request('POST', $genUrl, $headers, json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), 90);
    }

    if ($res['status'] < 200 || $res['status'] >= 300) {
      return ['ok' => false, 'status' => $res['status'], 'detail' => ai_extract_error_detail($res['body'], $cfg['apiKey']) ?: $res['error']];
    }
    $bytes = ai_find_image_deep(json_decode($res['body'], true));
    if (!is_string($bytes) || $bytes === '') {
      return ['ok' => false, 'status' => 502, 'detail' => 'no_image_returned'];
    }
    return ['ok' => true, 'bytes' => $bytes];
  } finally {
    foreach ($tmpFiles as $tf) {
      if (is_file($tf)) @unlink($tf);
    }
  }
}

function ai_call_openai_chat_image(array $cfg, string $prompt, array $refs): array {
  $url = ai_build_endpoint_url($cfg['baseUrl'], '/chat/completions', $cfg['model']);
  $headers = ai_build_headers($cfg, ['Content-Type: application/json']);
  $content = [];
  foreach ($refs as $i => $r) {
    $content[] = ['type' => 'text', 'text' => sprintf('Workshop portfolio reference #%d (%s):', $i + 1, $r['title'])];
    $content[] = ['type' => 'image_url', 'image_url' => ['url' => 'data:image/jpeg;base64,' . $r['base64']]];
  }
  $content[] = ['type' => 'text', 'text' => $prompt];

  $payload = [
    'model' => $cfg['model'],
    'modalities' => ['image', 'text'],
    'messages' => [['role' => 'user', 'content' => $content]],
  ];
  $res = ai_http_request('POST', $url, $headers, json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), 90);
  if ($res['status'] === 400 && str_contains($res['body'], 'modalities')) {
    unset($payload['modalities']);
    $res = ai_http_request('POST', $url, $headers, json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), 90);
  }
  if ($res['status'] < 200 || $res['status'] >= 300) {
    return ['ok' => false, 'status' => $res['status'], 'detail' => ai_extract_error_detail($res['body'], $cfg['apiKey']) ?: $res['error']];
  }
  $bytes = ai_find_image_deep(json_decode($res['body'], true));
  if (!is_string($bytes) || $bytes === '') {
    return ['ok' => false, 'status' => 502, 'detail' => 'no_image_returned'];
  }
  return ['ok' => true, 'bytes' => $bytes];
}

function ai_call_gemini_image(array $cfg, string $prompt, array $refs): array {
  $url = ai_build_endpoint_url($cfg['baseUrl'], '/models/{{model}}:generateContent', $cfg['model']);
  $headers = ai_build_headers($cfg, ['Content-Type: application/json']);
  $parts = [];
  foreach ($refs as $i => $r) {
    $parts[] = ['text' => sprintf('Workshop portfolio reference #%d (%s):', $i + 1, $r['title'])];
    $parts[] = ['inlineData' => ['mimeType' => 'image/jpeg', 'data' => $r['base64']]];
  }
  $parts[] = ['text' => $prompt];

  $payload = [
    'contents' => [['parts' => $parts]],
    'generationConfig' => ['responseModalities' => ['TEXT', 'IMAGE']],
  ];
  $res = ai_http_request('POST', $url, $headers, json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), 90);
  if ($res['status'] < 200 || $res['status'] >= 300) {
    return ['ok' => false, 'status' => $res['status'], 'detail' => ai_extract_error_detail($res['body'], $cfg['apiKey']) ?: $res['error']];
  }
  $j = json_decode($res['body'], true);
  foreach (($j['candidates'][0]['content']['parts'] ?? []) as $p) {
    $inline = $p['inlineData'] ?? ($p['inline_data'] ?? null);
    if (is_array($inline) && !empty($inline['data'])) {
      $dec = base64_decode((string)$inline['data'], true);
      if (is_string($dec) && $dec !== '') return ['ok' => true, 'bytes' => $dec];
    }
  }
  return ['ok' => false, 'status' => 502, 'detail' => 'no_image_returned'];
}

function ai_store_generated_image(string $rawBytes): array {
  $dir = uploads_dir() . '/ai';
  if (!is_dir($dir)) @mkdir($dir, 0755, true);
  $tmp = tempnam(sys_get_temp_dir(), 'aigen_');
  if ($tmp === false) json_err('write_failed', 500);
  try {
    file_put_contents($tmp, $rawBytes);
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = (string)$finfo->file($tmp);
    $map = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'];
    if (!isset($map[$mime])) json_err('bad_generated_image', 502);
    $info = @getimagesize($tmp);
    if ($info === false || (int)$info[0] < 64 || (int)$info[1] < 64) {
      json_err('bad_generated_image', 502);
    }
    $name = 'gen_' . date('Ymd_His') . '_' . bin2hex(random_bytes(5)) . '.' . $map[$mime];
    $dest = $dir . '/' . $name;
    if (!@copy($tmp, $dest)) json_err('write_failed', 500);
    @chmod($dest, 0644);
    ai_prune_old_previews($dir, AI_MAX_GENERATED_FILES);
    return ['url' => '/uploads/ai/' . $name, 'width' => (int)$info[0], 'height' => (int)$info[1]];
  } finally {
    if (is_file($tmp)) @unlink($tmp);
  }
}

function ai_prune_old_previews(string $dir, int $keepMax): void {
  $files = glob($dir . '/gen_*.*') ?: [];
  if (count($files) <= $keepMax) return;
  usort($files, static fn($a, $b) => (@filemtime($b) ?: 0) <=> (@filemtime($a) ?: 0));
  foreach (array_slice($files, $keepMax) as $old) {
    @unlink($old);
  }
}

function ai_fetch_provider_models(array $cfg): array {
  $url = ai_build_endpoint_url($cfg['baseUrl'], '/models', $cfg['model']);
  $res = ai_http_request('GET', $url, ai_build_headers($cfg), null, 15);
  if ($res['status'] < 200 || $res['status'] >= 300) {
    return ['ok' => false, 'status' => $res['status'], 'detail' => ai_extract_error_detail($res['body'], $cfg['apiKey']) ?: $res['error'], 'models' => []];
  }
  $j = json_decode($res['body'], true);
  $models = [];
  if ($cfg['protocol'] === 'gemini_native' && !empty($j['models']) && is_array($j['models'])) {
    foreach ($j['models'] as $m) {
      $name = preg_replace('#^models/#', '', (string)($m['name'] ?? ''));
      if ($name !== '') $models[] = $name;
    }
  } elseif (!empty($j['data']) && is_array($j['data'])) {
    foreach ($j['data'] as $m) {
      $id = (string)($m['id'] ?? '');
      if ($id !== '') $models[] = $id;
    }
  }
  return ['ok' => true, 'models' => array_values(array_unique($models))];
}

function ai_test_connection(array $cfg): array {
  $res = ai_fetch_provider_models($cfg);
  if (!empty($res['ok'])) {
    $found = $cfg['model'] !== '' && in_array($cfg['model'], $res['models'], true);
    return ['ok' => true, 'modelFound' => $found];
  }
  return ['ok' => false, 'status' => (int)($res['status'] ?? 502), 'detail' => (string)($res['detail'] ?? 'connection_failed')];
}

function ai_generate_sign_design(PDO $db, array $input): array {
  $row = ai_get_settings_row($db);
  if ((int)($row['enabled'] ?? 1) !== 1) json_err('ai_disabled', 503);
  if (!ai_is_configured_row($row)) json_err('ai_not_configured', 503);

  $prompt = clean_str($input['prompt'] ?? '', 1500);
  if (mb_strlen($prompt) < 3) json_err('prompt_required', 400);

  $cfg = ai_build_stage_config($row);
  $refs = ai_select_reference_projects($db, $prompt);
  $fullPrompt = ai_build_image_prompt($prompt, $refs);

  $res = match ($cfg['protocol']) {
    'gemini_native' => ai_call_gemini_image($cfg, $fullPrompt, $refs),
    'openai_chat' => ai_call_openai_chat_image($cfg, $fullPrompt, $refs),
    default => ai_call_openai_images($cfg, $fullPrompt, $refs),
  };

  if (empty($res['ok']) || empty($res['bytes'])) {
    $st = (int)($res['status'] ?? 502);
    $httpOut = ($st === 401 || $st === 403 || $st === 429) ? 502 : ($st >= 400 && $st < 600 ? $st : 502);
    json_err('ai_provider_error', $httpOut, [
      'providerStatus' => $st,
      'detail' => (string)($res['detail'] ?? 'generation_failed'),
    ]);
  }

  $stored = ai_store_generated_image((string)$res['bytes']);
  return [
    'imageUrl' => $stored['url'],
    'width' => $stored['width'],
    'height' => $stored['height'],
  ];
}
