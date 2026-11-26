<?php
// bigProject API front-controller. Plain PHP 8.1 + PDO, no framework.
// Deploy: copy backend/api/* to public_html/api/, backend/uploads+fonts next to it,
// backend/includes + backend/config one level above docroot when possible.
// Supports both mod_rewrite clean URLs (/api/projects) and ?route= fallback.
declare(strict_types=1);

require_once __DIR__ . '/../includes/bootstrap.php';

$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$path = parse_api_path();
check_csrf();

function route_key(string $method, string $path): string {
  // normalize /api/projects/123 -> projects_one
  if ($path === '/health') return 'GET /health';
  if ($path === '/csrf') return 'GET /csrf';
  if ($path === '/projects') return $method . ' /projects';
  if (preg_match('#^/projects/([^/]+)$#u', $path, $m)) return $method . ' /projects_one';
  if ($path === '/likes') return $method . ' /likes';
  if ($path === '/me/likes') return 'GET /me/likes';
  if ($path === '/content') return $method . ' /content';
  if ($path === '/upload') return 'POST /upload';
  if ($path === '/upload-font') return 'POST /upload-font';
  if ($path === '/admin/login') return 'POST /admin/login';
  if ($path === '/admin/logout') return 'POST /admin/logout';
  if ($path === '/admin/status') return 'GET /admin/status';
  if ($path === '/admin/password') return 'POST /admin/password';
  if ($path === '/admin/projects') return $method . ' /admin/projects';
  if (preg_match('#^/admin/projects/([^/]+)$#u', $path)) return $method . ' /admin/projects_one';
  if ($path === '/admin/reorder') return 'POST /admin/reorder';
  if ($path === '/admin/fonts') return $method . ' /admin/fonts';
  if ($path === '/admin/categories/rename') return 'POST /admin/categories/rename';
  if ($path === '/admin/categories') return $method . ' /admin/categories';
  if ($path === '/about') return $method . ' /about';
  if ($path === '/contact') return $method . ' /contact';
  if ($path === '/hero') return $method . ' /hero';
  if ($path === '/footer') return $method . ' /footer';
  return $method . ' ' . $path;
}

function clean_tags(mixed $raw): ?string {
  if (!is_array($raw)) return null;
  $clean = [];
  foreach ($raw as $item) {
    if (!is_string($item) && !is_scalar($item)) continue;
    $t = clean_str((string)$item, 60);
    if ($t === '' || in_array($t, $clean, true)) continue;
    $clean[] = $t;
    if (count($clean) >= 12) break;
  }
  return $clean ? json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null;
}

function project_row_to_api(array $r): array {
  $tags = null;
  if (isset($r['tags']) && $r['tags'] !== null && $r['tags'] !== '') {
    $d = json_decode((string)$r['tags'], true);
    $tags = is_array($d) ? array_values($d) : null;
  }
  $img = (string)$r['image'];
  $thumb = !empty($r['thumbnail_url']) ? (string)$r['thumbnail_url'] : $img;
  return [
    'id' => (string)$r['id'],
    'title' => (string)$r['title'],
    'category' => (string)$r['category'],
    'image' => $img,
    'image_url' => $img,
    'thumbnail_url' => $thumb,
    'portrait' => (int)$r['portrait'] === 1,
    'featured' => (int)$r['featured'] === 1,
    'tags' => $tags,
    'likes' => isset($r['likes']) ? (int)$r['likes'] : (int)($r['likes_count'] ?? 0),
    'location' => ($r['lat'] !== null || $r['lng'] !== null || !empty($r['address'])) ? [
      'lat' => $r['lat'] !== null ? (float)$r['lat'] : null,
      'lng' => $r['lng'] !== null ? (float)$r['lng'] : null,
      'address' => (string)($r['address'] ?? ''),
    ] : null,
    'sortOrder' => (int)($r['sort_order'] ?? 0),
    'createdAt' => (string)($r['created_at'] ?? ''),
  ];
}

