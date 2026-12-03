-- Run once on existing databases before deploying the finance hiding feature.
CREATE TABLE IF NOT EXISTS `finance_hidden_movements` (
  `movement_type` enum('income','expense') NOT NULL,
  `movement_id` bigint unsigned NOT NULL,
  `hidden_by` int unsigned DEFAULT NULL,
  `hidden_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`movement_type`, `movement_id`),
  KEY `fk_finance_hidden_by` (`hidden_by`),
  CONSTRAINT `fk_finance_hidden_by` FOREIGN KEY (`hidden_by`) REFERENCES `staff` (`staff_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='รายการที่ซ่อนจากหน้าการเงิน';
