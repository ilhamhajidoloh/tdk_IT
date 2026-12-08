# สเปกปรับ UI Role Admin (`app/admin/`)

ทิศทาง: **Workflow-First (โครงสร้าง) + Swiss Precision (พื้นผิว/ตาราง) + Bento เฉพาะ Dashboard**
Mockup อ้างอิง: https://claude.ai/artifact/PcaGeNRRTLFW84hBF6L7VS

## 0. ข้อเท็จจริงจากโค้ดที่กำหนดวิธีทำงาน

| เรื่อง | สภาพปัจจุบัน | ผลต่อสเปก |
|---|---|---|
| `app/admin/page.tsx` | 6,550 บรรทัด, `activeTab` เป็น state, ส่ง props ยาวให้ทุก Tab | **ห้ามรื้อ page.tsx รอบเดียว** — ทำทีละ PR และคง Tab key เดิมไว้ |
| สิทธิ์/โมดูล | `isTabPermitted(tabKey)`, `schoolEnabledModules`, `filteredNavItems` ผูกกับ Tab key 20 ตัว (`types.ts`) | **เมนูคงครบ 20 รายการ** ห้ามลด/รวม — แก้เฉพาะหน้าตา |
| `useSchoolBrand` | มีแค่ `name`, `logo_url`, `logo_drive_file_id` — **ไม่มีสีประจำโรงเรียน** | สี accent ต่อโรงเรียนต้องเพิ่มฟิลด์ backend (ดู 1.3) |
| สี | `globals.css` มี `--primary #4f46e5`, `--brand-gradient*` | แก้ที่ token ครั้งเดียว ไม่ไล่แก้ทีละไฟล์ |
| `DataTable.tsx` (179 บรรทัด) | tanstack table ใช้ในบางหน้า | ตารางส่วนใหญ่เป็น `<table>` เขียนเองในแต่ละ Tab |

> ตาม `AGENTS.md`: Next.js เวอร์ชันนี้ต่างจากที่รู้จัก — ก่อนแตะ routing/layout (เฟส 2–3) ให้อ่าน `node_modules/next/dist/docs/` ที่เกี่ยวข้องก่อน

---

## เฟส 1 — Design tokens + พื้นผิว (เสี่ยงต่ำ, เห็นผลทั้งระบบ)

