import { redirect } from "next/navigation";

// Root page — ang middleware na ang bahala sa pag-redirect base sa session,
// pero bilang fallback, dalhin agad sa login.
export default function HomePage() {
  redirect("/login");
}
