'use strict';

const express = require('express');

module.exports = ({ pool, requireAuth, requireAdmin }) => {
  const router = express.Router();

  async function releaseStockMovementConnection(conn, staffIdSet) {
    if (staffIdSet) {
      try {
        await conn.query('SET @stock_movement_staff_id = NULL');
      } catch (err) {
        console.error('Failed to clear stock movement staff context:', err);
        conn.destroy();
        return;
      }
    }
    conn.release();
  }

  // ==================== REPAIR ORDERS API ====================
function isValidDateOnly(val) {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

router.get('/api/repairs', requireAuth, async (req, res) => {
  try {
    const {
      status = '',
      search = '',
      mine = '',
      only_mine = '',
      period = '',
      date = '',
      start_date = '',
      end_date = ''
    } = req.query;

    const conditions = ['1=1'];
    const params = [];

    // 1. กรองเฉพาะใบงานของตนเอง (เมื่อร้องขอ)
    const sessionUser = req.session?.user || {};
    const staffId = Number(sessionUser.staff_id);
    const mineFlag = String(mine || only_mine).trim().toLowerCase();
    const isMineOnly = ['true', '1', 'yes'].includes(mineFlag);

    if (isMineOnly && Number.isInteger(staffId) && staffId > 0) {
      conditions.push('r.technician_id = ?');
      params.push(staffId);
    }

    // 2. กรองตามสถานะ
    if (status && status !== 'all') {
      conditions.push('r.status = ?');
      params.push(status);
    }

    // 3. กรองตามคำค้นหา
    if (search.trim()) {
      conditions.push('(r.repair_no LIKE ? OR c.full_name LIKE ? OR c.phone LIKE ? OR r.device_model LIKE ? OR r.serial_number LIKE ?)');
      const kw = `%${search.trim()}%`;
      params.push(kw, kw, kw, kw, kw);
    }

    // 4. กรองตามช่วงเวลา / วันที่ (อิง r.created_at)
    const periodKey = String(period).trim().toLowerCase();

    if (periodKey === 'today') {
      conditions.push('r.created_at >= CURDATE() AND r.created_at < DATE_ADD(CURDATE(), INTERVAL 1 DAY)');
    } else if (periodKey === 'yesterday') {
      conditions.push('r.created_at >= DATE_SUB(CURDATE(), INTERVAL 1 DAY) AND r.created_at < CURDATE()');
    } else if (periodKey === 'this_week') {
      conditions.push('r.created_at >= DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY) AND r.created_at < DATE_ADD(DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY), INTERVAL 7 DAY)');
    } else if (periodKey === 'this_month') {
      conditions.push("r.created_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01') AND r.created_at < DATE_ADD(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 1 MONTH)");
    }

    // กรองเฉพาะวันที่ระบุ (YYYY-MM-DD)
    if (isValidDateOnly(date)) {
      conditions.push('r.created_at >= ? AND r.created_at < DATE_ADD(?, INTERVAL 1 DAY)');
      params.push(date.trim(), date.trim());
    }

    // กรองเป็นช่วงวันเริ่มต้น - สิ้นสุด (YYYY-MM-DD)
    if (isValidDateOnly(start_date)) {
      conditions.push('r.created_at >= ?');
      params.push(start_date.trim());
    }
    if (isValidDateOnly(end_date)) {
      conditions.push('r.created_at < DATE_ADD(?, INTERVAL 1 DAY)');
      params.push(end_date.trim());
    }

    const [repairs] = await pool.query(
      `SELECT r.*, c.full_name AS customer_name, c.phone AS customer_phone, c.customer_code,
              s.full_name AS technician_name
       FROM repair_orders r
       JOIN customers c ON r.customer_id = c.customer_id
       LEFT JOIN staff s ON r.technician_id = s.staff_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY r.repair_id DESC`,
      params
    );

    res.json({ success: true, repairs });
  } catch (err) {
    console.error('Repairs GET error:', err);
    res.status(500).json({ success: false, message: 'ไม่สามารถโหลดข้อมูลงานซ่อมได้' });
  }
});

  router.get('/api/repairs/:id', requireAuth, async (req, res) => {
    try {
      const repairId = Number(req.params.id);
      const [[repair]] = await pool.query(
        `SELECT r.*,
                c.full_name AS customer_name,
                c.phone AS customer_phone,
                c.customer_code,
                s.full_name AS technician_name
         FROM repair_orders r
         JOIN customers c ON r.customer_id = c.customer_id
         LEFT JOIN staff s ON r.technician_id = s.staff_id
         WHERE r.repair_id = ?`,
        [repairId]
      );
      if (!repair) return res.status(404).json({ success: false, message: 'ไม่พบใบงานซ่อม' });


let parts = [];
if (repair.status !== 'cancelled') {
  [parts] = await pool.query(
    `SELECT
       rp.repair_part_id,
       rp.repair_id,
       rp.item_id,
       rp.lot_id,
       rp.qty,
       rp.unit_cost,
       rp.unit_price,
       rp.subtotal,
       rp.part_serial_no,
       rp.created_at,
       pl.barcode AS lot_barcode,
       pl.cost_price AS lot_cost_price,
       pl.expiration_date,
       pl.status AS lot_status,
       p.sku,
       p.item_name,
       p.brand,
       p.model_spec,
       p.selling_price
     FROM repair_parts rp
     INNER JOIN products_parts p ON p.item_id = rp.item_id
     LEFT JOIN product_lots pl ON rp.lot_id = pl.lot_id
     WHERE rp.repair_id = ?
     ORDER BY rp.repair_part_id ASC`,
    [repairId]
  );
}

      res.json({ success: true, repair, parts });
    } catch (err) {
      console.error('Repair detail error:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถโหลดรายละเอียดใบงานได้' });
    }
  });

  function buildYearMonthPrefix(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${year}${month}`;
  }

  async function generateUniqueRepairNo(conn, date = new Date()) {
    const ym = buildYearMonthPrefix(date);
    const prefix = `REP-${ym}-`;

    const [[lastRow]] = await conn.query(
      `SELECT repair_no
       FROM repair_orders
       WHERE repair_no LIKE ?
       ORDER BY repair_no DESC
       LIMIT 1
       FOR UPDATE`,
      [`${prefix}%`]
    );

    let nextSeq = 1;
    if (lastRow && typeof lastRow.repair_no === 'string') {
      const match = lastRow.repair_no.match(/^REP-\d{6}-(\d+)$/);
      if (match) {
        nextSeq = Number(match[1]) + 1;
      }
    }

    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }

  async function generateNextCustomerCode(conn) {
    const [[lastRow]] = await conn.query(
      `SELECT customer_code
       FROM customers
       WHERE customer_code REGEXP '^CUST-[0-9]+$'
       ORDER BY CAST(SUBSTRING(customer_code, 6) AS UNSIGNED) DESC
       LIMIT 1`
    );

    const lastNumber = lastRow ? Number(String(lastRow.customer_code).replace(/^CUST-/, '')) : 0;
    const nextNumber = lastNumber + 1;
    return `CUST-${String(nextNumber).padStart(4, '0')}`;
  }

  async function createCustomerRecord(conn, fullName, phone) {
    const maxAttempts = 5;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const customerCode = await generateNextCustomerCode(conn);
      try {
        const [result] = await conn.query(
          `INSERT INTO customers (customer_code, full_name, phone)
           VALUES (?, ?, ?)`,
          [customerCode, fullName, phone]
        );
        return result.insertId;
      } catch (err) {
        if (err.code !== 'ER_DUP_ENTRY' || attempt === maxAttempts) throw err;
      }
    }
    throw new Error('ไม่สามารถสร้างรหัสลูกค้าได้');
  }

  router.post('/api/repairs', requireAuth, async (req, res) => {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const {
        customer_id,
        customer_name,
        customer_phone,
        device_type,
        device_brand,
        device_model,
        serial_number,
        accessories_received,
        symptom_reported,
        technician_id = null,
        estimated_cost = 0,
        warranty_days = 30,
      } = req.body;

      let resolvedCustomerId = customer_id ? Number(customer_id) : null;
      if (resolvedCustomerId) {
        const [[cus]] = await conn.query(
          'SELECT customer_id FROM customers WHERE customer_id = ? LIMIT 1',
          [resolvedCustomerId]
        );
        if (!cus) resolvedCustomerId = null;
      }

      const cleanPhone = String(customer_phone || '').trim();
      const cleanName = String(customer_name || '').trim();

      if (!resolvedCustomerId && cleanPhone) {
        const [[byPhone]] = await conn.query(
          'SELECT customer_id FROM customers WHERE phone = ? LIMIT 1',
          [cleanPhone]
        );
        if (byPhone) resolvedCustomerId = byPhone.customer_id;
      }

      if (!resolvedCustomerId) {
        if (!cleanName || !cleanPhone) {
          await conn.rollback();
          return res.status(400).json({
            success: false,
            message: 'กรุณาระบุชื่อลูกค้าและเบอร์โทรศัพท์สำหรับสร้างข้อมูลลูกค้าใหม่',
          });
        }

        resolvedCustomerId = await createCustomerRecord(conn, cleanName, cleanPhone);
      }

      let technicianId = null;
      if (technician_id !== null && technician_id !== undefined && String(technician_id).trim() !== '') {
        const parsedTechId = Number(technician_id);
        if (!Number.isInteger(parsedTechId) || parsedTechId <= 0) {
          await conn.rollback();
          return res.status(400).json({
            success: false,
            message: 'รหัสผู้ซ่อม (technician_id) ไม่ถูกต้อง',
          });
        }

        const [[techRow]] = await conn.query(
          'SELECT staff_id FROM staff WHERE staff_id = ? AND is_active = 1 AND role = "technician" LIMIT 1',
          [parsedTechId]
        );
        if (!techRow) {
          await conn.rollback();
          return res.status(400).json({
            success: false,
            message: 'ไม่พบข้อมูลผู้ซ่อมที่เลือกหรือบัญชีผู้ซ่อมถูกระงับการใช้งาน',
          });
        }

        technicianId = techRow.staff_id;
      }

      const estCost = Math.max(0, Number(estimated_cost) || 0);
      const warDays = Math.max(0, Number(warranty_days) || 0);

      let result = null;
      let repairNo = null;
      const maxAttempts = 5;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        repairNo = await generateUniqueRepairNo(conn);
        try {
          const [insertRes] = await conn.query(
            `INSERT INTO repair_orders (
              customer_id, technician_id, device_type, device_brand, device_model, serial_number,
              accessories_received, symptom_reported, estimated_cost, warranty_days, status, repair_no
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'received', ?)`,
            [
              resolvedCustomerId,
              technicianId,
              String(device_type || '').trim(),
              String(device_brand || '').trim() || null,
              String(device_model || '').trim() || null,
              String(serial_number || '').trim() || null,
              String(accessories_received || '').trim() || null,
              String(symptom_reported || '').trim(),
              estCost,
              warDays,
              repairNo,
            ]
          );
          result = insertRes;
          break;
        } catch (insertErr) {
          if (insertErr.code === 'ER_DUP_ENTRY' && attempt < maxAttempts) {
            continue;
          }
          throw insertErr;
        }
      }

      await conn.commit();
      return res.json({
        success: true,
        repair_id: result.insertId,
        repair_no: repairNo,
        customer_id: resolvedCustomerId,
        message: `เปิดใบงานซ่อมเรียบร้อยแล้ว (#${repairNo})`,
      });
    } catch (err) {
      await conn.rollback();
      console.error('POST /api/repairs error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถเปิดใบงานซ่อมได้' });
    } finally {
      conn.release();
    }
  });

  router.put('/api/repairs/:id', requireAuth, async (req, res) => {
    const conn = await pool.getConnection();
    let transactionStarted = false;
    try {
      const repairId = Number(req.params.id);
      if (!Number.isInteger(repairId) || repairId <= 0) {
        return res.status(400).json({ success: false, message: 'รหัสใบงานไม่ถูกต้อง' });
      }

      const {
        status,
        diagnosis_detail,
        labor_cost,
        discount_amount,
        warranty_days,
        technician_id,
        customer_id,
        customer_name,
        customer_phone,
        device_type,
        device_brand,
        device_model,
        serial_number,
        accessories_received,
        symptom_reported,
        estimated_cost,
      } = req.body;

      await conn.beginTransaction();
      transactionStarted = true;
      const [[existing]] = await conn.query(
        `SELECT r.*, c.full_name AS customer_name, c.phone AS customer_phone
         FROM repair_orders r
         JOIN customers c ON c.customer_id = r.customer_id
         WHERE r.repair_id = ?
         FOR UPDATE`,
        [repairId]
      );
      if (!existing) {
        await conn.rollback();
        transactionStarted = false;
        return res.status(404).json({ success: false, message: 'ไม่พบใบงานซ่อม' });
      }
      if (existing.status === 'cancelled') {
        await conn.rollback();
        transactionStarted = false;
        return res.status(400).json({ success: false, message: 'ใบงานที่ยกเลิกแล้วไม่สามารถแก้ไขได้' });
      }

      let newCustomerId = existing.customer_id;
      const customerFieldsProvided =
        customer_id !== undefined || customer_name !== undefined || customer_phone !== undefined;
      if (customerFieldsProvided) {
        if (customer_id !== undefined && customer_id !== null && customer_id !== '') {
          const selectedCustomerId = Number(customer_id);
          if (!Number.isInteger(selectedCustomerId) || selectedCustomerId <= 0) {
            await conn.rollback();
            transactionStarted = false;
            return res.status(400).json({ success: false, message: 'ข้อมูลลูกค้าไม่ถูกต้อง' });
          }

          const [[selectedCustomer]] = await conn.query(
            'SELECT customer_id FROM customers WHERE customer_id = ?',
            [selectedCustomerId]
          );
          if (!selectedCustomer) {
            await conn.rollback();
            transactionStarted = false;
            return res.status(404).json({ success: false, message: 'ไม่พบข้อมูลลูกค้าที่เลือก' });
          }
          newCustomerId = selectedCustomer.customer_id;
        } else {
          const newCustomerName = String(customer_name ?? existing.customer_name ?? '').trim();
          const newCustomerPhone = String(customer_phone ?? existing.customer_phone ?? '').trim();
          if (!newCustomerName || !newCustomerPhone) {
            await conn.rollback();
            transactionStarted = false;
            return res.status(400).json({
              success: false,
              message: 'กรุณาระบุชื่อลูกค้าและเบอร์โทรศัพท์ให้ครบถ้วน',
            });
          }

          if (
            newCustomerName !== existing.customer_name
            || newCustomerPhone !== existing.customer_phone
          ) {
            newCustomerId = await createCustomerRecord(conn, newCustomerName, newCustomerPhone);
          }
        }
      }

      const newStatus = status || existing.status;
      const newLabor = labor_cost !== undefined ? Number(labor_cost) : Number(existing.labor_cost);
      const newDiscount = discount_amount !== undefined ? Number(discount_amount) : Number(existing.discount_amount);
      const partsTotal = Number(existing.parts_total_cost);
      const newNetTotal = Math.max(0, newLabor + partsTotal - newDiscount);
      const newWarrantyDays = warranty_days !== undefined ? Number(warranty_days) : Number(existing.warranty_days);
      const newEstimatedCost = estimated_cost !== undefined ? Number(estimated_cost) : Number(existing.estimated_cost);
      const newDeviceType = device_type !== undefined ? String(device_type).trim() : existing.device_type;
      const newSymptom = symptom_reported !== undefined ? String(symptom_reported).trim() : existing.symptom_reported;
      const newDeviceBrand = device_brand !== undefined
        ? (String(device_brand ?? '').trim() || null)
        : existing.device_brand;
      const newDeviceModel = device_model !== undefined
        ? (String(device_model ?? '').trim() || null)
        : existing.device_model;
      const newSerialNumber = serial_number !== undefined
        ? (String(serial_number ?? '').trim() || null)
        : existing.serial_number;
      const newAccessoriesReceived = accessories_received !== undefined
        ? (String(accessories_received ?? '').trim() || null)
        : existing.accessories_received;

      if (!newDeviceType || !newSymptom) {
        await conn.rollback();
        transactionStarted = false;
        return res.status(400).json({
          success: false,
          message: 'กรุณาระบุประเภทอุปกรณ์และอาการเสียเบื้องต้น',
        });
      }
      if (!Number.isFinite(newEstimatedCost) || newEstimatedCost < 0) {
        await conn.rollback();
        transactionStarted = false;
        return res.status(400).json({ success: false, message: 'ราคาประเมินไม่ถูกต้อง' });
      }
      if (!Number.isInteger(newWarrantyDays) || newWarrantyDays < 0) {
        await conn.rollback();
        transactionStarted = false;
        return res.status(400).json({ success: false, message: 'จำนวนวันประกันไม่ถูกต้อง' });
      }

      const newTechnicianId =
        technician_id !== undefined
          ? technician_id === '' || technician_id === null
            ? null
            : Number(technician_id)
          : existing.technician_id;

      const setRepairedAt = newStatus === 'completed' && !existing.repaired_at ? ', repaired_at = NOW()' : '';
      const setDeliveredAt = newStatus === 'delivered' && !existing.delivered_at ? ', delivered_at = NOW()' : '';

      await conn.query(
        `UPDATE repair_orders
         SET customer_id = ?,
             device_type = ?,
             device_brand = ?,
             device_model = ?,
             serial_number = ?,
             accessories_received = ?,
             symptom_reported = ?,
             estimated_cost = ?,
             status = ?,
             diagnosis_detail = ?,
             labor_cost = ?,
             discount_amount = ?,
             net_total = ?,
             warranty_days = ?,
             technician_id = ?
             ${setRepairedAt}
             ${setDeliveredAt}
         WHERE repair_id = ?`,
        [
          newCustomerId,
          newDeviceType,
          newDeviceBrand,
          newDeviceModel,
          newSerialNumber,
          newAccessoriesReceived,
          newSymptom,
          newEstimatedCost,
          newStatus,
          diagnosis_detail !== undefined ? diagnosis_detail : existing.diagnosis_detail,
          newLabor,
          newDiscount,
          newNetTotal,
          newWarrantyDays,
          newTechnicianId,
          repairId,
        ]
      );

      await conn.commit();
      transactionStarted = false;
      return res.json({ success: true, message: 'บันทึกอัปเดตใบงานซ่อมเรียบร้อยแล้ว' });
    } catch (err) {
      if (transactionStarted) await conn.rollback();
      console.error('Update repair error:', err);
      return res.status(500).json({ success: false, message: 'ไม่สามารถอัปเดตใบงานซ่อมได้' });
    } finally {
      conn.release();
    }
  });

  async function recalculateRepairTotals(conn, repairId) {
    const [[sumRow]] = await conn.query(
      `SELECT COALESCE(SUM(qty * unit_price), 0) AS parts_total
       FROM repair_parts
       WHERE repair_id = ?`,
      [repairId]
    );
    const partsTotal = Number(sumRow.parts_total || 0);

    const [[order]] = await conn.query(
      'SELECT labor_cost, discount_amount FROM repair_orders WHERE repair_id = ?',
      [repairId]
    );
    const laborCost = Number(order?.labor_cost || 0);
    const discountAmount = Number(order?.discount_amount || 0);
    const netTotal = Math.max(0, laborCost + partsTotal - discountAmount);

    await conn.query(
      `UPDATE repair_orders
       SET parts_total_cost = ?,
           net_total = ?
       WHERE repair_id = ?`,
      [partsTotal, netTotal, repairId]
    );
  }

  // เบิกอะไหล่เข้าใบงานซ่อม (หักจาก product_lots และบันทึกจับคู่ใน repair_order_lots)
  router.post('/api/repairs/:id/parts', requireAuth, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const repairId = Number(req.params.id);
    const { items = [], remark = '' } = req.body;

    if (!Number.isInteger(repairId) || repairId <= 0) {
      return res.status(400).json({ success: false, message: 'รหัสใบงานไม่ถูกต้อง' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'กรุณาเลือกรายการอะไหล่อย่างน้อย 1 รายการ' });
    }

    await conn.beginTransaction();

    const [[repair]] = await conn.query(
      'SELECT repair_id, repair_no, diagnosis_detail, status FROM repair_orders WHERE repair_id = ? FOR UPDATE',
      [repairId]
    );
    if (!repair) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'ไม่พบใบงานซ่อมที่ระบุ' });
    }
    if (repair.status === 'cancelled') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'ใบงานที่ยกเลิกแล้วไม่สามารถเบิกอะไหล่ได้' });
    }

    const staffId = req.session?.user?.staff_id ?? null;

    for (const item of items) {
      const itemId = Number(item.item_id);
      const requestedQty = Math.max(1, Number(item.qty) || 1);
      const requestedLotId =
        item.lot_id !== undefined && item.lot_id !== null && String(item.lot_id).trim() !== ''
          ? Number(item.lot_id)
          : null;

      if (!Number.isInteger(itemId) || itemId <= 0) {
        throw new Error('รหัสอะไหล่ไม่ถูกต้อง');
      }
      if (requestedLotId !== null && (!Number.isInteger(requestedLotId) || requestedLotId <= 0)) {
        throw new Error('รหัส lot_id ไม่ถูกต้อง');
      }

      const [[part]] = await conn.query(
        `SELECT item_id, sku, item_name, selling_price
         FROM products_parts
         WHERE item_id = ?
         FOR UPDATE`,
        [itemId]
      );
      if (!part) {
        throw new Error(`ไม่พบอะไหล่ ID: ${item.item_id}`);
      }

      const unitPrice =
        item.unit_price !== undefined && item.unit_price !== null && !Number.isNaN(Number(item.unit_price))
          ? Math.max(0, Number(item.unit_price))
          : Number(part.selling_price || 0);

      // เลือกล็อตตาม lot_id ที่ระบุ หรือตัดแบบ FEFO จากล็อตที่ active
      const lotSql = requestedLotId !== null
        ? `SELECT lot_id, barcode, cost_price, quantity
           FROM product_lots
           WHERE lot_id = ? AND barcode = ? AND status = 'active' AND quantity > 0
           FOR UPDATE`
        : `SELECT lot_id, barcode, cost_price, quantity
           FROM product_lots
           WHERE barcode = ? AND status = 'active' AND quantity > 0
           ORDER BY (expiration_date IS NULL) ASC, expiration_date ASC, lot_id ASC
           FOR UPDATE`;
      const lotParams = requestedLotId !== null ? [requestedLotId, part.sku] : [part.sku];
      const [lots] = await conn.query(lotSql, lotParams);

      if (requestedLotId !== null && lots.length === 0) {
        throw new Error(`ไม่พบล็อต LOT-${requestedLotId} ที่พร้อมใช้งานสำหรับอะไหล่ "${part.item_name}"`);
      }

      const totalAvailable = lots.reduce((sum, l) => sum + Number(l.quantity || 0), 0);
      if (totalAvailable < requestedQty) {
        throw new Error(`อะไหล่ "${part.item_name}" ในล็อตไม่เพียงพอ (คงเหลือ ${totalAvailable} ชิ้น)`);
      }

      let remainingToDeduct = requestedQty;
      const allocations = [];

      for (const lot of lots) {
        if (remainingToDeduct <= 0) break;
        const lotQty = Number(lot.quantity || 0);
        if (lotQty <= 0) continue;

        const takeQty = Math.min(lotQty, remainingToDeduct);
        await conn.query(
          'UPDATE product_lots SET quantity = quantity - ? WHERE lot_id = ?',
          [takeQty, lot.lot_id]
        );

        allocations.push({
          lot_id: Number(lot.lot_id),
          qty: takeQty,
          unit_cost: Number(lot.cost_price || 0),
          unit_price: unitPrice,
        });

        remainingToDeduct -= takeQty;
      }

      const weightedUnitCost = allocations.reduce((sum, a) => sum + (a.qty * a.unit_cost), 0) / requestedQty;
      const primaryLotId = allocations.length === 1 ? allocations[0].lot_id : (requestedLotId ?? allocations[0]?.lot_id ?? null);

      const [rpInsert] = await conn.query(
        `INSERT INTO repair_parts (repair_id, item_id, lot_id, qty, unit_cost, unit_price)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [repairId, part.item_id, primaryLotId, requestedQty, weightedUnitCost, unitPrice]
      );

      for (const alloc of allocations) {
        await conn.query(
          `INSERT INTO repair_order_lots
             (repair_id, repair_part_id, item_id, lot_id, qty, unit_cost, unit_price)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [repairId, rpInsert.insertId, part.item_id, alloc.lot_id, alloc.qty, alloc.unit_cost, alloc.unit_price]
        );

        await conn.query(
          `INSERT INTO stock_movements
             (item_id, lot_id, movement_type, qty_change, reference_no, staff_id, note)
           VALUES (?, ?, 'out_repair', ?, ?, ?, ?)`,
          [part.item_id, alloc.lot_id, -alloc.qty, repair.repair_no, staffId, 'เบิกอะไหล่สำหรับงานซ่อม']
        );
      }
    }

    await recalculateRepairTotals(conn, repairId);

    if (remark && String(remark).trim()) {
      const updatedNote = [repair.diagnosis_detail, `[เบิกอะไหล่]: ${String(remark).trim()}`]
        .filter(Boolean)
        .join('\n');
      await conn.query('UPDATE repair_orders SET diagnosis_detail = ? WHERE repair_id = ?', [updatedNote, repairId]);
    }

    await conn.commit();
    return res.status(201).json({ success: true, message: 'เบิกอะไหล่และตัดสต็อกตามล็อตเรียบร้อยแล้ว' });
  } catch (err) {
    await conn.rollback();
    console.error('Add repair parts error:', err);
    return res.status(400).json({ success: false, message: err.message || 'ไม่สามารถเบิกอะไหล่ได้' });
  } finally {
    conn.release();
  }
});

