<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/database.php';

try {
    $sql = "SELECT
                o.reference_number,
                c.customer_name,
                c.phone_number,
                c.customer_email,
                o.pickup_time,
                o.total_amount,
                o.order_status,
                DATE_FORMAT(o.created_at, '%Y-%m-%d %H:%i:%s') AS created_at,
                oi.item_name_snapshot AS item_name,
                oi.item_price AS price,
                oi.quantity
            FROM orders o
            JOIN customers c ON c.customer_id = o.customer_id
            LEFT JOIN order_items oi ON oi.order_id = o.order_id
            ORDER BY o.created_at DESC, oi.order_item_id ASC";
    $rows = $pdo->query($sql)->fetchAll();

    $orders = [];
    foreach ($rows as $row) {
        $ref = $row['reference_number'];
        if (!isset($orders[$ref])) {
            $orders[$ref] = [
                'reference_number' => $ref,
                'customer_name' => $row['customer_name'],
                'phone_number' => $row['phone_number'],
                'customer_email' => $row['customer_email'],
                'pickup_time' => $row['pickup_time'],
                'total_amount' => (float)$row['total_amount'],
                'order_status' => $row['order_status'],
                'created_at' => $row['created_at'],
                'items' => []
            ];
        }
        if ($row['item_name'] !== null) {
            $orders[$ref]['items'][] = [
                'name' => $row['item_name'],
                'price' => (float)$row['price'],
                'quantity' => (int)$row['quantity']
            ];
        }
    }

    echo json_encode(array_values($orders));
} catch (PDOException $e) {
    http_response_code(500);
    error_log($e->getMessage());
    echo json_encode(['success' => false, 'message' => 'Unable to retrieve orders.']);
}
