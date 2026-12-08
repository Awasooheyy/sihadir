<?php
header('Content-Type: application/json; charset=utf-8');

require_once 'db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'status'  => 'error',
        'message' => 'Metode tidak diizinkan. Gunakan POST.'
    ]);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$id = isset($input['id']) ? (int) $input['id'] : 0;
$status = isset($input['status']) ? trim($input['status']) : '';

if ($id <= 0 || !in_array($status, ['aktif', 'selesai'], true)) {
    http_response_code(400);
    echo json_encode([
        'status'  => 'error',
        'message' => 'ID atau status kegiatan tidak valid.'
    ]);
    exit;
}

try {
    $stmt = $pdo->prepare("UPDATE kegiatan SET status = :status WHERE id = :id");
    $stmt->execute([
        ':status' => $status,
        ':id'     => $id
    ]);

    if ($stmt->rowCount() === 0) {
        // Pastikan kegiatan memang ada di database
        $cek = $pdo->prepare("SELECT id FROM kegiatan WHERE id = :id LIMIT 1");
        $cek->execute([':id' => $id]);
        if (!$cek->fetch()) {
            http_response_code(404);
            echo json_encode([
                'status'  => 'error',
                'message' => 'Kegiatan tidak ditemukan.'
            ]);
            exit;
        }
    }

    echo json_encode([
        'status'     => 'success',
        'message'    => 'Status kegiatan berhasil diperbarui.',
        'new_status' => $status
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status'  => 'error',
        'message' => 'Gagal memperbarui status kegiatan.'
    ]);
}