<?php
require __DIR__ . '/config.php';
$me = require_admin();           // 401 si non connecté, 403 si non administrateur
$db = db();
$action = $_GET['action'] ?? 'stats';

const CONTENT = ['documents' => 'documents', 'listings' => 'listings', 'housing' => 'housing'];

function remove_files(array $names): void {
    foreach ($names as $n) {
        $n = basename((string)$n);
        if ($n === '' || $n === 'demo.pdf') continue;      // fichier partagé des données de démo
        $p = UPLOAD_DIR . '/' . $n;
        if (is_file($p)) @unlink($p);
    }
}
function image_names(?string $json): array { return array_map('basename', json_decode($json ?: '[]', true) ?: []); }
function target_user(PDO $db, array $me, array $d): array {
    $s = $db->prepare('SELECT id, role FROM users WHERE id = ?');
    $s->execute([(int)($d['id'] ?? 0)]);
    $t = $s->fetch();
    if (!$t) fail('Utilisateur introuvable.', 404);
    if ((int)$t['id'] === (int)$me['id'] || $t['role'] === 'admin') fail('Action impossible sur un compte administrateur.', 400);
    return $t;
}

if (method() === 'GET') {
    if ($action === 'stats') {
        $n = fn(string $sql) => (int)$db->query($sql)->fetchColumn();
        out([
            'students'  => $n("SELECT COUNT(*) FROM users WHERE role = 'student'"),
            'documents' => $n('SELECT COUNT(*) FROM documents'),
            'listings'  => $n('SELECT COUNT(*) FROM listings'),
            'housing'   => $n('SELECT COUNT(*) FROM housing'),
        ]);
    }
    if ($action === 'users') {
        $w = ''; $p = [];
        if ($q = clean($_GET['q'] ?? '', 80)) { $w = 'WHERE u.name LIKE ? OR u.email LIKE ? OR u.university LIKE ?'; $p = ["%$q%", "%$q%", "%$q%"]; }
        $s = $db->prepare("SELECT u.id, u.name, u.email, u.university, u.role, u.status, u.created_at,
            (SELECT COUNT(*) FROM documents WHERE user_id = u.id) + (SELECT COUNT(*) FROM listings WHERE user_id = u.id) + (SELECT COUNT(*) FROM housing WHERE user_id = u.id) AS posts
            FROM users u $w ORDER BY u.id DESC LIMIT 200");
        $s->execute($p);
        out(['items' => $s->fetchAll()]);
    }
    if ($action === 'content') {
        $res = [];
        foreach (CONTENT as $key => $table) {
            $res[$key] = $db->query("SELECT t.id, t.title, t.created_at, u.name AS author FROM $table t JOIN users u ON u.id = t.user_id ORDER BY t.id DESC LIMIT 30")->fetchAll();
        }
        out($res);
    }
    fail('Action inconnue.', 404);
}

if (method() === 'POST') {
    $d = body();
    if ($action === 'block') {
        target_user($db, $me, $d);
        $db->prepare('UPDATE users SET status = ? WHERE id = ?')->execute([!empty($d['blocked']) ? 'blocked' : 'active', (int)$d['id']]);
        out(['ok' => true]);
    }
    if ($action === 'delete_user') {
        target_user($db, $me, $d);
        $id = (int)$d['id'];
        $files = $db->prepare('SELECT file FROM documents WHERE user_id = ?'); $files->execute([$id]);
        remove_files($files->fetchAll(PDO::FETCH_COLUMN));
        foreach (['listings', 'housing'] as $t) {
            $im = $db->prepare("SELECT images FROM $t WHERE user_id = ?"); $im->execute([$id]);
            foreach ($im->fetchAll(PDO::FETCH_COLUMN) as $json) remove_files(image_names($json));
        }
        $db->prepare('DELETE FROM users WHERE id = ?')->execute([$id]);   // supprime aussi ses annonces (ON DELETE CASCADE)
        out(['ok' => true]);
    }
    if ($action === 'delete_content') {
        $type = $d['type'] ?? '';
        if (!isset(CONTENT[$type])) fail('Type de contenu invalide.');
        $table = CONTENT[$type];
        $id = (int)($d['id'] ?? 0);
        $col = $type === 'documents' ? 'file' : 'images';
        $s = $db->prepare("SELECT user_id, title, $col AS f FROM $table WHERE id = ?"); $s->execute([$id]);
        $row = $s->fetch();
        if (!$row) fail('Contenu introuvable.', 404);
        remove_files($type === 'documents' ? [$row['f']] : image_names($row['f']));
        $db->prepare("DELETE FROM $table WHERE id = ?")->execute([$id]);
        notify((int)$row['user_id'], 'warning', 'Publication supprimée', '« ' . $row['title'] . ' » a été retirée par la modération.', '');
        out(['ok' => true]);
    }
    fail('Action inconnue.', 404);
}
fail('Méthode non autorisée.', 405);
