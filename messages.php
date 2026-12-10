<?php
require __DIR__ . '/config.php';
$me = require_login();
$db = db();
$uid = (int)$me['id'];
$action = $_GET['action'] ?? 'conversations';

if (method() === 'GET') {
    if ($action === 'unread') out(['unread' => unread_messages($uid)]);

    if ($action === 'conversations') {
        $s = $db->prepare('SELECT m.id, m.body, m.created_at, m.sender_id,
                CASE WHEN m.sender_id = ? THEN m.recipient_id ELSE m.sender_id END AS peer_id
            FROM messages m
            WHERE m.id IN (SELECT MAX(id) FROM messages WHERE sender_id = ? OR recipient_id = ?
                           GROUP BY CASE WHEN sender_id = ? THEN recipient_id ELSE sender_id END)
            ORDER BY m.id DESC LIMIT 60');
        $s->execute([$uid, $uid, $uid, $uid]);
        $items = [];
        $pu = $db->prepare('SELECT name FROM users WHERE id = ?');
        $un = $db->prepare('SELECT COUNT(*) FROM messages WHERE sender_id = ? AND recipient_id = ? AND is_read = 0');
        foreach ($s->fetchAll() as $r) {
            $pu->execute([$r['peer_id']]); $name = $pu->fetchColumn();
            if ($name === false) continue;
            $un->execute([$r['peer_id'], $uid]);
            $items[] = ['peer_id' => (int)$r['peer_id'], 'peer_name' => $name, 'last_body' => mb_substr($r['body'], 0, 90),
                        'last_at' => $r['created_at'], 'mine' => (int)$r['sender_id'] === $uid, 'unread' => (int)$un->fetchColumn()];
        }
        out(['items' => $items]);
    }

    if ($action === 'thread') {
        $peer = (int)($_GET['with'] ?? 0);
        $s = $db->prepare('SELECT id, name, university FROM users WHERE id = ?');
        $s->execute([$peer]);
        $p = $s->fetch();
        if (!$p || $peer === $uid) fail('Utilisateur introuvable.', 404);
        $db->prepare('UPDATE messages SET is_read = 1 WHERE sender_id = ? AND recipient_id = ? AND is_read = 0')->execute([$peer, $uid]);
        $db->prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND type = 'message' AND link = ?")->execute([$uid, 'messages.html?to=' . $peer]);
        $m = $db->prepare('SELECT id, sender_id, body, context, created_at FROM messages
            WHERE (sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?) ORDER BY id DESC LIMIT 300');
        $m->execute([$uid, $peer, $peer, $uid]);
        out(['peer' => $p, 'items' => array_reverse($m->fetchAll())]);
    }
    fail('Action inconnue.', 404);
}

if (method() === 'POST' && $action === 'send') {
    $d = body();
    $to = (int)($d['to'] ?? 0);
    $text = clean($d['body'] ?? '', 2000);
    $ctx = clean($d['context'] ?? '', 140);
    if ($text === '') fail('Écrivez un message avant d’envoyer.');
    if ($to === $uid) fail('Vous ne pouvez pas vous écrire à vous-même.');
    $s = $db->prepare("SELECT id FROM users WHERE id = ? AND status = 'active'");
    $s->execute([$to]);
    if (!$s->fetch()) fail('Destinataire introuvable.', 404);
    $rl = $db->prepare("SELECT COUNT(*) FROM messages WHERE sender_id = ? AND created_at > datetime('now', '-1 minute')");
    $rl->execute([$uid]);
    if ((int)$rl->fetchColumn() >= 20) fail('Trop de messages envoyés. Patientez un instant.', 429);

    $db->prepare('INSERT INTO messages (sender_id, recipient_id, body, context) VALUES (?,?,?,?)')->execute([$uid, $to, $text, $ctx ?: null]);

    // Une seule notification non lue par expéditeur (mise à jour plutôt que répétée)
    $link = 'messages.html?to=' . $uid;
    $title = 'Nouveau message de ' . short_name($me['name']);
    $ex = $db->prepare("SELECT id FROM notifications WHERE user_id = ? AND type = 'message' AND link = ? AND is_read = 0");
    $ex->execute([$to, $link]);
    if ($id = $ex->fetchColumn())
        $db->prepare("UPDATE notifications SET title = ?, body = ?, created_at = CURRENT_TIMESTAMP WHERE id = ?")->execute([$title, mb_substr($text, 0, 120), $id]);
    else notify($to, 'message', $title, mb_substr($text, 0, 120), $link);
    out(['id' => (int)$db->lastInsertId()], 201);
}
fail('Méthode non autorisée.', 405);
