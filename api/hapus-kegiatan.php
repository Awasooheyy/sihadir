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

if ($id <= 0) {
    http_response_code(400);
    echo json_encode([
        'status'  => 'error',
        'message' => 'ID kegiatan tidak valid.'
    ]);
    exit;
}

try {
    $pdo->beginTransaction();

    // Ambil daftar file KTP peserta kegiatan ini agar ikut terhapus dari folder uploads
    $ktpStmt = $pdo->prepare("SELECT ktp_path FROM peserta WHERE kegiatan_id = :id AND ktp_path IS NOT NULL AND ktp_path != ''");
    $ktpStmt->execute([':id' => $id]);
    $ktpFiles = $ktpStmt->fetchAll(PDO::FETCH_COLUMN);

    // Hapus semua peserta pada kegiatan ini terlebih dahulu
    $delPeserta = $pdo->prepare("DELETE FROM peserta WHERE kegiatan_id = :id");
    $delPeserta->execute([':id' => $id]);

    // Hapus data kegiatannya
    $delKegiatan = $pdo->prepare("DELETE FROM kegiatan WHERE id = :id");
    $delKegiatan->execute([':id' => $id]);

    if ($delKegiatan->rowCount() === 0) {
        $pdo->rollBack();
        http_response_code(404);
        echo json_encode([
            'status'  => 'error',
            'message' => 'Kegiatan tidak ditemukan.'
        ]);
        exit;
    }

    $pdo->commit();

    // Hapus file fisik foto KTP dari folder uploads/ktp
    $baseDir = dirname(__DIR__) . DIRECTORY_SEPARATOR;
    foreach ($ktpFiles as $relativePath) {
        $fullPath = $baseDir . str_replace(['/', '\\'], DIRECTORY_SEPARATOR, $relativePath);
        if (is_file($fullPath)) {
            @unlink($fullPath);
        }
    }

    echo json_encode([
        'status'  => 'success',
        'message' => 'Kegiatan dan seluruh data pesertanya berhasil dihapus.'
    ]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    echo json_encode([
        'status'  => 'error',
        'message' => 'Gagal menghapus kegiatan dari database.'
    ]);
}