### 1.1 `app/globals.css`
- เพิ่ม token: `--surface-canvas` (#F7F7F5), `--surface-card`, `--border-hairline` (#E2E2DC), `--ink`, `--ink-muted` (ต้องผ่าน 4.5:1 บน canvas), `--accent` (= `--primary` เดิม, override ได้รายโรงเรียน), `--status-ok/warn/danger` (+ `-soft`)
- `--brand-gradient*`: เลิกใช้กับปุ่ม/pill/badge ทั่วไป — คงไว้เฉพาะจุดเดียว (โลโก้/หน้า login) แล้วค่อยลบเมื่อไม่มีผู้ใช้
- เพิ่ม utility: `.surface-card` (border hairline, ไม่มี shadow-2xl), `.num` (tabular-nums + ชิดขวา), `.lbl` (12px, tracking, muted)
- ปรับ `.card-interactive`: ลบ hover ลอยทุกกล่อง ให้ใช้เฉพาะรายการที่คลิกได้จริง

### 1.2 Primitive components (ใหม่ใน `app/admin/components/ui/`)
- `Button` — variants `primary | secondary | ghost | danger`, ขนาดสูงขั้นต่ำ 44px, ใช้ `--accent` ไม่ใช้ gradient
- `SegmentedControl` — ใช้ในหน้าเอกสาร (เลือกภาษา/ประเภท) และ filter ห้อง แทน pill gradient (ไม่ใช้แทนเมนู)
- ~~`Checkbox/ToggleRow`~~ — ไม่ทำ (เช็กลิสต์ปิดเทอมถูกเลื่อนออก)
- `Drawer` — ขวา, focus trap, Esc ปิด, ใช้ `ModalPortal` เดิมเป็นฐาน (เฟส 3)
- `Toolbar` — บรรทัดเดียว: search + filter + primary action (แทน SectionHeader + แถบ filter แยกกัน)

### 1.3 สีประจำโรงเรียน (ต้องคุย backend)
- เพิ่ม `brand_color?: string | null` ใน `SchoolInfo` (`app/components/SchoolBrand.tsx`) และใน API โรงเรียน/หน้า Settings (color picker)
- `useSchoolBrand` ตั้ง CSS variable `--accent` บน `<html>` ที่ `AdminHeader`/layout
- **Guard:** คำนวณ contrast กับขาวตอนบันทึก ถ้าไม่ผ่าน 4.5:1 ให้ fallback เป็น `#1E3A5F`
- ถ้ายังไม่ทำ backend: ใช้ `--accent` ค่าเดียวทั้งระบบไปก่อน (ไม่บล็อกเฟสอื่น)

### 1.4 แก้ความไม่สม่ำเสมอ
- `ExportGradesTab.tsx`, `TermSignaturesSection.tsx`: แทน emoji (📝 🇹🇭 👑 👨‍🏫) ด้วย lucide icon
- `profile/page.tsx`: ตัด blob blur-3xl/`backdrop-blur-xl`/`shadow-2xl`/gradient → ใช้ `.surface-card` เดียวกับหน้าหลัก การ์ด Logout ใช้ `Button danger`
- `DutyTab.tsx`: แปลง SweetAlert2 HTML form เป็น React Modal/Drawer (แยก PR — ใหญ่, 1,757 บรรทัด)

**เกณฑ์ผ่าน:** ไม่มี `from-indigo-* to-violet-*` ใน `app/admin/**` (grep), contrast ผ่านทุกคู่ token, ไม่มี emoji ใน admin UI

---

## เฟส 2 — Shell + Sidebar + Dashboard

### 2.1 Layout (`page.tsx` ~L6040)
- เปลี่ยน `lg:col-span-3` + `glass-strong rounded-3xl` เป็น: rail ซ้ายกว้าง 240–272px **ไม่มีกล่องกระจก** (พื้นเดียวกับ canvas + เส้นแบ่ง hairline), เนื้อหา = `.surface-card` ไม่ใช่ `rounded-3xl`
- ใช้ flex-wrap (rail `flex: 1 1 240px`, content `flex: 999 1 560px; min-width: 0`) → มือถือ rail ซ้อนขึ้นบน
- ขยาย `max-w-7xl` → `max-w-[1440px]` (ตารางหนาแน่นต้องการพื้นที่)

### 2.2 `AdminSidebar.tsx` (847 บรรทัด)
**ข้อบังคับ: ห้ามลด/รวมเมนู — ทั้ง 20 เมนูต้องอยู่ครบ ชื่อเดิม ตำแหน่งเดิมในกลุ่มเดิม และกดแล้วเปิดหน้าเดิม** (ไม่มี segmented control แทนเมนู ไม่มี redirect รวมหน้า)

สิ่งที่เปลี่ยนมีแค่หน้าตา:
- ใช้ 4 กลุ่มเดิมต่อไป (`ADMIN_NAV_CATEGORIES`) แต่หัวกลุ่มเป็นข้อความ `.lbl` เรียบ ไม่ใช้กล่อง `glass-strong` ซ้อนกัน
- รายการ active = แถบสี accent ด้านซ้าย 3px + พื้นขาว (แทน gradient indigo–violet)
- ไอคอนยังใช้ lucide เดิม ขนาดเล็กลง สีเทา (active = สี ink)
- badge ตัวเลขใช้สี warn-soft ไม่ใช่ accent
- ตรรกะสิทธิ์/โมดูล (`isTabPermitted`, `schoolEnabledModules`, `filteredNavItems`) **ไม่แตะ**

### 2.3 `DashboardTab.tsx` (515 บรรทัด) → "ศูนย์สั่งการประจำเทอม"
บล็อกตามลำดับ:
1. **Hero** (กว้าง 2 คอลัมน์): % ส่งเกรด, `ส่งแล้ว/กำลังกรอก/ยังไม่เริ่ม`, วันปิดรับ — ข้อมูลจาก endpoint grade-status ที่มีอยู่ (`docs/grade-status-indexes.md`) **ไม่ต้องทำ API ใหม่ถ้า summary มีอยู่แล้ว** ให้ตรวจก่อน
2. KPI รอง: นักเรียน/ครู/ห้อง/เข้าเรียนวันนี้ (ตัวเลขใหญ่ + บรรทัดเดียว ไม่มีกล่องไอคอนพาสเทล)
3. **ค้างส่งคะแนน**: รายการ วิชา·ห้อง·ครู·progress + ปุ่ม "แจ้งเตือน" รายแถว + "แจ้งเตือนทั้งหมด" → ต้องใช้ endpoint แจ้งเตือนครู (**ตรวจว่ามี; ถ้าไม่มีเป็นงาน backend** — ระหว่างนั้นซ่อนปุ่ม ไม่ทำ mock)
4. ~~เช็กลิสต์ปิดภาคเรียน~~ — **เลื่อนออกจากขอบเขตนี้** (ตัดสินใจกลับมาทำภายหลัง)
5. ปฏิทินใกล้ถึง (ดึงจาก CalendarTab data)
- ลบ Grid ปุ่มลัด 6 ปุ่ม + `QuickLinkCard.tsx` (ถ้าไม่มีที่อื่นใช้)

**เกณฑ์ผ่าน:** เมนูครบ 20 รายการเมื่อเป็น super_admin; สลับสิทธิ์ co-admin / ปิดโมดูลแล้วเมนูถูกซ่อนเหมือนก่อนแก้ทุกประการ; มือถือ 390px ไม่ล้น

---

## เฟส 3 — Master-detail Drawer + ตารางหนาแน่น

### 3.1 Drawer แทน Modal
- `StudentsTab` + `StudentDetailModal.tsx` (324) → Drawer ขวา: คลิกชื่อเปิด, แถวที่เลือก highlight, ปุ่มแก้ไข/ย้ายห้อง/ดูผลการเรียน (สลับไปเมนูผลการเรียนพร้อม filter นักเรียนนั้น)
- ทำซ้ำกับ `UsersTab`↔`UserModal`, `ClassroomsTab` (แก้รายละเอียด) — ทีละหน้า
- Modal ที่เป็น **wizard/การกระทำเฉพาะ** (CopyClassrooms, CopySubjects, AssignStudents) คง Modal เดิม

### 3.2 ตาราง (`DataTable.tsx` + ตารางเขียนเอง)
- sticky header, คอลัมน์ตัวเลขใช้ `.num`, แถวสูง 48px, hover แบบเรียบ
- `Toolbar` บรรทัดเดียวแทน SectionHeader+filter; `TermSelector` ย้ายขึ้น header ของหน้า
- มือถือ: คง Card stack เดิม (ไม่ต้องแก้)
- แถวสรุปด้านล่าง (`tfoot`) ในตารางคะแนน; ไล่สีเซลล์ ≥80 เขียว / <60 แดง **ต้องมีตัวเลขกำกับเสมอ** (ไม่พึ่งสีอย่างเดียว) และ legend

---

## เฟส 4 — รวมหน้าผลการเรียน/เอกสาร + กราฟ

### 4.1 ผลการเรียน/อันดับ (เมนูแยกเหมือนเดิม)
- `StudentScoresTab`/`YearlyAverageTab`/`RankingsTab` **ยังเป็น 3 เมนูแยก** — ปรับหน้าตาให้เหมือนกัน และเพิ่มลิงก์ลัดข้ามหน้า (เช่น "ดูอันดับ →") ในแถบ Toolbar โดยไม่ลดเมนู
- StudentScoresTab กับ YearlyAverageTab โค้ดซ้ำเกือบทั้งหมด → ดึงตาราง+filter เป็น `ScoresTable` กลาง รับ `columns` ต่างกัน **ก่อนรวม ให้ diff สองไฟล์ยืนยันขอบเขตที่ซ้ำจริง** (684 + 743 บรรทัด)
- state ใน `page.tsx` (`yearlyAvg*`, `rankings*`) ยังคงอยู่ — เฟสนี้ไม่ย้าย state

### 4.2 เอกสาร (เมนูแยกเหมือนเดิม) — **รอผู้ใช้อนุมัติก่อนแก้โค้ด**
ขอบเขต: เมนู "ส่งออกไฟล์เกรด" และ "ใบเซ็นชื่อเข้าห้องสอบ" ยังเป็น 2 เมนู ไม่แตะสิทธิ์/API/รูปแบบเอกสารที่พิมพ์ ใช้ `bg-primary` ไม่ใช้ gradient

| ไฟล์ | การกระทำ |
|---|---|
| `app/admin/components/ui/SegmentedControl.tsx` | **สร้างใหม่** — ปุ่มเลือกแบบ segment ใช้ซ้ำ 2 หน้า |
| `tabs/ExamSignaturesTab.tsx` | แก้เลย์เอาต์ + เพิ่มตัวอย่างเอกสาร |
| `tabs/ExportGradesTab.tsx` | แก้หน้าตา + เพิ่มกล่องสรุป |

ไม่แตะ: `page.tsx`, `SectionHeader.tsx`, `globals.css`, `TermSignaturesSection.tsx`

**(ก) ใบเซ็นชื่อเข้าห้องสอบ — ทำ Live preview จริง**
- เลย์เอาต์: ซ้าย = ตั้งค่า (ภาษา, โรงเรียน, เทอม, ห้อง, วันที่สอบ, เลือกวิชา) / ขวา = ตัวอย่างหน้าแรกของเอกสาร (จอเล็กซ้อนบน-ล่าง)
- แยกโค้ดสร้างหน้าเป็นฟังก์ชัน `renderPage` + CSS ชุดเดียว ใช้ทั้งตอนพิมพ์และตอนแสดงตัวอย่าง → ตัวอย่างตรงกับที่พิมพ์จริง (เป็นไปได้เพราะ renderer อยู่ในไฟล์นี้อยู่แล้ว)
- แสดงใน `<iframe sandbox="">` (ไม่มี script) ย่อให้พอดีกรอบ พร้อม "หน้า 1 / N"; ยังไม่เลือกวิชา → แสดงข้อความว่าง
- ทุกช่องยัง `escapeHtml` เหมือนเดิม
- หน้าตา: ปุ่มพิมพ์ gradient → `bg-primary` + ไอคอน Printer; ภาษา pill → `SegmentedControl`; ปุ่ม/ช่อง input สูง ≥44px; ปุ่ม "เลือกทั้งหมด" ใช้สี neutral
- ไม่เปลี่ยน: ตรรกะกรองวิชา/ห้อง/นักเรียน, การโหลดข้อมูล, ข้อความ 3 ภาษา, หน้าต่างพิมพ์พร้อมแถบปรับขนาดตัวอักษร
- ความเสี่ยง ต่ำ–กลาง: ฟอนต์ Google Fonts ใน iframe อาจกระพริบ; คำนวณเฉพาะหน้าแรกเพื่อไม่ให้หน่วงเมื่อมีหลายร้อยหน้า

**(ข) ส่งออกไฟล์เกรด — ปรับหน้าตา + กล่องสรุป (ยังไม่ทำ preview จริง)**
- แทน emoji (📝 📅 🇹🇭 🇲🇾 🕌 ⬆️ ⬇️) ด้วยไอคอน lucide/ข้อความ
- ปุ่มส่งออก + ปุ่มประเภท/โหมด/ภาษา: gradient → `bg-primary` ผ่าน `SegmentedControl`
- เลย์เอาต์สองคอลัมน์: ซ้าย = ตั้งค่าเดิมทั้งหมด / ขวา = กล่อง "สรุปก่อนส่งออก" (ประเภท, ภาษา, ปี/เทอม, ห้อง, จำนวนวิชาที่เลือก, สถานะรวมกิจกรรม/อันดับ)
- ปุ่มเรียงลำดับวิชา: "⬆️ ขึ้น / ⬇️ ลง" → ไอคอนลูกศร + `aria-label`; ชิป "กิจกรรม/วิชาหลัก" ลดเป็นโทน neutral
- ไม่เปลี่ยน: props, `onExport`, ตรรกะ disabled, การเรียงลำดับวิชา
- ไม่ทำ preview เพราะส่วนสร้างรายงานอยู่ใน `page.tsx` — ต้องอ่านและตรวจก่อนว่าดึงมาแสดงได้โดยไม่กระทบ (งานแยก ถ้าผู้ใช้ต้องการ)
- ความเสี่ยง ต่ำ

**ขั้นตอน (หลังอนุมัติ):** สร้าง `SegmentedControl` → แก้ ExamSignaturesTab → แก้ ExportGradesTab; รัน `tsc --noEmit` + lint หลังแต่ละไฟล์; แสดง `git diff` ให้ตรวจ; **ไม่ commit/push** จนกว่าจะสั่ง
**ยังไม่ได้ทดสอบ:** ยังไม่ได้เปิดดูในเบราว์เซอร์ (ตัวอย่างเอกสาร, มือถือ, dark mode)
**นอกขอบเขต:** `TermSignaturesSection.tsx` (emoji 👑 👨‍🏫), design tokens, การลด/รวมเมนู

### 4.3 กราฟ (`AnalyticsDashboardTab`, `StudentProgressSection`)
- Recharts: ลบ `strokeDasharray="3 3"` → เส้น grid hairline แนวนอนอย่างเดียว, area fill อ่อนใต้เส้น, custom tooltip (breakdown ห้อง/วิชา), สีจาก token ไม่ใช่ค่า default
- ใช้สี categorical ชุดเดียวที่ผ่าน colorblind-safe (ไม่ใช้เขียว/แดงคู่กัน)

---

## ลำดับ PR และการประเมิน

| PR | ขอบเขต | ความเสี่ยง | ต้องการ backend |
|---|---|---|---|
| 1 | tokens + primitives + emoji + profile | ต่ำ | – |
| 2 | Layout shell + Sidebar (หน้าตาเท่านั้น เมนูครบ 20) | ต่ำ | – |
| 3 | Dashboard (ส่วนที่มี data อยู่แล้ว) | ต่ำ | – |
| 3b | ปุ่มแจ้งเตือนครู (ถ้ายังไม่มี endpoint) | กลาง | **ใช่** |
| 4 | Drawer: Students → Users → Classrooms | กลาง | – |
| 5 | Table density + Toolbar | ต่ำ | – |
| 6 | ScoresTable กลาง (ใช้ร่วม StudentScores/YearlyAverage) | สูง (โค้ดซ้ำ + state เยอะ) | – |
| 7a | ใบเซ็นชื่อเข้าห้องสอบ: เลย์เอาต์ + Live preview + `SegmentedControl` (4.2 ก) | ต่ำ–กลาง | – |
| 7b | ส่งออกไฟล์เกรด: หน้าตา + กล่องสรุป (4.2 ข) | ต่ำ | – |
| 7c | Live preview ส่งออกเกรด (ต้องตรวจ `page.tsx` ก่อน) | สูง | อาจ |
| 8 | กราฟ | ต่ำ | – |
| 9 | brand_color รายโรงเรียน | ต่ำ | **ใช่** |
| 10 | DutyTab SweetAlert → React | กลาง | – |

## การทดสอบทุก PR
- ล็อกอินเป็น super_admin / admin / co-admin (สิทธิ์จำกัด) / school ที่ปิดโมดูล `grades|schedule|evaluations` แล้วตรวจเมนู
- 390px / 768px / 1440px
- Light + dark (`globals.css` มี dark tokens)
- Keyboard: Tab ถึงทุก control, Drawer focus trap + Esc
- `npm run lint` + `tsc --noEmit`

## การตัดสินใจที่ล็อกแล้ว
1. **เมนูคงครบ 20 ห้ามลด/รวม** (ผู้ใช้ยืนยัน)
2. สี accent: ใช้สีเดียวทั้งระบบก่อน; `brand_color` รายโรงเรียน = ทางเลือกภายหลัง (PR 9)
3. เช็กลิสต์ปิดเทอม: **ข้ามไปก่อน** ไม่อยู่ใน PR ชุดนี้
