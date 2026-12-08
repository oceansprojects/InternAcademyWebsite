"use client";

import { useState, useEffect } from "react";
import { ArrowUp } from "lucide-react";

function isFormInputFocused(): boolean {
  if (typeof document === "undefined") return false;
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.getAttribute("role") === "combobox"
  );
}

export function ScrollToTop() {
  const [show, setShow] = useState(false);
  const [hiddenForInput, setHiddenForInput] = useState(false);

  useEffect(() => {
    const updateVisibility = () => {
      setShow(window.scrollY > 400);
    };
    const updateKeyboardOrFocus = () => {
      const vv = window.visualViewport;
      const keyboardOpen =
        Boolean(vv) && vv!.height < window.innerHeight * 0.82;
      setHiddenForInput(keyboardOpen || isFormInputFocused());
    };

    updateVisibility();
    updateKeyboardOrFocus();

    window.addEventListener("scroll", updateVisibility, { passive: true });
    window.addEventListener("focusin", updateKeyboardOrFocus, { passive: true });
    window.addEventListener("focusout", updateKeyboardOrFocus, { passive: true });
    window.visualViewport?.addEventListener("resize", updateKeyboardOrFocus);

    return () => {
      window.removeEventListener("scroll", updateVisibility);
      window.removeEventListener("focusin", updateKeyboardOrFocus);
      window.removeEventListener("focusout", updateKeyboardOrFocus);
      window.visualViewport?.removeEventListener("resize", updateKeyboardOrFocus);
    };
  }, []);

  const handleScrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (!show || hiddenForInput) return null;

  return (
    <button
      onClick={handleScrollToTop}
      className="fixed bottom-20 right-4 sm:bottom-24 sm:right-6 z-40 bg-[#004aad] hover:bg-[#003580] text-white shadow-md rounded-full p-2.5 sm:p-3 flex items-center justify-center border border-[#004aad]/15 transition-all hover:scale-105 active:scale-95 animate-in fade-in slide-in-from-bottom-4 duration-300"
      aria-label="Scroll to top"
    >
      <ArrowUp className="size-4 sm:size-5" />
    </button>
  );
}
