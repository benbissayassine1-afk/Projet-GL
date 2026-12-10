<?php
require __DIR__ . '/config.php';
$s = db()->prepare('SELECT title, file FROM documents WHERE id = ?');
$s->execute([(int)($_GET['id'] ?? 0)]);
$d = $s->fetch();
$path = $d ? UPLOAD_DIR . '/' . basename($d['file']) : '';
if (!$d || !is_file($path)) { http_response_code(404); exit('Document introuvable.'); }
$slug = trim(preg_replace('/[^A-Za-z0-9]+/', '-', iconv('UTF-8', 'ASCII//TRANSLIT', $d['title'])), '-') ?: 'document';
$mode = isset($_GET['inline']) ? 'inline' : 'attachment';
header('Content-Type: application/pdf');
header("Content-Disposition: $mode; filename=\"$slug.pdf\"");
header('Content-Length: ' . filesize($path));
readfile($path);
