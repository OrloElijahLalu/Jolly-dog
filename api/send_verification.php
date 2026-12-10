<?php
session_start();
header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../libs/PHPMailer/Exception.php';
require_once __DIR__ . '/../libs/PHPMailer/PHPMailer.php';
require_once __DIR__ . '/../libs/PHPMailer/SMTP.php';

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'POST method required.']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid request data.']);
    exit;
}

$name   = trim($data['customer_name'] ?? '');
$phone  = trim($data['phone_number'] ?? '');
$email  = trim($data['customer_email'] ?? '');
$pickup = trim($data['pickup_time'] ?? '');
$items  = $data['items'] ?? [];

if ($name === '' || !preg_match('/^09\d{9}$/', $phone) || !filter_var($email, FILTER_VALIDATE_EMAIL)
    || !in_array($pickup, ['ASAP', 'In 1 Hour', 'In 2 Hours', 'In 3 Hours'], true)
    || !is_array($items) || count($items) === 0) {
    http_response_code(422);
    echo json_encode(['success' => false, 'message' => 'Please enter valid contact details, pickup time, and cart items.']);
    exit;
    }

    try {
        $mainDishes = ['Special Fried Chicken', 'Beef Salpicao', 'Pangasius in Oyster', 'Kaldereta', 'Shrimp Bacon'];
        $sideDishes = ['Mashed Potato', 'Roasted Broccoli', 'Salad', 'Potato Marble', 'Creamy Carbonara'];
        $desserts   = ['Banana Split', 'Leche Flan', 'Halo-Halo', 'Tiramisu', 'Chocolate Sundae'];

        $mainCount = 0;
        $sideCount = 0;
        $dessertCount = 0;
        $validatedItems = [];

        $menuStmt = $pdo->prepare(
            'SELECT menu_item_id, item_name, price
            FROM menu_items
            WHERE item_name = :name AND is_available = 1'
        );

        foreach ($items as $item) {
            $itemName = trim($item['name'] ?? '');
            $quantity = filter_var($item['quantity'] ?? null, FILTER_VALIDATE_INT);

            if ($itemName === '' || $quantity === false || $quantity < 1 || $quantity > 99) {
                throw new InvalidArgumentException('An item or quantity in your cart is invalid.');
            }

            $menuStmt->execute(['name' => $itemName]);
            $menu = $menuStmt->fetch();

            if (!$menu) {
                throw new InvalidArgumentException('A menu item is unavailable: ' . $itemName);
            }

            if (in_array($menu['item_name'], $mainDishes, true)) {
                $mainCount += $quantity;
            } elseif (in_array($menu['item_name'], $sideDishes, true)) {
                $sideCount += $quantity;
            } elseif (in_array($menu['item_name'], $desserts, true)) {
                $dessertCount += $quantity;
            }

            $price = (float)$menu['price'];
            $validatedItems[] = [
                'menu_item_id' => (int)$menu['menu_item_id'],
                'item_name'    => $menu['item_name'],
                'price'        => $price,
                'quantity'     => $quantity,
                'line_total'   => $price * $quantity
            ];
        }

        if (($mainCount >= 3 || $sideCount >= 4 || $dessertCount >= 5) && $pickup === 'ASAP') {
            throw new InvalidArgumentException('Orders with 3+ main dishes, 4+ side dishes, or 5+ desserts cannot use ASAP and require at least 1 hour.');
        }

        $otp = (string)random_int(100000, 999999);

        $_SESSION['pending_order'] = [
            'customer_name'  => $name,
            'phone_number'   => $phone,
            'customer_email' => $email,
            'pickup_time'    => $pickup,
            'items'          => $validatedItems,
            'otp'            => $otp,
            'expires_at'     => time() + 600, // 10 minutes
            'attempts'       => 0
        ];

        // Send 6-digit code via Gmail SMTP
        $mail = new PHPMailer(true);
        $mail->isSMTP();
        $mail->Host       = 'smtp.gmail.com';
        $mail->SMTPAuth   = true;
        $mail->Username   = 'support.kanto.co@gmail.com';      // <-- Replace with your sender Gmail
        $mail->Password   = 'wccz zevy zlqc kinf';           // <-- Replace with your 16-char Gmail App Password
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Port       = 587;

        $mail->setFrom('support.kanto.co@gmail.com', 'Kanto & Co.');
        $mail->addAddress($email, $name);

        $mail->isHTML(true);
        $mail->Subject = 'Kanto & Co. - Your Order Verification Code: ' . $otp;
        $mail->Body    = "
        <div style='font-family: Arial, sans-serif; max-width: 480px; margin: auto; padding: 20px; border: 1px solid #EDE8D6; border-radius: 10px;'>
        <h2 style='color: #3b2115; margin-top: 0;'>Hi {$name},</h2>
        <p style='color: #444;'>Use this 6-digit verification code to confirm your pickup order at <strong>Kanto &amp; Co.</strong>:</p>
        <div style='background: #FAF6EE; border: 1px dashed #556B2F; padding: 16px; text-align: center; border-radius: 8px; margin: 18px 0;'>
        <span style='font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #556B2F;'>{$otp}</span>
        </div>
        <p style='color: #666; font-size: 13px;'>This code expires in 10 minutes. If you did not place an order, you can ignore this email.</p>
        </div>
        ";
        $mail->AltBody = "Hi {$name}, your Kanto & Co. order verification code is: {$otp} (expires in 10 minutes).";

        $mail->send();

        echo json_encode(['success' => true, 'message' => 'Verification code sent to ' . $email]);
    } catch (InvalidArgumentException $e) {
        http_response_code(422);
        echo json_encode(['success' => false, 'message' => $e->getMessage()]);
    } catch (Exception $e) {
        http_response_code(500);
        error_log('Mailer Error: ' . $e->getMessage());
        echo json_encode(['success' => false, 'message' => 'Failed to send verification email. Check SMTP settings.']);
    } catch (Throwable $e) {
        http_response_code(500);
        error_log($e->getMessage());
        echo json_encode(['success' => false, 'message' => 'Server error preparing verification.']);
    }
