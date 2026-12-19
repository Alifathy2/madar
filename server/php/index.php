<?php
/* ============================================================
   سيرفر ترخيص مَدار ERP — نسخة PHP (لأي استضافة عادية / cPanel)
   ------------------------------------------------------------
   ارفع المجلد كله على الاستضافة، وخلي PHP 7.4+ شغّال.
   البيانات بتتخزن في data/db.json — تأكد إن المجلد قابل للكتابة (755 أو 777).
   ⚠️ غيّر ADMIN_KEY قبل النشر.
   ============================================================ */

declare(strict_types=1);

/* توافق مع PHP 7.4 */
if (!function_exists('str_starts_with')) {
    function str_starts_with(string $h, string $n): bool { return $n === '' || strncmp($h, $n, strlen($n)) === 0; }
}

/* ---------------- الإعدادات ---------------- */
$ADMIN_KEY  = getenv('ADMIN_KEY') ?: 'MADAR-LIC-2026-9f3b7c1d';
$TRIAL_DAYS = max(1, (int)(getenv('TRIAL_DAYS') ?: 30));
$MAX_BEATS  = 5000;

$DATA_DIR = __DIR__ . '/data';
$DB_FILE  = $DATA_DIR . '/db.json';
$PUBLIC   = __DIR__ . '/../public';

$DEV_RE = '/^ZK-[A-Z0-9]{4}-[A-Z0-9]{4}$/';

/* ---------------- CORS ---------------- */
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS');
header('Access-Control-Allow-Headers: Content-Type,Authorization,X-Admin-Key');
header('Access-Control-Max-Age: 86400');
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') { http_response_code(204); exit; }

