import { Metadata } from "next";
import StoryView from "./StoryView";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api";

  try {
    const res = await fetch(`${apiUrl}/share/${id}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      return {
        title: `${data.story.title} | Sage Meridian`,
        description:
          data.story.excerpt || data.story.content?.slice(0, 160) || "",
        openGraph: {
          title: data.story.title,
          description: data.story.excerpt || "",
          images: data.og_image_url ? [data.og_image_url] : [],
          type: "article",
        },
        twitter: {
          card: "summary_large_image",
          title: data.story.title,
          description: data.story.excerpt || "",
        },
      };
    }
  } catch {
    /* fall through to defaults */
  }

  return {
    title: "Story | Sage Meridian",
    description: "A story woven by Sage Meridian",
  };
}

export default async function StoryPage({ params }: PageProps) {
  const { id } = await params;
  return <StoryView id={id} />;
}
