<?php
header('Content-Type: application/json; charset=utf-8');

// Memanggil file koneksi database ($pdo)
require_once 'db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'status'  => 'error',
        'message' => 'Metode tidak diizinkan. Gunakan POST.'
    ]);
    exit;
}

// Mengambil data yang dikirim dari formulir peserta (FormData)
$kegiatanId   = isset($_POST['kegiatan_id']) ? (int) $_POST['kegiatan_id'] : 0;
$dataPeserta  = $_POST['data_peserta'] ?? '';
$tandaTangan  = $_POST['tanda_tangan'] ?? '';

// Validasi dasar
if ($kegiatanId <= 0 || trim($dataPeserta) === '') {
    http_response_code(400);
    echo json_encode([
        'status'  => 'error',
        'message' => 'Data kegiatan atau data diri peserta tidak lengkap.'
    ]);
    exit;
}

// Pastikan format JSON valid
if (json_decode($dataPeserta) === null) {
    http_response_code(400);
    echo json_encode([
        'status'  => 'error',
        'message' => 'Format data peserta tidak valid.'
    ]);
    exit;
}

if (trim($tandaTangan) !== '' && json_decode($tandaTangan) === null) {
    http_response_code(400);
    echo json_encode([
        'status'  => 'error',
        'message' => 'Format tanda tangan tidak valid.'
    ]);
    exit;
}

try {
    // Cek apakah kegiatan ada dan statusnya masih 'aktif'
    $cekStmt = $pdo->prepare("SELECT status FROM kegiatan WHERE id = :id LIMIT 1");
    $cekStmt->execute([':id' => $kegiatanId]);
    $kegiatan = $cekStmt->fetch();

    if (!$kegiatan) {
        http_response_code(404);
        echo json_encode([
            'status'  => 'error',
            'message' => 'Kegiatan tidak ditemukan.'
        ]);
        exit;
    }

    if ($kegiatan['status'] !== 'aktif') {
        http_response_code(403);
        echo json_encode([
            'status'  => 'error',
            'message' => 'Kegiatan ini telah berakhir. Anda tidak dapat mengirim formulir.'
        ]);
        exit;
    }

    // Proses upload foto KTP (opsional)
    $ktpPath = null;
    if (isset($_FILES['ktp']) && $_FILES['ktp']['error'] !== UPLOAD_ERR_NO_FILE) {
        if ($_FILES['ktp']['error'] !== UPLOAD_ERR_OK) {
            http_response_code(400);
            echo json_encode([
                'status'  => 'error',
                'message' => 'Terjadi kesalahan saat mengunggah foto KTP.'
            ]);
            exit;
        }

        // Validasi ukuran maksimal 2MB
        if ($_FILES['ktp']['size'] > 2 * 1024 * 1024) {
            http_response_code(400);
            echo json_encode([
                'status'  => 'error',
                'message' => 'Ukuran foto KTP maksimal 2MB.'
            ]);
            exit;
        }

        // Validasi ekstensi dan tipe file gambar
        $ext = strtolower(pathinfo($_FILES['ktp']['name'], PATHINFO_EXTENSION));
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($_FILES['ktp']['tmp_name']);
        $allowedMimes = ['image/jpeg', 'image/png'];

        if (!in_array($ext, ['jpg', 'jpeg', 'png'], true) || !in_array($mime, $allowedMimes, true)) {
            http_response_code(400);
            echo json_encode([
                'status'  => 'error',
                'message' => 'Format foto KTP harus JPG, JPEG, atau PNG.'
            ]);
            exit;
        }

        // Buat folder uploads/ktp secara otomatis jika belum ada
        $uploadDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'ktp';
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0755, true);
        }

        $fileName = 'ktp_' . $kegiatanId . '_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
        $destination = $uploadDir . DIRECTORY_SEPARATOR . $fileName;

        if (!move_uploaded_file($_FILES['ktp']['tmp_name'], $destination)) {
            http_response_code(500);
            echo json_encode([
                'status'  => 'error',
                'message' => 'Gagal menyimpan file foto KTP ke server.'
            ]);
            exit;
        }

        $ktpPath = 'uploads/ktp/' . $fileName;
    }

    // Simpan data peserta ke tabel peserta
    $sql = "INSERT INTO peserta (kegiatan_id, data_peserta, tanda_tangan, ktp_path)
            VALUES (:kegiatan_id, :data_peserta, :tanda_tangan, :ktp_path)";

    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        ':kegiatan_id'  => $kegiatanId,
        ':data_peserta' => $dataPeserta,
        ':tanda_tangan' => trim($tandaTangan) !== '' ? $tandaTangan : null,
        ':ktp_path'     => $ktpPath
    ]);

    echo json_encode([
        'status'     => 'success',
        'message'    => 'Data peserta berhasil disimpan!',
        'peserta_id' => $pdo->lastInsertId(),
        'ktp_path'   => $ktpPath
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status'  => 'error',
        'message' => 'Terjadi kesalahan pada database saat menyimpan data peserta.'
    ]);
}