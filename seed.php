<?php
// Données de démonstration : php backend/seed.php   (compte : demo@studenthub.tn / demo1234)
if (PHP_SAPI !== 'cli') exit('CLI uniquement');
$_SERVER['REQUEST_METHOD'] = 'GET';
require __DIR__ . '/config.php';
$db = db();
if ($db->query('SELECT COUNT(*) FROM users')->fetchColumn() > 0) exit("Base déjà initialisée.\n");
$ins = $db->prepare('INSERT INTO users (name,email,password,university,level) VALUES (?,?,?,?,?)');
foreach ([['Yassine Ben Ali', 'demo@studenthub.tn', 'Université de Tunis El Manar', 'Master 1'], ['Nour Bouzid', 'nour@studenthub.tn', 'Université de Carthage', 'Licence 3'], ['Inès Rekik', 'ines@studenthub.tn', 'Université de Sfax', 'Licence 2']] as $u)
    $ins->execute([$u[0], $u[1], password_hash('demo1234', PASSWORD_DEFAULT), $u[2], $u[3]]);
$pdf = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 150]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<</Length 52>>stream\nBT /F1 18 Tf 30 75 Td (Document de demonstration) Tj ET\nendstream endobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF";
if (!is_dir(UPLOAD_DIR)) mkdir(UPLOAD_DIR, 0775, true);
file_put_contents(UPLOAD_DIR . '/demo.pdf', $pdf);
$d = $db->prepare('INSERT INTO documents (user_id,title,description,subject,doc_type,level,file) VALUES (?,?,?,?,?,?,?)');
foreach ([[1, 'Cours d’algèbre linéaire', 'Espaces vectoriels, applications linéaires et exercices corrigés.', 'Mathématiques', 'Cours', 'Licence 1'], [2, 'Exercices de programmation C', 'Pointeurs, structures et allocation dynamique.', 'Informatique', 'TD', 'Licence 2'], [3, 'Résumé des réseaux informatiques', 'Modèle OSI, TCP/IP et adressage en une page.', 'Réseaux', 'Résumé', 'Licence 3']] as $r)
    $d->execute([...$r, 'demo.pdf']);
$m = $db->prepare('INSERT INTO listings (user_id,title,description,category,price,item_state,city) VALUES (?,?,?,?,?,?,?)');
foreach ([[2, 'Bureau d’étude', 'Plateau chêne clair, 120 cm.', 'Mobilier', 120, 'Très bon état', 'Tunis'], [3, 'Chaise de bureau', 'Dossier ergonomique, accoudoirs réglables.', 'Mobilier', 45, 'Bon état', 'Ariana'], [1, 'Micro-ondes', '800 W, fonctionne parfaitement.', 'Cuisine', 90, 'Bon état', 'La Marsa']] as $r) $m->execute($r);
$h = $db->prepare('INSERT INTO housing (user_id,kind,title,description,city,housing_type,price,rooms,places,conditions) VALUES (?,?,?,?,?,?,?,?,?,?)');
foreach ([[2, 'location', 'Studio meublé à Ariana', 'Lumineux, kitchenette, proche transports.', 'Ariana', 'Studio', 680, 1, 1, 'Charges incluses'], [3, 'location', 'Appartement S+1 à Tunis', 'Séjour lumineux et cuisine équipée.', 'Tunis', 'Appartement', 950, 2, 1, 'Non fumeur'], [1, 'colocation', 'Chambre en colocation à La Marsa', 'Appartement calme, wifi rapide.', 'La Marsa', 'Chambre', 420, 3, 1, 'Disponible en septembre']] as $r) $h->execute($r);
$db->prepare('INSERT INTO messages (sender_id, recipient_id, body, context) VALUES (2, 1, ?, ?)')->execute(['Bonjour ! Le bureau d’étude est-il toujours disponible ?', 'Bureau d’étude']);
notify(1, 'message', 'Nouveau message de Nour B.', 'Bonjour ! Le bureau d’étude est-il toujours disponible ?', 'messages.html?to=2');
notify(1, 'welcome', 'Bienvenue sur StudentHub !', 'Partagez un cours, vendez un article ou trouvez un logement.', 'documents.html');
echo "Base de démonstration créée.\n";
