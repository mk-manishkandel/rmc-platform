import {
  BookOpen,
  Briefcase,
  GraduationCap,
  HandCoins,
  Lightbulb,
  Presentation,
  type LucideIcon,
} from "lucide-react";

/** What the Research Management Cell does: shown on the home and About pages. */
// Source: bostoncollege.edu.np/bic-research (BIC Research Management Cell page).
export const RMC_WORK: {
  icon: LucideIcon;
  title: string;
  text: string;
  href?: string;
}[] = [
  {
    icon: Lightbulb,
    title: "Research culture",
    text: "Faculty development programmes, workshops and seminars that build research skills in management and related fields.",
  },
  {
    icon: GraduationCap,
    title: "Graduate Research Projects",
    text: "A structured approach that supports students in completing their GRP and other research to a high standard.",
  },
  {
    icon: BookOpen,
    title: "BIC Journal of Management",
    text: "A double-blind peer-reviewed, open-access journal for publishing the research of scholars in Nepal and abroad.",
    href: "/journals/bic-jom",
  },
  {
    icon: Presentation,
    title: "Conferences",
    text: "National and international research conferences that create room for academic dialogue and collaboration.",
    href: "/conferences",
  },
  {
    icon: HandCoins,
    title: "Grants and collaboration",
    text: "Help for faculty and students to secure research grants and to work on joint research.",
  },
  {
    icon: Briefcase,
    title: "Applied learning",
    text: "Internships, project work, GRP and summer projects organised so that they connect with academic research.",
  },
];

export type Member = [
  name: string,
  role: string,
  position: string,
  degree: string,
];

/** The cell's members; the first is its head. */
export const RMC: Member[] = [
  ["Sunil Pokharel, PhD", "Head", "Associate Professor", "PhD"],
  ["Puspa Raj Adhikari", "Member", "Associate Professor", "MSBA"],
  ["Min Pd. Dawadi", "Member", "Associate Professor", "PhD Scholar"],
  ["Arun Timilsina", "Member", "Lecturer", "M.Phil"],
  ["Shradhda Bista", "Member Secretary", "Assistant Lecturer", "MBA"],
];

export const COMMITTEE: Member[] = [
  ["Kapil Deb Subedi, PhD", "Chairperson", "Associate Professor", "PhD"],
  ["Ananda Bahadur Chand, PhD", "Member", "Assistant Professor", "PhD"],
  ["Yamuna Kandel, PhD", "Member", "Assistant Professor", "PhD"],
  ["Karna Bir Poudel, PhD", "Member", "Associate Professor", "PhD"],
  ["Sunil Pokharel, PhD", "Member Secretary", "Associate Professor", "PhD"],
];
