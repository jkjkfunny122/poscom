-- MySQL dump 10.13  Distrib 8.0.19, for Win64 (x86_64)
--
-- Host: 203.154.16.126    Database: electronics_repair_pos
-- ------------------------------------------------------
-- Server version	8.4.13-0ubuntu0.26.04.2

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
  `category_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ชื่อหมวดหมู่ เช่น การ์ดจอ, IC/MOSFET, สายชาร์จ',
  `category_type` enum('product','spare_part','both') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'both' COMMENT 'ประเภทหมวดหมู่',
  `description` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`category_id`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='หมวดหมู่สินค้าและอะไหล่';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `categories`
--

LOCK TABLES `categories` WRITE;
/*!40000 ALTER TABLE `categories` DISABLE KEYS */;
INSERT INTO `categories` VALUES (1,'อุปกรณ์คอมพิวเตอร์และเกมมิ่ง','product','สินค้าสำเร็จรูปสำหรับขายหน้าร้าน'),(3,'อะไหล่บอร์ด IC / MOSFET / Capacitor','spare_part','ชิ้นส่วนอิเล็กทรอนิกส์สำหรับงานซ่อมระดับวงจร'),(4,'ซิลิโคนและแผ่นระบายความร้อน','both','ใช้ทั้งซ่อมในร้านและแบ่งขายหน้าร้าน'),(5,'อุปกรณ์ปริ้นเตอร์','both','อุปกรณ์ปริ้นเตอร์ DIY'),(8,'อุปกรณ์เสริมอิเล็กทรอนิกค์','both','อุปกรณ์ต่างๆ'),(9,'ของมือสอง','both',NULL),(10,'มนต์พิมายช้อนกินได้','product',NULL);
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
  `customer_code` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'รหัสลูกค้า เช่น CUST-0001',
  `full_name` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ชื่อ-นามสกุล หรือ ชื่อร้าน/บริษัท',
  `phone` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'เบอร์โทรศัพท์หลัก',
  `line_id` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'LINE ID สำหรับแจ้งสถานะซ่อม',
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'อีเมล',
  `address` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci COMMENT 'ที่อยู่',
  `tax_id` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'เลขประจำตัวผู้เสียภาษี (กรณีออกใบกำกับภาษี)',
  `note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci COMMENT 'หมายเหตุเพิ่มเติมเกี่ยวกับลูกค้า',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`customer_id`),
  UNIQUE KEY `customer_code` (`customer_code`),
  KEY `idx_customer_phone` (`phone`),
  KEY `idx_customer_name` (`full_name`)
) ENGINE=InnoDB AUTO_INCREMENT=25 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ข้อมูลลูกค้า';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customers`
--

