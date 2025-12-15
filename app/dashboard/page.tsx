import { redirect } from "next/navigation";

// /dashboard is a legacy route — the app lives at /?page=chat
export default function DashboardPage() {
  redirect("/?page=chat");
}
