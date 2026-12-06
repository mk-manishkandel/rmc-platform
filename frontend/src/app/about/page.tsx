import type { Metadata } from "next";
import Link from "next/link";
import {
  BookOpen,
  GraduationCap,
  HandCoins,
  Lightbulb,
  Presentation,
  Briefcase,
} from "lucide-react";
import { StaticPage } from "@/components/static-page";

export const metadata: Metadata = {
  title: "About RMC",
  description:
    "The Research Management Cell (BIC-RMC) of Boston International College builds a research culture among faculty and students, publishes the BIC Journal of Management and organises research conferences.",
};

// Source: bostoncollege.edu.np/bic-research (BIC Research Management Cell page).
const WORK = [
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

type Member = [name: string, role: string, position: string, degree: string];

const RMC: Member[] = [
  ["Sunil Pokharel, PhD", "Head", "Associate Professor", "PhD"],
  ["Puspa Raj Adhikari", "Member", "Associate Professor", "MSBA"],
  ["Min Pd. Dawadi", "Member", "Associate Professor", "PhD Scholar"],
  ["Arun Timilsina", "Member", "Lecturer", "M.Phil"],
  ["Shradhda Bista", "Member Secretary", "Assistant Lecturer", "MBA"],
];

const COMMITTEE: Member[] = [
  ["Kapil Deb Subedi, PhD", "Chairperson", "Associate Professor", "PhD"],
  ["Ananda Bahadur Chand", "Member", "Assistant Professor", "PhD Scholar"],
  ["Yamuna Kandel, PhD", "Member", "Assistant Professor", "PhD"],
  ["Karna Bir Poudel, PhD", "Member", "Associate Professor", "PhD"],
  ["Sunil Pokharel, PhD", "Member Secretary", "Associate Professor", "PhD"],
];

function People({ title, people }: { title: string; people: Member[] }) {
  return (
    <section>
      <h2>{title}</h2>
      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="hidden px-4 py-3 font-medium sm:table-cell">
                Academic position
              </th>
              <th className="hidden px-4 py-3 font-medium md:table-cell">
                Highest degree
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {people.map(([name, role, position, degree]) => (
              <tr key={name + role}>
                <td className="px-4 py-3 font-medium text-slate-900">
                  {name}
                  <span className="block text-xs font-normal text-slate-500 sm:hidden">
                    {position}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={
                      role === "Member"
                        ? "text-slate-600"
                        : "rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700"
                    }
                  >
                    {role}
                  </span>
                </td>
                <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                  {position}
                </td>
                <td className="hidden px-4 py-3 text-slate-600 md:table-cell">
                  {degree}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <StaticPage
      title="BIC Research Management Cell"
      intro="Boston International College, Bharatpur-10, Chitwan"
    >
      <p className="text-lg text-slate-800">
        Boston International College (BIC) established the Research Management
        Cell (BIC-RMC) to raise the college to global standards of scholarly
        excellence by building a lively research culture among its faculty and
        students.
      </p>
      <p>
        BIC-RMC brings research into teaching and encourages intellectual
        exploration. It supports the completion of Graduate Research Projects
        (GRP), publishes the double-blind peer-reviewed{" "}
        <Link
          href="/journals/bic-jom"
          className="text-brand-700 hover:underline"
        >
          BIC Journal of Management
        </Link>
        , and organises national and international research conferences, making
        BIC a place for scholarly engagement. The cell follows the guidelines of
        the University Grants Commission (UGC) and Pokhara University.
      </p>

      <section>
        <h2>What we do</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {WORK.map(({ icon: Icon, title, text, href }) => {
            const body = (
              <>
                <Icon className="size-5 text-brand-600" aria-hidden />
                <h3 className="mt-3 font-semibold text-slate-900">{title}</h3>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </>
            );
            return href ? (
              <Link
                key={title}
                href={href}
                className="rounded-xl border border-slate-200 p-5 transition-colors hover:border-brand-300 hover:bg-brand-50/40"
              >
                {body}
              </Link>
            ) : (
              <div
                key={title}
                className="rounded-xl border border-slate-200 p-5"
              >
                {body}
              </div>
            );
          })}
        </div>
      </section>

      <People title="Research Management Cell (RMC)" people={RMC} />
      <People title="Research Committee (RC)" people={COMMITTEE} />

      <section>
        <h2>Contact</h2>
        <p className="mt-2">
          Research Management Cell, Boston International College, Bharatpur-10,
          Hakim Chowk, Chitwan.
          <br />
          Email:{" "}
          <a
            href="mailto:research@bostoncollege.edu.np"
            className="text-brand-700 hover:underline"
          >
            research@bostoncollege.edu.np
          </a>{" "}
          · Tel: 056-597077, 056-598892
        </p>
      </section>
    </StaticPage>
  );
}
