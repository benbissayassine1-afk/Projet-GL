<?php
require __DIR__ . '/config.php';

if (method() === 'GET') {
    $w = []; $p = [];
    if ($q = clean($_GET['q'] ?? '', 80)) { $w[] = '(l.title LIKE ? OR l.description LIKE ?)'; array_push($p, "%$q%", "%$q%"); }
    if ($v = clean($_GET['category'] ?? '', 40)) { $w[] = 'l.category = ?'; $p[] = $v; }
    if ($v = clean($_GET['state'] ?? '', 40)) { $w[] = 'l.item_state = ?'; $p[] = $v; }
    if (is_numeric($_GET['max_price'] ?? null)) { $w[] = 'l.price <= ?'; $p[] = (float)$_GET['max_price']; }
    $order = ['price_asc' => 'l.price ASC, l.id DESC', 'price_desc' => 'l.price DESC, l.id DESC'][$_GET['sort'] ?? ''] ?? 'l.id DESC';
    $sql = 'SELECT l.*, u.name AS author FROM listings l JOIN users u ON u.id = l.user_id'
         . ($w ? ' WHERE ' . implode(' AND ', $w) : '') . " ORDER BY $order LIMIT 100";
    $s = db()->prepare($sql); $s->execute($p);
    $items = array_map(fn($r) => array_merge($r, ['images' => json_decode($r['images'], true) ?: [], 'author_short' => short_name($r['author'])]), $s->fetchAll());
    out(['items' => $items]);
}

if (method() === 'POST') {
    $u = require_login();
    $title = clean($_POST['title'] ?? '', 120);
    $cat = clean($_POST['category'] ?? '', 40);
    $state = clean($_POST['item_state'] ?? '', 40);
    $city = clean($_POST['city'] ?? '', 80);
    $price = $_POST['price'] ?? '';
    if (mb_strlen($title) < 3) fail('Ajoutez un titre clair.');
    if (!$cat || !$state || !$city) fail('Catégorie, état et localisation sont obligatoires.');
    if (!is_numeric($price) || $price < 0 || $price > 100000) fail('Indiquez un prix valide en DT.');
    $imgs = store_images();
    $s = db()->prepare('INSERT INTO listings (user_id, title, description, category, price, item_state, city, images) VALUES (?,?,?,?,?,?,?,?)');
    $s->execute([$u['id'], $title, clean($_POST['description'] ?? '', 800), $cat, (float)$price, $state, $city, json_encode($imgs)]);
    notify((int)$u['id'], 'success', 'Annonce publiée', '« ' . $title . ' » est en ligne sur la Marketplace.', 'marketplace.html');
    out(['id' => (int)db()->lastInsertId()], 201);
}
fail('Méthode non autorisée.', 405);
