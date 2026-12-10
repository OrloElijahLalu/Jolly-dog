<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/database.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'POST method required.']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);
$reference = trim($data['reference_number'] ?? '');
$status = trim($data['order_status'] ?? '');

try {
    $stmt = $pdo->prepare('CALL sp_update_order_status(:reference, :status)');
    $stmt->execute(['reference' => $reference, 'status' => $status]);
    $stmt->closeCursor();
    echo json_encode(['success' => true, 'message' => 'Order status updated.']);
} catch (PDOException $e) {
    http_response_code(400);
    error_log($e->getMessage());
    echo json_encode(['success' => false, 'message' => 'Could not update the order status. Check the reference and status.']);
}
