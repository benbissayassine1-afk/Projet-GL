<?php
require __DIR__ . '/config.php';
$me = require_login();
$db = db();

if (method() === 'GET') {
    $s = $db->prepare('SELECT id, type, title, body, link, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 20');
    $s->execute([$me['id']]);
    $c = $db->prepare('SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0');
    $c->execute([$me['id']]);
    out(['items' => $s->fetchAll(), 'unread' => (int)$c->fetchColumn(), 'messages_unread' => unread_messages((int)$me['id'])]);
}
if (method() === 'POST' && ($_GET['action'] ?? '') === 'read') {
    $d = body();
    if (!empty($d['id'])) $db->prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')->execute([(int)$d['id'], $me['id']]);
    else $db->prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?')->execute([$me['id']]);
    out(['ok' => true]);
}
fail('Méthode non autorisée.', 405);
