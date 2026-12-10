<?php
require __DIR__ . '/config.php';
$n = fn(string $sql) => (int)db()->query($sql)->fetchColumn();
out([
    'students'  => $n("SELECT COUNT(*) FROM users WHERE role = 'student'"),
    'documents' => $n('SELECT COUNT(*) FROM documents'),
    'listings'  => $n('SELECT COUNT(*) FROM listings'),
    'housing'   => $n('SELECT COUNT(*) FROM housing'),
]);
