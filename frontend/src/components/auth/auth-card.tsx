import type { ReactNode } from "react";

export function AuthCard({
  title,
  subtitle,
  wide = false,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  /** A wider card for longer forms such as registration. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`mx-auto w-full px-4 py-14 ${wide ? "max-w-2xl" : "max-w-md"}`}>
      <div className={`rounded-2xl border border-slate-200 bg-white p-8 shadow-sm ${wide ? "sm:p-10" : ""}`}>
        <h1 className="font-serif text-2xl font-semibold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-slate-600">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

