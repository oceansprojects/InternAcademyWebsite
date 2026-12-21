"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Quote, Sparkles } from "lucide-react";

export interface SuccessStoryItem {
  id: string;
  name: string;
  role_title: string;
  company: string | null;
  program_title: string | null;
  program_slug: string | null;
  quote: string;
  image_url: string;
}

interface Props {
  initialStories?: SuccessStoryItem[];
}

export function SuccessStoriesCarousel({ initialStories = [] }: Props) {
  const [stories, setStories] = useState<SuccessStoryItem[]>(initialStories);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [disableTransition, setDisableTransition] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [visibleCount, setVisibleCount] = useState(3);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    setStories(initialStories);
    setCurrentIndex(0);
  }, [initialStories]);

  // Track responsive breakpoint cards-per-view (1 mobile, 2 tablet, 3 desktop)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const updateVisible = () => {
      const w = window.innerWidth;
      setVisibleCount(w < 768 ? 1 : w < 1024 ? 2 : 3);
    };
    updateVisible();
    window.addEventListener("resize", updateVisible);
    return () => window.removeEventListener("resize", updateVisible);
  }, []);

  // Respect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Pause when browser tab is hidden
  useEffect(() => {
    if (typeof document === "undefined") return;
    const handleVisibility = () => {
      setIsTabHidden(document.visibilityState === "hidden");
    };
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const total = stories.length;
  const canLoop = total > visibleCount && total > 3;
  const canSlideManually = total > visibleCount;
  const cloneCount = canLoop ? Math.min(3, total) : 0;
  const trackItems = total > 0 ? [...stories, ...stories.slice(0, cloneCount)] : [];
  const maxStaticIndex = Math.max(0, total - visibleCount);

  const handleNext = useCallback(() => {
    if (!canSlideManually) return;
    setDisableTransition(false);
    if (canLoop) {
      setCurrentIndex((prev) => (prev >= total ? 1 : prev + 1));
    } else {
      setCurrentIndex((prev) => (prev >= maxStaticIndex ? 0 : prev + 1));
    }
  }, [canSlideManually, canLoop, total, maxStaticIndex]);

  const handlePrev = useCallback(() => {
    if (!canSlideManually) return;
    if (canLoop && currentIndex === 0) {
      setDisableTransition(true);
      setCurrentIndex(total);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setDisableTransition(false);
          setCurrentIndex(total - 1);
        });
      });
      return;
    }
    setDisableTransition(false);
    if (canLoop) {
      setCurrentIndex((prev) => prev - 1);
    } else {
      setCurrentIndex((prev) => (prev <= 0 ? maxStaticIndex : prev - 1));
    }
  }, [canSlideManually, canLoop, currentIndex, total, maxStaticIndex]);

  // Auto-advance 1 card left every 5 seconds only when stories exceed visible cards
  useEffect(() => {
    if (prefersReducedMotion || isPaused || isTabHidden || total <= visibleCount) {
      return;
    }
    const timer = setInterval(() => {
      handleNext();
    }, 5000);
    return () => clearInterval(timer);
  }, [prefersReducedMotion, isPaused, isTabHidden, total, visibleCount, handleNext]);

  // Snap silently back to index 0 after crossing the cloned boundary
  const handleTransitionEnd = () => {
    if (canLoop && currentIndex >= total) {
      setDisableTransition(true);
      setCurrentIndex(0);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setDisableTransition(false);
        });
      });
    }
  };

  if (total === 0) return null;

  const activeDot = currentIndex % total;

  return (
    <section
      id="success-stories"
      aria-label="Student Success Stories"
      className="scroll-mt-24 border-t border-slate-200/80 bg-white py-14 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mb-8 sm:mb-12 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold uppercase tracking-widest text-[#00aeef]">
              <Sparkles className="size-3.5" aria-hidden="true" />
              Proven Outcomes
            </span>
            <h2 className="mt-1 font-montserrat text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#004aad]">
              Success Stories
            </h2>
            <p className="mt-1.5 max-w-2xl text-xs sm:text-sm md:text-base text-slate-600">
              Meet learners who built production portfolios and stepped into real engineering &amp; analytics roles.
            </p>
          </div>

          {canSlideManually && (
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous success story"
                className="flex size-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 hover:border-slate-300 active:scale-95"
              >
                <ArrowLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next success story"
                className="flex size-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 hover:border-slate-300 active:scale-95"
              >
                <ArrowRight className="size-4" />
              </button>
            </div>
          )}
        </div>

        {/* Interactive Carousel Viewport */}
        <div
          ref={containerRef}
          tabIndex={0}
          role="region"
          aria-roledescription="carousel"
          aria-label="Placed students showcase"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocusCapture={() => setIsPaused(true)}
          onBlurCapture={(e) => {
            if (!containerRef.current?.contains(e.relatedTarget as Node | null)) {
              setIsPaused(false);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              handlePrev();
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              handleNext();
            }
          }}
          onTouchStart={(e) => {
            setIsPaused(true);
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const startX = touchStartXRef.current;
            const endX = e.changedTouches[0]?.clientX ?? null;
            if (startX !== null && endX !== null) {
              const delta = startX - endX;
              if (delta > 40) handleNext();
              else if (delta < -40) handlePrev();
            }
            touchStartXRef.current = null;
            setIsPaused(false);
          }}
          className="relative overflow-hidden rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#004aad]/40"
        >
          <div
            aria-live="off"
            onTransitionEnd={handleTransitionEnd}
            style={
              {
                "--idx": currentIndex,
                transform: "translate3d(calc(-1 * var(--idx) * (100% / var(--spv))), 0, 0)",
                transitionDuration: disableTransition || prefersReducedMotion ? "0ms" : "600ms",
              } as React.CSSProperties
            }
            className="flex [--spv:1] md:[--spv:2] lg:[--spv:3] transition-transform ease-out will-change-transform -mx-2.5"
          >
            {trackItems.map((story, idx) => (
              <div
                key={`${story.id}-${idx}`}
                style={{ width: "calc(100% / var(--spv))" }}
                className="shrink-0 px-2.5"
              >
                <article className="h-full flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-50/50 shadow-sm hover:shadow-md transition-shadow">
                  {/* Main visual portrait */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-200">
                    <Image
                      src={story.image_url}
                      alt={`${story.name} — ${story.role_title}`}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      loading={idx < 3 ? "eager" : "lazy"}
                      className="object-cover object-top"
                    />
                    {story.program_title && (
                      <div className="absolute bottom-3 left-3 right-3 flex justify-start">
                        {story.program_slug ? (
                          <Link
                            href={`/courses/${story.program_slug}`}
                            className="inline-block truncate max-w-full rounded-full bg-white/95 backdrop-blur px-3 py-1 text-[10px] font-bold text-[#004aad] shadow-sm hover:bg-white"
                          >
                            {story.program_title}
                          </Link>
                        ) : (
                          <span className="inline-block truncate max-w-full rounded-full bg-white/95 backdrop-blur px-3 py-1 text-[10px] font-bold text-[#004aad] shadow-sm">
                            {story.program_title}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card details */}
                  <div className="flex flex-1 flex-col justify-between p-5 bg-white">
                    <div>
                      <h3 className="font-montserrat text-base font-extrabold text-slate-900 leading-snug">
                        {story.name}
                      </h3>
                      <p className="text-xs font-semibold text-[#004aad] mt-0.5">
                        {story.role_title}
                        {story.company ? ` @ ${story.company}` : ""}
                      </p>

                      <blockquote className="mt-3 flex items-start gap-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                        <Quote
                          className="size-3.5 text-[#00aeef] shrink-0 mt-1"
                          aria-hidden="true"
                        />
                        <span className="line-clamp-3">{story.quote}</span>
                      </blockquote>
                    </div>
                  </div>
                </article>
              </div>
            ))}
          </div>
        </div>

        {/* Dots Indicator */}
        {canSlideManually && (
          <div className="mt-6 flex items-center justify-center gap-2">
            {stories.map((story, idx) => {
              const active = idx === activeDot;
              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => {
                    setDisableTransition(false);
                    setCurrentIndex(idx);
                  }}
                  aria-label={`Go to story ${idx + 1} (${story.name})`}
                  aria-current={active ? "true" : undefined}
                  className={`h-2 rounded-full transition-all ${
                    active
                      ? "w-7 bg-[#004aad]"
                      : "w-2 bg-slate-300 hover:bg-slate-400"
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
