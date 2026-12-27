-- One-time upgrade for databases with product_lots but without lot status.
-- Back up the database and stop application writes before running.
-- MySQL DDL commits implicitly; do not run this against the current db.sql.
ALTER TABLE `product_lots`
  ADD COLUMN `status` enum('active','cancelled') NOT NULL DEFAULT 'active';

ALTER TABLE `stock_movements`
  ADD COLUMN `lot_id` int unsigned DEFAULT NULL AFTER `item_id`,
  ADD KEY `fk_sm_lot` (`lot_id`),
  ADD CONSTRAINT `fk_sm_lot` FOREIGN KEY (`lot_id`) REFERENCES `product_lots` (`lot_id`) ON DELETE RESTRICT;
