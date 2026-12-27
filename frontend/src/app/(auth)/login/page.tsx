"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Cpu, ShieldAlert } from "lucide-react";
import { API_URL, saveSession } from "@/lib/auth-client";

interface QuizChallenge {
  id: string;
  question: string;
  options: string[];
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState<QuizChallenge | null>(null);
  const [challengeAnswer, setChallengeAnswer] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          challengeId: challenge?.id,
          challengeAnswer: challenge ? challengeAnswer : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Login failed");
        if (data.requiresCaptcha && data.challenge) {
          setChallenge(data.challenge);
          setChallengeAnswer("");
        }
        return;
      }
      saveSession(data.token, data.user);
      router.push(data.user.role === "ADMIN" ? "/admin" : "/dashboard");
    } catch {
      setError("Unable to connect to the server. Please try again in a moment.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-brand-surface rounded-xl border border-slate-200 shadow-sm p-8">
        <Link href="/" className="flex items-center justify-center gap-2 mb-6">
          <span className="h-9 w-9 rounded-xl bg-brand-primary text-white flex items-center justify-center">
            <Cpu className="h-5 w-5" />
          </span>
          <span className="font-heading text-xl font-bold text-brand-navy">Robotech-Store</span>
        </Link>

        <h1 className="font-heading text-2xl font-bold text-center text-brand-navy mb-1">
          Login
        </h1>
        <p className="text-sm text-slate-500 text-center mb-6">
          Sign in to access your Customer or Admin dashboard.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-brand-primary"
              placeholder="you@school.edu.np"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-brand-primary"
              placeholder="Enter password"
            />
          </div>

          {challenge && (
            <div className="rounded-xl border border-brand-amber bg-amber-50 p-4">
              <div className="flex items-center gap-2 text-amber-800 text-xs font-semibold mb-2">
                <ShieldAlert className="h-4 w-4" />
                Verification Quiz Required
              </div>
              <p className="text-sm font-medium text-brand-navy mb-3">{challenge.question}</p>
              <div className="grid grid-cols-2 gap-2">
                {challenge.options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setChallengeAnswer(option)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                      challengeAnswer === option
                        ? "border-brand-primary bg-brand-primary text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:border-brand-primary"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl p-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || (!!challenge && !challengeAnswer)}
            className="w-full py-2.5 rounded-xl bg-brand-primary text-white font-semibold text-sm hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {loading ? "Signing in..." : "Login"}
          </button>
        </form>

        <p className="text-sm text-center text-slate-600 mt-5">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="text-brand-primary font-semibold hover:underline">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}
