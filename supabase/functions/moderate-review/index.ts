// Supabase Edge Function: ตรวจรีวิวด้วย Claude แล้วส่งรายงานเข้าแอดมินอัตโนมัติ
// deploy: supabase functions deploy moderate-review
// secret: supabase secrets set ANTHROPIC_API_KEY=sk-ant-...   (ถ้าไม่ตั้ง จะใช้กฎตรวจแบบง่ายแทน)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

type Res = { flag: boolean; category: string; reason: string; source: "ai" | "rule" };
const CATS = ["spam", "nonsense", "toxic", "negative", "personal", "other"];
const BAD = /(ควย|เหี้ย|เหี้ย|สัส|ไอ้สัตว์|ไอ้เวร|เย็ด|ระยำ|ชาติชั่ว|อีดอก|fuck|shit|bitch|asshole)/i;

function ruleCheck(r: Record<string, unknown>): Res {
  const note = String(r.note ?? ""), shop = String(r.shop ?? "");
  const t = [shop, r.menu ?? "", note, ((r.tags as string[]) ?? []).join(" ")].join(" ");
  if (BAD.test(t)) return { flag: true, category: "toxic", reason: "พบคำหยาบ", source: "rule" };
  if (/https?:\/\/|www\.|line\.me|\bไลน์\s*[:@]|@\w{4,}/i.test(t)) return { flag: true, category: "spam", reason: "มีลิงก์หรือช่องทางติดต่อ อาจเป็นโฆษณา", source: "rule" };
  if (/(?:\d[\s-]?){9,}/.test(t)) return { flag: true, category: "personal", reason: "มีตัวเลขคล้ายเบอร์โทร", source: "rule" };
  if (/([^\d\s])\1{7,}/.test(t) || (note.length > 3 && !/[ก-๙a-z]/i.test(note)) || shop.trim().length < 2)
    return { flag: true, category: "nonsense", reason: "ข้อความดูเป็นการพิมพ์มั่ว", source: "rule" };
  return { flag: false, category: "ok", reason: "", source: "rule" };
}

function prompt(r: Record<string, unknown>) {
  return `คุณคือผู้ตรวจรีวิวร้านอาหารในแอปชุมชน "เต๋าทอย" ตัดสินว่ารีวิวนี้ควรส่งให้แอดมินตรวจหรือไม่
ส่ง (flag=true) เมื่อเข้าข่ายอย่างใดอย่างหนึ่ง:
- spam: โฆษณา ลิงก์ ชวนซื้อ/ชวนแอดไลน์
- nonsense: ข้อความมั่ว พิมพ์สุ่ม ไม่เกี่ยวกับร้านหรืออาหาร
- toxic: หยาบคาย ด่าทอ ดูหมิ่น โจมตีตัวบุคคล
- negative: เชิงลบรุนแรงเกินเหตุ เช่น สาปแช่ง ใส่ร้าย ชวนแบน โดยไม่มีเนื้อหาว่าอาหาร/บริการแย่อย่างไร
- personal: เปิดเผยข้อมูลส่วนตัว เช่น เบอร์โทร ชื่อนามสกุลพนักงาน
คำติที่มีเหตุผล เช่น "รสจัดไป รอนาน แพงไปหน่อย" หรือให้ 1 ดาวพร้อมเหตุผล ไม่ต้องส่ง
ตอบเป็น JSON อย่างเดียว: {"flag":true|false,"category":"spam|nonsense|toxic|negative|personal|ok","reason":"เหตุผลภาษาไทยสั้น ๆ ไม่เกิน 80 ตัวอักษร"}
รีวิว:
${JSON.stringify({ ร้าน: r.shop, เมนู: r.menu, ดาว: r.stars, แท็ก: r.tags, รีวิว: r.note })}`;
}

async function aiCheck(r: Record<string, unknown>, key: string): Promise<Res | null> {
  const resp = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: Deno.env.get("MODERATION_MODEL") ?? "claude-haiku-5-5", max_tokens: 200, messages: [{ role: "user", content: prompt(r) }] }),
  });
  if (!resp.ok) return null;
  const body = await resp.json();
  const text: string = (body.content ?? []).map((c: { text?: string }) => c.text ?? "").join("");
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  const v = JSON.parse(m[0]);
  if (typeof v.flag !== "boolean") return null;
  return { flag: v.flag, category: CATS.includes(v.category) ? v.category : (v.flag ? "other" : "ok"), reason: String(v.reason ?? "").slice(0, 200), source: "ai" };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!, anon = Deno.env.get("SUPABASE_ANON_KEY")!, service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const userClient = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "unauthorized" }, 401);
    const { review_id } = await req.json();
    const adminDb = createClient(url, service);
    const { data: r } = await adminDb.from("reviews").select("*").eq("id", String(review_id)).maybeSingle();
    if (!r || r.user_id !== user.id) return json({ error: "not found" }, 404);
    let res = ruleCheck(r);
    const key = Deno.env.get("ANTHROPIC_API_KEY");
    if (key) {
      try { const ai = await aiCheck(r, key); if (ai && (ai.flag || !res.flag)) res = ai; } catch (_) { /* ใช้ผลจากกฎ */ }
    }
    if (res.flag) {
      await adminDb.from("reports").upsert(
        { id: `auto-${r.id}`, review_id: r.id, reporter_id: null, category: res.category, reason: res.reason, source: res.source },
        { onConflict: "id" },
      );
    }
    return json(res);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