router.delete('/api/repairs/:repairId/lot/:lotId', requireAuth, async (req, res) => {
  const conn = await pool.getConnection();
  let transactionStarted = false;

  try {
    const repairId = Number(req.params.repairId);
    const lotId = Number(req.params.lotId);
    const staffId = req.session?.user?.staff_id ?? null;

    if (!Number.isInteger(repairId) || repairId <= 0 || !Number.isInteger(lotId) || lotId <= 0) {
      return res.status(400).json({ success: false, message: 'รหัสใบงานหรือรหัส lotId ไม่ถูกต้อง' });
    }

    await conn.beginTransaction();
    transactionStarted = true;

    const [[repair]] = await conn.query(
      'SELECT repair_id, repair_no, status FROM repair_orders WHERE repair_id = ? FOR UPDATE',
      [repairId]
    );
    if (!repair) {
      await conn.rollback();
      transactionStarted = false;
      return res.status(404).json({ success: false, message: 'ไม่พบใบงานซ่อม' });
    }
    if (repair.status === 'cancelled') {
      await conn.rollback();
      transactionStarted = false;
      return res.status(400).json({ success: false, message: 'ใบงานที่ยกเลิกแล้วไม่สามารถคืนอะไหล่ซ้ำได้' });
    }

    const [[lotRow]] = await conn.query(
      'SELECT * FROM product_lots WHERE lot_id = ? FOR UPDATE',
      [lotId]
    );
    if (!lotRow) {
      await conn.rollback();
      transactionStarted = false;
      return res.status(404).json({ success: false, message: `ไม่พบข้อมูล LOT-${lotId}` });
    }

    const [partRows] = await conn.query(
      'SELECT * FROM repair_parts WHERE repair_id = ? AND lot_id = ? FOR UPDATE',
      [repairId, lotId]
    );
    if (!partRows.length) {
      await conn.rollback();
      transactionStarted = false;
      return res.status(404).json({ success: false, message: `ไม่พบรายการอะไหล่ LOT-${lotId} ในใบงานนี้` });
    }

    const totalReturnQty = partRows.reduce((sum, row) => sum + Number(row.qty || 0), 0);
    const [[partItem]] = await conn.query(
      'SELECT item_id FROM products_parts WHERE sku = ? LIMIT 1',
      [lotRow.barcode]
    );
    const itemId = Number(partItem?.item_id || partRows[0].item_id);

    const [delResult] = await conn.query(
      'DELETE FROM repair_parts WHERE repair_id = ? AND lot_id = ?',
      [repairId, lotId]
    );
    if (delResult.affectedRows === 0) {
      await conn.rollback();
      transactionStarted = false;
      return res.status(404).json({ success: false, message: `ไม่พบรายการอะไหล่ LOT-${lotId} ในใบงานนี้` });
    }

    if (totalReturnQty > 0) {
      await conn.query(
        'UPDATE product_lots SET quantity = quantity + ? WHERE lot_id = ?',
        [totalReturnQty, lotId]
      );

      await conn.query(
        `INSERT INTO stock_movements
          (item_id, lot_id, movement_type, qty_change, reference_no, staff_id, note)
         VALUES (?, ?, 'in_return', ?, ?, ?, ?)`,
        [
          itemId,
          lotId,
          totalReturnQty,
          repair.repair_no,
          staffId,
          `คืนอะไหล่เข้า LOT-${lotId} จากใบงาน #${repair.repair_no || repairId}`,
        ]
      );
    }

    await recalculateRepairTotals(conn, repairId);

    await conn.commit();
    transactionStarted = false;
    res.json({
      success: true,
      message: `ลบรายการอะไหล่ คืนสต็อกเข้า LOT-${lotId} และบันทึกความเคลื่อนไหวสต็อกแล้ว`,
      lot_id: lotId,
      returned_qty: totalReturnQty,
    });
  } catch (err) {
    if (transactionStarted) await conn.rollback();
    console.error('Delete repair part by lot error:', err);
    res.status(500).json({ success: false, message: err.sqlMessage || 'ไม่สามารถลบรายการอะไหล่ได้' });
  } finally {
    conn.release();
  }
});

  // ==================== CANCEL REPAIR ORDER ====================
  router.post('/api/repairs/:id/cancel', requireAuth, async (req, res) => {
  const repairId = Number(req.params.id);
  if (!Number.isInteger(repairId) || repairId <= 0) {
    return res.status(400).json({ success: false, message: 'รหัสใบงานซ่อมไม่ถูกต้อง' });
  }

  const { reason = 'ยกเลิกรายการโดยเจ้าหน้าที่' } = req.body || {};
  const conn = await pool.getConnection();
  let stockMovementStaffIdSet = false;

  try {
    const staffId = req.session?.user?.staff_id ?? null;

    await conn.beginTransaction();
    if (staffId !== null) {
      await conn.query('SET @stock_movement_staff_id = ?', [staffId]);
      stockMovementStaffIdSet = true;
    }

    const [[repair]] = await conn.query(
      'SELECT repair_id, repair_no, status, diagnosis_detail FROM repair_orders WHERE repair_id = ? FOR UPDATE',
      [repairId]
    );

    if (!repair) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'ไม่พบใบงานซ่อมที่ต้องการยกเลิก' });
    }

    if (repair.status === 'cancelled') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: `ใบงาน ${repair.repair_no} ถูกยกเลิกไปแล้ว` });
    }

    if (repair.status === 'delivered') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'ใบงานที่ส่งมอบเครื่องแล้วไม่สามารถยกเลิกได้' });
    }

    // 1. ดึงรายการอะไหล่ที่ผูกกับใบงานนี้ก่อน เพื่อคืนสต็อกและบันทึก stock_movements ให้ครบทุกรายการ
    const [usedParts] = await conn.query(
      `SELECT repair_part_id, item_id, lot_id, qty
       FROM repair_parts
       WHERE repair_id = ?
       FOR UPDATE`,
      [repairId]
    );

    let restoredQtyTotal = 0;
    const cleanReason = String(reason).trim() || 'ยกเลิกรายการ';

    for (const part of usedParts) {
      const qty = Number(part.qty || 0);
      if (qty <= 0) continue;
      restoredQtyTotal += qty;

      const lotId = part.lot_id ? Number(part.lot_id) : null;

      // คืนจำนวนกลับเข้าล็อต (ถ้ามีการผูก lot_id ไว้)
      if (lotId) {
        await conn.query(
          `UPDATE product_lots
           SET quantity = quantity + ?
           WHERE lot_id = ?`,
          [qty, lotId]
        );
      }

      // บันทึกประวัติการคืนสต็อกเข้า stock_movements
      await conn.query(
        `INSERT INTO stock_movements
          (item_id, lot_id, movement_type, qty_change, reference_no, staff_id, note)
         VALUES (?, ?, 'in_return', ?, ?, ?, ?)`,
        [
          part.item_id,
          lotId,
          qty,
          repair.repair_no,
          staffId,
          lotId
            ? `คืนอะไหล่เข้า LOT-${lotId} จากการยกเลิกใบงาน ${repair.repair_no} (${cleanReason})`
            : `คืนอะไหล่จากการยกเลิกใบงาน ${repair.repair_no} (${cleanReason})`,
        ]
      );
    }

    // 2. อัปเดตสถานะใบงานเป็น cancelled
    const updatedDiag = [
      repair.diagnosis_detail,
      `[ยกเลิกใบงาน]: ${cleanReason}`,
    ]
      .filter(Boolean)
      .join('\n');

    await conn.query(
      `UPDATE repair_orders
       SET status = 'cancelled',
           diagnosis_detail = ?
       WHERE repair_id = ?`,
      [updatedDiag, repairId]
    );

    // 3. ลบรายการอะไหล่ที่ผูกกับใบงานออก
    await conn.query('DELETE FROM repair_parts WHERE repair_id = ?', [repairId]);

    await conn.commit();
    return res.json({
      success: true,
      message: `ยกเลิกใบงาน ${repair.repair_no} และคืนอะไหล่เข้าคลังเรียบร้อยแล้ว (${usedParts.length} รายการ, รวม ${restoredQtyTotal} ชิ้น)`,
      restored_items: usedParts.length,
      restored_qty: restoredQtyTotal,
    });
  } catch (err) {
    await conn.rollback();
    console.error('Cancel repair error:', err);
    return res.status(500).json({ success: false, message: err.sqlMessage || 'ไม่สามารถยกเลิกใบงานได้' });
  } finally {
    await releaseStockMovementConnection(conn, stockMovementStaffIdSet);
  }
});





  return router;
};
