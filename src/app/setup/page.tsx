import { redirect } from "next/navigation";
import { connection } from "next/server";
import { adminExists } from "@/lib/data";
import { SetupForm } from "./setup-form";

export const metadata = { title: "Set up" };

export default async function SetupPage() {
  await connection();
  if (await adminExists()) redirect("/");
  return (
    <main className="mx-auto max-w-xl px-5 py-10">
      <div className="mb-6 flex items-center gap-4">
        <img src="/brand/sawgrass-badge.png" alt="Sawgrass Country Club" className="h-16 w-auto rounded-md" />
        <div>
          <h1 className="font-display text-2xl font-bold">Set up Sawgrass Tennis</h1>
          <p className="text-body">This makes you the site&apos;s first captain and admin.</p>
        </div>
      </div>
      <SetupForm needsCode={!!process.env.SETUP_CODE} />
    </main>
  );
}
