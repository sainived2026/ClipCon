import { redirect } from "next/navigation";

export default function LandingPage() {
    // Always send root to login; dashboard layout will redirect to /dashboard if authenticated
    redirect("/login");
}
