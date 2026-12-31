import type { Metadata } from "next";
import Image from "next/image";
import { Mail, MessageCircle, Phone } from "lucide-react";
import PublicPageHeader from "../components/PublicPageHeader";

export const metadata: Metadata = {
  title: "ติดต่อผู้พัฒนา | TDK IT",
  description: "รู้จักผู้พัฒนาระบบ TDK IT และช่องทางติดต่อ",
};

const developer = {
  name: "นายอิลฮัม หะยีดอเล๊าะ",
  role: "ครูผู้สอน และผู้พัฒนาระบบ TDK IT",
  school: "ตาดีกายันนาตุลฆุลดี บ้านปูลัย ต.บาลอ",
  startedAt: "ตุลาคม 2568",
  email: "ihsaniah112@gmail.com",
  phone: "085-583-0612",
  facebook: "อิลฮัม หะยีดอเล๊าะ",
};

const features = [
  { title: "ข้อมูลนักเรียนและห้องเรียน", desc: "จัดเก็บรายชื่อ ห้องเรียน และข้อมูลสำคัญของนักเรียนไว้ที่เดียว ค้นหาและอัปเดตได้สะดวก" },
  { title: "คะแนนและผลการเรียน", desc: "ครูกรอกคะแนนรายวิชา ระบบรวมผลให้ นักเรียนและผู้ปกครองตรวจดูเกรดได้" },
  { title: "เช็กชื่อและสถิติ", desc: "บันทึกการมาเรียน ขาด ลา มาสาย และสรุปสถิติโดยไม่ต้องนับเอง" },
  { title: "ตารางสอนและตารางเวร", desc: "จัดตารางสอน เวรครู และเวรแม่ครัว ให้ทุกคนรู้หน้าที่ของตัวเอง" },
  { title: "ประกาศและเอกสาร", desc: "เผยแพร่ข่าว วันหยุด และรับส่งหนังสือราชการพร้อมไฟล์แนบในระบบเดียว" },
  { title: "ประเมินพฤติกรรม", desc: "รองรับการประเมินกิจกรรมและคุณลักษณะอันพึงประสงค์ของนักเรียน" },
];

const contactRow = "flex min-h-14 items-center gap-4 border-b border-border py-3";

function SectionTitle({ children }: { children: string }) {
  return <h2 className="border-b-2 border-foreground pb-3 font-serif-thai text-2xl font-bold">{children}</h2>;
}

export default function AboutPage() {
  return (
    <main className="flex-1">
      <PublicPageHeader
        eyebrow="เกี่ยวกับระบบ TDK IT"
        title="ติดต่อผู้พัฒนา"
        description="รู้จักผู้พัฒนาระบบ สิ่งที่ระบบรองรับ และช่องทางติดต่อเมื่อพบปัญหาหรือมีข้อเสนอแนะ"
      />

      <div className="mx-auto w-full max-w-5xl px-4 pb-14 pt-8 sm:px-8 sm:pt-10">
        <div className="grid gap-8 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] md:gap-12">
          <Image
            src="/developer/portrait.jpg"
            alt={`ภาพถ่ายของ${developer.name}`}
            width={1200}
            height={1800}
            sizes="(min-width: 768px) 20rem, 100vw"
            loading="eager"
            className="mx-auto aspect-[4/5] w-full max-w-xs rounded-[10px] border border-border object-cover object-[50%_25%]"
          />

          <div className="min-w-0 space-y-9">
            <div>
              <h2 className="font-serif-thai text-2xl font-bold leading-snug sm:text-3xl">{developer.name}</h2>
              <p className="mt-1 text-base font-semibold">{developer.role}</p>
              <p className="mt-0.5 text-muted-foreground">ครูผู้สอนประจำ{developer.school}</p>
              <div className="mt-4 space-y-3 leading-relaxed text-muted-foreground">
                <p>
                  ในฐานะครูผู้สอน ผู้พัฒนาเข้าใจว่างานทะเบียน การเช็กชื่อ การรวมคะแนน และการจัดทำเอกสาร
                  ใช้เวลาของครูไปมาก จึงเริ่มพัฒนาระบบ TDK IT เมื่อ{developer.startedAt} เพื่อช่วยลดงานซ้ำซ้อน
                  และให้ครูมีเวลากับการสอนมากขึ้น
                </p>
                <p>
                  ระบบออกแบบให้ใช้งานง่าย ข้อมูลตรวจสอบได้ ใช้ได้ทั้งคอมพิวเตอร์และโทรศัพท์มือถือ
                  และรองรับการใช้งานของหลายโรงเรียน ตั้งแต่ผู้ดูแลระบบ ครู นักเรียน ไปจนถึงบุคลากรของโรงเรียน
                  หากพบปัญหา มีข้อเสนอแนะ หรือสนใจนำระบบไปใช้ ติดต่อได้ตามช่องทางด้านล่าง
                </p>
              </div>
            </div>

            <section aria-label="ช่องทางติดต่อ">
              <SectionTitle>ช่องทางติดต่อ</SectionTitle>
              <a href={`tel:${developer.phone.replace(/-/g, "")}`} className={`${contactRow} hover:bg-muted`}>
                <Phone className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-sm text-muted-foreground">โทรศัพท์</span>
                  <span className="block font-semibold tabular-nums">{developer.phone}</span>
                </span>
              </a>
              <a href={`mailto:${developer.email}`} className={`${contactRow} hover:bg-muted`}>
                <Mail className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-sm text-muted-foreground">อีเมล</span>
                  <span className="block break-all font-semibold">{developer.email}</span>
                </span>
              </a>
              <div className={contactRow}>
                <MessageCircle className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-sm text-muted-foreground">Facebook</span>
                  <span className="block font-semibold">{developer.facebook}</span>
                </span>
              </div>
            </section>
          </div>
        </div>

        <div className="mt-12 grid gap-8 md:grid-cols-2 md:gap-12">
          <section aria-label="สิ่งที่ระบบรองรับ">
            <SectionTitle>สิ่งที่ระบบรองรับ</SectionTitle>
            <dl>
              {features.map(({ title, desc }) => (
                <div key={title} className="border-b border-border py-3">
                  <dt className="font-semibold">{title}</dt>
                  <dd className="text-[15px] text-muted-foreground">{desc}</dd>
                </div>
              ))}
            </dl>
          </section>

          <figure>
            <Image
              src="/developer/parade.jpg"
              alt={`${developer.name} ถือธงในกิจกรรมขบวนพาเหรดของโรงเรียน`}
              width={1200}
              height={1799}
              sizes="(min-width: 768px) 30rem, 100vw"
              className="aspect-[4/5] w-full rounded-[10px] border border-border object-cover object-[50%_65%]"
            />
            <figcaption className="mt-2 text-sm text-muted-foreground">ร่วมกิจกรรมขบวนพาเหรดของโรงเรียน</figcaption>
          </figure>
        </div>
      </div>
    </main>
  );
}