/* ---------------- أدوات ---------------- */
function now_iso(): string { return gmdate('Y-m-d\TH:i:s.') . substr(sprintf('%06d', (int)(fmod(microtime(true), 1) * 1e6)), 0, 3) . 'Z'; }
function add_days(int $d): string { return gmdate('Y-m-d\TH:i:s\Z', time() + $d * 86400); }
function uid(): string { return bin2hex(random_bytes(12)); }
function sstr($v, int $n = 500): string {
    $s = trim((string)($v ?? ''));
    return function_exists('mb_substr') ? mb_substr($s, 0, $n) : substr($s, 0, $n);
}
function jout(int $code, $obj): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($obj, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function body(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') return [];
    $o = json_decode($raw, true);
    return is_array($o) ? $o : [];
}
function ensure_dir(string $p): void { if (!is_dir($p)) { @mkdir($p, 0775, true); } }
function load_db(string $file): array {
    ensure_dir(dirname($file));
    if (!is_file($file)) return ['devices' => [], 'beats' => []];
    $o = json_decode((string)@file_get_contents($file), true);
    if (!is_array($o)) return ['devices' => [], 'beats' => []];
    return ['devices' => is_array($o['devices'] ?? null) ? $o['devices'] : [], 'beats' => is_array($o['beats'] ?? null) ? $o['beats'] : []];
}
function save_db(string $file, array $db): void {
    ensure_dir(dirname($file));
    $tmp = $file . '.tmp';
    if (@file_put_contents($tmp, json_encode($db, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX) !== false) {
        @rename($tmp, $file);
    }
}
function page_of(array $items): void {
    $per = min(500, max(1, (int)($_GET['perPage'] ?? 30)));
    $page = max(1, (int)($_GET['page'] ?? 1));
    $sort = (string)($_GET['sort'] ?? '-updated');
    $dir = str_starts_with($sort, '-') ? -1 : 1;
    $f = ltrim($sort, '-');
    usort($items, function ($a, $b) use ($f, $dir) {
        $x = $a[$f] ?? ''; $y = $b[$f] ?? '';
        return ($x <=> $y) * $dir;
    });
    $total = count($items);
    jout(200, [
        'page' => $page, 'perPage' => $per, 'totalItems' => $total,
        'totalPages' => (int)ceil($total / $per),
        'items' => array_slice($items, ($page - 1) * $per, $per),
    ]);
}

/* ---------------- التوجيه ---------------- */
$uri  = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/index.php')), '/');
if ($base && str_starts_with($uri, $base)) $uri = substr($uri, strlen($base));
$uri  = '/' . ltrim($uri, '/');
$DB   = load_db($DB_FILE);
$isAdmin = (($_GET['key'] ?? '') === $ADMIN_KEY) || (($_SERVER['HTTP_X_ADMIN_KEY'] ?? '') === $ADMIN_KEY);
$method  = $_SERVER['REQUEST_METHOD'] ?? 'GET';

/* ---- API ---- */
if (str_starts_with($uri, '/api/')) {
    $p = preg_replace('#^/api/collections/?#', '', $uri);
    $p = rtrim($p, '/');

    if ($uri === '/api/health') jout(200, ['ok' => true, 'time' => now_iso(), 'devices' => count($DB['devices'])]);

    /* ---- نشر تحديث جديد للبرنامج ---- */
    if ($uri === '/api/publish') {
        if (!$isAdmin) jout(403, ['message' => 'مفتاح الإدارة مطلوب']);
        if ($method !== 'POST') jout(405, ['message' => 'method not allowed']);
        $version = sstr($_GET['version'] ?? '', 20);
        $notes = sstr($_GET['notes'] ?? '', 2000);
        if (!preg_match('/^\d+\.\d+\.\d+$/', $version)) jout(400, ['message' => 'رقم النسخة لازم يكون شكله 1.2.3']);
        $raw = file_get_contents('php://input');
        if ($raw === false || strlen($raw) < 20000) jout(400, ['message' => 'ملف البرنامج غير صالح أو صغير جداً']);
        ensure_dir($PUBLIC);
        @file_put_contents($PUBLIC . '/erp.html', $raw, LOCK_EX);
        $sha = hash('sha256', $raw);
        $proto = explode(',', $_SERVER['HTTP_X_FORWARDED_PROTO'] ?? 'http')[0];
        $host = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? ($_SERVER['HTTP_HOST'] ?? 'localhost');
        $base = rtrim(getenv('PUBLIC_URL') ?: ($proto . '://' . $host), '/');
        $manifest = [
            'version' => $version, 'sha256' => $sha, 'url' => $base . '/erp.html',
            'notes' => $notes, 'published' => now_iso(), 'size' => strlen($raw),
        ];
        @file_put_contents($PUBLIC . '/update.json', json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
        jout(200, $manifest);
    }

    /* devices */
    if ($p === 'devices/records') {
        if ($method === 'GET') {
            if ($isAdmin) page_of($DB['devices']);
            $did = strtoupper(sstr($_GET['did'] ?? '', 40));
            if ($did === '') jout(400, ['message' => 'did مطلوب']);
            $rec = null;
            foreach ($DB['devices'] as $d) { if (($d['device_id'] ?? '') === $did) { $rec = $d; break; } }
            page_of($rec ? [$rec] : []);
        }
        if ($method === 'POST') {
            $b = body();
            $did = strtoupper(sstr($b['device_id'] ?? '', 40));
            if (!preg_match($DEV_RE, $did)) jout(400, ['message' => 'device_id شكله ZK-XXXX-XXXX']);
            foreach ($DB['devices'] as $i => $d) {
                if (($d['device_id'] ?? '') === $did) {
                    if (!$isAdmin) { $DB['devices'][$i]['app_ver'] = sstr($b['app_ver'] ?? '', 20); $DB['devices'][$i]['updated'] = now_iso(); save_db($DB_FILE, $DB); }
                    jout(200, $DB['devices'][$i]);
                }
            }
            $status = ($isAdmin && in_array($b['status'] ?? '', ['trial', 'active', 'blocked'], true)) ? $b['status'] : 'trial';
            $trialEnd = ($isAdmin && !empty($b['trial_end'])) ? gmdate('Y-m-d\TH:i:s\Z', strtotime((string)$b['trial_end'])) : add_days($TRIAL_DAYS);
            $rec = [
                'id' => uid(), 'device_id' => $did,
                'customer' => sstr($b['customer'] ?? '', 200),
                'phone' => $isAdmin ? sstr($b['phone'] ?? '', 50) : '',
                'note' => $isAdmin ? sstr($b['note'] ?? '', 500) : '',
                'status' => $status, 'trial_end' => $trialEnd,
                'first_seen' => now_iso(), 'app_ver' => sstr($b['app_ver'] ?? '', 20),
                'created' => now_iso(), 'updated' => now_iso(),
            ];
            $DB['devices'][] = $rec; save_db($DB_FILE, $DB);
            jout(200, $rec);
        }
        jout(405, ['message' => 'method not allowed']);
    }

    if (preg_match('#^devices/records/([A-Za-z0-9_\-]+)$#', $p, $m)) {
        $id = $m[1]; $idx = -1;
        foreach ($DB['devices'] as $i => $d) { if (($d['id'] ?? '') === $id || ($d['device_id'] ?? '') === $id) { $idx = $i; break; } }
        if ($idx < 0) jout(404, ['message' => 'الجهاز غير موجود']);
        if (!$isAdmin) jout(403, ['message' => 'مفتاح الإدارة مطلوب']);
        if ($method === 'GET') jout(200, $DB['devices'][$idx]);
        if ($method === 'PATCH' || $method === 'PUT') {
            $b = body(); $d = $DB['devices'][$idx];
            foreach (['customer' => 200, 'phone' => 50, 'note' => 500, 'app_ver' => 20] as $k => $n) {
                if (array_key_exists($k, $b)) $d[$k] = sstr($b[$k], $n);
            }
            if (array_key_exists('status', $b) && in_array($b['status'], ['trial', 'active', 'blocked'], true)) $d['status'] = $b['status'];
            if (!empty($b['trial_end'])) { $t = strtotime((string)$b['trial_end']); if ($t) $d['trial_end'] = gmdate('Y-m-d\TH:i:s\Z', $t); }
            $d['updated'] = now_iso();
            $DB['devices'][$idx] = $d; save_db($DB_FILE, $DB);
            jout(200, $d);
        }
        if ($method === 'DELETE') { array_splice($DB['devices'], $idx, 1); save_db($DB_FILE, $DB); jout(200, ['ok' => true]); }
        jout(405, ['message' => 'method not allowed']);
    }

    /* beats */
    if ($p === 'beats/records') {
        if ($method === 'GET') { if (!$isAdmin) jout(403, ['message' => 'مفتاح الإدارة مطلوب']); page_of($DB['beats']); }
        if ($method === 'POST') {
            $b = body(); $did = strtoupper(sstr($b['device_id'] ?? '', 40));
            if (!preg_match($DEV_RE, $did)) jout(400, ['message' => 'device_id غير صحيح']);
            $rec = ['id' => uid(), 'device_id' => $did, 'app_ver' => sstr($b['app_ver'] ?? '', 20), 'created' => now_iso(), 'updated' => now_iso()];
            array_unshift($DB['beats'], $rec);
            if (count($DB['beats']) > $MAX_BEATS) $DB['beats'] = array_slice($DB['beats'], 0, $MAX_BEATS);
            save_db($DB_FILE, $DB);
            jout(200, $rec);
        }
        jout(405, ['message' => 'method not allowed']);
    }

    jout(404, ['message' => 'not found']);
}

/* ---- الملفات الثابتة + لوحة التحكم ---- */
$rel = $uri === '/' ? '/index.html' : $uri;
$file = realpath($PUBLIC . $rel);
$root = realpath($PUBLIC);
if ($file && $root && str_starts_with($file, $root) && is_file($file)) {
    $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
    $mime = ['html' => 'text/html; charset=utf-8', 'js' => 'application/javascript; charset=utf-8', 'css' => 'text/css; charset=utf-8',
             'json' => 'application/json; charset=utf-8', 'svg' => 'image/svg+xml', 'png' => 'image/png', 'ico' => 'image/x-icon'][$ext] ?? 'application/octet-stream';
    header('Content-Type: ' . $mime);
    header('Cache-Control: no-cache');
    readfile($file);
    exit;
}
$idx = $PUBLIC . '/index.html';
if (is_file($idx)) { header('Content-Type: text/html; charset=utf-8'); readfile($idx); exit; }
http_response_code(404);
echo '404 — ارفع مجلد public جانب index.php';
