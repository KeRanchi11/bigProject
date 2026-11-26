<?php
// Multipart upload handling with real MIME validation (finfo + getimagesize),
// EXIF auto-orientation, proportional resizing, WebP conversion, and thumbnails.
// PHP 8.1 compatible. Light limits for shared hosting (8MB image / 10MB font).
declare(strict_types=1);

const IMG_MAX_BYTES = 8 * 1024 * 1024;
const FONT_MAX_BYTES = 10 * 1024 * 1024;
const IMG_DISPLAY_MAX_WIDTH = 1600;
const IMG_DISPLAY_QUALITY = 82;
const IMG_THUMB_MAX_WIDTH = 600;
const IMG_THUMB_QUALITY = 78;
const IMG_MAX_DIMENSION = 12000;
const IMG_MAX_PIXELS = 50000000;

function uploads_dir(): string {
  // Prefer directory next to api/ so cPanel public_html/api/../uploads works.
  $d = __DIR__ . '/../uploads';
  if (!is_dir($d)) @mkdir($d, 0755, true);
  return $d;
}

function fonts_dir(): string {
  $d = __DIR__ . '/../fonts';
  if (!is_dir($d)) @mkdir($d, 0755, true);
  return $d;
}

function delete_uploaded_image(?string $url): void {
  if (!is_string($url) || !str_starts_with($url, '/uploads/')) return;
  $base = basename($url);
  if (!preg_match('/^([a-f0-9]{16})(?:_thumb)?\.(jpg|jpeg|png|webp|gif|avif)$/i', $base, $m)) {
    return;
  }
  $hex = $m[1];
  $dir = uploads_dir();
  foreach (['webp', 'jpg', 'jpeg', 'png', 'gif', 'avif'] as $ext) {
    foreach ([$dir . '/' . $hex . '.' . $ext, $dir . '/' . $hex . '_thumb.' . $ext] as $f) {
      if (is_file($f) && !@unlink($f)) {
        usleep(300000);
        @unlink($f);
      }
    }
  }
}

function img_proportional_size(int $srcW, int $srcH, int $maxWidth): array {
  if ($srcW <= $maxWidth || $srcW <= 0 || $srcH <= 0) {
    return [$srcW, $srcH];
  }
  $newW = $maxWidth;
  $newH = max(1, (int)round($srcH * ($maxWidth / $srcW)));
  return [$newW, $newH];
}

function img_mime_has_alpha(string $mime): bool {
  return in_array($mime, ['image/png', 'image/gif', 'image/webp', 'image/avif'], true);
}

function imagick_supports_webp(): bool {
  if (!extension_loaded('imagick') || !class_exists('Imagick')) return false;
  try {
    return in_array('WEBP', Imagick::queryFormats('WEBP'), true);
  } catch (Throwable $e) {
    return false;
  }
}

function gd_supports_webp(): bool {
  return extension_loaded('gd') && function_exists('imagewebp');
}

function imagick_auto_orient(Imagick $im): void {
  $orientation = $im->getImageOrientation();
  switch ($orientation) {
    case Imagick::ORIENTATION_TOPRIGHT:
      $im->flopImage();
      break;
    case Imagick::ORIENTATION_BOTTOMRIGHT:
      $im->rotateImage(new ImagickPixel('none'), 180);
      break;
    case Imagick::ORIENTATION_BOTTOMLEFT:
      $im->flipImage();
      break;
    case Imagick::ORIENTATION_LEFTTOP:
      $im->flopImage();
      $im->rotateImage(new ImagickPixel('none'), -90);
      break;
    case Imagick::ORIENTATION_RIGHTTOP:
      $im->rotateImage(new ImagickPixel('none'), 90);
      break;
    case Imagick::ORIENTATION_RIGHTBOTTOM:
      $im->flopImage();
      $im->rotateImage(new ImagickPixel('none'), 90);
      break;
    case Imagick::ORIENTATION_LEFTBOTTOM:
      $im->rotateImage(new ImagickPixel('none'), -90);
      break;
  }
  $im->setImageOrientation(Imagick::ORIENTATION_TOPLEFT);
}

