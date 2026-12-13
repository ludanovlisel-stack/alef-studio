import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo"
import Home from "../page";

export const metadata: Metadata = pageMeta({
  title: "Курсы иврита онлайн: с нуля, разговорный, YAEL, для детей — LexIvrit",
  description: "Иврит с нуля, разговорный иврит, подготовка к экзаменам и иврит для детей. Бесплатное пробное занятие.",
  path: "/courses",
})

/** The bookshop of the LexIvrit world: the home page with the camera already inside (see JaffaWorld) */
export default function CoursesPage(props: Parameters<typeof Home>[0]) {
  return <Home {...props} />;
}
