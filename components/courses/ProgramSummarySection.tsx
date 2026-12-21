"use client";

import {
  Award,
  Briefcase,
  Calendar,
  Clock,
  Code2,
  GraduationCap,
  Layers,
  MapPin,
  Rocket,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";

export type ProgramSummaryCardItem = {
  id: string;
  label: string;
  value: string;
  icon: string;
};

function resolveSummaryIcon(icon: string, label: string) {
  const key = `${(icon || "").toLowerCase()} ${(label || "").toLowerCase()}`;

  if (key.includes("duration") || key.includes("week") || key.includes("clock")) {
    return <Clock className="size-4" aria-hidden="true" />;
  }
  if (key.includes("level")) {
    return <GraduationCap className="size-4" aria-hidden="true" />;
  }
  if (key.includes("eligib") || key.includes("batch") || key.includes("users")) {
    return <Users className="size-4" aria-hidden="true" />;
  }
  if (key.includes("mode") || key.includes("location") || key.includes("map-pin")) {
    return <MapPin className="size-4" aria-hidden="true" />;
  }
  if (key.includes("outcome")) {
    return <Rocket className="size-4" aria-hidden="true" />;
  }
  if (key.includes("certif") || key.includes("award")) {
    return <Award className="size-4" aria-hidden="true" />;
  }
  if (
    key.includes("capability") ||
    key.includes("placement") ||
    key.includes("career") ||
    key.includes("trending-up")
  ) {
    return <TrendingUp className="size-4" aria-hidden="true" />;
  }
  if (key.includes("how we teach") || key.includes("teach") || key.includes("code")) {
    return <Code2 className="size-4" aria-hidden="true" />;
  }
  if (key.includes("stack") || key.includes("tool") || key.includes("layers")) {
    return <Layers className="size-4" aria-hidden="true" />;
  }
  if (key.includes("intern") || key.includes("briefcase")) {
    return <Briefcase className="size-4" aria-hidden="true" />;
  }
  if (key.includes("start") || key.includes("date") || key.includes("calendar")) {
    return <Calendar className="size-4" aria-hidden="true" />;
  }
  if (icon && /[^\x00-\x7F]/.test(icon)) {
    return <span className="text-sm leading-none">{icon}</span>;
  }
  return <Sparkles className="size-4" aria-hidden="true" />;
}

function isQuickLabel(label: string) {
  const l = label.toLowerCase();
  return (
    l.includes("duration") ||
    l.includes("week") ||
    l.includes("level") ||
    l.includes("eligib") ||
    l.includes("mode") ||
    l.includes("location")
  );
}

function isStackLabel(label: string) {
  const l = label.toLowerCase();
  return l.includes("stack") || l.includes("tools");
}

function isFeaturedLabel(label: string) {
  const l = label.toLowerCase();
  return l.includes("outcome") || l.includes("certif");
}

/**
 * Renders the Course Detail "Program Summary Details" section using the same
 * typography scale, spacing, and minimal card styling as the sibling tabs.
 */
export function ProgramSummarySection({
  summaryCards,
}: {
  summaryCards: ProgramSummaryCardItem[];
}) {
  if (summaryCards.length === 0) {
    return (
      <section className="space-y-6">
        <h2 className="text-lg md:text-xl font-extrabold font-montserrat text-[#004aad] border-b border-slate-200/80 pb-2">
          Program Summary Details
        </h2>
        <p className="text-sm text-slate-400 font-medium italic">
          No summary cards added yet.
        </p>
      </section>
    );
  }

  const quickCards: ProgramSummaryCardItem[] = [];
  let featuredCard: ProgramSummaryCardItem | null = null;
  const stackCards: ProgramSummaryCardItem[] = [];
  const standardCards: ProgramSummaryCardItem[] = [];

  for (const card of summaryCards) {
    if (isQuickLabel(card.label) && quickCards.length < 3) {
      quickCards.push(card);
    } else if (isStackLabel(card.label)) {
      stackCards.push(card);
    } else if (!featuredCard && isFeaturedLabel(card.label)) {
      featuredCard = card;
    } else {
      standardCards.push(card);
    }
  }

  const quickGridCols =
    quickCards.length === 1
      ? "sm:grid-cols-1"
      : quickCards.length === 2
        ? "sm:grid-cols-2"
        : "sm:grid-cols-3";

  return (
    <section aria-labelledby="program-summary-heading" className="space-y-6">
      <h2
        id="program-summary-heading"
        className="text-lg md:text-xl font-extrabold font-montserrat text-[#004aad] border-b border-slate-200/80 pb-2"
      >
        Program Summary Details
      </h2>

      <div className="space-y-3.5">
        {/* Top quick facts row */}
        {quickCards.length > 0 && (
          <div className={`grid grid-cols-1 ${quickGridCols} gap-3.5`}>
            {quickCards.map((card) => (
              <div
                key={card.id}
                className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-start gap-3"
              >
                <div className="flex size-9 items-center justify-center rounded-lg bg-[#e0f2fe] text-[#004aad] shrink-0">
                  {resolveSummaryIcon(card.icon, card.label)}
                </div>
                <div className="min-w-0">
                  <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {card.label}
                  </h3>
                  <p className="text-xs md:text-sm font-bold text-slate-800 mt-0.5 leading-snug">
                    {card.value}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Core details + featured outcome + stack */}
        {(featuredCard || standardCards.length > 0 || stackCards.length > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {featuredCard && (
              <div className="sm:col-span-2 bg-white border border-slate-200/80 border-l-[3px] border-l-[#004aad] rounded-xl p-4 shadow-sm flex items-start gap-3.5">
                <div className="flex size-9 items-center justify-center rounded-lg bg-[#e0f2fe] text-[#004aad] shrink-0">
                  {resolveSummaryIcon(featuredCard.icon, featuredCard.label)}
                </div>
                <div className="min-w-0">
                  <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {featuredCard.label}
                  </h3>
                  <p className="text-xs md:text-sm font-bold text-slate-800 mt-0.5 leading-snug">
                    {featuredCard.value}
                  </p>
                </div>
              </div>
            )}

            {standardCards.map((card, idx) => {
              const isOddLast =
                standardCards.length % 2 === 1 && idx === standardCards.length - 1;
              return (
                <div
                  key={card.id}
                  className={`${
                    isOddLast ? "sm:col-span-2" : ""
                  } bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-start gap-3.5`}
                >
                  <div className="flex size-9 items-center justify-center rounded-lg bg-[#e0f2fe] text-[#004aad] shrink-0">
                    {resolveSummaryIcon(card.icon, card.label)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {card.label}
                    </h3>
                    <p className="text-xs md:text-sm font-semibold text-slate-700 mt-0.5 leading-relaxed">
                      {card.value}
                    </p>
                  </div>
                </div>
              );
            })}

            {stackCards.map((card) => {
              const items = card.value
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
              return (
                <div
                  key={card.id}
                  className="sm:col-span-2 bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-start gap-3.5"
                >
                  <div className="flex size-9 items-center justify-center rounded-lg bg-[#e0f2fe] text-[#004aad] shrink-0">
                    {resolveSummaryIcon(card.icon, card.label)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                      {card.label}
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {items.map((tech) => (
                        <span
                          key={tech}
                          className="bg-slate-50 border border-slate-200 text-slate-700 text-[11px] font-semibold px-2.5 py-1 rounded-full"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
