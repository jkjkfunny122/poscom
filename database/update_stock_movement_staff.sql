-- Legacy migration: requires products_parts.stock_qty. Do not run after removing it.
DROP TRIGGER IF EXISTS `trg_after_repair_part_insert`;
DROP TRIGGER IF EXISTS `trg_after_repair_part_delete`;
DROP TRIGGER IF EXISTS `trg_after_sale_item_insert`;

DELIMITER $$

CREATE TRIGGER `trg_after_repair_part_insert`
AFTER INSERT ON `repair_parts`
FOR EACH ROW
BEGIN
  UPDATE `products_parts`
  SET `stock_qty` = `stock_qty` - NEW.qty
  WHERE `item_id` = NEW.item_id;

  UPDATE `repair_orders`
  SET `parts_total_cost` = (
        SELECT COALESCE(SUM(`subtotal`), 0) FROM `repair_parts` WHERE `repair_id` = NEW.repair_id
      ),
      `net_total` = `labor_cost` + (
        SELECT COALESCE(SUM(`subtotal`), 0) FROM `repair_parts` WHERE `repair_id` = NEW.repair_id
      ) - `discount_amount`
  WHERE `repair_id` = NEW.repair_id;

  INSERT INTO `stock_movements` (`item_id`, `movement_type`, `qty_change`, `reference_no`, `staff_id`, `note`)
  SELECT NEW.item_id, 'out_repair', -NEW.qty, r.repair_no, @stock_movement_staff_id, 'เบิกอะไหล่สำหรับงานซ่อม'
  FROM `repair_orders` r WHERE r.repair_id = NEW.repair_id;
END$$

CREATE TRIGGER `trg_after_repair_part_delete`
AFTER DELETE ON `repair_parts`
FOR EACH ROW
BEGIN
  UPDATE `products_parts`
  SET `stock_qty` = `stock_qty` + OLD.qty
  WHERE `item_id` = OLD.item_id;

  UPDATE `repair_orders`
  SET `parts_total_cost` = (
        SELECT COALESCE(SUM(`subtotal`), 0) FROM `repair_parts` WHERE `repair_id` = OLD.repair_id
      ),
      `net_total` = `labor_cost` + (
        SELECT COALESCE(SUM(`subtotal`), 0) FROM `repair_parts` WHERE `repair_id` = OLD.repair_id
      ) - `discount_amount`
  WHERE `repair_id` = OLD.repair_id;

  INSERT INTO `stock_movements` (`item_id`, `movement_type`, `qty_change`, `reference_no`, `staff_id`, `note`)
  SELECT OLD.item_id, 'in_return', OLD.qty, r.repair_no, @stock_movement_staff_id, 'คืนสต็อกจากการยกเลิกรายการอะไหล่ในใบซ่อม'
  FROM `repair_orders` r WHERE r.repair_id = OLD.repair_id;
END$$

-- Stock is deducted by the POS API; this trigger records the movement only.
CREATE TRIGGER `trg_after_sale_item_insert`
AFTER INSERT ON `sale_items`
FOR EACH ROW
BEGIN
  INSERT INTO `stock_movements` (`item_id`, `movement_type`, `qty_change`, `reference_no`, `staff_id`, `note`)
  SELECT NEW.item_id, 'out_sale', -NEW.qty, s.invoice_no, s.staff_id, 'ตัดสต็อกจากการขายหน้าร้าน'
  FROM `sales` s WHERE s.sale_id = NEW.sale_id;
END$$

DELIMITER ;
