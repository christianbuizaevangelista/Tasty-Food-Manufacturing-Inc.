"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      setError("Mali ang email o password. Pakisubukang muli.");
      setLoading(false);
      return;
    }

    // Refresh para makuha ng server components ang bagong session.
    router.refresh();
    router.push("/dashboard");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-peanut-50 px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-peanut-600 text-2xl">
            🥜
          </div>
          <h1 className="text-2xl font-bold text-peanut-900">
            Tasty Distribution
          </h1>
          <p className="mt-1 text-sm text-peanut-700">
            Mag-login para sa iyong distributor account
          </p>
        </div>

        <form onSubmit={handleLogin} className="card space-y-4">
          <div>
            <label htmlFor="email" className="form-label">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ikaw@halimbawa.ph"
            />
          </div>

          <div>
            <label htmlFor="password" className="form-label">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? "Naglo-login..." : "Mag-login"}
          </button>

          <p className="text-center text-xs text-gray-500">
            Walang public sign-up. Ang Admin lang ang gumagawa ng accounts.
          </p>
        </form>
      </div>
    </main>
  );
}
