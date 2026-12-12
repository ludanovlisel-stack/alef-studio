import type { Metadata } from "next";
import Home from "../page";

export const metadata: Metadata = {
  title: { absolute: "Курсы иврита — книжная лавка LexIvrit" },
  description: "Иврит с нуля, разговорный иврит, подготовка к экзаменам и иврит для детей. Бесплатное пробное занятие.",
  alternates: { canonical: "/courses" },
};

/** The bookshop of the LexIvrit world: the home page with the camera already inside (see JaffaWorld) */
export default function CoursesPage(props: Parameters<typeof Home>[0]) {
  return <Home {...props} />;
}
