import { NextRequest, NextResponse, after } from "next/server";
import { db } from "@/server/db";
import { inquiryMessage, notifyTeachers, TRANSLATION_MESSAGE } from "@/server/services/notify";
import { cleanContact, isContactMethod, type ContactMethod } from "@/lib/inquiry-contact";
import { inquiryLevel, inquiryRateLimited, recordInquiry } from "@/server/services/inquiry-guard";
import { requestIp } from "@/server/services/login-guard";
import { cleanUtm } from "@/lib/marketing";

/** Back to the form, with the outcome shown next to it: on the home page, in the island's reception (/prices) or on /translations */
function back(req: NextRequest, query: string, from?: FormData) {
  const ret = from?.get("return_to");
  const to = ret === "/translations" ? `/translations?${query}#order` : ret === "/trial" || ret === "/prices" ? `/trial?${query}` : `/?${query}#contact`;
  return NextResponse.redirect(new URL(to, req.url), 303);
}

const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: NextRequest) {
  let formData: FormData | undefined;
  try {
    formData = await req.formData();

    // A field people never see: only bots fill it. They get the usual answer and nothing is saved.
    if (text(formData.get("website"), 200)) return back(req, "submitted=true", formData);

    const name = text(formData.get("name"), 100);
    const level = inquiryLevel(text(formData.get("level"), 100));
    const goals = text(formData.get("goals"), 2000);

    // New form: one way to reach the visitor. The old form (a cached page) sent e-mail plus an optional phone.
    let method: ContactMethod;
    let contact: string | null;
    const rawMethod = formData.get("contactMethod");
    if (isContactMethod(rawMethod)) {
      method = rawMethod;
      // Read a little more than the 120 allowed, so cleanContact rejects a too-long contact instead of saving a cut one
      contact = cleanContact(method, text(formData.get("contact"), 200));
    } else {
      method = "email";
      contact = cleanContact("email", text(formData.get("email"), 200));
    }
    if (!name || !contact) return back(req, "error=validation", formData);

    const ip = requestIp(req);
    if (await inquiryRateLimited(ip)) return back(req, "error=rate", formData);

    const legacyPhone = text(formData.get("phone"), 40);
    // Where the visitor came from: utm_* of the first page they opened, or the site that linked here
    const utmSource = cleanUtm(text(formData.get("utm_source"), 120));
    let refHost: string | null = null;
    try {
      const ref = text(formData.get("ref"), 500);
      if (ref) refHost = cleanUtm(new URL(ref).hostname.replace(/^www\./, ""));
    } catch {}
    if (refHost && refHost.endsWith("studiolexivrit.com")) refHost = null;
    const inquiry = await db.inquiry.create({
      data: {
        name,
        email: method === "email" ? contact : null,
        phone: method === "email" ? legacyPhone || null : contact,
        contactMethod: isContactMethod(rawMethod) ? method : null,
        // A translation order (/translations) is marked so the teacher tells it from a trial-lesson request
        message: formData.get("kind") === "translation" ? TRANSLATION_MESSAGE : level ? `Уровень: ${level}` : null,
        goals: goals || null,
        status: "NEW",
        stage: "NEW",
        source: utmSource ?? refHost,
        utmMedium: cleanUtm(text(formData.get("utm_medium"), 120)),
        utmCampaign: cleanUtm(text(formData.get("utm_campaign"), 120)),
      },
    });
    await recordInquiry(ip, inquiry.id);
    // The teacher hears about a new trial-lesson request right away, in Telegram
    after(() => notifyTeachers("bookings", inquiryMessage(inquiry)));

    return back(req, "submitted=true", formData);
  } catch (error) {
    console.error("Inquiry error:", error);
    return back(req, "error=server", formData);
  }
}
