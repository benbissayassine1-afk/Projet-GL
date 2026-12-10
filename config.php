<?php
declare(strict_types=1);
ini_set('display_errors', '0');   // les avertissements PHP ne doivent jamais polluer le JSON
/* StudentHub – configuration, base de données et utilitaires communs. */
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax']);
session_start();
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

const UPLOAD_DIR = __DIR__ . '/uploads';
const MAX_PDF = 10 * 1024 * 1024;   // 10 Mo
const MAX_IMG = 5 * 1024 * 1024;    // 5 Mo / image

function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $dir = __DIR__ . '/data';
    if (!is_dir($dir)) mkdir($dir, 0775, true);
    $pdo = new PDO('sqlite:' . $dir . '/studenthub.sqlite');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec('PRAGMA foreign_keys = ON');
    $pdo->exec(file_get_contents(__DIR__ . '/schema.sql'));
    // Migration : anciennes bases sans rôle / statut
    $cols = array_column($pdo->query('PRAGMA table_info(users)')->fetchAll(), 'name');
    if (!in_array('role', $cols, true)) $pdo->exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'student'");
    if (!in_array('status', $cols, true)) $pdo->exec("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active'");
    return $pdo;
}

function out(array $data, int $code = 200): never {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function fail(string $msg, int $code = 400): never { out(['error' => $msg], $code); }
function method(): string { return $_SERVER['REQUEST_METHOD'] ?? 'GET'; }

function body(): array {
    if (str_contains($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) {
        $d = json_decode(file_get_contents('php://input') ?: '', true);
        return is_array($d) ? $d : [];
    }
    return $_POST;
}
function clean(mixed $v, int $max = 255): string {
    return mb_substr(trim(strip_tags((string)($v ?? ''))), 0, $max);
}
function current_user(): ?array {
    if (empty($_SESSION['uid'])) return null;
    $s = db()->prepare('SELECT id, name, email, university, level, role, status FROM users WHERE id = ?');
    $s->execute([$_SESSION['uid']]);
    $u = $s->fetch();
    if (!$u || $u['status'] === 'blocked') { $_SESSION = []; return null; }
    return $u;
}
function require_admin(): array {
    $u = require_login();
    if ($u['role'] !== 'admin') fail('Accès réservé aux administrateurs.', 403);
    return $u;
}
function require_login(): array {
    $u = current_user();
    if (!$u) fail('Connectez-vous pour effectuer cette action.', 401);
    return $u;
}
function short_name(string $name): string {
    $p = preg_split('/\s+/', trim($name));
    return count($p) > 1 ? $p[0] . ' ' . mb_strtoupper(mb_substr(end($p), 0, 1)) . '.' : $p[0];
}

/** Enregistre un fichier téléversé après vérification du vrai type MIME. */
function store_upload(array $f, array $mimes, int $max): string {
    if (($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) fail('Échec du téléversement du fichier.');
    if ($f['size'] > $max) fail('Fichier trop volumineux (max. ' . round($max / 1048576) . ' Mo).');
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
    if (!isset($mimes[$mime])) fail('Format de fichier non accepté.');
    if (!is_dir(UPLOAD_DIR)) mkdir(UPLOAD_DIR, 0775, true);
    $name = bin2hex(random_bytes(12)) . '.' . $mimes[$mime];
    if (!move_uploaded_file($f['tmp_name'], UPLOAD_DIR . '/' . $name)) fail('Impossible d’enregistrer le fichier.', 500);
    return $name;
}
/** Jusqu'à 5 images JPG/PNG depuis $_FILES['images'][]. Retourne les chemins publics. */
function store_images(): array {
    $paths = [];
    $f = $_FILES['images'] ?? null;
    if (!$f || !is_array($f['name'])) return $paths;
    for ($i = 0; $i < min(count($f['name']), 5); $i++) {
        if ($f['error'][$i] === UPLOAD_ERR_NO_FILE) continue;
        $one = ['name' => $f['name'][$i], 'tmp_name' => $f['tmp_name'][$i], 'size' => $f['size'][$i], 'error' => $f['error'][$i]];
        $paths[] = 'backend/uploads/' . store_upload($one, ['image/jpeg' => 'jpg', 'image/png' => 'png'], MAX_IMG);
    }
    return $paths;
}

/** Crée une notification pour un utilisateur. */
function notify(int $uid, string $type, string $title, string $body = '', string $link = ''): void {
    db()->prepare('INSERT INTO notifications (user_id, type, title, body, link) VALUES (?,?,?,?,?)')
        ->execute([$uid, $type, mb_substr($title, 0, 120), mb_substr($body, 0, 240), $link]);
}
function unread_messages(int $uid): int {
    $s = db()->prepare('SELECT COUNT(*) FROM messages WHERE recipient_id = ? AND is_read = 0');
    $s->execute([$uid]);
    return (int)$s->fetchColumn();
}

/* Protection CSRF : une requête d'écriture doit provenir du même site. */
if (method() !== 'GET' && !empty($_SERVER['HTTP_ORIGIN'])) {
    $oh = parse_url($_SERVER['HTTP_ORIGIN'], PHP_URL_HOST);
    $hh = preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '');
    if ($oh !== $hh) fail('Requête refusée.', 403);
}
