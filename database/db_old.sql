-- MySQL dump 10.13  Distrib 8.0.19, for Win64 (x86_64)
--
-- Host: localhost    Database: electronics_repair_pos
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `categories`
--

DROP TABLE IF EXISTS `categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `categories` (
  `category_id` int unsigned NOT NULL AUTO_INCREMENT,
  `category_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ชื่อหมวดหมู่ เช่น การ์ดจอ, IC/MOSFET, สายชาร์จ',
  `category_type` enum('product','spare_part','both') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'both' COMMENT 'ประเภทหมวดหมู่',
  `description` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`category_id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='หมวดหมู่สินค้าและอะไหล่';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `categories`
--

LOCK TABLES `categories` WRITE;
/*!40000 ALTER TABLE `categories` DISABLE KEYS */;
INSERT INTO `categories` VALUES (1,'อุปกรณ์คอมพิวเตอร์และเกมมิ่ง','product','สินค้าสำเร็จรูปสำหรับขายหน้าร้าน'),(2,'อุปกรณ์ต่อพ่วงและสายสัญญาณ','product','สายชาร์จ, อะแดปเตอร์, เมาส์, คีย์บอร์ด'),(3,'อะไหล่บอร์ด IC / MOSFET / Capacitor','spare_part','ชิ้นส่วนอิเล็กทรอนิกส์สำหรับงานซ่อมระดับวงจร'),(4,'ซิลิโคนและแผ่นระบายความร้อน','both','ใช้ทั้งซ่อมในร้านและแบ่งขายหน้าร้าน');
/*!40000 ALTER TABLE `categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `customers`
--

