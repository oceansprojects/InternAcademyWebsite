import { auth } from "@/auth";
import { NextResponse } from "next/server";

import { createEnrollment } from "@/services/enrollment.service";
import { getProgramBySlugOrAlias } from "@/services/program.service";

interface Props {
  params: Promise<{
    slug: string;
  }>;
}

export async function POST(
  req: Request,
  { params }: Props
) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json(
      { message: "Unauthorized" },
      { status: 401 }
    );
  }

  const { slug } = await params;

  const program = await getProgramBySlugOrAlias(slug);

  if (!program) {
    return NextResponse.json(
      { message: "Program not found" },
      { status: 404 }
    );
  }

  if (!program.is_published || Number(program.discounted_price) <= 0) {
    return NextResponse.json(
      {
        message:
          "This course is not open for direct self-serve enrollment. Please submit an enquiry.",
      },
      { status: 400 }
    );
  }

  const enrollment = await createEnrollment({
    userId: session.user.id,
    programId: program.id,
  });

  return NextResponse.json(enrollment);
}