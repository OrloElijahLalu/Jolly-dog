<?php
session_start();
header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../libs/PHPMailer/Exception.php';
require_once __DIR__ . '/../libs/PHPMailer/PHPMailer.php';
require_once __DIR__ . '/../libs/PHPMailer/SMTP.php';

use PHPMailer\PHPMailer\PHPMailer;

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'POST method required.']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);
$code = trim($data['code'] ?? '');

if (!isset($_SESSION['pending_order'])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'No pending order found. Please submit your checkout details again.']);
    exit;
}

$pending = &$_SESSION['pending_order'];

if (time() > $pending['expires_at']) {
    unset($_SESSION['pending_order']);
    http_response_code(410);
    echo json_encode(['success' => false, 'message' => 'Verification code expired. Click Resend Code or submit again.']);
    exit;
}

$pending['attempts']++;
if ($pending['attempts'] > 5) {
    unset($_SESSION['pending_order']);
    http_response_code(429);
    echo json_encode(['success' => false, 'message' => 'Too many incorrect attempts. Please request a new code.']);
    exit;
}

if (!preg_match('/^\d{6}$/', $code) || !hash_equals($pending['otp'], $code)) {
    http_response_code(422);
    echo json_encode(['success' => false, 'message' => 'Incorrect 6-digit code. Please check your email and try again.']);
    exit;
}

