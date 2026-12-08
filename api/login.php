<?php
session_start();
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

try {
    // Pastikan tabel users tersedia dan memiliki 1 akun pegawai bawaan jika masih kosong
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(50) NOT NULL UNIQUE,
            password_hash VARCHAR(255) NOT NULL,
            nama_lengkap VARCHAR(100) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    ");

    $countStmt = $pdo->query("SELECT COUNT(*) FROM users");
    if ((int) $countStmt->fetchColumn() === 0) {
        $defaultHash = password_hash('pegawai123', PASSWORD_DEFAULT);
        $seedStmt = $pdo->prepare("INSERT INTO users (username, password_hash, nama_lengkap) VALUES (:u, :p, :n)");
        $seedStmt->execute([
            ':u' => 'pegawai',
            ':p' => $defaultHash,
            ':n' => 'Pegawai BPJS Ketenagakerjaan'
        ]);
    }

    $input = json_decode(file_get_contents('php://input'), true);
    $role = trim((string) ($input['role'] ?? 'pegawai'));
    $username = trim((string) ($input['username'] ?? ''));
    $password = (string) ($input['password'] ?? '');

    if ($username === '' || $password === '') {
        http_response_code(400);
        echo json_encode([
            'status'  => 'error',
            'message' => 'Username dan password wajib diisi.'
        ]);
        exit;
    }

    if ($role === 'peserta') {
        if ($username !== 'peserta' || $password !== 'peserta123') {
            http_response_code(401);
            echo json_encode([
                'status'  => 'error',
                'message' => 'Username atau password yang Anda masukkan tidak sesuai.'
            ]);
            exit;
        }

        echo json_encode([
            'status'  => 'success',
            'message' => 'Login peserta berhasil.',
            'role'    => 'peserta'
        ]);
        exit;
    }

    $stmt = $pdo->prepare("SELECT id, username, password_hash, nama_lengkap FROM users WHERE username = :username LIMIT 1");
    $stmt->execute([':username' => $username]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password_hash'])) {
        http_response_code(401);
        echo json_encode([
            'status'  => 'error',
            'message' => 'Username atau password yang Anda masukkan tidak sesuai.'
        ]);
        exit;
    }

    session_regenerate_id(true);
    $_SESSION['pegawai_id'] = (int) $user['id'];
    $_SESSION['pegawai_username'] = $user['username'];
    $_SESSION['pegawai_nama'] = $user['nama_lengkap'];

    echo json_encode([
        'status'  => 'success',
        'message' => 'Login berhasil.',
        'role'    => 'pegawai',
        'user'    => [
            'id'           => (int) $user['id'],
            'username'     => $user['username'],
            'nama_lengkap' => $user['nama_lengkap']
        ]
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status'  => 'error',
        'message' => 'Terjadi kesalahan pada server saat proses login.'
    ]);
}