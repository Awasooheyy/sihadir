<?php
header('Content-Type: application/json; charset=utf-8');

require_once 'db.php';

try {
    $id = isset($_GET['id']) ? (int) $_GET['id'] : 0;

    // Jika parameter ?id=... dikirim, ambil detail 1 kegiatan beserta semua pesertanya
    if ($id > 0) {
        $stmt = $pdo->prepare("SELECT id, nama_kegiatan, tanggal, waktu, tempat, status, konfigurasi_kolom, jenis_daftar, created_at FROM kegiatan WHERE id = :id LIMIT 1");
        $stmt->execute([':id' => $id]);
        $kegiatan = $stmt->fetch();

        if (!$kegiatan) {
            http_response_code(404);
            echo json_encode([
                'status'  => 'not_found',
                'message' => 'Kegiatan tidak ditemukan.'
            ]);
            exit;
        }

        $kegiatan['konfigurasi_kolom'] = $kegiatan['konfigurasi_kolom']
            ? json_decode($kegiatan['konfigurasi_kolom'], true)
            : [];
        $kegiatan['jenis_daftar'] = $kegiatan['jenis_daftar']
            ? json_decode($kegiatan['jenis_daftar'], true)
            : [];

        // Ambil semua peserta yang terdaftar pada kegiatan ini
        $pStmt = $pdo->prepare("SELECT id, kegiatan_id, data_peserta, tanda_tangan, ktp_path, created_at FROM peserta WHERE kegiatan_id = :id ORDER BY id ASC");
        $pStmt->execute([':id' => $id]);
        $pesertaRows = $pStmt->fetchAll();

        $pesertaList = [];
        foreach ($pesertaRows as $row) {
            $pesertaList[] = [
                'id'           => (string) $row['id'],
                'eventId'      => (string) $row['kegiatan_id'],
                'data'         => $row['data_peserta'] ? json_decode($row['data_peserta'], true) : [],
                'signatures'   => $row['tanda_tangan'] ? json_decode($row['tanda_tangan'], true) : [],
                'ktp'          => $row['ktp_path'] ? $row['ktp_path'] : '',
                'submittedAt'  => $row['created_at']
            ];
        }

        echo json_encode([
            'status'   => 'success',
            'kegiatan' => $kegiatan,
            'peserta'  => $pesertaList
        ]);
        exit;
    }

    // Jika tanpa parameter id, ambil semua kegiatan diurutkan dari yang terbaru
    $stmt = $pdo->query("SELECT id, nama_kegiatan, tanggal, waktu, tempat, status, konfigurasi_kolom, jenis_daftar, created_at FROM kegiatan ORDER BY created_at DESC, id DESC");
    $rows = $stmt->fetchAll();

    foreach ($rows as &$row) {
        $row['konfigurasi_kolom'] = $row['konfigurasi_kolom']
            ? json_decode($row['konfigurasi_kolom'], true)
            : [];
        $row['jenis_daftar'] = $row['jenis_daftar']
            ? json_decode($row['jenis_daftar'], true)
            : [];
    }

    echo json_encode([
        'status'   => 'success',
        'kegiatan' => $rows
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status'  => 'error',
        'message' => 'Gagal mengambil data kegiatan dari database.'
    ]);
}