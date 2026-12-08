<?php
// 1. Alamat dan identitas database MySQL di Laragon
$host     = '127.0.0.1';
$dbname   = 'db_sihadir';
$username = 'root';
$password = ''; // Default password MySQL Laragon memang kosong
$charset  = 'utf8mb4';

$dsn = "mysql:host=$host;dbname=$dbname;charset=$charset";

$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
];

try {
    // 2. Proses menyambungkan PHP ke MySQL
    $pdo = new PDO($dsn, $username, $password, $options);

    // 3. Pesan tes jika file db.php dibuka langsung di browser
    if (basename(__FILE__) === basename($_SERVER['SCRIPT_FILENAME'])) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode([
            'status'  => 'success',
            'message' => 'Koneksi ke database db_sihadir berhasil!'
        ]);
    }
} catch (PDOException $e) {
    // 4. Pesan jika sambungan gagal
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'status'  => 'error',
        'message' => 'Gagal terhubung ke database.'
    ]);
    exit;
}