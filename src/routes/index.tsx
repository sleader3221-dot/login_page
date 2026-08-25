import { createFileRoute } from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";
import { CapRevealLogin } from "@/components/CapRevealLogin";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "KSP Duty Terminal — Officer Secure Sign-In" },
      {
        name: "description",
        content:
          "Karnataka State Police duty terminal login. Cinematic cap-removal reveal, officer dossier and encrypted credential entry for authorised personnel.",
      },
      { property: "og:title", content: "KSP Duty Terminal — Officer Secure Sign-In" },
      {
        property: "og:description",
        content:
          "Cinematic Karnataka State Police login experience with officer dossier and encrypted credential entry.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main>
      <CapRevealLogin />
      <Toaster position="top-center" />
    </main>
  );
}
