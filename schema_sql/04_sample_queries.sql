USE kanto_co_db;

-- 1. Display all menu items with their category.
SELECT mi.menu_item_id, mi.item_name, mc.category_name, mi.price, mi.is_available
FROM menu_items mi
JOIN menu_categories mc ON mc.category_id = mi.category_id
ORDER BY mc.category_id, mi.item_name;

-- 2. Display all orders, newest first.
SELECT * FROM vw_order_details
ORDER BY created_at DESC, reference_number;

-- 3. Display a customer's orders using their phone number.
SELECT o.reference_number, c.customer_name, o.total_amount,
       o.order_status, o.created_at
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
WHERE c.phone_number = '09175550192'
ORDER BY o.created_at DESC;

-- 4. Count orders per status.
SELECT order_status, COUNT(*) AS number_of_orders
FROM orders
GROUP BY order_status;

-- 5. Calculate total sales from non-cancelled orders.
SELECT COALESCE(SUM(total_amount), 0) AS total_sales
FROM orders
WHERE order_status <> 'Cancelled';

-- 6. Find the most frequently ordered menu items.
SELECT item_name_snapshot, SUM(quantity) AS quantity_sold
FROM order_items
GROUP BY item_name_snapshot
ORDER BY quantity_sold DESC;

-- 7. Update an order status using the stored procedure.
CALL sp_update_order_status('KC-48291', 'Preparing');

-- 8. Add a sample customer and order (run only when you need test data).
START TRANSACTION;
INSERT INTO customers (customer_name, phone_number, customer_email)
VALUES ('Maria Santos', '0917 555 0192', 'maria.santos@email.com');
SET @sample_customer_id = LAST_INSERT_ID();

INSERT INTO orders (reference_number, customer_id, pickup_time)
VALUES ('KC-48291', @sample_customer_id, 'ASAP');
SET @sample_order_id = LAST_INSERT_ID();

INSERT INTO order_items
(order_id, menu_item_id, item_name_snapshot, item_price, quantity, line_total)
SELECT @sample_order_id, menu_item_id, item_name, price, 2, price * 2
FROM menu_items WHERE item_name = 'Beef Salpicao';

INSERT INTO order_items
(order_id, menu_item_id, item_name_snapshot, item_price, quantity, line_total)
SELECT @sample_order_id, menu_item_id, item_name, price, 1, price
FROM menu_items WHERE item_name = 'House Blend Iced Tea';
COMMIT;
