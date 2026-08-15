import { redirect } from "next/navigation";

export default function ComponentLibraryPage() {
  // The source site does not expose a public component-gallery route. The
  // portable implementation lives in src/replica-kit instead of adding an
  // off-brand page to the visual clone.
  redirect("/");
}
