"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import OverviewEditor from "@/components/admin/programs/editors/OverviewEditor";
import type { Program } from "@/types/program";

export default function OverviewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [program, setProgram] = useState<Program | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/admin/programs/${id}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (json.success && json.data) {
          setProgram(json.data);
        }
      } catch (err) {
        console.error("Failed to load program overview:", err);
      } finally {
        setLoading(false);
      }
    }
    if (id) load();
  }, [id]);

  return (
    <div className="max-w-5xl mx-auto">
      <button
        type="button"
        onClick={() => router.push(`/admin/programs/${id}`)}
        className="flex items-center gap-2 text-gray-600 hover:text-black mb-6"
      >
        <ArrowLeft size={18} />
        Back to Program Dashboard
      </button>

      {loading ? (
        <div className="bg-white rounded-xl shadow p-12 flex items-center justify-center gap-2 text-slate-500">
          <Loader2 className="size-5 animate-spin" />
          <span>Loading overview...</span>
        </div>
      ) : !program ? (
        <div className="bg-white rounded-xl shadow p-8 text-center text-slate-500">
          Program not found.
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow p-8">
          <h1 className="text-2xl font-bold mb-6">{program.title}</h1>
          <OverviewEditor program={program} />
        </div>
      )}
    </div>
  );
}