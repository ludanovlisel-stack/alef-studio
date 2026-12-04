import { NextRequest, NextResponse, after } from "next/server";
import { db } from "@/server/db";
import { inquiryMessage, notifyTeachers } from "@/server/services/notify";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const name = formData.get("name") as string;
    const email = formData.get("email") as string;
    const phone = formData.get("phone") as string | null;
    const level = formData.get("level") as string | null;
    const goals = formData.get("goals") as string | null;

    if (!name || !email) {
      return NextResponse.redirect(new URL("/?error=validation", req.url));
    }

    const inquiry = await db.inquiry.create({
      data: {
        name,
        email,
        phone: phone || null,
        message: level ? `Уровень: ${level}` : null,
        goals: goals || null,
        status: "NEW",
      },
    });
    // The teacher hears about a new trial-lesson request right away, in Telegram
    after(() => notifyTeachers("bookings", inquiryMessage(inquiry)));

    return NextResponse.redirect(new URL("/?submitted=true", req.url));
  } catch (error) {
    console.error("Inquiry error:", error);
    return NextResponse.redirect(new URL("/?error=server", req.url));
  }
}
