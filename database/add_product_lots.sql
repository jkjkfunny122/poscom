-- One-time migration. Back up the database and stop application writes first.
-- MySQL DDL commits implicitly; verify the copied lots before dropping columns.
CREATE TABLE `product_lots` (
  `lot_id` int unsigned NOT NULL AUTO_INCREMENT,
  `barcode` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cost_price` decimal(10,2) NOT NULL COMMENT 'ราคาทุนต่อหน่วย',
  `received_date` date DEFAULT NULL COMMENT 'วันที่รับเข้า; NULL เมื่อไม่ทราบ',
  `quantity` int NOT NULL COMMENT 'จำนวนสินค้าในล็อต',
  `expiration_date` date DEFAULT NULL COMMENT 'วันหมดอายุ; NULL เมื่อไม่มีหรือไม่ทราบ',
  PRIMARY KEY (`lot_id`),
  KEY `idx_lot_barcode` (`barcode`),
  CONSTRAINT `fk_lot_barcode` FOREIGN KEY (`barcode`) REFERENCES `products_parts` (`sku`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ล็อตสินค้าและอะไหล่';

-- Existing stock becomes one opening lot per product; original lot dates are unknown.
INSERT INTO `product_lots` (`barcode`, `cost_price`, `quantity`)
SELECT `sku`, `cost_price`, `stock_qty` FROM `products_parts`;

-- Before dropping stock_qty, compare every product's stock with the sum of its
-- lot quantities. Stop if anything differs; do not overwrite newer lot data.
-- SELECT p.sku, p.stock_qty, COALESCE(SUM(l.quantity), 0) AS lot_quantity
-- FROM products_parts p LEFT JOIN product_lots l ON l.barcode = p.sku
-- GROUP BY p.item_id, p.sku, p.stock_qty
-- HAVING p.stock_qty <> COALESCE(SUM(l.quantity), 0);
--
-- Run these separately only after checking the copied data and updating the app:
-- ALTER TABLE `products_parts` DROP COLUMN `cost_price`;
-- ALTER TABLE `products_parts` DROP COLUMN `stock_qty`;