DROP TABLE IF EXISTS `customers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customers` (
  `customer_id` int unsigned NOT NULL AUTO_INCREMENT,
  `customer_code` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'รหัสลูกค้า เช่น CUST-0001',
  `full_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ชื่อ-นามสกุล หรือ ชื่อร้าน/บริษัท',
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'เบอร์โทรศัพท์หลัก',
  `line_id` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'LINE ID สำหรับแจ้งสถานะซ่อม',
  `email` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'อีเมล',
  `address` text COLLATE utf8mb4_unicode_ci COMMENT 'ที่อยู่',
  `tax_id` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'เลขประจำตัวผู้เสียภาษี (กรณีออกใบกำกับภาษี)',
  `note` text COLLATE utf8mb4_unicode_ci COMMENT 'หมายเหตุเพิ่มเติมเกี่ยวกับลูกค้า',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`customer_id`),
  UNIQUE KEY `customer_code` (`customer_code`),
  KEY `idx_customer_phone` (`phone`),
  KEY `idx_customer_name` (`full_name`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ข้อมูลลูกค้า';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customers`
--

LOCK TABLES `customers` WRITE;
/*!40000 ALTER TABLE `customers` DISABLE KEYS */;
INSERT INTO `customers` VALUES (1,'CUST-0001','นายสมชาย ใจดี','082-111-2222','somchai_jd',NULL,'อ.เมือง จ.นครราชสีมา',NULL,NULL,'2026-11-22 20:52:04','2026-11-22 20:52:04'),(2,'CUST-0002','นางสาวสมหญิง รักคอม','083-333-4444','somying_pc',NULL,'อ.พิมาย จ.นครราชสีมา',NULL,NULL,'2026-11-22 20:52:04','2026-11-22 20:52:04');
/*!40000 ALTER TABLE `customers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `products_parts`
--

DROP TABLE IF EXISTS `product_lots`;
DROP TABLE IF EXISTS `products_parts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `products_parts` (
  `item_id` int unsigned NOT NULL AUTO_INCREMENT,
  `sku` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'รหัสสินค้า/บาร์โค้ด/รหัสอะไหล่',
  `item_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ชื่อสินค้าหรือชื่ออะไหล่',
  `item_type` enum('product','spare_part') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'product' COMMENT 'product=สินค้าขาย, spare_part=อะไหล่ซ่อม',
  `category_id` int unsigned DEFAULT NULL,
  `brand` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'ยี่ห้อ',
  `model_spec` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'รุ่น / สเปค / ค่าพารามิเตอร์ เช่น 100uF 25V, RTX 3070',
  `selling_price` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ราคาขายหน้าร้าน หรือ ราคาคิดลูกค้า',
  `min_stock_alert` int NOT NULL DEFAULT '3' COMMENT 'จุดแจ้งเตือนสต็อกต่ำ',
  `default_warranty_days` int unsigned NOT NULL DEFAULT '0' COMMENT 'ระยะเวลารับประกันมาตรฐาน (วัน)',
  `location_bin` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'ตำแหน่งเก็บของ เช่น ตู้ A ชั้น 2',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`item_id`),
  UNIQUE KEY `sku` (`sku`),
  KEY `idx_item_type` (`item_type`),
  KEY `idx_item_name` (`item_name`),
  KEY `fk_item_category` (`category_id`),
  CONSTRAINT `fk_item_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`category_id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ข้อมูลสินค้าขายหน้าร้านและอะไหล่ซ่อม';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `products_parts`
--

LOCK TABLES `products_parts` WRITE;
/*!40000 ALTER TABLE `products_parts` DISABLE KEYS */;
INSERT INTO `products_parts` VALUES (1,'PRD-001','SSD NVMe 512GB PCIe Gen3','product',1,'Micron','2210 M.2 2280',1490.00,3,1095,'ตู้โชว์ A1',1,'2026-11-22 20:52:04','2026-11-22 20:52:04'),(2,'PRD-002','ซิลิโคนระบายความร้อน Arctic MX-4 (4g)','product',4,'Arctic','MX-4 4g',290.00,3,0,'ชั้นวาง B2',1,'2026-11-22 20:52:04','2026-11-22 20:52:04'),(3,'PRT-001','N-Channel MOSFET VCore','spare_part',3,'ON Semi','4C029N / Low RDS(on)',80.00,3,30,'กล่องอะไหล่ SMD-01',1,'2026-11-22 20:52:04','2026-11-22 20:52:04'),(4,'PRT-002','แผ่นระบายความร้อน Honeywell PTM7950','spare_part',4,'Honeywell','40x40x0.2mm',250.00,3,30,'กล่องอะไหล่ TH-02',1,'2026-11-22 20:52:04','2026-11-22 20:52:04'),(5,'PRT-003','ชิปควบคุมไฟ Buck Converter IC','spare_part',3,'uPI','uP9511P',250.00,3,30,'กล่องอะไหล่ IC-05',1,'2026-11-22 20:52:04','2026-11-22 20:52:04');
/*!40000 ALTER TABLE `products_parts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Lots linked to the product barcode (products_parts.sku)
--

CREATE TABLE `product_lots` (
  `lot_id` int unsigned NOT NULL AUTO_INCREMENT,
  `barcode` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cost_price` decimal(10,2) NOT NULL COMMENT 'ราคาทุนต่อหน่วย',
  `received_date` date DEFAULT NULL COMMENT 'วันที่รับเข้า; NULL เมื่อไม่ทราบ',
  `quantity` int NOT NULL COMMENT 'จำนวนสินค้าในล็อต',
  `expiration_date` date DEFAULT NULL COMMENT 'วันหมดอายุ; NULL เมื่อไม่มีหรือไม่ทราบ',
  `status` enum('active','cancelled') NOT NULL DEFAULT 'active',
  PRIMARY KEY (`lot_id`),
  KEY `idx_lot_barcode` (`barcode`),
  CONSTRAINT `fk_lot_barcode` FOREIGN KEY (`barcode`) REFERENCES `products_parts` (`sku`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ล็อตสินค้าและอะไหล่';

INSERT INTO `product_lots` (`barcode`, `cost_price`, `received_date`, `quantity`, `expiration_date`) VALUES
  ('PRD-001',950.00,NULL,9,NULL),
  ('PRD-002',180.00,NULL,14,NULL),
  ('PRT-001',18.00,NULL,48,NULL),
  ('PRT-002',120.00,NULL,19,NULL),
  ('PRT-003',65.00,NULL,12,NULL);

--
-- Table structure for table `repair_orders`
--

DROP TABLE IF EXISTS `repair_orders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `repair_orders` (
  `repair_id` int unsigned NOT NULL AUTO_INCREMENT,
  `repair_no` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'เลขที่ใบรับซ่อม เช่น REP-202611-0001',
  `customer_id` int unsigned NOT NULL COMMENT 'รหัสลูกค้า',
  `technician_id` int unsigned DEFAULT NULL COMMENT 'ช่างผู้รับผิดชอบ',
  `device_type` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ประเภทอุปกรณ์ เช่น การ์ดจอ, โน้ตบุ๊ก, เมนบอร์ด, ปริ้นเตอร์',
  `device_brand` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'ยี่ห้ออุปกรณ์',
  `device_model` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'รุ่นอุปกรณ์',
  `serial_number` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'หมายเลข S/N สำหรับเช็กประกัน',
  `accessories_received` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'อุปกรณ์ที่ติดมาด้วย เช่น อะแดปเตอร์, กระเป๋า',
  `symptom_reported` text COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'อาการเสียที่ลูกค้าแจ้ง',
  `diagnosis_detail` text COLLATE utf8mb4_unicode_ci COMMENT 'ผลการตรวจเช็กและวิธีแก้ไขของช่าง',
  `status` enum('received','diagnosing','waiting_quote','waiting_parts','repairing','completed','delivered','cancelled') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'received' COMMENT 'สถานะใบงานซ่อม',
  `estimated_cost` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ราคาประเมินเบื้องต้น',
  `labor_cost` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ค่าแรงช่าง',
  `parts_total_cost` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'รวมค่าอะไหล่ (คำนวณจาก repair_parts)',
  `discount_amount` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ส่วนลดงานซ่อม',
  `net_total` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ยอดสุทธิที่ลูกค้าต้องชำระ',
  `receipt_no` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'เลขใบเสร็จ',
  `payment_status` enum('unpaid','deposit','paid') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'unpaid' COMMENT 'สถานะการชำระเงิน',
  `received_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'วัน-เวลารับเครื่องซ่อม',
  `repaired_at` datetime DEFAULT NULL COMMENT 'วัน-เวลาที่ช่างซ่อมเสร็จ',
  `delivered_at` datetime DEFAULT NULL COMMENT 'วัน-เวลาส่งมอบงานให้ลูกค้า (จุดเริ่มต้นนับประกัน)',
  `warranty_days` int unsigned NOT NULL DEFAULT '30' COMMENT 'ระยะเวลารับประกันงานซ่อม (จำนวนวัน เช่น 30, 90, 180)',
  `warranty_expire_at` datetime GENERATED ALWAYS AS ((case when ((`delivered_at` is not null) and (`warranty_days` > 0)) then (`delivered_at` + interval `warranty_days` day) else NULL end)) STORED COMMENT 'วัน-เวลาหมดประกันงานซ่อม (คำนวณอัตโนมัติจากวันส่งมอบ + วันรับประกัน)',
  `is_warranty_claim` tinyint(1) NOT NULL DEFAULT '0' COMMENT 'เป็นงานเคลมประกันหรือไม่ (0=งานปกติ, 1=งานเคลม)',
  `parent_repair_id` int unsigned DEFAULT NULL COMMENT 'อ้างอิงเลขใบงานเดิม กรณีมาเคลมประกัน',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`repair_id`),
  UNIQUE KEY `repair_no` (`repair_no`),
  KEY `idx_repair_status` (`status`),
  KEY `idx_repair_sn` (`serial_number`),
  KEY `idx_repair_delivered` (`delivered_at`),
  KEY `idx_warranty_expire` (`warranty_expire_at`),
  KEY `fk_repair_customer` (`customer_id`),
  KEY `fk_repair_tech` (`technician_id`),
  KEY `fk_repair_parent` (`parent_repair_id`),
  CONSTRAINT `fk_repair_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`customer_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_repair_parent` FOREIGN KEY (`parent_repair_id`) REFERENCES `repair_orders` (`repair_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_repair_tech` FOREIGN KEY (`technician_id`) REFERENCES `staff` (`staff_id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ใบงานซ่อมและการคำนวณวันรับประกัน';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repair_orders`
--

LOCK TABLES `repair_orders` WRITE;
/*!40000 ALTER TABLE `repair_orders` DISABLE KEYS */;
INSERT INTO `repair_orders` (`repair_id`, `repair_no`, `customer_id`, `technician_id`, `device_type`, `device_brand`, `device_model`, `serial_number`, `accessories_received`, `symptom_reported`, `diagnosis_detail`, `status`, `estimated_cost`, `labor_cost`, `parts_total_cost`, `discount_amount`, `net_total`, `payment_status`, `received_at`, `repaired_at`, `delivered_at`, `warranty_days`, `is_warranty_claim`, `parent_repair_id`, `created_at`, `updated_at`) VALUES (1,'REP-202611-0001',1,1,'การ์ดจอ (GPU)','ASUS','TUF Gaming RTX 3070 8GB','SN-RTX3070-998877','ตัวการ์ดจอ + กล่อง','เปิดไม่ติด พัดลมไม่หมุน มีกลิ่นไหม้','เปลี่ยน MOSFET ภาคจ่ายไฟ VCore 2 ตัว และเปลี่ยนแผ่น PTM7950 เทส FurMark ผ่านปกติ','delivered',1200.00,800.00,410.00,0.00,1210.00,'paid','2026-11-10 10:30:00','2026-11-12 16:00:00','2026-11-13 14:15:00',90,0,NULL,'2026-11-22 20:52:04','2026-11-22 20:52:04'),(2,'REP-202611-0002',2,2,'เมนบอร์ด (Motherboard)','MSI','Z270 GAMING M3','SN-MSI-554433','ตัวบอร์ด + ฝาหลัง','ไฟเข้าแต่ไม่ขึ้นภาพ โค้ดติด CPU','ตรวจพบ IC ภาคจ่ายไฟเสีย รอเปลี่ยนอะไหล่','repairing',900.00,650.00,0.00,0.00,0.00,'deposit','2026-11-20 11:00:00',NULL,NULL,30,0,NULL,'2026-11-22 20:52:04','2026-11-22 20:52:04');
/*!40000 ALTER TABLE `repair_orders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `repair_parts`
--

DROP TABLE IF EXISTS `repair_parts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `repair_parts` (
  `repair_part_id` int unsigned NOT NULL AUTO_INCREMENT,
  `repair_id` int unsigned NOT NULL COMMENT 'อ้างอิงใบงานซ่อม',
  `item_id` int unsigned NOT NULL COMMENT 'อ้างอิงรหัสอะไหล่',
  `qty` int NOT NULL DEFAULT '1' COMMENT 'จำนวนที่ใช้',
  `unit_cost` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ราคาทุน ณ วันที่เบิกใช้',
  `unit_price` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ราคาที่คิดลูกค้าต่อชิ้น',
  `subtotal` decimal(10,2) GENERATED ALWAYS AS ((`qty` * `unit_price`)) STORED COMMENT 'รวมเป็นเงิน',
  `part_serial_no` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'S/N ของอะไหล่ชิ้นนั้น (ถ้ามี)',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`repair_part_id`),
  KEY `fk_rp_repair` (`repair_id`),
  KEY `fk_rp_item` (`item_id`),
  CONSTRAINT `fk_rp_item` FOREIGN KEY (`item_id`) REFERENCES `products_parts` (`item_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_rp_repair` FOREIGN KEY (`repair_id`) REFERENCES `repair_orders` (`repair_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='รายละเอียดการเบิกอะไหล่ในแต่ละใบงานซ่อม';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repair_parts`
--

LOCK TABLES `repair_parts` WRITE;
/*!40000 ALTER TABLE `repair_parts` DISABLE KEYS */;
INSERT INTO `repair_parts` (`repair_part_id`, `repair_id`, `item_id`, `qty`, `unit_cost`, `unit_price`, `part_serial_no`, `created_at`) VALUES (1,1,3,2,18.00,80.00,NULL,'2026-11-22 20:52:04'),(2,1,4,1,120.00,250.00,NULL,'2026-11-22 20:52:04');
/*!40000 ALTER TABLE `repair_parts` ENABLE KEYS */;
UNLOCK TABLES;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_after_repair_part_insert` AFTER INSERT ON `repair_parts` FOR EACH ROW BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Repair part stock requires lot support';
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_after_repair_part_delete` AFTER DELETE ON `repair_parts` FOR EACH ROW BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Repair part stock requires lot support';
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Table structure for table `sale_items`
--

DROP TABLE IF EXISTS `sale_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sale_items` (
  `sale_item_id` int unsigned NOT NULL AUTO_INCREMENT,
  `sale_id` int unsigned NOT NULL COMMENT 'อ้างอิงเลขบิลขาย',
  `item_id` int unsigned NOT NULL COMMENT 'อ้างอิงสินค้า',
  `qty` int NOT NULL DEFAULT '1' COMMENT 'จำนวนที่ซื้อ',
  `unit_cost` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ราคาทุน ณ เวลาขาย (ไว้คำนวณกำไร)',
  `unit_price` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ราคาขายต่อหน่วย',
  `subtotal` decimal(10,2) GENERATED ALWAYS AS ((`qty` * `unit_price`)) STORED COMMENT 'รวมเป็นเงิน',
  `serial_number` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'S/N สินค้าที่ขาย (สำหรับเช็กประกันสินค้า)',
  `warranty_days` int unsigned NOT NULL DEFAULT '0' COMMENT 'จำนวนวันรับประกันสินค้า',
  `warranty_expire_at` datetime DEFAULT NULL COMMENT 'วันหมดประกันสินค้าชิ้นนี้',
  PRIMARY KEY (`sale_item_id`),
  KEY `idx_sale_item_sn` (`serial_number`),
  KEY `fk_si_sale` (`sale_id`),
  KEY `fk_si_item` (`item_id`),
  CONSTRAINT `fk_si_item` FOREIGN KEY (`item_id`) REFERENCES `products_parts` (`item_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_si_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`sale_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='รายละเอียดสินค้าในแต่ละบิลขาย';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sale_items`
--

LOCK TABLES `sale_items` WRITE;
/*!40000 ALTER TABLE `sale_items` DISABLE KEYS */;
INSERT INTO `sale_items` (`sale_item_id`, `sale_id`, `item_id`, `qty`, `unit_cost`, `unit_price`, `serial_number`, `warranty_days`, `warranty_expire_at`) VALUES (1,1,1,1,950.00,1490.00,'SN-MICRON-112233',1095,'2029-11-21 15:20:00'),(2,1,2,1,180.00,290.00,NULL,0,NULL);
/*!40000 ALTER TABLE `sale_items` ENABLE KEYS */;
UNLOCK TABLES;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
-- Stock is deducted by the POS API; this trigger records the movement only.
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_after_sale_item_insert` AFTER INSERT ON `sale_items` FOR EACH ROW BEGIN
  INSERT INTO `stock_movements` (`item_id`, `movement_type`, `qty_change`, `reference_no`, `staff_id`, `note`)
  SELECT NEW.item_id, 'out_sale', -NEW.qty, s.invoice_no, s.staff_id, 'ตัดสต็อกจากการขายหน้าร้าน'
  FROM `sales` s WHERE s.sale_id = NEW.sale_id;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Table structure for table `sales`
--

DROP TABLE IF EXISTS `sales`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sales` (
  `sale_id` int unsigned NOT NULL AUTO_INCREMENT,
  `invoice_no` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'เลขที่ใบเสร็จ เช่น INV-202611-0001',
  `customer_id` int unsigned DEFAULT NULL COMMENT 'รหัสลูกค้า (NULL = ลูกค้าทั่วไปหน้าร้าน)',
  `staff_id` int unsigned DEFAULT NULL COMMENT 'พนักงานขาย',
  `sale_date` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'วัน-เวลาที่ขาย',
  `subtotal_amount` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ยอดรวมก่อนหักส่วนลด',
  `discount_amount` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ส่วนลดท้ายบิล',
  `vat_amount` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ภาษีมูลค่าเพิ่ม (ถ้ามี)',
  `grand_total` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ยอดสุทธิ',
  `payment_method` enum('cash','transfer','qr_promptpay','credit_card') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'cash' COMMENT 'ช่องทางชำระเงิน',
  `sale_status` enum('completed','voided') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'completed' COMMENT 'สถานะบิลขาย',
  `note` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`sale_id`),
  UNIQUE KEY `invoice_no` (`invoice_no`),
  KEY `idx_sale_date` (`sale_date`),
  KEY `fk_sale_customer` (`customer_id`),
  KEY `fk_sale_staff` (`staff_id`),
  CONSTRAINT `fk_sale_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`customer_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_sale_staff` FOREIGN KEY (`staff_id`) REFERENCES `staff` (`staff_id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ประวัติการขายหน้าร้าน (หัวบิล)';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sales`
--

LOCK TABLES `sales` WRITE;
/*!40000 ALTER TABLE `sales` DISABLE KEYS */;
INSERT INTO `sales` VALUES (1,'INV-202611-0001',1,1,'2026-11-22 15:20:00',1780.00,80.00,0.00,1700.00,'qr_promptpay','completed',NULL,'2026-11-22 20:52:04');
/*!40000 ALTER TABLE `sales` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `staff`
--

DROP TABLE IF EXISTS `staff`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `staff` (
  `staff_id` int unsigned NOT NULL AUTO_INCREMENT,
  `username` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ชื่อผู้ใช้เข้าระบบ',
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'รหัสผ่านเข้ารหัส',
  `full_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ชื่อ-นามสกุล',
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'เบอร์โทรศัพท์',
  `role` enum('admin','technician','cashier') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'technician' COMMENT 'ตำแหน่ง',
  `is_active` tinyint(1) NOT NULL DEFAULT '1' COMMENT 'สถานะการใช้งาน (1=ใช้งาน, 0=ระงับ)',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`staff_id`),
  UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ข้อมูลพนักงานและช่างซ่อม';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `staff`
--

LOCK TABLES `staff` WRITE;
/*!40000 ALTER TABLE `staff` DISABLE KEYS */;
INSERT INTO `staff` VALUES (1,'admin','25d55ad283aa400af464c76d713c07ad','ช่างไนท์ (เจ้าของร้าน)','081-234-5678','admin',1,'2026-11-22 20:52:04','2026-11-22 20:54:58'),(2,'tech01','25d55ad283aa400af464c76d713c07ad','ช่างต้น ฝ่ายเมนบอร์ด','089-876-5432','technician',1,'2026-11-22 20:52:04','2026-11-22 21:41:14');
/*!40000 ALTER TABLE `staff` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `expense_entries`
--

DROP TABLE IF EXISTS `expense_entries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `expense_entries` (
  `expense_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `amount` decimal(12,2) NOT NULL,
  `reason` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_by` int unsigned NOT NULL,
  `updated_by` int unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`expense_id`),
  KEY `idx_expense_created_at` (`created_at`),
  KEY `fk_expense_created_by` (`created_by`),
  KEY `fk_expense_updated_by` (`updated_by`),
  CONSTRAINT `fk_expense_created_by` FOREIGN KEY (`created_by`) REFERENCES `staff` (`staff_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_expense_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `staff` (`staff_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='บันทึกรายจ่ายและรายการปรับลดเงิน';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `finance_hidden_movements`
--

DROP TABLE IF EXISTS `finance_hidden_movements`;
CREATE TABLE `finance_hidden_movements` (
  `movement_type` enum('income','expense') NOT NULL,
  `movement_id` bigint unsigned NOT NULL,
  `hidden_by` int unsigned DEFAULT NULL,
  `hidden_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`movement_type`, `movement_id`),
  KEY `fk_finance_hidden_by` (`hidden_by`),
  CONSTRAINT `fk_finance_hidden_by` FOREIGN KEY (`hidden_by`) REFERENCES `staff` (`staff_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='รายการที่ซ่อนจากหน้าการเงิน';

--
-- Table structure for table `stock_movements`
--

DROP TABLE IF EXISTS `stock_movements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_movements` (
  `movement_id` int unsigned NOT NULL AUTO_INCREMENT,
  `item_id` int unsigned NOT NULL,
  `lot_id` int unsigned DEFAULT NULL,
  `movement_type` enum('in_purchase','out_sale','out_repair','in_return','adjust') COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ประเภทรายการสต็อก',
  `qty_change` int NOT NULL COMMENT 'จำนวนที่เปลี่ยนแปลง (+ เข้า, - ออก)',
  `reference_no` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'เลขที่เอกสารอ้างอิง เช่น REP-xxx, INV-xxx',
  `staff_id` int unsigned DEFAULT NULL,
  `note` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`movement_id`),
  KEY `fk_sm_item` (`item_id`),
  KEY `fk_sm_lot` (`lot_id`),
  KEY `fk_sm_staff` (`staff_id`),
  CONSTRAINT `fk_sm_item` FOREIGN KEY (`item_id`) REFERENCES `products_parts` (`item_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sm_lot` FOREIGN KEY (`lot_id`) REFERENCES `product_lots` (`lot_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_sm_staff` FOREIGN KEY (`staff_id`) REFERENCES `staff` (`staff_id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ประวัติการรับเข้า-เบิกออกสต็อก';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stock_movements`
--

LOCK TABLES `stock_movements` WRITE;
/*!40000 ALTER TABLE `stock_movements` DISABLE KEYS */;
INSERT INTO `stock_movements` (`movement_id`, `item_id`, `movement_type`, `qty_change`, `reference_no`, `staff_id`, `note`, `created_at`) VALUES (1,3,'out_repair',-2,'REP-202611-0001',NULL,'เบิกอะไหล่สำหรับงานซ่อม','2026-11-22 20:52:04'),(2,4,'out_repair',-1,'REP-202611-0001',NULL,'เบิกอะไหล่สำหรับงานซ่อม','2026-11-22 20:52:04'),(3,1,'out_sale',-1,'INV-202611-0001',NULL,'ตัดสต็อกจากการขายหน้าร้าน','2026-11-22 20:52:04'),(4,2,'out_sale',-1,'INV-202611-0001',NULL,'ตัดสต็อกจากการขายหน้าร้าน','2026-11-22 20:52:04');
/*!40000 ALTER TABLE `stock_movements` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Temporary view structure for view `vw_repair_warranty_check`
--

DROP TABLE IF EXISTS `vw_repair_warranty_check`;
/*!50001 DROP VIEW IF EXISTS `vw_repair_warranty_check`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_repair_warranty_check` AS SELECT 
 1 AS `repair_id`,
 1 AS `repair_no`,
 1 AS `customer_name`,
 1 AS `customer_phone`,
 1 AS `device_type`,
 1 AS `device_brand`,
 1 AS `device_model`,
 1 AS `serial_number`,
 1 AS `repair_status`,
 1 AS `received_at`,
 1 AS `delivered_at`,
 1 AS `warranty_days`,
 1 AS `warranty_expire_at`,
 1 AS `warranty_status`,
 1 AS `remaining_warranty_days`*/;
SET character_set_client = @saved_cs_client;

--
-- Dumping routines for database 'electronics_repair_pos'
--

--
-- Final view structure for view `vw_repair_warranty_check`
--

/*!50001 DROP VIEW IF EXISTS `vw_repair_warranty_check`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `vw_repair_warranty_check` AS select `r`.`repair_id` AS `repair_id`,`r`.`repair_no` AS `repair_no`,`c`.`full_name` AS `customer_name`,`c`.`phone` AS `customer_phone`,`r`.`device_type` AS `device_type`,`r`.`device_brand` AS `device_brand`,`r`.`device_model` AS `device_model`,`r`.`serial_number` AS `serial_number`,`r`.`status` AS `repair_status`,`r`.`received_at` AS `received_at`,`r`.`delivered_at` AS `delivered_at`,`r`.`warranty_days` AS `warranty_days`,`r`.`warranty_expire_at` AS `warranty_expire_at`,(case when (`r`.`delivered_at` is null) then 'ยังไม่ส่งมอบงาน (ยังไม่เริ่มนับประกัน)' when (`r`.`warranty_days` = 0) then 'ไม่มีรับประกัน' when (now() <= `r`.`warranty_expire_at`) then 'อยู่ในประกัน' else 'หมดประกันแล้ว' end) AS `warranty_status`,(case when ((`r`.`delivered_at` is not null) and (now() <= `r`.`warranty_expire_at`)) then (to_days(`r`.`warranty_expire_at`) - to_days(now())) else 0 end) AS `remaining_warranty_days` from (`repair_orders` `r` join `customers` `c` on((`r`.`customer_id` = `c`.`customer_id`))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

--
-- Table structure for table `sessions`
--

DROP TABLE IF EXISTS `sessions`;
CREATE TABLE `sessions` (
  `session_id` varchar(128) COLLATE utf8mb4_bin NOT NULL,
  `expires` bigint unsigned NOT NULL,
  `data` mediumtext COLLATE utf8mb4_bin,
  PRIMARY KEY (`session_id`)
) ENGINE=InnoDB;

-- Dump completed on 2026-11-25  9:48:45