function gd_load_image(string $tmp, string $mime): ?GdImage {
  $im = match ($mime) {
    'image/jpeg' => function_exists('imagecreatefromjpeg') ? @imagecreatefromjpeg($tmp) : false,
    'image/png'  => function_exists('imagecreatefrompng') ? @imagecreatefrompng($tmp) : false,
    'image/gif'  => function_exists('imagecreatefromgif') ? @imagecreatefromgif($tmp) : false,
    'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($tmp) : false,
    'image/avif' => function_exists('imagecreatefromavif') ? @imagecreatefromavif($tmp) : false,
    default      => false,
  };
  if (!$im instanceof GdImage) return null;
  if (function_exists('imagepalettetotruecolor')) {
    @imagepalettetotruecolor($im);
  }
  @imagealphablending($im, true);
  @imagesavealpha($im, true);
  return $im;
}

function gd_rotate_preserve_alpha(GdImage $im, float $angle): GdImage {
  $bg = imagecolorallocatealpha($im, 0, 0, 0, 127);
  $rot = imagerotate($im, $angle, $bg);
  if ($rot instanceof GdImage) {
    imagealphablending($rot, false);
    imagesavealpha($rot, true);
    return $rot;
  }
  return $im;
}

function gd_auto_orient(GdImage $im, string $tmp, string $mime): GdImage {
  if ($mime !== 'image/jpeg' || !function_exists('exif_read_data')) {
    return $im;
  }
  $exif = @exif_read_data($tmp);
  $orientation = is_array($exif) ? (int)($exif['Orientation'] ?? 1) : 1;
  switch ($orientation) {
    case 2:
      imageflip($im, IMG_FLIP_HORIZONTAL);
      break;
    case 3:
      $im = gd_rotate_preserve_alpha($im, 180);
      break;
    case 4:
      imageflip($im, IMG_FLIP_VERTICAL);
      break;
    case 5:
      $im = gd_rotate_preserve_alpha($im, -90);
      imageflip($im, IMG_FLIP_HORIZONTAL);
      break;
    case 6:
      $im = gd_rotate_preserve_alpha($im, -90);
      break;
    case 7:
      $im = gd_rotate_preserve_alpha($im, 90);
      imageflip($im, IMG_FLIP_HORIZONTAL);
      break;
    case 8:
      $im = gd_rotate_preserve_alpha($im, 90);
      break;
  }
  return $im;
}

function gd_resize_proportional(GdImage $src, int $maxWidth): GdImage {
  $srcW = imagesx($src);
  $srcH = imagesy($src);
  [$dstW, $dstH] = img_proportional_size($srcW, $srcH, $maxWidth);
  if ($dstW === $srcW && $dstH === $srcH) {
    return $src;
  }
  $dst = imagecreatetruecolor($dstW, $dstH);
  imagealphablending($dst, false);
  imagesavealpha($dst, true);
  $transparent = imagecolorallocatealpha($dst, 0, 0, 0, 127);
  imagefilledrectangle($dst, 0, 0, $dstW, $dstH, $transparent);
  imagecopyresampled($dst, $src, 0, 0, 0, 0, $dstW, $dstH, $srcW, $srcH);
  return $dst;
}

function gd_write_variant(GdImage $im, string $destPath, string $targetExt, int $quality): bool {
  if ($targetExt === 'webp' && function_exists('imagewebp')) {
    imagealphablending($im, false);
    imagesavealpha($im, true);
    return @imagewebp($im, $destPath, $quality);
  }
  if ($targetExt === 'png' && function_exists('imagepng')) {
    imagealphablending($im, false);
    imagesavealpha($im, true);
    // PNG compression level 0 (none) .. 9 (max); 6 balances speed & ratio.
    return @imagepng($im, $destPath, 6);
  }
  if ($targetExt === 'jpg' && function_exists('imagejpeg')) {
    imageinterlace($im, true);
    return @imagejpeg($im, $destPath, $quality);
  }
  return false;
}

