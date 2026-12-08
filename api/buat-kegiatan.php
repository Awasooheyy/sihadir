<?php
header('Content-Type: application/json; charset=utf-8');

// Memanggil file koneksi database ($pdo)
require_once 'db.php';

// Pastikan data dikirim menggunakan metode POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'status'  => 'error',
        'message' => 'Metode tidak diizinkan. Gunakan POST.'
    ]);
    exit;
}

// Mengambil data JSON yang dikirim dari JavaScript (fetch)
$input = json_decode(file_get_contents('php://input'), true);

// Validasi: nama_kegiatan wajib diisi
$namaKegiatan = trim($input['nama_kegiatan'] ?? '');
if ($namaKegiatan === '') {
    http_response_code(400);
    echo json_encode([
        'status'  => 'error',
        'message' => 'Nama kegiatan wajib diisi.'
    ]);
    exit;
}

// Menyiapkan data lainnya (jika kosong diisi null agar aman di MySQL)
$tanggal = !empty($input['tanggal']) ? $input['tanggal'] : null;
$waktu   = !empty($input['waktu']) ? trim($input['waktu']) : null;
$tempat  = !empty($input['tempat']) ? trim($input['tempat']) : null;

// Mengubah array jenis_daftar dan konfigurasi_kolom menjadi format teks JSON untuk disimpan ke MySQL
$jenisDaftar      = isset($input['jenis_daftar']) ? json_encode($input['jenis_daftar'], JSON_UNESCAPED_UNICODE) : null;
$konfigurasiKolom = isset($input['konfigurasi_kolom']) ? json_encode($input['konfigurasi_kolom'], JSON_UNESCAPED_UNICODE) : null;

try {
    // Query untuk menyimpan kegiatan baru dengan status otomatis 'aktif'
    $sql = "INSERT INTO kegiatan (nama_kegiatan, tanggal, waktu, tempat, status, konfigurasi_kolom, jenis_daftar) 
            VALUES (:nama_kegiatan, :tanggal, :waktu, :tempat, 'aktif', :konfigurasi_kolom, :jenis_daftar)";

    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        ':nama_kegiatan'     => $namaKegiatan,
        ':tanggal'           => $tanggal,
        ':waktu'             => $waktu,
        ':tempat'            => $tempat,
        ':konfigurasi_kolom' => $konfigurasiKolom,
        ':jenis_daftar'      => $jenisDaftar
    ]);

    // Mengambil ID unik kegiatan yang baru saja dibuat
    $kegiatanId = $pdo->lastInsertId();

    echo json_encode([
        'status'      => 'success',
        'message'     => 'Kegiatan berhasil dibuat dan disimpan ke database!',
        'kegiatan_id' => $kegiatanId
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status'  => 'error',
        'message' => 'Terjadi kesalahan saat menyimpan kegiatan.'
    ]);
}