try {
  $rk = route_key($method, $path);

  // ---- public ----
  if ($rk === 'GET /health') json_ok(['ok' => true]);
  if ($rk === 'GET /csrf') json_ok(['token' => csrf_token()]);

  if ($rk === 'GET /projects') {
    $page = page_int($_GET['page'] ?? 1, 1, 1, 1000);
    $limit = page_int($_GET['limit'] ?? 12, 12, 1, 60);
    $cat = clean_str($_GET['category'] ?? '', 100);
    $tag = clean_str($_GET['tag'] ?? '', 100);
    $sort = in_array(($_GET['sort'] ?? 'new'), ALLOWED_SORTS, true) ? (string)($_GET['sort'] ?? 'new') : 'new';
    $q = clean_str($_GET['q'] ?? '', 120);
    $featured = isset($_GET['featured']) ? (int)(bool)$_GET['featured'] : null;
    $off = ($page - 1) * $limit;
    $db = pdo();
    $where = [];
    $args = [];
    if ($cat !== '' && $cat !== 'همه') { $where[] = 'p.category = ?'; $args[] = $cat; }
    if ($tag !== '' && $tag !== 'همه' && $tag !== 'همه کسب‌وکارها') {
      $where[] = 'p.tags IS NOT NULL AND JSON_CONTAINS(p.tags, ?)';
      $args[] = json_encode($tag, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
    if ($featured !== null) { $where[] = 'p.featured = ?'; $args[] = $featured; }
    if ($q !== '') {
      $escaped = addcslashes($q, '\\%_');
      $like = "%$escaped%";
      $where[] = '(p.title LIKE ? OR p.address LIKE ? OR p.tags LIKE ?)';
      $args[] = $like; $args[] = $like; $args[] = $like;
    }
    $w = $where ? ('WHERE ' . implode(' AND ', $where)) : '';
    $order = $sort === 'popular'
      ? 'ORDER BY p.likes_count DESC, p.sort_order ASC, p.created_at DESC'
      : 'ORDER BY p.sort_order ASC, p.created_at DESC';
    $cnt = $db->prepare("SELECT COUNT(*) c FROM projects p $w");
    $cnt->execute($args);
    $total = (int)$cnt->fetch()['c'];
    $sql = "SELECT p.*, p.likes_count AS likes FROM projects p $w $order LIMIT $limit OFFSET $off";
    $st = $db->prepare($sql);
    $st->execute($args);
    $rows = $st->fetchAll();
    $items = array_map('project_row_to_api', $rows);
    $totalPages = $total > 0 ? (int)ceil($total / $limit) : 1;
    $hasMore = ($off + count($items)) < $total;
    json_ok([
      'projects' => $items,
      'items' => $items,
      'page' => $page,
      'limit' => $limit,
      'total' => $total,
      'totalPages' => $totalPages,
      'hasMore' => $hasMore,
    ]);
  }

  if ($rk === 'GET /projects_one') {
    preg_match('#^/projects/([^/]+)$#u', $path, $m);
    $id = clean_str($m[1] ?? '', 64);
    if (!valid_project_id($id)) json_err('invalid_id', 400);
    $db = pdo();
    $st = $db->prepare('SELECT p.*, p.likes_count AS likes FROM projects p WHERE p.id = ?');
    $st->execute([$id]);
    $r = $st->fetch();
    if (!$r) json_err('not_found', 404);
    json_ok(['project' => project_row_to_api($r)]);
  }

  if ($rk === 'GET /likes' || $rk === 'POST /likes') {
    // toggle/read like counts publicly; visitor-proofed by regex + rate limit
    $body = $method === 'GET' ? $_GET : array_merge($_GET, read_json_body());
    $pid = clean_str($body['projectId'] ?? $body['id'] ?? '', 64);
    $visitor = clean_str($body['visitorId'] ?? ($_SERVER['HTTP_X_VISITOR_ID'] ?? ''), 64);
    $legacy = clean_str($body['legacyId'] ?? ($_GET['legacyId'] ?? ''), 64);
    $ip = get_client_ip();
    if (!valid_project_id($pid)) json_err('invalid_id', 400);
    if (!valid_visitor($visitor)) json_err('invalid_visitor', 400);
    if (!rate_limit("like:$visitor:$pid", 30, 60)) json_err('rate_limited', 429, ['retryAfter' => 60]);
    $db = pdo();
    if ($legacy !== '' && valid_visitor($legacy) && $legacy !== $visitor) {
      $up = $db->prepare('UPDATE IGNORE project_likes SET visitor_id = ? WHERE visitor_id = ?');
      $up->execute([$visitor, $legacy]);
      $del = $db->prepare('DELETE FROM project_likes WHERE visitor_id = ?');
      $del->execute([$legacy]);
    }
    $e = $db->prepare('SELECT id FROM projects WHERE id = ?');
    $e->execute([$pid]);
    if (!$e->fetch()) json_err('not_found', 404);

    $mine = $db->prepare('SELECT 1 FROM project_likes WHERE project_id = ? AND (visitor_id = ? OR (ip_address = ? AND ip_address != "" AND (visitor_id = ? OR visitor_id LIKE "df_%"))) LIMIT 1');
    $mine->execute([$pid, $visitor, $ip, $visitor]);
    $isCurrentlyLiked = (bool)$mine->fetch();

    if ($method === 'GET') {
      $s = $db->prepare('SELECT COUNT(*) c FROM project_likes WHERE project_id = ?');
      $s->execute([$pid]);
      json_ok(['count' => (int)$s->fetch()['c'], 'liked' => $isCurrentlyLiked]);
    }

    $liked = !empty($body['liked']) && $body['liked'] !== '0' && $body['liked'] !== false;
    if ($liked) {
      if (!$isCurrentlyLiked) {
        $ins = $db->prepare('INSERT INTO project_likes (project_id, visitor_id, ip_address) VALUES (?, ?, ?)');
        $ins->execute([$pid, $visitor, $ip]);
      } else {
        $up = $db->prepare('UPDATE IGNORE project_likes SET visitor_id = ?, ip_address = ? WHERE project_id = ? AND (visitor_id = ? OR (ip_address = ? AND ip_address != ""))');
        $up->execute([$visitor, $ip, $pid, $visitor, $ip]);
      }
    } else {
      $del = $db->prepare('DELETE FROM project_likes WHERE project_id = ? AND (visitor_id = ? OR (ip_address = ? AND ip_address != "" AND (visitor_id = ? OR visitor_id LIKE "df_%")))');
      $del->execute([$pid, $visitor, $ip, $visitor]);
    }
    $s = $db->prepare('SELECT COUNT(*) c FROM project_likes WHERE project_id = ?');
    $s->execute([$pid]);
    $newCount = (int)$s->fetch()['c'];
    $sync = $db->prepare('UPDATE projects SET likes_count = ? WHERE id = ?');
    $sync->execute([$newCount, $pid]);
    json_ok(['liked' => $liked, 'count' => $newCount]);
  }

  if ($rk === 'GET /me/likes') {
    $visitor = clean_str($_SERVER['HTTP_X_VISITOR_ID'] ?? ($_GET['visitorId'] ?? ''), 64);
    $ip = get_client_ip();
    if (!valid_visitor($visitor)) json_err('invalid_visitor', 400);
    $legacy = clean_str($_GET['legacyId'] ?? '', 64);
    $db = pdo();
    if ($legacy !== '' && valid_visitor($legacy) && $legacy !== $visitor) {
      $up = $db->prepare('UPDATE IGNORE project_likes SET visitor_id = ? WHERE visitor_id = ?');
      $up->execute([$visitor, $legacy]);
      $del = $db->prepare('DELETE FROM project_likes WHERE visitor_id = ?');
      $del->execute([$legacy]);
    }
    $st = $db->prepare('SELECT DISTINCT project_id FROM project_likes WHERE visitor_id = ? OR (ip_address = ? AND ip_address != "" AND (visitor_id = ? OR visitor_id LIKE "df_%"))');
    $st->execute([$visitor, $ip, $visitor]);
    $liked = array_column($st->fetchAll(), 'project_id');

    $counts = [];
    $cs = $db->query('SELECT id AS project_id, likes_count AS c FROM projects WHERE likes_count > 0')->fetchAll();
    foreach ($cs as $row) {
      $counts[$row['project_id']] = (int)$row['c'];
    }

    json_ok(['liked' => $liked, 'counts' => $counts]);
  }

  if ($rk === 'GET /content') {
    $db = pdo();
    $rows = $db->query('SELECT `key`, `value` FROM site_content')->fetchAll();
    $out = [];
    foreach ($rows as $r) $out[$r['key']] = $r['value'];
    json_ok(['content' => $out]);
  }

  // ---- admin auth ----
  if ($rk === 'POST /admin/login') {
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? 'x');
    if (!rate_limit("login:$ip", 8, 60)) json_err('rate_limited', 429);
    $b = read_json_body();
    $u = clean_str($b['username'] ?? $b['user'] ?? 'admin', 50);
    $p = (string)($b['password'] ?? '');
    if ($p === '' || strlen($p) > 256) json_err('password_required', 400);
    if (admin_login($u === '' ? 'admin' : $u, $p)) json_ok(['success' => true, 'csrf' => csrf_token()]);
    json_err('invalid_password', 401);
  }
  if ($rk === 'POST /admin/logout') { admin_logout(); json_ok(['success' => true]); }
  if ($rk === 'GET /admin/status') json_ok(['admin' => is_admin()]);

  if ($rk === 'POST /admin/password') {
    require_admin();
    $b = read_json_body();
    $cur = (string)($b['currentPassword'] ?? '');
    $new = (string)($b['newPassword'] ?? '');
    if (mb_strlen($new) < 8) json_err('password_too_short', 400);
    if (strlen($new) > 128) json_err('password_too_long', 400);
    $db = pdo();
    ensure_session();
    $u = (string)($_SESSION['admin_user'] ?? 'admin');
    $st = $db->prepare('SELECT id, password_hash FROM admins WHERE username = ?');
    $st->execute([$u]);
    $row = $st->fetch();
    if (!$row || !password_verify($cur, (string)$row['password_hash'])) json_err('current_password_incorrect', 401);
    $h = password_hash($new, PASSWORD_BCRYPT);
    $up = $db->prepare('UPDATE admins SET password_hash = ? WHERE id = ?');
    $up->execute([$h, $row['id']]);
    json_ok(['success' => true]);
  }

  // ---- admin writes ----
  if ($rk === 'POST /upload') {
    require_admin();
    if (empty($_FILES['file'])) json_err('no_file', 400);
    $withThumb = ($_GET['thumb'] ?? '1') !== '0';
    $res = store_image_variants($_FILES['file'], $withThumb, true);
    json_ok($res);
  }
  if ($rk === 'POST /upload-font') {
    require_admin();
    if (empty($_FILES['file'])) json_err('no_file', 400);
    $url = store_font($_FILES['file']);
    json_ok(['url' => $url]);
  }

  if ($rk === 'POST /content') {
    require_admin();
    $b = read_json_body();
    if (!is_array($b) || $b === []) json_err('empty', 400);
    $allow = ['brandName','slogan','copyright','logoUrl','navItems','headerCta','heroEyebrow','heroHeadline1','heroHeadline2','heroDescription','heroCta','heroProofNumber','heroProofText','heroProofAvatars','aboutEyebrow','aboutHeadline1','aboutHeadline2','aboutDescription','aboutImage','aboutBadgeNumber','aboutBadgeLine1','aboutBadgeLine2','aboutValues','contactEyebrow','contactHeadline1','contactHeadline2','contactDescription','contactMethods','footerAdminLabel','categories','businessTags','signFonts','defaultSignFont','fontFamily','fontSize','activePalette','whatsapp','phone','instagram','address','siteTexts'];
    $db = pdo();
    // Logo is a singleton: remember the current one so a replacement deletes the old file.
    $oldLogo = null;
    if (array_key_exists('logoUrl', $b)) {
      $q = $db->prepare('SELECT `value` FROM site_content WHERE `key` = ?');
      $q->execute(['logoUrl']);
      $r = $q->fetch();
      $oldLogo = $r ? (string)$r['value'] : '';
    }
    $st = $db->prepare('INSERT INTO site_content (`key`, `value`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)');
    foreach ($b as $k => $v) {
      if (!in_array((string)$k, $allow, true)) continue;
      if ((string)$k === 'siteTexts') {
        $incoming = is_array($v) ? $v : json_decode((string)$v, true);
        if (!is_array($incoming)) continue;
        $q = $db->prepare('SELECT `value` FROM site_content WHERE `key` = ?');
        $q->execute(['siteTexts']);
        $curRow = $q->fetch();
        $merged = ($curRow && is_string($curRow['value'])) ? json_decode($curRow['value'], true) : [];
        if (!is_array($merged)) $merged = [];
        foreach ($incoming as $tk => $tv) {
          if (!is_string($tk) || !preg_match('/^[a-zA-Z0-9_.\-]{1,80}$/', $tk)) continue;
          if ($tv === null) {
            unset($merged[$tk]);
            continue;
          }
          if (!is_scalar($tv)) continue;
          if (!array_key_exists($tk, $merged) && count($merged) >= 400) continue;
          $merged[$tk] = clean_str((string)$tv, 2000);
        }
        $val = json_encode($merged, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($val === false || mb_strlen($val) > 200000) continue;
        $st->execute(['siteTexts', $val]);
        continue;
      }
      $val = is_string($v) ? $v : json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
      if ((string)$k === 'activePalette' && !in_array($val, ALLOWED_PALETTES, true)) continue;
      if ((string)$k === 'categories' && !valid_categories($val)) continue;
      if ((string)$k === 'businessTags' && !valid_categories($val, 30)) continue;
      if (mb_strlen((string)$val) > 200000) continue;
      // sanitize URL-ish keys
      if (in_array((string)$k, ['logoUrl','aboutImage'], true)) $val = clean_url($val);
      $st->execute([(string)$k, (string)$val]);
    }
    // Single logo record: the upsert above replaces it; remove the orphaned old file.
    if ($oldLogo !== null) {
      $newLogo = clean_url($b['logoUrl'] ?? '');
      if ($oldLogo !== '' && $oldLogo !== $newLogo) {
        delete_uploaded_image($oldLogo);
      }
    }
    json_ok(['success' => true]);
  }

  if ($rk === 'POST /admin/projects') {
    require_admin();
    $b = read_json_body();
    $id = clean_str($b['id'] ?? bin2hex(random_bytes(8)), 64);
    $title = clean_str($b['title'] ?? '', 255);
    $cat = clean_str($b['category'] ?? 'نئون', 100);
    $img = clean_url($b['image'] ?? ($b['image_url'] ?? ''));
    $thumbRaw = clean_url($b['thumbnail_url'] ?? ($b['thumbnailUrl'] ?? ''));
    $thumbVal = $thumbRaw !== '' ? $thumbRaw : null;
    if ($title === '' || $img === '') json_err('missing_required_fields', 400);
    if (!valid_project_id($id)) $id = bin2hex(random_bytes(8));
    $tags = clean_tags($b['tags'] ?? null);
    $db = pdo();
    $st = $db->prepare('INSERT INTO projects (id, title, category, image, thumbnail_url, portrait, featured, tags, lat, lng, address, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE title=VALUES(title), category=VALUES(category), image=VALUES(image), thumbnail_url=VALUES(thumbnail_url), portrait=VALUES(portrait), featured=VALUES(featured), tags=VALUES(tags), lat=VALUES(lat), lng=VALUES(lng), address=VALUES(address), sort_order=VALUES(sort_order)');
    $st->execute([$id, $title, $cat, $img, $thumbVal, as_bool($b['portrait'] ?? 0), as_bool($b['featured'] ?? 0), $tags,
      isset($b['lat']) ? (float)$b['lat'] : null, isset($b['lng']) ? (float)$b['lng'] : null,
      clean_str($b['address'] ?? '', 500), (int)($b['sortOrder'] ?? 0)]);
    json_ok(['success' => true, 'id' => $id]);
  }

  if ($rk === 'PUT /admin/projects_one' || $rk === 'DELETE /admin/projects_one') {
    require_admin();
    preg_match('#^/admin/projects/([^/]+)$#u', $path, $m);
    $id = clean_str($m[1] ?? '', 64);
    if (!valid_project_id($id)) json_err('invalid_id', 400);
    $db = pdo();
    $oldQ = $db->prepare('SELECT image, thumbnail_url FROM projects WHERE id = ?');
    $oldQ->execute([$id]);
    $oldRow = $oldQ->fetch();
    if ($method === 'DELETE') {
      $st = $db->prepare('DELETE FROM projects WHERE id = ?');
      $st->execute([$id]);
      if ($oldRow && !empty($oldRow['image'])) {
        $ref = $db->prepare('SELECT 1 FROM projects WHERE image = ? LIMIT 1');
        $ref->execute([$oldRow['image']]);
        if (!$ref->fetch()) delete_uploaded_image((string)$oldRow['image']);
      }
      json_ok(['success' => true]);
    }
    $b = read_json_body();
    $fields = [];
    $args = [];
    $map = ['title' => 255, 'category' => 100, 'address' => 500];
    foreach ($map as $k => $max) {
      if (array_key_exists($k, $b)) { $fields[] = "$k = ?"; $args[] = clean_str($b[$k], $max); }
    }
    $newImg = null;
    if (array_key_exists('image', $b) || array_key_exists('image_url', $b)) {
      $newImg = clean_url($b['image'] ?? ($b['image_url'] ?? ''));
      $fields[] = 'image = ?';
      $args[] = $newImg;
    }
    if (array_key_exists('thumbnail_url', $b) || array_key_exists('thumbnailUrl', $b)) {
      $t = clean_url($b['thumbnail_url'] ?? ($b['thumbnailUrl'] ?? ''));
      $fields[] = 'thumbnail_url = ?';
      $args[] = $t !== '' ? $t : null;
    } elseif ($newImg !== null) {
      $fields[] = 'thumbnail_url = ?';
      $args[] = null;
    }
    foreach (['portrait', 'featured', 'sortOrder'] as $k) {
      if (array_key_exists($k, $b)) {
        $col = $k === 'sortOrder' ? 'sort_order' : $k;
        $fields[] = "$col = ?";
        $args[] = $k === 'sortOrder' ? (int)$b[$k] : as_bool($b[$k]);
      }
    }
    if (array_key_exists('tags', $b)) {
      $fields[] = 'tags = ?';
      $args[] = clean_tags($b['tags']);
    }
    if (array_key_exists('lat', $b)) { $fields[] = 'lat = ?'; $args[] = $b['lat'] === null ? null : (float)$b['lat']; }
    if (array_key_exists('lng', $b)) { $fields[] = 'lng = ?'; $args[] = $b['lng'] === null ? null : (float)$b['lng']; }
    if (!$fields) json_err('empty', 400);
    $args[] = $id;
    $st = $db->prepare('UPDATE projects SET ' . implode(', ', $fields) . ' WHERE id = ?');
    $st->execute($args);
    if ($newImg !== null && $oldRow && !empty($oldRow['image']) && $oldRow['image'] !== $newImg) {
      $ref = $db->prepare('SELECT 1 FROM projects WHERE image = ? LIMIT 1');
      $ref->execute([$oldRow['image']]);
      if (!$ref->fetch()) delete_uploaded_image((string)$oldRow['image']);
    }
    json_ok(['success' => true]);
  }

  if ($rk === 'POST /admin/reorder') {
    require_admin();
    $b = read_json_body();
    $orders = $b['orders'] ?? null;
    if (!is_array($orders) || count($orders) > 200) json_err('invalid_orders', 400);
    $db = pdo();
    $db->beginTransaction();
    $st = $db->prepare('UPDATE projects SET sort_order = ? WHERE id = ?');
    foreach ($orders as $o) {
      if (!is_array($o)) continue;
      $pid = clean_str($o['id'] ?? '', 64);
      if (!valid_project_id($pid)) continue;
      $st->execute([(int)($o['sortOrder'] ?? 0), $pid]);
    }
    $db->commit();
    json_ok(['success' => true]);
  }

  if ($rk === 'POST /admin/categories/rename') {
    require_admin();
    $b = read_json_body();
    $from = clean_str($b['from'] ?? '', 100);
    $to = clean_str($b['to'] ?? '', 100);
    if ($from === '' || $to === '' || $from === $to || mb_strlen($to) > 60) json_err('invalid', 400);
    $db = pdo();
    // Atomic single-statement cascade: all projects move to the new name together.
    $u = $db->prepare('UPDATE projects SET category = ? WHERE category = ?');
    $u->execute([$to, $from]);
    json_ok(['success' => true, 'moved' => $u->rowCount()]);
  }

  // ---- Hero section (dedicated hero_content table, singleton id=1) ----
  if ($rk === 'GET /hero') {
    $db = pdo();
    $r = $db->query('SELECT eyebrow, headline1, headline2, description, cta, proof_number, proof_text, neon_small, neon_line1, neon_line2, chip1, chip2 FROM hero_content WHERE id = 1')->fetch();
    json_ok(['hero' => $r ?: null]);
  }

  if ($rk === 'PUT /hero') {
    require_admin();
    $b = read_json_body();
    if (!is_array($b)) json_err('invalid', 400);
    $db = pdo();
    $cur = $db->query('SELECT * FROM hero_content WHERE id = 1')->fetch();
    $short = ['eyebrow' => 255, 'headline1' => 255, 'headline2' => 255, 'cta' => 255, 'proof_number' => 50, 'proof_text' => 255, 'neon_small' => 120, 'neon_line1' => 120, 'neon_line2' => 120, 'chip1' => 120, 'chip2' => 120];
    $vals = [];
    foreach ($short as $k => $max) {
      $vals[$k] = array_key_exists($k, $b) ? clean_str($b[$k], $max) : (string)($cur[$k] ?? '');
    }
    $vals['description'] = array_key_exists('description', $b) ? clean_str($b['description'], 2000) : (string)($cur['description'] ?? '');
    // Full-row upsert (no column defaults needed — safe on MySQL 5.7 too).
    $st = $db->prepare('INSERT INTO hero_content (id, eyebrow, headline1, headline2, description, cta, proof_number, proof_text, neon_small, neon_line1, neon_line2, chip1, chip2) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE eyebrow = VALUES(eyebrow), headline1 = VALUES(headline1), headline2 = VALUES(headline2), description = VALUES(description), cta = VALUES(cta), proof_number = VALUES(proof_number), proof_text = VALUES(proof_text), neon_small = VALUES(neon_small), neon_line1 = VALUES(neon_line1), neon_line2 = VALUES(neon_line2), chip1 = VALUES(chip1), chip2 = VALUES(chip2)');
    $st->execute([$vals['eyebrow'], $vals['headline1'], $vals['headline2'], $vals['description'], $vals['cta'], $vals['proof_number'], $vals['proof_text'], $vals['neon_small'], $vals['neon_line1'], $vals['neon_line2'], $vals['chip1'], $vals['chip2']]);
    json_ok(['success' => true]);
  }

  // ---- Contact section (dedicated contact_content table, singleton id=1) ----
  if ($rk === 'GET /contact') {
    $db = pdo();
    $r = $db->query('SELECT eyebrow, headline1, headline2, description, whatsapp, instagram FROM contact_content WHERE id = 1')->fetch();
    json_ok(['contact' => $r ?: null]);
  }

  if ($rk === 'PUT /contact') {
    require_admin();
    $b = read_json_body();
    if (!is_array($b)) json_err('invalid', 400);
    $db = pdo();
    $cur = $db->query('SELECT * FROM contact_content WHERE id = 1')->fetch();
    $vals = [
      'eyebrow' => array_key_exists('eyebrow', $b) ? clean_str($b['eyebrow'], 255) : (string)($cur['eyebrow'] ?? ''),
      'headline1' => array_key_exists('headline1', $b) ? clean_str($b['headline1'], 255) : (string)($cur['headline1'] ?? ''),
      'headline2' => array_key_exists('headline2', $b) ? clean_str($b['headline2'], 255) : (string)($cur['headline2'] ?? ''),
      'description' => array_key_exists('description', $b) ? clean_str($b['description'], 10000) : (string)($cur['description'] ?? ''),
      'whatsapp' => array_key_exists('whatsapp', $b) ? preg_replace('/\D/', '', (string)$b['whatsapp']) : (string)($cur['whatsapp'] ?? ''),
      'instagram' => array_key_exists('instagram', $b) ? clean_url($b['instagram'], 500) : (string)($cur['instagram'] ?? ''),
    ];
    if (strlen((string)$vals['whatsapp']) > 20) $vals['whatsapp'] = substr((string)$vals['whatsapp'], 0, 20);
    // Full-row upsert (no column defaults needed — safe on MySQL 5.7 too).
    $st = $db->prepare('INSERT INTO contact_content (id, eyebrow, headline1, headline2, description, whatsapp, instagram) VALUES (1, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE eyebrow = VALUES(eyebrow), headline1 = VALUES(headline1), headline2 = VALUES(headline2), description = VALUES(description), whatsapp = VALUES(whatsapp), instagram = VALUES(instagram)');
    $st->execute([$vals['eyebrow'], $vals['headline1'], $vals['headline2'], $vals['description'], $vals['whatsapp'], $vals['instagram']]);
    json_ok(['success' => true]);
  }

  // ---- Footer contact block (dedicated footer_content table, singleton id=1) ----
  if ($rk === 'GET /footer') {
    $db = pdo();
    $r = $db->query('SELECT phone, phone_link, insta_label, insta_link, address, map_link FROM footer_content WHERE id = 1')->fetch();
    json_ok(['footer' => $r ?: null]);
  }

  if ($rk === 'PUT /footer') {
    require_admin();
    $b = read_json_body();
    if (!is_array($b)) json_err('invalid', 400);
    $db = pdo();
    $cur = $db->query('SELECT * FROM footer_content WHERE id = 1')->fetch();
    $phone = array_key_exists('phone', $b) ? clean_str($b['phone'], 120) : (string)($cur['phone'] ?? '');
    // Phone link: plain digits get tel: prefix; explicit tel: links pass through.
    $pl = array_key_exists('phone_link', $b) ? preg_replace('/[\s\-()]/', '', (string)$b['phone_link']) : (string)($cur['phone_link'] ?? '');
    if ($pl !== '' && !str_starts_with($pl, 'tel:')) $pl = 'tel:' . $pl;
    if (!preg_match('/^(tel:\+?[0-9]{7,15})?$/', $pl)) json_err('invalid_phone_link', 400);
    // Instagram link is forgiving: bare handles/domains get https:// so the icon survives.
    $rawIg = array_key_exists('insta_link', $b) ? trim((string)$b['insta_link']) : (string)($cur['insta_link'] ?? '');
    if ($rawIg !== '' && !preg_match('#^https?://#i', $rawIg)) {
      if (preg_match('/^@?[A-Za-z0-9._]{1,30}$/', $rawIg)) {
        $rawIg = 'https://instagram.com/' . ltrim($rawIg, '@');
      } elseif (preg_match('#^(www\.)?instagram\.com/\S+$#i', $rawIg)) {
        $rawIg = 'https://' . preg_replace('#^www\.#i', '', $rawIg);
      }
    }
    $vals = [
      'phone' => $phone,
      'phone_link' => $pl,
      'insta_label' => array_key_exists('insta_label', $b) ? clean_str($b['insta_label'], 120) : (string)($cur['insta_label'] ?? ''),
      'insta_link' => clean_url($rawIg, 500),
      'address' => array_key_exists('address', $b) ? clean_str($b['address'], 500) : (string)($cur['address'] ?? ''),
      'map_link' => array_key_exists('map_link', $b) ? clean_url($b['map_link'], 2000) : (string)($cur['map_link'] ?? ''),
    ];
    // Full-row upsert (no column defaults needed — safe on MySQL 5.7 too).
    $st = $db->prepare('INSERT INTO footer_content (id, phone, phone_link, insta_label, insta_link, address, map_link) VALUES (1, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE phone = VALUES(phone), phone_link = VALUES(phone_link), insta_label = VALUES(insta_label), insta_link = VALUES(insta_link), address = VALUES(address), map_link = VALUES(map_link)');
    $st->execute([$vals['phone'], $vals['phone_link'], $vals['insta_label'], $vals['insta_link'], $vals['address'], $vals['map_link']]);
    json_ok(['success' => true]);
  }

  // ---- About section (dedicated about_content table, singleton id=1) ----
  if ($rk === 'GET /about') {
    $db = pdo();
    $r = $db->query('SELECT eyebrow, headline1, headline2, description, image FROM about_content WHERE id = 1')->fetch();
    json_ok(['about' => $r ?: null]);
  }

  if ($rk === 'PUT /about') {
    require_admin();
    $b = read_json_body();
    $db = pdo();
    $cur = $db->query('SELECT * FROM about_content WHERE id = 1')->fetch();
    $oldImg = ($cur && isset($cur['image'])) ? (string)$cur['image'] : '';
    $vals = [
      'eyebrow' => array_key_exists('eyebrow', $b) ? clean_str($b['eyebrow'], 255) : (string)($cur['eyebrow'] ?? ''),
      'headline1' => array_key_exists('headline1', $b) ? clean_str($b['headline1'], 255) : (string)($cur['headline1'] ?? ''),
      'headline2' => array_key_exists('headline2', $b) ? clean_str($b['headline2'], 255) : (string)($cur['headline2'] ?? ''),
      'description' => array_key_exists('description', $b) ? clean_str($b['description'], 10000) : (string)($cur['description'] ?? ''),
      'image' => array_key_exists('image', $b) ? clean_url($b['image']) : $oldImg,
    ];
    // Full-row upsert (no column defaults needed — safe on MySQL 5.7 too).
    $st = $db->prepare('INSERT INTO about_content (id, eyebrow, headline1, headline2, description, image) VALUES (1, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE eyebrow = VALUES(eyebrow), headline1 = VALUES(headline1), headline2 = VALUES(headline2), description = VALUES(description), image = VALUES(image)');
    $st->execute([$vals['eyebrow'], $vals['headline1'], $vals['headline2'], $vals['description'], $vals['image']]);
    // Orphan cleanup on image replace (same rule as logo).
    if ($oldImg !== '' && $oldImg !== $vals['image']) {
      delete_uploaded_image($oldImg);
    }
    json_ok(['success' => true]);
  }

  if ($rk === 'DELETE /admin/categories') {
    require_admin();
    $b = read_json_body();
    $name = clean_str($b['name'] ?? '', 100);
    if ($name === '') json_err('invalid', 400);
    $db = pdo();
    // Database-level guard: a category holding projects cannot be deleted.
    $c = $db->prepare('SELECT COUNT(*) AS n FROM projects WHERE category = ?');
    $c->execute([$name]);
    $n = (int)$c->fetch()['n'];
    if ($n > 0) json_err('category_in_use', 409, ['count' => $n]);
    $db->beginTransaction();
    try {
      $g = $db->prepare('SELECT `value` FROM site_content WHERE `key` = ?');
      $g->execute(['categories']);
      $row = $g->fetch();
      if ($row) {
        $arr = json_decode((string)$row['value'], true);
        if (is_array($arr)) {
          $arr = array_values(array_filter($arr, fn($x) => $x !== $name));
          $s = $db->prepare('INSERT INTO site_content (`key`, `value`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)');
          $s->execute(['categories', json_encode($arr, JSON_UNESCAPED_UNICODE)]);
        }
      }
      $db->commit();
    } catch (Throwable $e) {
      $db->rollBack();
      throw $e;
    }
    json_ok(['success' => true]);
  }

  if ($rk === 'DELETE /admin/fonts') {
    require_admin();
    $b = read_json_body();
    $url = clean_str($b['url'] ?? '', 200);
    if (!str_starts_with($url, '/fonts/')) json_err('bad_url', 400);
    // Only files this app generated (16 hex chars + ttf/otf) — never .htaccess/.gitkeep.
    $base = basename($url);
    if (!preg_match('/^[a-f0-9]{16}\.(ttf|otf)$/i', $base)) json_err('bad_url', 400);
    $f = fonts_dir() . '/' . $base;
    if (is_file($f)) @unlink($f);
    json_ok(['success' => true]);
  }

  json_err('not_found', 404);
} catch (PDOException $e) {
  error_log('API db_error: ' . $e->getMessage());
  json_err('db_error', 500);
} catch (Throwable $e) {
  error_log('API error: ' . $e->getMessage());
  json_err('server_error', 500);
}
