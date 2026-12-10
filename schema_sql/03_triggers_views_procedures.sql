USE kanto_co_db;

DELIMITER $$

CREATE TRIGGER trg_order_items_after_insert
AFTER INSERT ON order_items
FOR EACH ROW
BEGIN
    UPDATE orders
    SET total_amount = (
        SELECT COALESCE(SUM(line_total), 0)
        FROM order_items
        WHERE order_id = NEW.order_id
    )
    WHERE order_id = NEW.order_id;
END$$

CREATE TRIGGER trg_order_items_after_update
AFTER UPDATE ON order_items
FOR EACH ROW
BEGIN
    UPDATE orders
    SET total_amount = (
        SELECT COALESCE(SUM(line_total), 0)
        FROM order_items
        WHERE order_id = NEW.order_id
    )
    WHERE order_id = NEW.order_id;

    IF OLD.order_id <> NEW.order_id THEN
        UPDATE orders
        SET total_amount = (
            SELECT COALESCE(SUM(line_total), 0)
            FROM order_items
            WHERE order_id = OLD.order_id
        )
        WHERE order_id = OLD.order_id;
    END IF;
END$$

CREATE TRIGGER trg_order_items_after_delete
AFTER DELETE ON order_items
FOR EACH ROW
BEGIN
    UPDATE orders
    SET total_amount = (
        SELECT COALESCE(SUM(line_total), 0)
        FROM order_items
        WHERE order_id = OLD.order_id
    )
    WHERE order_id = OLD.order_id;
END$$

CREATE PROCEDURE sp_update_order_status(
    IN p_reference_number VARCHAR(20),
    IN p_new_status VARCHAR(30)
)
BEGIN
    IF p_new_status NOT IN
       ('Pending','Preparing','Ready for Pickup','Completed','Cancelled') THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Invalid order status.';
    END IF;

    UPDATE orders
    SET order_status = p_new_status
    WHERE reference_number = p_reference_number;

    IF ROW_COUNT() = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Order reference number was not found.';
    END IF;
END$$

DELIMITER ;

CREATE OR REPLACE VIEW vw_order_details AS
SELECT
    o.order_id,
    o.reference_number,
    c.customer_name,
    c.phone_number,
    c.customer_email,
    o.pickup_time,
    o.fulfillment_method,
    o.payment_method,
    o.total_amount,
    o.order_status,
    o.created_at,
    oi.menu_item_id,
    oi.item_name_snapshot AS item_name,
    oi.item_price AS price,
    oi.quantity,
    oi.line_total
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
LEFT JOIN order_items oi ON oi.order_id = o.order_id;
