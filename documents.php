<?php
require __DIR__ . '/config.php';

if (method() === 'GET') {
    $w = []; $p = [];
    if ($q = clean($_GET['q'] ?? '', 80)) { $w[] = '(d.title LIKE ? OR d.description LIKE ?)'; array_push($p, "%$q%", "%$q%"); }
    foreach (['subject' => 'subject', 'level' => 'level', 'type' => 'doc_type'] as $param => $col) {
        if ($v = clean($_GET[$param] ?? '', 60)) { $w[] = "d.$col = ?"; $p[] = $v; }
    }
    $sql = 'SELECT d.id, d.user_id, d.title, d.description, d.subject, d.doc_type, d.level, d.created_at, u.name AS author
            FROM documents d JOIN users u ON u.id = d.user_id'
         . ($w ? ' WHERE ' . implode(' AND ', $w) : '') . ' ORDER BY d.id DESC LIMIT 100';
    $s = db()->prepare($sql); $s->execute($p);
    $items = array_map(fn($r) => $r + ['author_short' => short_name($r['author'])], $s->fetchAll());
    out(['items' => $items]);
}

if (method() === 'POST') {
    $u = require_login();
    $title = clean($_POST['title'] ?? '', 120);
    $subject = clean($_POST['subject'] ?? '', 60);
    $type = clean($_POST['doc_type'] ?? '', 20);
    $level = clean($_POST['level'] ?? '', 40);
    if (mb_strlen($title) < 3) fail('Ajoutez un titre clair (3 caractères minimum).');
    if (!$subject || !$type || !$level) fail('Choisissez la matière, le type et le niveau.');
    if (empty($_FILES['file'])) fail('Ajoutez votre document au format PDF.');
    $file = store_upload($_FILES['file'], ['application/pdf' => 'pdf'], MAX_PDF);
    $s = db()->prepare('INSERT INTO documents (user_id, title, description, subject, doc_type, level, file) VALUES (?,?,?,?,?,?,?)');
    $s->execute([$u['id'], $title, clean($_POST['description'] ?? '', 600), $subject, $type, $level, $file]);
    notify((int)$u['id'], 'success', 'Document publié', '« ' . $title . ' » est visible par la communauté.', 'documents.html');
    out(['id' => (int)db()->lastInsertId()], 201);
}
fail('Méthode non autorisée.', 405);
