<?php
// Crée (ou promeut) un administrateur.
// Usage : php backend/create_admin.php [email] [mot_de_passe] [nom]
// Défaut : admin@studenthub.tn / admin1234  → changez le mot de passe !
if (PHP_SAPI !== 'cli') exit('CLI uniquement');
$_SERVER['REQUEST_METHOD'] = 'GET';
require __DIR__ . '/config.php';
[, $email, $pass, $name] = $argv + [null, 'admin@studenthub.tn', 'admin1234', 'Administrateur'];
$email = strtolower(trim($email));
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) exit("E-mail invalide.\n");
if (strlen($pass) < 8) exit("Mot de passe : 8 caractères minimum.\n");
$db = db();
$s = $db->prepare('SELECT id FROM users WHERE email = ?'); $s->execute([$email]);
if ($id = $s->fetchColumn()) {
    $db->prepare("UPDATE users SET role='admin', status='active', password=? WHERE id=?")->execute([password_hash($pass, PASSWORD_DEFAULT), $id]);
    echo "Compte existant promu administrateur : $email\n";
} else {
    $db->prepare("INSERT INTO users (name,email,password,university,level,role) VALUES (?,?,?,?,?, 'admin')")
       ->execute([$name, $email, password_hash($pass, PASSWORD_DEFAULT), 'StudentHub', '']);
    echo "Administrateur créé : $email\n";
}
echo "Connectez-vous sur login.html puis ouvrez admin.html (menu du compte → Administration).\n";
