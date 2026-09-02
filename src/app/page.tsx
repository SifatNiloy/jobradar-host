import { redirect } from "next/navigation";

export default function RootPage() {
  // Direct user to Profile & Skills matrix first as requested
  redirect("/profile");
}