function process_with_imagick(string $tmp, string $mime, string $dir, string $base, bool $useWebp, bool $withThumb): ?array {
  try {
    $src = new Imagick($tmp);
    imagick_auto_orient($src);
    $src->stripImage();

    $fallbackExt = img_mime_has_alpha($mime) ? 'png' : 'jpg';
    $ext = $useWebp ? 'webp' : $fallbackExt;
    $displayName = $base . '.' . $ext;
    $displayPath = $dir . '/' . $displayName;

    $srcW = $src->getImageWidth();
    $srcH = $src->getImageHeight();

    // 1. Display variant (max 1600px width, 82% quality)
    $disp = clone $src;
    [$dW, $dH] = img_proportional_size($srcW, $srcH, IMG_DISPLAY_MAX_WIDTH);
    if ($dW !== $srcW) {
      $disp->resizeImage($dW, $dH, Imagick::FILTER_LANCZOS, 1, false);
    }
    $disp->setImageFormat($ext === 'jpg' ? 'jpeg' : $ext);
    if ($ext !== 'png') {
      $disp->setImageCompressionQuality(IMG_DISPLAY_QUALITY);
    }
    if (!$disp->writeImage($displayPath)) {
      $disp->clear();
      $src->clear();
      return null;
    }
    @chmod($displayPath, 0644);
    $disp->clear();

    $thumbUrl = '/uploads/' . $displayName;
    if ($withThumb) {
      $thumbName = $base . '_thumb.' . $ext;
      $thumbPath = $dir . '/' . $thumbName;
      $thumb = clone $src;
      [$tW, $tH] = img_proportional_size($srcW, $srcH, IMG_THUMB_MAX_WIDTH);
      if ($tW !== $srcW) {
        $thumb->resizeImage($tW, $tH, Imagick::FILTER_LANCZOS, 1, false);
      }
      $thumb->setImageFormat($ext === 'jpg' ? 'jpeg' : $ext);
      if ($ext !== 'png') {
        $thumb->setImageCompressionQuality(IMG_THUMB_QUALITY);
      }
      if ($thumb->writeImage($thumbPath)) {
        @chmod($thumbPath, 0644);
        $thumbUrl = '/uploads/' . $thumbName;
      }
      $thumb->clear();
    }

    $src->clear();
    return [
      'url' => '/uploads/' . $displayName,
      'image_url' => '/uploads/' . $displayName,
      'thumbnail_url' => $thumbUrl,
      'thumbnailUrl' => $thumbUrl,
    ];
  } catch (Throwable $e) {
    return null;
  }
}

function process_with_gd(string $tmp, string $mime, string $dir, string $base, bool $useWebp, bool $withThumb): ?array {
  $src = gd_load_image($tmp, $mime);
  if (!$src) return null;

  $oriented = gd_auto_orient($src, $tmp, $mime);
  if ($oriented !== $src) {
    imagedestroy($src);
    $src = $oriented;
  }

  $fallbackExt = img_mime_has_alpha($mime) ? 'png' : 'jpg';
  $ext = $useWebp ? 'webp' : $fallbackExt;
  $displayName = $base . '.' . $ext;
  $displayPath = $dir . '/' . $displayName;

  // 1. Display variant (max 1600px width, 82% quality)
  $disp = gd_resize_proportional($src, IMG_DISPLAY_MAX_WIDTH);
  $okDisp = gd_write_variant($disp, $displayPath, $ext, IMG_DISPLAY_QUALITY);
  if ($disp !== $src) imagedestroy($disp);

  if (!$okDisp) {
    imagedestroy($src);
    @unlink($displayPath);
    return null;
  }
  @chmod($displayPath, 0644);

  // 2. Grid thumbnail variant (max 600px width, 78% quality)
  $thumbUrl = '/uploads/' . $displayName;
  if ($withThumb) {
    $thumbName = $base . '_thumb.' . $ext;
    $thumbPath = $dir . '/' . $thumbName;
    $thumb = gd_resize_proportional($src, IMG_THUMB_MAX_WIDTH);
    if (gd_write_variant($thumb, $thumbPath, $ext, IMG_THUMB_QUALITY)) {
      @chmod($thumbPath, 0644);
      $thumbUrl = '/uploads/' . $thumbName;
    } else {
      @unlink($thumbPath);
    }
    if ($thumb !== $src) imagedestroy($thumb);
  }

  imagedestroy($src);
  return [
    'url' => '/uploads/' . $displayName,
    'image_url' => '/uploads/' . $displayName,
    'thumbnail_url' => $thumbUrl,
    'thumbnailUrl' => $thumbUrl,
  ];
}

