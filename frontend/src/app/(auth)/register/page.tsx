"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Cpu } from "lucide-react";
import { API_URL, saveSession } from "@/lib/auth-client";

const STEP_1_OPTIONS = ["Facebook", "Instagram", "LinkedIn", "YouTube"];
const STEP_2_OPTIONS = [
  "Events",
  "Robotics Teacher",
  "Robotech Nepal",
  "Google Search",
  "Friends",
];

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const toggleSource = (label: string) => {
    setSelectedSources((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const handleComplete = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          discoverySource: selectedSources,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error || "Registration failed. Please check your details.");
        setStep(0);
        return;
      }
      saveSession(data.token, data.user);
      router.push("/dashboard");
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

        {step === 0 && (
          <>
            <h1 className="font-heading text-2xl font-bold text-center text-brand-navy mb-1">
              Register in Robotech-Store
            </h1>
            <p className="text-sm text-slate-500 text-center mb-6">
              Create your account to view prices and place orders.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setError("");
                setStep(1);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-brand-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-brand-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-brand-primary"
                  placeholder="Minimum 8 characters"
                />
              </div>

              {error && (
                <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl p-2.5">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-brand-primary text-white font-semibold text-sm hover:bg-blue-700"
              >
                Register
              </button>
            </form>
            <p className="text-sm text-center text-slate-600 mt-5">
              Already have an account?{" "}
              <Link href="/login" className="text-brand-primary font-semibold hover:underline">
                Login
              </Link>
            </p>
          </>
        )}

        {step === 1 && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-heading text-lg font-bold">
                Where did you hear about Robotech-Store?
              </h2>
              <span className="text-xs font-semibold text-slate-500">1/2</span>
            </div>
            <p className="text-sm text-slate-500 mb-4">Social Media</p>
            <div className="space-y-2.5 mb-6">
              {STEP_1_OPTIONS.map((option) => (
                <label
                  key={option}
                  className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 cursor-pointer hover:border-brand-primary"
                >
                  <input
                    type="checkbox"
                    checked={selectedSources.includes(option)}
                    onChange={() => toggleSource(option)}
                    className="h-4 w-4 accent-brand-primary"
                  />
                  <span className="text-sm font-medium">{option}</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-5 py-2 rounded-xl bg-brand-primary text-white text-sm font-semibold hover:bg-blue-700"
              >
                Next &rarr;
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-heading text-lg font-bold">
                Where did you hear about Robotech-Store?
              </h2>
              <span className="text-xs font-semibold text-slate-500">2/2</span>
            </div>
            <p className="text-sm text-slate-500 mb-4">Other Sources</p>
            <div className="space-y-2.5 mb-6">
              {STEP_2_OPTIONS.map((option) => (
                <label
                  key={option}
                  className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 cursor-pointer hover:border-brand-primary"
                >
                  <input
                    type="checkbox"
                    checked={selectedSources.includes(option)}
                    onChange={() => toggleSource(option)}
                    className="h-4 w-4 accent-brand-primary"
                  />
                  <span className="text-sm font-medium">{option}</span>
                </label>
              ))}
            </div>
            {error && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl p-2.5 mb-4">
                {error}
              </p>
            )}
            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium hover:bg-slate-50"
              >
                &larr; Back
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleComplete}
                className="px-5 py-2 rounded-xl bg-brand-primary text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                {loading ? "Creating..." : "Create Account"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
