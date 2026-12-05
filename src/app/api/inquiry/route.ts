import { NextRequest, NextResponse, after } from "next/server";
import { db } from "@/server/db";
import { inquiryMessage, notifyTeachers } from "@/server/services/notify";
import { cleanContact, isContactMethod, type ContactMethod } from "@/lib/inquiry-contact";
import { inquiryLevel, inquiryRateLimited, recordInquiry } from "@/server/services/inquiry-guard";
import { requestIp } from "@/server/services/login-guard";

/** Back to the form on the home page, with the outcome shown next to it */
function back(req: NextRequest, query: string) {
  return NextResponse.redirect(new URL(`/?${query}#contact`, req.url), 303);
}

const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();

    // A field people never see: only bots fill it. They get the usual answer and nothing is saved.
    if (text(formData.get("website"), 200)) return back(req, "submitted=true");

    const name = text(formData.get("name"), 100);
    const level = inquiryLevel(text(formData.get("level"), 100));
    const goals = text(formData.get("goals"), 2000);

    // New form: one way to reach the visitor. The old form (a cached page) sent e-mail plus an optional phone.
    let method: ContactMethod;
    let contact: string | null;
    const rawMethod = formData.get("contactMethod");
    if (isContactMethod(rawMethod)) {
      method = rawMethod;
      contact = cleanContact(method, text(formData.get("contact"), 120));
    } else {
      method = "email";
      contact = cleanContact("email", text(formData.get("email"), 120));
    }
    if (!name || !contact) return back(req, "error=validation");

    const ip = requestIp(req);
    if (await inquiryRateLimited(ip)) return back(req, "error=rate");

    const legacyPhone = text(formData.get("phone"), 40);
    const inquiry = await db.inquiry.create({
      data: {
        name,
        email: method === "email" ? contact : null,
        phone: method === "email" ? legacyPhone || null : contact,
        contactMethod: isContactMethod(rawMethod) ? method : null,
        message: level ? `Уровень: ${level}` : null,
        goals: goals || null,
        status: "NEW",
      },
    });
    await recordInquiry(ip, inquiry.id);
    // The teacher hears about a new trial-lesson request right away, in Telegram
    after(() => notifyTeachers("bookings", inquiryMessage(inquiry)));

    return back(req, "submitted=true");
  } catch (error) {
    console.error("Inquiry error:", error);
    return back(req, "error=server");
  }
}