LOCK TABLES `customers` WRITE;
/*!40000 ALTER TABLE `customers` DISABLE KEYS */;
INSERT INTO `customers` VALUES (19,'CUST-0011','ธนาคารออมสินพิมาย','99',NULL,NULL,NULL,NULL,NULL,'2026-11-28 10:47:17','2026-11-28 10:47:17'),(20,'CUST-0012','ปอ สำนัก10','100',NULL,NULL,NULL,NULL,NULL,'2026-11-28 11:09:07','2026-11-28 11:09:07'),(21,'CUST-0013','คุณสมสักดิ์','0988008946',NULL,NULL,NULL,NULL,NULL,'2026-11-28 12:06:44','2026-11-28 12:06:44'),(22,'CUST-0014','ไนท์หลังตลาดไนท์','0954143425','Msxrider',NULL,'หลังตลาดไนท์',NULL,NULL,'2026-12-10 17:51:46','2026-12-10 17:51:46'),(23,'CUST-0015','ยายแจ่ม','044471757',NULL,NULL,NULL,NULL,NULL,'2026-12-12 02:09:04','2026-12-12 02:09:04'),(24,'CUST-0016','Emma','0625231198',NULL,NULL,NULL,NULL,NULL,'2026-12-12 02:48:04','2026-12-12 02:48:04');
/*!40000 ALTER TABLE `customers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_lots`
--

DROP TABLE IF EXISTS `product_lots`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_lots` (
  `lot_id` int unsigned NOT NULL AUTO_INCREMENT,
  `barcode` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `cost_price` decimal(10,2) NOT NULL COMMENT 'ราคาทุนต่อหน่วย',
  `received_date` date DEFAULT NULL COMMENT 'วันที่รับเข้า; NULL เมื่อไม่ทราบ',
  `quantity` int NOT NULL COMMENT 'จำนวนสินค้าในล็อต',
  `expiration_date` date DEFAULT NULL COMMENT 'วันหมดอายุ; NULL เมื่อไม่มีหรือไม่ทราบ',
  `status` enum('active','cancelled') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  PRIMARY KEY (`lot_id`),
  KEY `idx_lot_barcode` (`barcode`),
  CONSTRAINT `fk_lot_barcode` FOREIGN KEY (`barcode`) REFERENCES `products_parts` (`sku`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=48 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ล็อตสินค้าและอะไหล่';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_lots`
--

LOCK TABLES `product_lots` WRITE;
/*!40000 ALTER TABLE `product_lots` DISABLE KEYS */;
INSERT INTO `product_lots` VALUES (32,'8850718819478',20.00,'2026-12-10',0,'2027-12-16','active'),(33,'8859790033352',490.00,'2026-12-10',1,'2086-12-28','active'),(34,'8859790031167',120.00,'2026-12-10',7,'2036-12-06','active'),(35,'8859790031174',96.00,'2026-12-10',9,'2037-02-12','active'),(36,'6971806519024',280.00,'2026-12-10',5,'2046-12-14','active'),(37,'Q-1',30.00,'2026-12-10',8,'2038-12-04','active'),(38,'0730143316040',2800.00,'2026-12-10',4,'2036-12-26','active'),(39,'8859790017697',440.00,'2026-12-10',4,NULL,'active'),(40,'6935364006518',1800.00,'2026-12-10',1,NULL,'active'),(41,'6935364006518',1900.00,'2026-12-11',5,NULL,'active'),(42,'ROG-ASTRAL-RTX5090-O32G-GAMING',278000.00,'2026-12-12',2,NULL,'active'),(43,'8857200505062',700.00,'2026-12-23',1,'2029-10-22','active'),(44,'885999912346',7.00,'2026-12-24',1,'2027-01-24','active'),(45,'885999912345',30.00,'2026-12-24',3,'2027-01-24','active'),(46,'885999912346',7.00,'2026-12-24',2,'2027-01-24','active'),(47,'885999912347',3.50,'2026-12-24',0,'2027-01-24','active');
/*!40000 ALTER TABLE `product_lots` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `products_parts`
--

DROP TABLE IF EXISTS `products_parts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `products_parts` (
  `item_id` int unsigned NOT NULL AUTO_INCREMENT,
  `sku` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'รหัสสินค้า/บาร์โค้ด/รหัสอะไหล่',
  `item_name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ชื่อสินค้าหรือชื่ออะไหล่',
  `item_type` enum('product','spare_part') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'product' COMMENT 'product=สินค้าขาย, spare_part=อะไหล่ซ่อม',
  `category_id` int unsigned DEFAULT NULL,
  `brand` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'ยี่ห้อ',
  `model_spec` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'รุ่น / สเปค / ค่าพารามิเตอร์ เช่น 100uF 25V, RTX 3070',
  `selling_price` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ราคาขายหน้าร้าน หรือ ราคาคิดลูกค้า',
  `min_stock_alert` int NOT NULL DEFAULT '3' COMMENT 'จุดแจ้งเตือนสต็อกต่ำ',
  `default_warranty_days` int unsigned NOT NULL DEFAULT '0' COMMENT 'ระยะเวลารับประกันมาตรฐาน (วัน)',
  `location_bin` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'ตำแหน่งเก็บของ เช่น ตู้ A ชั้น 2',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`item_id`),
  UNIQUE KEY `sku` (`sku`),
  KEY `idx_item_type` (`item_type`),
  KEY `idx_item_name` (`item_name`),
  KEY `fk_item_category` (`category_id`),
  CONSTRAINT `fk_item_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`category_id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=40 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ข้อมูลสินค้าขายหน้าร้านและอะไหล่ซ่อม';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `products_parts`
--

LOCK TABLES `products_parts` WRITE;
/*!40000 ALTER TABLE `products_parts` DISABLE KEYS */;
INSERT INTO `products_parts` VALUES (25,'8850718819478','ขนมเลย์รสสาหร่าย','product',NULL,'เลย์','-',30.00,3,0,NULL,1,'2026-12-10 14:44:19','2026-12-10 14:47:48'),(26,'8859790033352','Powersupply NUBWO NPS650','product',1,'NUBWO','NPS650',590.00,3,0,NULL,1,'2026-12-10 15:33:54','2026-12-10 15:33:54'),(27,'8859790031167','NUBWO THERMAL PAD 0.5mm','product',4,'NUBWO','NTG5',150.00,3,0,NULL,1,'2026-12-10 15:47:00','2026-12-10 15:47:00'),(28,'8859790031174','NUBWO THERMAL PAD 1.0mm','product',4,'Nubwo','Ntg5',130.00,3,0,NULL,1,'2026-12-10 16:01:18','2026-12-10 16:02:28'),(29,'6971806519024','Contract cleaner','product',8,NULL,NULL,300.00,3,0,NULL,1,'2026-12-10 16:04:12','2026-12-10 16:05:01'),(30,'Q-1','Mofset n-channel','spare_part',3,NULL,NULL,100.00,3,0,NULL,1,'2026-12-10 17:57:31','2026-12-10 17:57:31'),(31,'0730143316040','CPU AMD RYZEN 5 5500GT','product',1,'AMD','Ryzen',3800.00,3,0,NULL,1,'2026-12-10 21:36:55','2026-12-10 21:36:55'),(32,'8859790017697','หูฟัง EGA Lite H105 สีดำ','product',1,'EGA lite','H105',690.00,3,0,NULL,1,'2026-12-10 21:38:26','2026-12-10 21:38:26'),(33,'6935364006518','การ์ดไวไฟ Tp-link AC600','product',1,'Tp-link','Ac600',2200.00,3,0,NULL,1,'2026-12-10 21:39:27','2026-12-10 21:39:27'),(34,'ROG-ASTRAL-RTX5090-O32G-GAMING','ROG ASTRAL RTX 9090 900GB GAMING','product',1,'ASUS','RTX 5090',280000.00,3,0,NULL,1,'2026-12-12 00:20:16','2026-12-14 15:44:24'),(35,'8857200505062','Protein cricket power','product',NULL,'-','-',1000.00,3,0,NULL,1,'2026-12-23 11:00:01','2026-12-23 11:00:01'),(37,'885999912345','มนต์พิมายช้อนกินได้ กล่องใหญ่ (6 ชิ้น)','product',10,NULL,NULL,59.00,3,0,NULL,1,'2026-12-24 08:32:43','2026-12-24 08:33:50'),(38,'885999912346','มนต์พิมายช้อนกินได้ กล่องเล็ก (2 ชิ้น)','spare_part',10,NULL,NULL,20.00,3,0,NULL,1,'2026-12-24 08:33:29','2026-12-24 08:33:29'),(39,'885999912347','มนต์พิมายช้อนกินได้ (1 ชิ้น)','product',10,NULL,NULL,10.00,3,0,NULL,1,'2026-12-24 14:59:51','2026-12-24 14:59:51');
/*!40000 ALTER TABLE `products_parts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `repair_order_lots`
--

DROP TABLE IF EXISTS `repair_order_lots`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `repair_order_lots` (
  `repair_lot_id` int unsigned NOT NULL AUTO_INCREMENT,
  `repair_id` int unsigned NOT NULL,
  `repair_part_id` int unsigned DEFAULT NULL,
  `item_id` int unsigned NOT NULL,
  `lot_id` int unsigned NOT NULL,
  `qty` int unsigned NOT NULL,
  `unit_cost` decimal(10,2) NOT NULL DEFAULT '0.00',
  `unit_price` decimal(10,2) NOT NULL DEFAULT '0.00',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`repair_lot_id`),
  KEY `idx_rol_repair` (`repair_id`),
  KEY `idx_rol_lot` (`lot_id`),
  CONSTRAINT `fk_rol_lot` FOREIGN KEY (`lot_id`) REFERENCES `product_lots` (`lot_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_rol_repair` FOREIGN KEY (`repair_id`) REFERENCES `repair_orders` (`repair_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repair_order_lots`
--

LOCK TABLES `repair_order_lots` WRITE;
/*!40000 ALTER TABLE `repair_order_lots` DISABLE KEYS */;
INSERT INTO `repair_order_lots` VALUES (1,47,62,26,33,1,490.00,590.00,'2026-12-10 16:13:41'),(2,49,63,30,37,5,30.00,100.00,'2026-12-10 17:59:50'),(3,49,64,32,39,1,440.00,690.00,'2026-12-10 21:45:24'),(4,49,65,31,38,1,2800.00,3800.00,'2026-12-10 21:45:24'),(5,50,66,29,36,1,280.00,300.00,'2026-12-12 00:09:04'),(6,57,67,30,37,1,30.00,100.00,'2026-12-12 02:48:40'),(7,57,68,29,36,1,280.00,300.00,'2026-12-12 02:48:40');
/*!40000 ALTER TABLE `repair_order_lots` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `repair_orders`
--

DROP TABLE IF EXISTS `repair_orders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `repair_orders` (
  `repair_id` int unsigned NOT NULL AUTO_INCREMENT,
  `repair_no` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'เลขที่ใบรับซ่อม เช่น REP-202611-0001',
  `customer_id` int unsigned NOT NULL COMMENT 'รหัสลูกค้า',
  `technician_id` int unsigned DEFAULT NULL COMMENT 'ช่างผู้รับผิดชอบ',
  `device_type` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ประเภทอุปกรณ์ เช่น การ์ดจอ, โน้ตบุ๊ก, เมนบอร์ด, ปริ้นเตอร์',
  `device_brand` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'ยี่ห้ออุปกรณ์',
  `device_model` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'รุ่นอุปกรณ์',
  `serial_number` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'หมายเลข S/N สำหรับเช็กประกัน',
  `accessories_received` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'อุปกรณ์ที่ติดมาด้วย เช่น อะแดปเตอร์, กระเป๋า',
  `symptom_reported` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'อาการเสียที่ลูกค้าแจ้ง',
  `diagnosis_detail` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci COMMENT 'ผลการตรวจเช็กและวิธีแก้ไขของช่าง',
  `status` enum('received','diagnosing','waiting_quote','waiting_parts','repairing','completed','delivered','cancelled') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'received' COMMENT 'สถานะใบงานซ่อม',
  `estimated_cost` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ราคาประเมินเบื้องต้น',
  `labor_cost` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ค่าแรงช่าง',
  `parts_total_cost` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'รวมค่าอะไหล่ (คำนวณจาก repair_parts)',
  `discount_amount` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ส่วนลดงานซ่อม',
  `net_total` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ยอดสุทธิที่ลูกค้าต้องชำระ',
  `receipt_no` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'เลขใบเสร็จ',
  `payment_status` enum('unpaid','deposit','paid') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'unpaid' COMMENT 'สถานะการชำระเงิน',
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
  KEY `idx_repair_receipt_no` (`receipt_no`),
  CONSTRAINT `fk_repair_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`customer_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_repair_parent` FOREIGN KEY (`parent_repair_id`) REFERENCES `repair_orders` (`repair_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_repair_tech` FOREIGN KEY (`technician_id`) REFERENCES `staff` (`staff_id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=59 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ใบงานซ่อมและการคำนวณวันรับประกัน';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repair_orders`
--

LOCK TABLES `repair_orders` WRITE;
/*!40000 ALTER TABLE `repair_orders` DISABLE KEYS */;
INSERT INTO `repair_orders` (`repair_id`, `repair_no`, `customer_id`, `technician_id`, `device_type`, `device_brand`, `device_model`, `serial_number`, `accessories_received`, `symptom_reported`, `diagnosis_detail`, `status`, `estimated_cost`, `labor_cost`, `parts_total_cost`, `discount_amount`, `net_total`, `receipt_no`, `payment_status`, `received_at`, `repaired_at`, `delivered_at`, `warranty_days`, `is_warranty_claim`, `parent_repair_id`, `created_at`, `updated_at`) VALUES (47,'REP-202612-0001',20,8,'PC','ASUS','-','-','สายไฟ','เปิดไม่ติด','Psu เสีย','delivered',0.00,500.00,0.00,0.00,500.00,NULL,'unpaid','2026-12-10 15:15:14','2026-12-10 16:14:16','2026-12-10 16:15:31',30,0,NULL,'2026-12-10 15:15:14','2026-12-10 16:20:06'),(48,'REP-202612-0002',20,6,'PC','ASUS','-','-',NULL,'[เคลมจาก REP-202612-0001] อาการเดิมกลับมาเป็นซ้ำ','[ยกเลิกใบงาน]: ลูกค้าแจ้งยกเลิกการซ่อม','cancelled',0.00,0.00,0.00,0.00,0.00,NULL,'unpaid','2026-12-10 16:18:21',NULL,NULL,30,1,47,'2026-12-10 16:18:21','2026-12-10 16:18:33'),(49,'REP-202612-0003',22,1,'การ์ดจอ','Galax','Gtx 1060','-','-','ไฟไม่นิ่ง','Mofset ภาคจ่ายไฟสูงเสื่อมสภาพ','delivered',800.00,800.00,0.00,0.00,800.00,'66','paid','2026-12-10 17:55:34','2026-12-10 17:59:56','2026-12-10 18:02:14',30,0,NULL,'2026-12-10 17:55:34','2026-12-10 21:45:50'),(50,'REP-202612-0004',22,6,'คอมพิวเตอร์',NULL,NULL,NULL,'จอ msi , สายไฟ 2 สายจอ hdmi','ทำความสะอาด ดูให้ด้วยมีมดเข้ามั้ย','ทำความสะอาด','delivered',300.00,300.00,300.00,0.00,600.00,'68','paid','2026-12-12 00:08:18','2026-12-12 00:08:45','2026-12-12 00:10:37',30,0,NULL,'2026-12-12 00:08:18','2026-12-12 01:38:08'),(51,'REP-202612-0005',21,9,'-',NULL,NULL,NULL,NULL,'-','[ยกเลิกใบงาน]: ลูกค้าแจ้งยกเลิกการซ่อม','cancelled',0.00,0.00,0.00,0.00,0.00,NULL,'unpaid','2026-12-12 00:38:43',NULL,NULL,30,0,NULL,'2026-12-12 00:38:43','2026-12-12 00:41:35'),(52,'REP-202612-0006',22,8,'-',NULL,NULL,NULL,NULL,'-','','received',0.00,0.00,0.00,0.00,0.00,NULL,'unpaid','2026-12-12 00:41:24',NULL,NULL,30,0,NULL,'2026-12-12 00:41:24','2026-12-12 01:25:54'),(53,'REP-202612-0007',23,11,'laptops',NULL,NULL,NULL,'adaters','เปิดไม่ติดมีมดเข้า','','received',0.00,0.00,0.00,0.00,0.00,NULL,'unpaid','2026-12-12 02:09:04',NULL,NULL,15,0,NULL,'2026-12-12 02:09:04','2026-12-12 02:20:02'),(54,'REP-202612-0008',23,11,'ปริ้นเตอร์',NULL,NULL,NULL,NULL,'-','','received',0.00,0.00,0.00,0.00,0.00,NULL,'unpaid','2026-12-12 02:10:33',NULL,NULL,30,0,NULL,'2026-12-12 02:10:33','2026-12-12 02:19:52'),(55,'REP-202612-0009',23,8,'-',NULL,NULL,NULL,NULL,'-',NULL,'received',0.00,0.00,0.00,0.00,0.00,NULL,'unpaid','2026-12-12 02:16:00',NULL,NULL,15,0,NULL,'2026-12-12 02:16:00','2026-12-12 02:16:00'),(56,'REP-202612-0010',21,NULL,'ปริ้นเตอร์','canon','g3010',NULL,NULL,'ปริ้นไม่ได้','[ยกเลิกใบงาน]: ลูกค้าแจ้งยกเลิกการซ่อม','cancelled',500.00,0.00,0.00,0.00,0.00,NULL,'unpaid','2026-12-12 02:23:24',NULL,NULL,15,0,NULL,'2026-12-12 02:23:24','2026-12-12 02:44:49'),(57,'REP-202612-0011',24,13,'Notebook','Samsung',NULL,NULL,NULL,'เปิดไม่ติด มีมดเข้า🐜','เปลี่ยน mofset ทำความสะอาด','delivered',0.00,300.00,100.00,0.00,400.00,'71','paid','2026-12-12 02:48:04','2026-12-12 02:49:22','2026-12-12 02:57:06',30,0,NULL,'2026-12-12 02:48:04','2026-12-12 02:57:06'),(58,'REP-202612-0012',24,NULL,'มือถือ','apple','iphone 11',NULL,'ที่ชาร์จ','เปลี่ยนแบต',NULL,'received',1000.00,0.00,0.00,0.00,0.00,NULL,'unpaid','2026-12-12 12:38:10',NULL,NULL,30,0,NULL,'2026-12-12 12:38:10','2026-12-12 12:38:10');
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
  `lot_id` int unsigned DEFAULT NULL,
  `qty` int NOT NULL DEFAULT '1' COMMENT 'จำนวนที่ใช้',
  `unit_cost` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ราคาทุน ณ วันที่เบิกใช้',
  `unit_price` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ราคาที่คิดลูกค้าต่อชิ้น',
  `subtotal` decimal(10,2) GENERATED ALWAYS AS ((`qty` * `unit_price`)) STORED COMMENT 'รวมเป็นเงิน',
  `part_serial_no` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'S/N ของอะไหล่ชิ้นนั้น (ถ้ามี)',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`repair_part_id`),
  KEY `fk_rp_repair` (`repair_id`),
  KEY `fk_rp_item` (`item_id`),
  KEY `idx_repair_part_lot_id` (`lot_id`),
  CONSTRAINT `fk_repair_part_lot` FOREIGN KEY (`lot_id`) REFERENCES `product_lots` (`lot_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_rp_item` FOREIGN KEY (`item_id`) REFERENCES `products_parts` (`item_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_rp_repair` FOREIGN KEY (`repair_id`) REFERENCES `repair_orders` (`repair_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=69 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='รายละเอียดการเบิกอะไหล่ในแต่ละใบงานซ่อม';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repair_parts`
--

LOCK TABLES `repair_parts` WRITE;
/*!40000 ALTER TABLE `repair_parts` DISABLE KEYS */;
INSERT INTO `repair_parts` (`repair_part_id`, `repair_id`, `item_id`, `lot_id`, `qty`, `unit_cost`, `unit_price`, `part_serial_no`, `created_at`) VALUES (66,50,29,36,1,280.00,300.00,NULL,'2026-12-12 00:09:04'),(67,57,30,37,1,30.00,100.00,NULL,'2026-12-12 02:48:40');
/*!40000 ALTER TABLE `repair_parts` ENABLE KEYS */;
UNLOCK TABLES;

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
  `lot_id` int unsigned DEFAULT NULL COMMENT 'อ้างอิงล็อตสินค้าที่ตัดขาย',
  `qty` int NOT NULL DEFAULT '1' COMMENT 'จำนวนที่ซื้อ',
  `unit_cost` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ราคาทุน ณ เวลาขาย (ไว้คำนวณกำไร)',
  `unit_price` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ราคาขายต่อหน่วย',
  `subtotal` decimal(10,2) GENERATED ALWAYS AS ((`qty` * `unit_price`)) STORED COMMENT 'รวมเป็นเงิน',
  `serial_number` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'S/N สินค้าที่ขาย (สำหรับเช็กประกันสินค้า)',
  `warranty_days` int unsigned NOT NULL DEFAULT '0' COMMENT 'จำนวนวันรับประกันสินค้า',
  `warranty_expire_at` datetime DEFAULT NULL COMMENT 'วันหมดประกันสินค้าชิ้นนี้',
  PRIMARY KEY (`sale_item_id`),
  KEY `idx_sale_item_sn` (`serial_number`),
  KEY `fk_si_sale` (`sale_id`),
  KEY `fk_si_item` (`item_id`),
  KEY `fk_si_lot` (`lot_id`),
  CONSTRAINT `fk_si_item` FOREIGN KEY (`item_id`) REFERENCES `products_parts` (`item_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_si_lot` FOREIGN KEY (`lot_id`) REFERENCES `product_lots` (`lot_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_si_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`sale_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=82 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='รายละเอียดสินค้าในแต่ละบิลขาย';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sale_items`
--

LOCK TABLES `sale_items` WRITE;
/*!40000 ALTER TABLE `sale_items` DISABLE KEYS */;
INSERT INTO `sale_items` (`sale_item_id`, `sale_id`, `item_id`, `lot_id`, `qty`, `unit_cost`, `unit_price`, `serial_number`, `warranty_days`, `warranty_expire_at`) VALUES (55,59,25,32,1,20.00,30.00,NULL,0,NULL),(56,60,25,32,1,20.00,30.00,NULL,0,NULL),(57,61,25,32,1,20.00,30.00,NULL,0,NULL),(58,62,25,32,1,20.00,30.00,NULL,0,NULL),(59,63,26,33,1,490.00,590.00,NULL,0,NULL),(60,63,29,36,1,280.00,300.00,NULL,0,NULL),(61,65,26,33,1,490.00,590.00,NULL,0,NULL),(62,66,27,34,1,120.00,150.00,NULL,0,NULL),(63,66,28,35,1,96.00,130.00,NULL,0,NULL),(64,67,26,33,1,490.00,590.00,NULL,0,NULL),(65,69,34,42,1,278000.00,280000.00,NULL,0,NULL),(66,69,29,36,1,280.00,300.00,NULL,0,NULL),(67,69,33,40,1,1800.00,2200.00,NULL,0,NULL),(68,70,34,42,1,278000.00,280000.00,NULL,0,NULL),(69,70,29,36,1,280.00,300.00,NULL,0,NULL),(70,70,32,39,1,440.00,690.00,NULL,0,NULL),(71,70,33,40,1,1800.00,2200.00,NULL,0,NULL),(72,72,27,34,1,120.00,150.00,NULL,0,NULL),(73,72,31,38,1,2800.00,3800.00,NULL,0,NULL),(74,75,27,34,1,120.00,150.00,NULL,0,NULL),(75,76,38,44,4,10.00,20.00,NULL,0,NULL),(76,77,38,44,1,7.00,20.00,NULL,0,NULL),(77,78,38,44,1,7.00,20.00,NULL,0,NULL),(78,79,37,45,1,30.00,59.00,NULL,0,NULL),(79,80,39,47,1,3.50,10.00,NULL,0,NULL),(80,81,37,45,2,30.00,59.00,NULL,0,NULL),(81,82,39,47,1,3.50,10.00,NULL,0,NULL);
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
  `invoice_no` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'เลขที่ใบเสร็จ เช่น INV-202611-0001',
  `customer_id` int unsigned DEFAULT NULL COMMENT 'รหัสลูกค้า (NULL = ลูกค้าทั่วไปหน้าร้าน)',
  `staff_id` int unsigned DEFAULT NULL COMMENT 'พนักงานขาย',
  `sale_date` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'วัน-เวลาที่ขาย',
  `subtotal_amount` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ยอดรวมก่อนหักส่วนลด',
  `discount_amount` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ส่วนลดท้ายบิล',
  `vat_amount` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ภาษีมูลค่าเพิ่ม (ถ้ามี)',
  `grand_total` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT 'ยอดสุทธิ',
  `payment_method` enum('cash','transfer','qr_promptpay','credit_card') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'cash' COMMENT 'ช่องทางชำระเงิน',
  `sale_status` enum('completed','voided') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'completed' COMMENT 'สถานะบิลขาย',
  `note` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`sale_id`),
  UNIQUE KEY `invoice_no` (`invoice_no`),
  KEY `idx_sale_date` (`sale_date`),
  KEY `fk_sale_customer` (`customer_id`),
  KEY `fk_sale_staff` (`staff_id`),
  CONSTRAINT `fk_sale_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`customer_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_sale_staff` FOREIGN KEY (`staff_id`) REFERENCES `staff` (`staff_id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=83 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ประวัติการขายหน้าร้าน (หัวบิล)';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sales`
--

LOCK TABLES `sales` WRITE;
/*!40000 ALTER TABLE `sales` DISABLE KEYS */;
INSERT INTO `sales` VALUES (59,'INV-202612-0001',NULL,1,'2026-12-10 14:49:11',30.00,0.00,0.00,30.00,'cash','voided','[VOID/คืนสต็อก] k','2026-12-10 14:49:11'),(60,'INV-202612-0002',NULL,1,'2026-12-10 14:50:44',30.00,0.00,0.00,30.00,'cash','voided','[VOID/ตัดจ่าย] ki','2026-12-10 14:50:44'),(61,'INV-202612-0003',NULL,1,'2026-12-10 15:07:59',30.00,0.00,0.00,30.00,'cash','voided','[VOID/ตัดจ่าย] test','2026-12-10 15:07:59'),(62,'INV-202612-0004',NULL,9,'2026-12-10 15:10:38',30.00,0.00,0.00,30.00,'cash','voided','[VOID/คืนสต็อก] ทดสอบ','2026-12-10 15:10:38'),(63,'INV-202612-0005',NULL,6,'2026-12-10 16:11:25',890.00,0.00,0.00,890.00,'cash','completed',NULL,'2026-12-10 16:11:25'),(64,'INV-202612-0006',20,6,'2026-12-10 16:14:40',1090.00,0.00,0.00,1090.00,'transfer','voided','รวมชำระบิลซ่อม (47) | [VOID/คืนสต็อก] ลูกค้าอยากคืนของ','2026-12-10 16:14:40'),(65,'INV-202612-0007',22,1,'2026-12-10 17:52:34',590.00,0.00,0.00,590.00,'cash','completed',NULL,'2026-12-10 17:52:34'),(66,'INV-202612-0008',22,1,'2026-12-10 18:00:31',1580.00,0.00,0.00,1580.00,'cash','completed','รวมชำระบิลซ่อม (49)','2026-12-10 18:00:31'),(67,'INV-202612-0009',22,6,'2026-12-11 14:00:51',590.00,0.00,0.00,590.00,'cash','completed',NULL,'2026-12-11 14:00:51'),(68,'INV-202612-0010',22,6,'2026-12-12 00:09:28',600.00,0.00,0.00,600.00,'cash','completed','รวมชำระบิลซ่อม (50)','2026-12-12 00:09:28'),(69,'INV-202612-0011',22,6,'2026-12-12 00:22:57',282500.00,0.00,0.00,282500.00,'qr_promptpay','completed',NULL,'2026-12-12 00:22:57'),(70,'INV-202612-0012',22,9,'2026-12-12 00:32:02',283190.00,0.00,0.00,283190.00,'qr_promptpay','completed',NULL,'2026-12-12 00:32:02'),(71,'INV-202612-0013',24,12,'2026-12-12 02:50:47',400.00,0.00,0.00,400.00,'cash','completed','รวมชำระบิลซ่อม (57)','2026-12-12 02:50:47'),(72,'INV-202612-0014',NULL,7,'2026-12-17 10:37:36',3950.00,0.00,0.00,3950.00,'cash','completed',NULL,'2026-12-17 10:37:36'),(75,'INV-202612-0015',NULL,7,'2026-12-17 13:28:47',150.00,0.00,0.00,150.00,'qr_promptpay','completed',NULL,'2026-12-17 13:28:47'),(76,'INV-202612-0016',NULL,1,'2026-12-24 11:00:25',80.00,20.00,0.00,60.00,'qr_promptpay','completed',NULL,'2026-12-24 11:00:25'),(77,'INV-202612-0017',NULL,6,'2026-12-24 12:13:51',20.00,0.00,0.00,20.00,'cash','completed',NULL,'2026-12-24 12:13:51'),(78,'INV-202612-0018',NULL,6,'2026-12-24 12:37:20',20.00,0.00,0.00,20.00,'cash','completed',NULL,'2026-12-24 12:37:20'),(79,'INV-202612-0019',NULL,6,'2026-12-24 14:48:29',59.00,0.00,0.00,59.00,'qr_promptpay','completed',NULL,'2026-12-24 14:48:29'),(80,'INV-202612-0020',NULL,6,'2026-12-24 15:01:36',10.00,0.00,0.00,10.00,'cash','completed',NULL,'2026-12-24 15:01:36'),(81,'INV-202612-0021',NULL,6,'2026-12-24 16:16:56',118.00,18.00,0.00,100.00,'qr_promptpay','completed',NULL,'2026-12-24 16:16:56'),(82,'INV-202612-0022',NULL,6,'2026-12-25 12:08:34',10.00,0.00,0.00,10.00,'cash','completed',NULL,'2026-12-25 12:08:34');
/*!40000 ALTER TABLE `sales` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sessions`
--

DROP TABLE IF EXISTS `sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sessions` (
  `session_id` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `expires` bigint unsigned NOT NULL,
  `data` mediumtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
  PRIMARY KEY (`session_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sessions`
--

LOCK TABLES `sessions` WRITE;
/*!40000 ALTER TABLE `sessions` DISABLE KEYS */;
INSERT INTO `sessions` VALUES ('6V4iF2RMTTlsfDgpJT-R-TWHES7Up8hA',4951702623,'{\"cookie\":{\"originalMaxAge\":3153600000000,\"expires\":\"2126-11-30T04:05:09.955Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"staff_id\":6,\"username\":\"jkjkfunny122@poscom.app\",\"role\":\"admin\",\"full_name\":\"ช่างไนท์ ทำได้ทุกอย่าง\",\"is_active\":1}}'),('7kQ8_6MaA4ZUjPgoIm6g419l6nkqeJMM',1798381888,'{\"cookie\":{\"originalMaxAge\":86400000,\"expires\":\"2026-12-27T14:31:27.885Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"staff_id\":1,\"username\":\"admin\",\"role\":\"admin\",\"full_name\":\"บัญชีซ่อมระบบ\",\"is_active\":1}}'),('QilZIR3jKuEeowIcnSJwLHN7qGqMGGHY',1798364470,'{\"cookie\":{\"originalMaxAge\":86400000,\"expires\":\"2026-12-27T09:40:00.654Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"staff_id\":7,\"username\":\"Yu\",\"role\":\"admin\",\"full_name\":\"ช่างยู\",\"is_active\":1}}'),('sQwqKACmDFIQytJP89RVOP8CzH88viLy',4950699631,'{\"cookie\":{\"originalMaxAge\":3153599999999,\"expires\":\"2126-11-17T19:53:37.132Z\",\"secure\":false,\"httpOnly\":true,\"path\":\"/\",\"sameSite\":\"lax\"},\"user\":{\"staff_id\":12,\"username\":\"emmeline\",\"role\":\"cashier\",\"full_name\":\"น้องแอม แคชเชียร์\",\"is_active\":1}}');
/*!40000 ALTER TABLE `sessions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `staff`
--

DROP TABLE IF EXISTS `staff`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `staff` (
  `staff_id` int unsigned NOT NULL AUTO_INCREMENT,
  `username` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ชื่อผู้ใช้เข้าระบบ',
  `password_hash` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'รหัสผ่านเข้ารหัส',
  `full_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ชื่อ-นามสกุล',
  `phone` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'เบอร์โทรศัพท์',
  `role` enum('admin','technician','cashier') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'technician' COMMENT 'ตำแหน่ง',
  `is_active` tinyint(1) NOT NULL DEFAULT '1' COMMENT 'สถานะการใช้งาน (1=ใช้งาน, 0=ระงับ)',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`staff_id`),
  UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ข้อมูลพนักงานและช่างซ่อม';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `staff`
--

LOCK TABLES `staff` WRITE;
/*!40000 ALTER TABLE `staff` DISABLE KEYS */;
INSERT INTO `staff` VALUES (1,'admin','21232f297a57a5a743894a0e4a801fc3','บัญชีซ่อมระบบ','null','admin',1,'2026-11-22 20:52:04','2026-12-12 01:31:40'),(6,'jkjkfunny122@poscom.app','41ab6c20f89e47ee556a2f0229120631','ช่างไนท์ ทำได้ทุกอย่าง','0954143425','admin',1,'2026-11-25 21:49:20','2026-12-01 00:04:50'),(7,'Yu','33e29c632ce67ff95bcb2d4f67e07887','ช่างยู','0619601188','admin',1,'2026-11-26 08:15:45','2026-11-26 08:15:45'),(8,'max','e10adc3949ba59abbe56e057f20f883e','พี่แม๊ก','12','technician',1,'2026-11-28 12:12:39','2026-11-28 12:12:39'),(9,'tong','e10adc3949ba59abbe56e057f20f883e','ตอง พนักงานขาย','0990000000','cashier',1,'2026-12-01 00:12:39','2026-12-12 02:06:38'),(11,'t1','e10adc3949ba59abbe56e057f20f883e','ช่างเติ้ล',NULL,'technician',1,'2026-12-12 01:32:05','2026-12-12 01:32:05'),(12,'emmeline','b9717b047b2f4cab3b7ab04123a67f6b','น้องแอม แคชเชียร์','0625231198','cashier',1,'2026-12-12 02:38:49','2026-12-12 02:38:49'),(13,'supawit','41ab6c20f89e47ee556a2f0229120631','ไนท์ช่างซ่อม','0954143425','technician',1,'2026-12-12 02:42:19','2026-12-12 02:42:19');
/*!40000 ALTER TABLE `staff` ENABLE KEYS */;
UNLOCK TABLES;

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
  `movement_type` enum('in_purchase','out_sale','out_repair','in_return','adjust','write_off') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ประเภทรายการสต็อก (+ เข้า, - ออก, write_off=ตัดจำหน่าย/สูญเสีย)',
  `qty_change` int NOT NULL COMMENT 'จำนวนที่เปลี่ยนแปลง (+ เข้า, - ออก)',
  `reference_no` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'เลขที่เอกสารอ้างอิง เช่น REP-xxx, INV-xxx',
  `staff_id` int unsigned DEFAULT NULL,
  `note` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`movement_id`),
  KEY `fk_sm_item` (`item_id`),
  KEY `fk_sm_staff` (`staff_id`),
  KEY `fk_sm_lot` (`lot_id`),
  CONSTRAINT `fk_sm_item` FOREIGN KEY (`item_id`) REFERENCES `products_parts` (`item_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sm_lot` FOREIGN KEY (`lot_id`) REFERENCES `product_lots` (`lot_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_sm_staff` FOREIGN KEY (`staff_id`) REFERENCES `staff` (`staff_id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=243 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='ประวัติการรับเข้า-เบิกออกสต็อก';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stock_movements`
--

LOCK TABLES `stock_movements` WRITE;
/*!40000 ALTER TABLE `stock_movements` DISABLE KEYS */;
INSERT INTO `stock_movements` VALUES (176,25,32,'in_purchase',1,'LOT-32',1,'รับสินค้าเข้าล็อต','2026-12-10 14:44:46'),(177,25,32,'out_sale',-1,'INV-202612-0001',1,'ขายหน้าร้าน (บิล INV-202612-0001, LOT-32)','2026-12-10 14:49:11'),(178,25,32,'in_return',1,'INV-202612-0001',1,'ยกเลิกบิล INV-202612-0001 (คืนสต็อก) [LOT-32]: k','2026-12-10 14:50:17'),(179,25,32,'out_sale',-1,'INV-202612-0002',1,'ขายหน้าร้าน (บิล INV-202612-0002, LOT-32)','2026-12-10 14:50:44'),(181,25,32,'in_return',1,'INV-202612-0002',1,'คืนสต็อกจากการตัดจ่าย #180','2026-12-10 14:51:37'),(182,25,32,'out_sale',-1,'INV-202612-0003',1,'ขายหน้าร้าน (บิล INV-202612-0003, LOT-32)','2026-12-10 15:07:59'),(184,25,32,'in_return',1,'INV-202612-0003',1,'คืนสต็อกจากการตัดจ่าย #183','2026-12-10 15:10:10'),(185,25,32,'out_sale',-1,'INV-202612-0004',9,'ขายหน้าร้าน (บิล INV-202612-0004, LOT-32)','2026-12-10 15:10:38'),(186,25,32,'in_return',1,'INV-202612-0004',9,'ยกเลิกบิล INV-202612-0004 (คืนสต็อก) [LOT-32]: ทดสอบ','2026-12-10 15:10:50'),(187,25,32,'adjust',-1,'LOT-32',9,'ตัดจ่ายสินค้าออกจากล็อต','2026-12-10 15:11:09'),(188,26,33,'in_purchase',5,'LOT-33',6,'รับสินค้าเข้าล็อต','2026-12-10 15:34:44'),(189,27,34,'in_purchase',10,'LOT-34',6,'รับสินค้าเข้าล็อต','2026-12-10 16:00:19'),(190,28,35,'in_purchase',10,'LOT-35',6,'รับสินค้าเข้าล็อต','2026-12-10 16:03:11'),(191,29,36,'in_purchase',10,'LOT-36',6,'รับสินค้าเข้าล็อต','2026-12-10 16:06:43'),(192,29,36,'adjust',-1,'LOT-36',6,'ตัดจ่ายสินค้าออกจากล็อต','2026-12-10 16:07:01'),(193,26,33,'out_sale',-1,'INV-202612-0005',6,'ขายหน้าร้าน (บิล INV-202612-0005, LOT-33)','2026-12-10 16:11:25'),(194,29,36,'out_sale',-1,'INV-202612-0005',6,'ขายหน้าร้าน (บิล INV-202612-0005, LOT-36)','2026-12-10 16:11:25'),(195,26,33,'out_repair',-1,'REP-202612-0001',6,'เบิกอะไหล่สำหรับงานซ่อม','2026-12-10 16:13:41'),(196,26,33,'in_return',1,'REP-202612-0001',6,'คืนอะไหล่เข้า LOT-33 จากใบงาน #REP-202612-0001','2026-12-10 16:20:06'),(197,26,33,'adjust',-1,'LOT-33',6,'ตัดจ่ายสินค้าออกจากล็อต','2026-12-10 16:20:32'),(198,26,33,'out_sale',-1,'INV-202612-0007',1,'ขายหน้าร้าน (บิล INV-202612-0007, LOT-33)','2026-12-10 17:52:34'),(199,30,37,'in_purchase',10,'LOT-37',1,'รับสินค้าเข้าล็อต','2026-12-10 17:57:55'),(200,30,37,'out_repair',-5,'REP-202612-0003',1,'เบิกอะไหล่สำหรับงานซ่อม','2026-12-10 17:59:50'),(201,27,34,'out_sale',-1,'INV-202612-0008',1,'ขายหน้าร้าน (บิล INV-202612-0008, LOT-34)','2026-12-10 18:00:31'),(202,28,35,'out_sale',-1,'INV-202612-0008',1,'ขายหน้าร้าน (บิล INV-202612-0008, LOT-35)','2026-12-10 18:00:31'),(203,30,37,'adjust',-1,'LOT-37',9,'ตัดจ่ายสินค้าออกจากล็อต','2026-12-10 20:54:50'),(204,31,38,'in_purchase',5,'LOT-38',6,'รับสินค้าเข้าล็อต','2026-12-10 21:41:06'),(205,32,39,'in_purchase',5,'LOT-39',6,'รับสินค้าเข้าล็อต','2026-12-10 21:41:46'),(206,33,40,'in_purchase',3,'LOT-40',6,'รับสินค้าเข้าล็อต','2026-12-10 21:42:03'),(207,32,39,'out_repair',-1,'REP-202612-0003',8,'เบิกอะไหล่สำหรับงานซ่อม','2026-12-10 21:45:24'),(208,31,38,'out_repair',-1,'REP-202612-0003',8,'เบิกอะไหล่สำหรับงานซ่อม','2026-12-10 21:45:24'),(209,30,37,'in_return',5,'REP-202612-0003',8,'คืนอะไหล่เข้า LOT-37 จากใบงาน #REP-202612-0003','2026-12-10 21:45:30'),(210,31,38,'in_return',1,'REP-202612-0003',8,'คืนอะไหล่เข้า LOT-38 จากใบงาน #REP-202612-0003','2026-12-10 21:45:49'),(211,32,39,'in_return',1,'REP-202612-0003',8,'คืนอะไหล่เข้า LOT-39 จากใบงาน #REP-202612-0003','2026-12-10 21:45:50'),(212,26,33,'out_sale',-1,'INV-202612-0009',6,'ขายหน้าร้าน (บิล INV-202612-0009, LOT-33)','2026-12-11 14:00:51'),(213,33,41,'in_purchase',5,'LOT-41',8,'รับสินค้าเข้าล็อต','2026-12-11 22:50:59'),(214,29,36,'out_repair',-1,'REP-202612-0004',6,'เบิกอะไหล่สำหรับงานซ่อม','2026-12-12 00:09:04'),(215,34,42,'in_purchase',4,'LOT-42',6,'รับสินค้าเข้าล็อต','2026-12-12 00:21:36'),(216,34,42,'out_sale',-1,'INV-202612-0011',6,'ขายหน้าร้าน (บิล INV-202612-0011, LOT-42)','2026-12-12 00:22:57'),(217,29,36,'out_sale',-1,'INV-202612-0011',6,'ขายหน้าร้าน (บิล INV-202612-0011, LOT-36)','2026-12-12 00:22:57'),(218,33,40,'out_sale',-1,'INV-202612-0011',6,'ขายหน้าร้าน (บิล INV-202612-0011, LOT-40)','2026-12-12 00:22:57'),(219,34,42,'out_sale',-1,'INV-202612-0012',9,'ขายหน้าร้าน (บิล INV-202612-0012, LOT-42)','2026-12-12 00:32:02'),(220,29,36,'out_sale',-1,'INV-202612-0012',9,'ขายหน้าร้าน (บิล INV-202612-0012, LOT-36)','2026-12-12 00:32:02'),(221,32,39,'out_sale',-1,'INV-202612-0012',9,'ขายหน้าร้าน (บิล INV-202612-0012, LOT-39)','2026-12-12 00:32:02'),(222,33,40,'out_sale',-1,'INV-202612-0012',9,'ขายหน้าร้าน (บิล INV-202612-0012, LOT-40)','2026-12-12 00:32:02'),(223,30,37,'out_repair',-1,'REP-202612-0011',13,'เบิกอะไหล่สำหรับงานซ่อม','2026-12-12 02:48:40'),(224,29,36,'out_repair',-1,'REP-202612-0011',13,'เบิกอะไหล่สำหรับงานซ่อม','2026-12-12 02:48:40'),(225,29,36,'in_return',1,'REP-202612-0011',13,'คืนอะไหล่เข้า LOT-36 จากใบงาน #REP-202612-0011','2026-12-12 02:49:55'),(226,27,34,'out_sale',-1,'INV-202612-0014',7,'ขายหน้าร้าน (บิล INV-202612-0014, LOT-34)','2026-12-17 10:37:36'),(227,31,38,'out_sale',-1,'INV-202612-0014',7,'ขายหน้าร้าน (บิล INV-202612-0014, LOT-38)','2026-12-17 10:37:36'),(228,27,34,'out_sale',-1,'INV-202612-0015',7,'ขายหน้าร้าน (บิล INV-202612-0015, LOT-34)','2026-12-17 13:28:47'),(229,35,43,'in_purchase',1,'LOT-43',1,'รับสินค้าเข้าล็อต','2026-12-23 11:05:40'),(230,38,44,'in_purchase',7,'LOT-44',6,'รับสินค้าเข้าล็อต','2026-12-24 08:37:40'),(231,37,45,'in_purchase',7,'LOT-45',6,'รับสินค้าเข้าล็อต','2026-12-24 08:38:24'),(232,38,44,'out_sale',-4,'INV-202612-0016',1,'ขายหน้าร้าน (บิล INV-202612-0016, LOT-44)','2026-12-24 11:00:25'),(233,38,44,'out_sale',-1,'INV-202612-0017',6,'ขายหน้าร้าน (บิล INV-202612-0017, LOT-44)','2026-12-24 12:13:51'),(234,38,44,'out_sale',-1,'INV-202612-0018',6,'ขายหน้าร้าน (บิล INV-202612-0018, LOT-44)','2026-12-24 12:37:20'),(235,37,45,'adjust',-1,'LOT-45',6,'ปรับจำนวนล็อตสินค้า','2026-12-24 14:42:31'),(236,38,46,'in_purchase',2,'LOT-46',6,'รับสินค้าเข้าล็อต','2026-12-24 14:43:19'),(237,37,45,'out_sale',-1,'INV-202612-0019',6,'ขายหน้าร้าน (บิล INV-202612-0019, LOT-45)','2026-12-24 14:48:29'),(238,39,47,'in_purchase',1,'LOT-47',6,'รับสินค้าเข้าล็อต','2026-12-24 15:00:14'),(239,39,47,'adjust',1,'LOT-47',6,'ปรับจำนวนล็อตสินค้า','2026-12-24 15:01:13'),(240,39,47,'out_sale',-1,'INV-202612-0020',6,'ขายหน้าร้าน (บิล INV-202612-0020, LOT-47)','2026-12-24 15:01:36'),(241,37,45,'out_sale',-2,'INV-202612-0021',6,'ขายหน้าร้าน (บิล INV-202612-0021, LOT-45)','2026-12-24 16:16:56'),(242,39,47,'out_sale',-1,'INV-202612-0022',6,'ขายหน้าร้าน (บิล INV-202612-0022, LOT-47)','2026-12-25 12:08:34');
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

-- Dump completed on 2026-12-27 15:48:37
