<?php
// Routeur pour le serveur PHP intégré : php -S localhost:8000 backend/router.php
$p = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (preg_match('#^/backend/(data|schema\.sql|seed\.php|create_admin\.php|router\.php)#', $p)) { http_response_code(403); exit('Accès refusé'); }
return false;
