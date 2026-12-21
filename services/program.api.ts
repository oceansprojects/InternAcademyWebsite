export type ProgramFormData = {
  slug: string;
  title: string;
  subtitle?: string | null;
  category?: string | null;
  duration_weeks: number;
  batch_mode: string;
  schedule?: string | null;
  location?: string | null;

  base_price: number;
  discounted_price: number;

  syllabus_url?: string | null;
  syllabus_source?: "none" | "url" | "local";
  demo_video_url?: string | null;
  demo_video_duration_mins?: number | null;
  demo_video_description?: string | null;
  card_image_url?: string | null;
  show_price?: boolean | null;

  meta_title?: string | null;
  meta_description?: string | null;

  is_published?: boolean;
  is_popular?: boolean;

  cohort_start?: string | null;
};

export type ApiResponse = {
  success: boolean;
  message: string;
  data?: any;
  errors?: Record<string, string[] | undefined>;
};

export type SlugCheckResponse = {
  available: boolean;
  validFormat: boolean;
  detected_local_syllabus: string | null;
};

export async function getProgramById(id: string) {
  const response = await fetch(`/api/admin/programs/${id}`);

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to fetch program");
  }

  return data.data;
}

export async function updateProgram(
  id: string,
  formData: ProgramFormData
): Promise<ApiResponse> {
  try {
    const response = await fetch(`/api/admin/programs/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(formData),
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        message: data.message || "Failed to update program",
        errors: data.errors,
      };
    }

    return {
      success: true,
      message: "Program updated successfully",
      data: data.data,
    };
  } catch (error) {
    console.error("Error updating program:", error);

    return {
      success: false,
      message: "An error occurred while updating the program",
    };
  }
}

export async function getPrograms(): Promise<ApiResponse> {
  try {
    const response = await fetch("/api/admin/programs");

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        message: data.message || "Failed to fetch programs",
      };
    }

    return {
      success: true,
      message: "Programs fetched successfully",
      data: data.data,
    };
  } catch (error) {
    console.error("Error fetching programs:", error);

    return {
      success: false,
      message: "An error occurred while fetching programs",
    };
  }
}

export async function deleteProgram(id: string) {
  const response = await fetch(`/api/admin/programs/${id}`, {
    method: "DELETE",
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to delete program");
  }

  return data;
}

export async function createProgram(
  formData: ProgramFormData
): Promise<ApiResponse> {
  try {
    const response = await fetch("/api/admin/programs", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(formData),
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        message: data.message || "Failed to create program",
        errors: data.errors,
      };
    }

    return {
      success: true,
      message: "Program created successfully",
      data: data.data,
    };
  } catch (error) {
    console.error("Error creating program:", error);
    return {
      success: false,
      message: "An error occurred while creating the program",
    };
  }
}

export async function checkProgramSlugApi(
  slug: string,
  excludeId?: string,
  title?: string
): Promise<SlugCheckResponse> {
  try {
    const params = new URLSearchParams({ slug });
    if (excludeId) params.set("excludeId", excludeId);
    if (title) params.set("title", title);

    const response = await fetch(`/api/admin/programs/check-slug?${params.toString()}`, {
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        available: true,
        validFormat: /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug),
        detected_local_syllabus: null,
      };
    }

    const json = await response.json();
    const payload = json?.data ?? json;
    return {
      available: Boolean(payload?.available),
      validFormat: payload?.validFormat !== false,
      detected_local_syllabus: payload?.detected_local_syllabus ?? null,
    };
  } catch {
    return {
      available: true,
      validFormat: /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug),
      detected_local_syllabus: null,
    };
  }
}

export async function duplicateProgramApi(id: string): Promise<ApiResponse> {
  try {
    const response = await fetch(`/api/admin/programs/${id}/duplicate`, {
      method: "POST",
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        message: data.message || "Failed to duplicate program",
      };
    }

    return {
      success: true,
      message: data.message || "Program duplicated as draft",
      data: data.data,
    };
  } catch (error) {
    console.error("Error duplicating program:", error);
    return {
      success: false,
      message: "An error occurred while duplicating the program",
    };
  }
}