try {
    $pdo->beginTransaction();

    $customerStmt = $pdo->prepare(
        'INSERT INTO customers (customer_name, phone_number, customer_email)
    VALUES (:name, :phone, :email)'
    );
    $customerStmt->execute([
        'name'  => $pending['customer_name'],
        'phone' => $pending['phone_number'],
        'email' => $pending['customer_email']
    ]);
    $customerId = (int)$pdo->lastInsertId();

    $reference = 'KC-' . strtoupper(bin2hex(random_bytes(3)));
    $orderStmt = $pdo->prepare(
        'INSERT INTO orders (reference_number, customer_id, pickup_time)
    VALUES (:reference, :customer_id, :pickup)'
    );
    $orderStmt->execute([
        'reference'   => $reference,
        'customer_id' => $customerId,
        'pickup'      => $pending['pickup_time']
    ]);
    $orderId = (int)$pdo->lastInsertId();

    $itemStmt = $pdo->prepare(
        'INSERT INTO order_items
        (order_id, menu_item_id, item_name_snapshot, item_price, quantity, line_total)
    VALUES (:order_id, :menu_item_id, :item_name, :price, :quantity, :line_total)'
    );

    foreach ($pending['items'] as $item) {
        $itemStmt->execute([
            'order_id'     => $orderId,
            'menu_item_id' => $item['menu_item_id'],
            'item_name'    => $item['item_name'],
            'price'        => $item['price'],
            'quantity'     => $item['quantity'],
            'line_total'   => $item['line_total']
        ]);
    }

    $totalStmt = $pdo->prepare('SELECT total_amount FROM orders WHERE order_id = ?');
    $totalStmt->execute([$orderId]);
    $total = (float)$totalStmt->fetchColumn();

    $pdo->commit();

    // Capture details before clearing the pending session
    $customerName  = $pending['customer_name'];
    $customerEmail = $pending['customer_email'];
    $pickupTime    = $pending['pickup_time'];
    $orderedItems  = $pending['items'];
    unset($_SESSION['pending_order']);

    // Send official order receipt email
    $receiptSent = false;
    try {
        $safeName   = htmlspecialchars($customerName, ENT_QUOTES, 'UTF-8');
        $safePickup = htmlspecialchars($pickupTime, ENT_QUOTES, 'UTF-8');
        $formattedTotal = '₱' . number_format($total, 2);

        $rowsHtml = '';
        $plainLines = '';
        foreach ($orderedItems as $item) {
            $safeItem  = htmlspecialchars($item['item_name'], ENT_QUOTES, 'UTF-8');
            $qty       = (int)$item['quantity'];
            $linePrice = '₱' . number_format((float)$item['line_total'], 2);

            $rowsHtml .= "
            <tr>
            <td style='padding: 8px 0; border-bottom: 1px solid #EDE8D6; color: #333;'>{$qty}x {$safeItem}</td>
            <td style='padding: 8px 0; border-bottom: 1px solid #EDE8D6; text-align: right; font-weight: bold; color: #3b2115;'>{$linePrice}</td>
            </tr>
            ";
            $plainLines .= "- {$qty}x {$item['item_name']}: {$linePrice}\n";
        }

        $mail = new PHPMailer(true);
        $mail->isSMTP();
        $mail->Host       = 'smtp.gmail.com';
        $mail->SMTPAuth   = true;
        $mail->Username   = 'support.kanto.co@gmail.com';  // <-- Same Gmail as send_verification.php
        $mail->Password   = 'wccz zevy zlqc kinf';         // <-- Same 16-char App Password
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Port       = 587;
        $mail->CharSet    = 'UTF-8';

        $mail->setFrom('support.kanto.co@gmail.com', 'Kanto & Co.');
        $mail->addAddress($customerEmail, $customerName);

        $mail->isHTML(true);
        $mail->Subject = "Kanto & Co. Order Receipt - {$reference}";
        $mail->Body    = "
        <div style='font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 24px; border: 1px solid #EDE8D6; border-radius: 12px; background: #ffffff;'>
        <div style='text-align: center; border-bottom: 2px solid #EDE8D6; padding-bottom: 16px; margin-bottom: 18px;'>
        <h1 style='color: #3b2115; margin: 0 0 6px; font-size: 24px;'>ORDER CONFIRMED!</h1>
        <p style='color: #555; margin: 0;'>Thank you for ordering at <strong>Kanto &amp; Co.</strong>, <strong style='color: #556B2F;'>{$safeName}</strong>.</p>
        </div>

        <div style='background: #EDE8D6; padding: 14px; border-radius: 10px; text-align: center; margin-bottom: 18px;'>
        <span style='display: block; font-size: 12px; color: #666; letter-spacing: 1px;'>YOUR ORDER REFERENCE NUMBER</span>
        <strong style='font-size: 26px; color: #556B2F; letter-spacing: 2px;'>{$reference}</strong>
        </div>

        <div style='background: #FAF6EE; padding: 16px; border-radius: 10px; margin-bottom: 18px;'>
        <h3 style='color: #556B2F; margin: 0 0 10px; font-size: 15px; border-bottom: 1px solid #EDE8D6; padding-bottom: 6px;'>PICKUP &amp; PAYMENT DETAILS</h3>
        <p style='margin: 4px 0; font-size: 14px; color: #3b2115;'><strong>Fulfillment:</strong> In-Store Pickup Only</p>
        <p style='margin: 4px 0; font-size: 14px; color: #3b2115;'><strong>Pickup Store:</strong> Kanto &amp; Co. Restaurant</p>
        <p style='margin: 4px 0; font-size: 14px; color: #3b2115;'><strong>Pickup Time:</strong> {$safePickup}</p>
        <p style='margin: 4px 0; font-size: 14px; color: #3b2115;'><strong>Payment Method:</strong> Cash on Pick-Up</p>
        </div>

        <div style='margin-bottom: 18px;'>
        <h3 style='color: #3b2115; margin: 0 0 8px; font-size: 15px;'>ORDER SUMMARY</h3>
        <table style='width: 100%; border-collapse: collapse; font-size: 14px;'>
        {$rowsHtml}
        </table>
        </div>

        <div style='background: #556B2F; color: #ffffff; padding: 14px 16px; border-radius: 8px; font-size: 16px; font-weight: bold;'>
        Total Amount Due: <span style='float: right;'>{$formattedTotal}</span>
        </div>

        <p style='text-align: center; font-size: 13px; color: #556B2F; font-weight: bold; margin-top: 18px;'>
        Please present this reference number at the counter for payment and pickup.
        </p>
        </div>
        ";

        $mail->AltBody = "ORDER CONFIRMED - Kanto & Co.\n"
        . "Reference Number: {$reference}\n"
        . "Customer: {$customerName}\n"
        . "Pickup Time: {$pickupTime}\n"
        . "Payment Method: Cash on Pick-Up\n\n"
        . "Items:\n{$plainLines}\n"
        . "Total Amount Due: {$formattedTotal}\n\n"
        . "Please present this order number at the counter for payment and pickup.";

        $mail->send();
        $receiptSent = true;
    } catch (Throwable $mailError) {
        error_log('Receipt Email Error: ' . $mailError->getMessage());
    }

    echo json_encode([
        'success'          => true,
        'reference_number' => $reference,
        'total_amount'     => $total,
        'customer_name'    => $customerName,
        'pickup_time'      => $pickupTime,
        'receipt_sent'     => $receiptSent
    ]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    error_log($e->getMessage());
    echo json_encode(['success' => false, 'message' => 'Could not save order to database. Please try again.']);
}
