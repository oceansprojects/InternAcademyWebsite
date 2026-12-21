"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Check } from "lucide-react";
import { Input } from "@/components/ui/input";

type Props = {
  id?: string;
  value: string;
  categories: string[];
  onChange: (value: string) => void;
};

export default function CategoryCombobox({
  id,
  value,
  categories = [],
  onChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(value);

  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSearch(value);
  }, [value]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const filtered = categories.filter((cat) =>
    cat.toLowerCase().includes(search.toLowerCase())
  );
  const trimmedSearch = search.trim();
  const canCreateNew =
    trimmedSearch !== "" &&
    !categories.some((c) => c.toLowerCase() === trimmedSearch.toLowerCase());

  return (
    <div className="relative w-full" ref={wrapperRef}>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 w-full cursor-pointer items-center justify-between rounded-md border border-gray-200 bg-white px-3 text-left text-sm transition-colors hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
      >
        <span className={value ? "text-gray-900" : "text-gray-400"}>
          {value || "Select or create category"}
        </span>

        <ChevronDown
          className={`h-4 w-4 text-gray-500 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute z-50 mt-2 w-full rounded-lg border border-gray-200 bg-white shadow-lg"
        >
          <div className="p-2">
            <Input
              autoFocus
              placeholder="Search or type new category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="max-h-56 overflow-y-auto">
            {filtered.map((cat) => (
              <button
                key={cat}
                type="button"
                role="option"
                aria-selected={value === cat}
                onClick={() => {
                  onChange(cat);
                  setSearch(cat);
                  setOpen(false);
                }}
                className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-sm hover:bg-gray-100"
              >
                <span>{cat}</span>

                {value === cat && <Check className="h-4 w-4 text-blue-600" />}
              </button>
            ))}

            {filtered.length === 0 && !canCreateNew && (
              <div className="px-3 py-2 text-xs text-gray-400">
                No matching categories
              </div>
            )}

            {canCreateNew && (
              <button
                type="button"
                onClick={() => {
                  onChange(trimmedSearch);
                  setSearch(trimmedSearch);
                  setOpen(false);
                }}
                className="w-full cursor-pointer border-t px-3 py-2 text-left text-sm font-medium text-blue-600 hover:bg-blue-50"
              >
                + Create &quot;{trimmedSearch}&quot;
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}