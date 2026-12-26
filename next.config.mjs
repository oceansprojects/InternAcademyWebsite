/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  outputFileTracingIncludes: {
    "/": ["./public/images/courses/**/*"],
    "/api/syllabus/[slug]": ["./public/syllabus/**/*"],
    "/api/programs": ["./public/syllabus/**/*", "./public/images/courses/**/*"],
    "/api/programs/[slug]": ["./public/syllabus/**/*", "./public/images/courses/**/*"],
    "/api/enquiry/courses": ["./public/syllabus/**/*", "./public/images/courses/**/*"],
    "/api/admin/programs": ["./public/syllabus/**/*", "./public/images/courses/**/*"],
    "/api/admin/programs/[id]": ["./public/syllabus/**/*", "./public/images/courses/**/*"],
    "/courses": ["./public/syllabus/**/*", "./public/images/courses/**/*"],
    "/courses/[slug]": ["./public/syllabus/**/*", "./public/images/courses/**/*"],
    "/enquiry": ["./public/images/courses/**/*"],
  },
  async redirects() {
    return [
      {
        source: "/courses/full-stack-development",
        destination: "/courses?track=full-stack",
        statusCode: 301,
      },
      {
        source: "/courses/full-stack-development/:path*",
        destination: "/courses?track=full-stack",
        statusCode: 301,
      },
      {
        source: "/courses/python-full-stack-development",
        destination: "/courses?track=full-stack",
        statusCode: 301,
      },
      {
        source: "/courses/python-full-stack-development/:path*",
        destination: "/courses?track=full-stack",
        statusCode: 301,
      },
      {
        source: "/courses/dsa-with-python",
        destination: "/courses/dsa-with-python-java-c",
        statusCode: 301,
      },
      {
        source: "/courses/dsa-with-python/:path*",
        destination: "/courses/dsa-with-python-java-c/:path*",
        statusCode: 301,
      },
    ];
  },
};

export default nextConfig;
