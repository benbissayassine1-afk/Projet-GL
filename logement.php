<?php
require __DIR__ . '/config.php';

if (method() === 'GET') {
    $w = []; $p = [];
    foreach (['kind' => 'kind', 'city' => 'city', 'type' => 'housing_type'] as $param => $col) {
        if ($v = clean($_GET[$param] ?? '', 40)) { $w[] = "h.$col = ?"; $p[] = $v; }
    }
    if (is_numeric($_GET['min'] ?? null)) { $w[] = 'h.price >= ?'; $p[] = (float)$_GET['min']; }
    if (is_numeric($_GET['max'] ?? null)) { $w[] = 'h.price <= ?'; $p[] = (float)$_GET['max']; }
    $order = ['price_asc' => 'h.price ASC, h.id DESC', 'price_desc' => 'h.price DESC, h.id DESC'][$_GET['sort'] ?? ''] ?? 'h.id DESC';
    $sql = 'SELECT h.*, u.name AS author FROM housing h JOIN users u ON u.id = h.user_id'
         . ($w ? ' WHERE ' . implode(' AND ', $w) : '') . " ORDER BY $order LIMIT 100";
    $s = db()->prepare($sql); $s->execute($p);
    $items = array_map(fn($r) => array_merge($r, ['images' => json_decode($r['images'], true) ?: [], 'author_short' => short_name($r['author'])]), $s->fetchAll());
    out(['items' => $items]);
}

if (method() === 'POST') {
    $u = require_login();
    $kind = $_POST['kind'] ?? 'location';
    if (!in_array($kind, ['location', 'colocation'], true)) fail('Type d’annonce invalide.');
    $title = clean($_POST['title'] ?? '', 120);
    $city = clean($_POST['city'] ?? '', 80);
    $type = clean($_POST['housing_type'] ?? '', 40);
    $price = $_POST['price'] ?? '';
    if (mb_strlen($title) < 3) fail('Ajoutez un titre clair.');
    if (!$city || !$type) fail('Localisation et type de logement sont obligatoires.');
    if (!is_numeric($price) || $price < 0 || $price > 100000) fail('Indiquez un loyer valide en DT.');
    $rooms = max(1, min(20, (int)($_POST['rooms'] ?? 1)));
    $places = max(1, min(20, (int)($_POST['places'] ?? 1)));
    $imgs = store_images();
    $s = db()->prepare('INSERT INTO housing (user_id, kind, title, description, city, housing_type, price, rooms, places, conditions, images) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
    $s->execute([$u['id'], $kind, $title, clean($_POST['description'] ?? '', 800), $city, $type, (float)$price, $rooms, $places, clean($_POST['conditions'] ?? '', 400), json_encode($imgs)]);
    notify((int)$u['id'], 'success', 'Annonce de logement publiée', '« ' . $title . ' » est visible dans la rubrique Logement.', 'logement.html');
    out(['id' => (int)db()->lastInsertId()], 201);
}
fail('Méthode non autorisée.', 405);