function store_image_variants(array $file, bool $withThumb = true, bool $requireUploaded = true): array {
  if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) json_err('upload_failed', 400);
  if (($file['size'] ?? 0) > IMG_MAX_BYTES) json_err('too_large', 413);
  $tmp = (string)($file['tmp_name'] ?? '');
  if ($tmp === '' || !is_file($tmp)) json_err('upload_failed', 400);
  if ($requireUploaded && !is_uploaded_file($tmp)) json_err('upload_failed', 400);

  $finfo = new finfo(FILEINFO_MIME_TYPE);
  $mime = (string)$finfo->file($tmp);
  $map = [
    'image/jpeg' => 'jpg',
    'image/png'  => 'png',
    'image/webp' => 'webp',
    'image/gif'  => 'gif',
    'image/avif' => 'avif',
  ];
  if (!isset($map[$mime])) json_err('bad_type', 415);

  // getimagesize blocks SVG-as-image / polyglot uploads served as image
  $info = @getimagesize($tmp);
  if ($info === false) json_err('bad_image', 415);
  $w = (int)$info[0];
  $h = (int)$info[1];
  if ($w < 8 || $h < 8) json_err('bad_dimensions', 422);
  if ($w > IMG_MAX_DIMENSION || $h > IMG_MAX_DIMENSION || ($w * $h) > IMG_MAX_PIXELS) {
    json_err('bad_dimensions', 422);
  }

  // Ensure enough memory for decoding large multi-megapixel uploads on shared hosts.
  @ini_set('memory_limit', '256M');

  $dir = uploads_dir();
  $base = bin2hex(random_bytes(8));
  $result = null;

  // Prefer engine with WebP support; fall back gracefully to JPEG/PNG optimization.
  if (imagick_supports_webp()) {
    $result = process_with_imagick($tmp, $mime, $dir, $base, true, $withThumb);
  }
  if ($result === null && gd_supports_webp()) {
    $result = process_with_gd($tmp, $mime, $dir, $base, true, $withThumb);
  }
  if ($result === null && extension_loaded('imagick') && class_exists('Imagick')) {
    $result = process_with_imagick($tmp, $mime, $dir, $base, false, $withThumb);
  }
  if ($result === null && extension_loaded('gd')) {
    $result = process_with_gd($tmp, $mime, $dir, $base, false, $withThumb);
  }

  // Final safety fallback if neither Imagick nor GD could decode the source format.
  if ($result === null) {
    $rawName = $base . '.' . $map[$mime];
    $dest = $dir . '/' . $rawName;
    $moved = $requireUploaded ? @move_uploaded_file($tmp, $dest) : @copy($tmp, $dest);
    if (!$moved) json_err('write_failed', 500);
    @chmod($dest, 0644);
    $url = '/uploads/' . $rawName;
    $result = [
      'url' => $url,
      'image_url' => $url,
      'thumbnail_url' => $url,
      'thumbnailUrl' => $url,
    ];
  }

  // Always remove the temporary uploaded file so no raw copy lingers.
  if (is_file($tmp)) {
    @unlink($tmp);
  }

  return $result;
}

function store_image(array $file): string {
  $res = store_image_variants($file, true, true);
  return $res['url'];
}

function store_font(array $file): string {
  if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) json_err('upload_failed', 400);
  if (($file['size'] ?? 0) > FONT_MAX_BYTES) json_err('too_large', 413);
  $tmp = (string)$file['tmp_name'];
  $finfo = new finfo(FILEINFO_MIME_TYPE);
  $mime = strtolower((string)$finfo->file($tmp));
  $orig = strtolower((string)($file['name'] ?? ''));
  $ext = str_ends_with($orig, '.otf') ? '.otf' : '.ttf';
  $okMime = in_array($mime, ['font/ttf', 'font/otf', 'application/font-sfnt', 'application/x-font-ttf', 'application/octet-stream', 'font/sfnt'], true);
  if (!$okMime) json_err('bad_type', 415);
  // basic magic check: TTF starts 00 01 00 00 / OTTO / wOFF
  $head = @file_get_contents($tmp, false, null, 0, 8);
  $magicOk = is_string($head) && (
    str_starts_with($head, "\x00\x01\x00\x00") || str_starts_with($head, 'OTTO') ||
    str_starts_with($head, 'wOFF') || str_starts_with($head, 'true')
  );
  if (!$magicOk) json_err('bad_font', 415);
  $name = bin2hex(random_bytes(8)) . $ext;
  $dest = fonts_dir() . '/' . $name;
  if (!@move_uploaded_file($tmp, $dest)) json_err('write_failed', 500);
  @chmod($dest, 0644);
  return '/fonts/' . $name;
}
