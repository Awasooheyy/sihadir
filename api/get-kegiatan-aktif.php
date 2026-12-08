<?php
header('Content-Type: application/json; charset=utf-8');

require_once 'db.php';

function formatKegiatanRow(array $row): array {
    $row['konfigurasi_kolom'] = !empty($row['konfigurasi_kolom'])
        ? json_decode($row['konfigurasi_kolom'], true)
        : [];
    $row['jenis_daftar'] = !empty($row['jenis_daftar'])
        ? json_decode($row['jenis_daftar'], true)
        : [];
    return $row;
}

try {
    $requestedId = isset($_GET['id']) ? (int) $_GET['id'] : 0;

    // Ambil semua kegiatan yang berstatus 'aktif' diurutkan dari yang terbaru
    $stmt = $pdo->query("SELECT id, nama_kegiatan, tanggal, waktu, tempat, status, konfigurasi_kolom, jenis_daftar, created_at FROM kegiatan WHERE status = 'aktif' ORDER BY created_at DESC, id DESC");
    $activeRows = $stmt->fetchAll();

    $activeList = array_map('formatKegiatanRow', $activeRows);

    // Jika peserta mengakses link spesifik (?id=...)
    if ($requestedId > 0) {
        $cekStmt = $pdo->prepare("SELECT id, nama_kegiatan, tanggal, waktu, tempat, status, konfigurasi_kolom, jenis_daftar, created_at FROM kegiatan WHERE id = :id LIMIT 1");
        $cekStmt->execute([':id' => $requestedId]);
        $target = $cekStmt->fetch();

        if (!$target) {
            echo json_encode([
                'status'  => 'not_found',
                'message' => 'Kegiatan tidak ditemukan.'
            ]);
            exit;
        }

        if ($target['status'] !== 'aktif') {
            echo json_encode([
                'status'  => 'ended',
                'message' => 'Kegiatan ini telah berakhir.'
            ]);
            exit;
        }

        echo json_encode([
            'status'        => 'success',
            'kegiatan'      => formatKegiatanRow($target),
            'kegiatan_list' => $activeList
        ]);
        exit;
    }

    // Jika tanpa parameter ?id=...
    if (count($activeList) === 0) {
        echo json_encode([
            'status'        => 'empty',
            'message'       => 'Saat ini belum ada kegiatan sosialisasi yang aktif.',
            'kegiatan_list' => []
        ]);
        exit;
    }

    echo json_encode([
        'status'        => 'success',
        'kegiatan'      => $activeList[0],
        'kegiatan_list' => $activeList
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status'  => 'error',
        'message' => 'Gagal mengambil data kegiatan aktif dari database.'
    ]);
}