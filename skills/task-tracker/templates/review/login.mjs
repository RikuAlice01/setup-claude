// ui-review-tracker — ล็อกอินก่อนถ่ายภาพ (แก้ให้ตรงกับแอปของโปรเจกต์นี้)
// capture.mjs เรียก default(page, { baseUrl, out }) หลังเปิด '/' แล้ว · แอปที่ไม่ต้องล็อกอิน ⇒ ปล่อยฟังก์ชันว่าง
// ใช้บัญชีทดสอบในเครื่องเท่านั้น — ห้ามชี้ไปเซิร์ฟเวอร์จริง / ห้ามใส่รหัสผ่านจริงในไฟล์นี้ (อ่านจาก env)
export default async function login(page, { out }) {
  // ตัวอย่าง:
  // await page.fill('input[name="username"]', process.env.REVIEW_USER || 'demo');
  // await page.fill('input[type="password"]', process.env.REVIEW_PASS || 'demo');
  // await page.click('button[type="submit"]');
  // await page.waitForURL((u) => !u.pathname.startsWith('/login'));
}

// ถ้าแอปเปลี่ยนหน้าแบบพิเศษ (ไม่ใช่ URL ตรง) ให้ export goto(page, route) เอง เช่น:
// export async function goto(page, route) {
//   await page.evaluate((p) => window.dispatchEvent(new CustomEvent('navigate', { detail: p })), route);
//   await page.waitForTimeout(1200);
// }
