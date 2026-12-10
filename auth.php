<?php
require __DIR__ . '/config.php';
$action = $_GET['action'] ?? 'me';

if ($action === 'me') out(['user' => current_user()]);
if (method() !== 'POST') fail('Méthode non autorisée.', 405);
$d = body();

if ($action === 'register') {
    $name = clean($d['name'] ?? '', 80);
    $email = strtolower(clean($d['email'] ?? '', 120));
    $pass = (string)($d['password'] ?? '');
    if (mb_strlen($name) < 2) fail('Indiquez votre nom complet.');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Adresse e-mail invalide.');
    if (strlen($pass) < 8) fail('Le mot de passe doit contenir au moins 8 caractères.');
    $s = db()->prepare('SELECT 1 FROM users WHERE email = ?');
    $s->execute([$email]);
    if ($s->fetch()) fail('Un compte existe déjà avec cet e-mail.', 409);
    $s = db()->prepare('INSERT INTO users (name, email, password, university, level) VALUES (?,?,?,?,?)');
    $s->execute([$name, $email, password_hash($pass, PASSWORD_DEFAULT), clean($d['university'] ?? '', 120), clean($d['level'] ?? '', 40)]);
    session_regenerate_id(true);
    $_SESSION['uid'] = (int)db()->lastInsertId();
    notify($_SESSION['uid'], 'welcome', 'Bienvenue sur StudentHub !', 'Partagez un cours, vendez un article ou trouvez un logement.', 'documents.html');
    out(['user' => current_user()], 201);
}
if ($action === 'login') {
    $s = db()->prepare('SELECT * FROM users WHERE email = ?');
    $s->execute([strtolower(clean($d['email'] ?? '', 120))]);
    $u = $s->fetch();
    if (!$u || !password_verify((string)($d['password'] ?? ''), $u['password'])) { usleep(400000); fail('E-mail ou mot de passe incorrect.', 401); }
    if ($u['status'] === 'blocked') fail('Ce compte a été bloqué. Contactez un administrateur.', 403);
    session_regenerate_id(true);
    $_SESSION['uid'] = (int)$u['id'];
    out(['user' => current_user()]);
}
if ($action === 'logout') {
    $_SESSION = [];
    session_destroy();
    out(['ok' => true]);
}
fail('Action inconnue.', 404);
