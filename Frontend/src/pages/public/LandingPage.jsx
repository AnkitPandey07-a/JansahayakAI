import {
  ArrowRight,
  Bot,
  Building2,
  CheckCircle2,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import schemeService from "../../services/schemeService";

const features = [
  {
    title: "Personalized Scheme Discovery",
    description:
      "Find government schemes matched with your age, state, education, occupation, income and category.",
    icon: Search,
  },
  {
    title: "AI Eligibility Assistance",
    description:
      "Understand scheme eligibility in simple language before starting an application.",
    icon: UserRoundCheck,
  },
];

const processSteps = [
  {
    number: "01",
    title: "Create your profile",
    description:
      "Add basic details such as state, age, education, occupation and income.",
  },
  {
    number: "02",
    title: "Get matched schemes",
    description:
      "JanSahayak filters schemes and recommends the most relevant benefits.",
  },
  {
    number: "03",
    title: "Check documents",
    description:
      "Review required documents, quality and missing information before applying.",
  },
  {
    number: "04",
    title: "Stay informed",
    description:
      "Review scheme updates, document alerts and important deadlines.",
  },
];

const categories = [
  {
    title: "Education",
    description: "Scholarships, fee support and student benefits",
    icon: GraduationCap,
  },
  {
    title: "Healthcare",
    description: "Medical coverage and health assistance",
    icon: HeartPulse,
  },
  {
    title: "Housing",
    description: "Affordable housing and home assistance",
    icon: Home,
  },
  {
    title: "Employment",
    description: "Jobs, skills and self-employment schemes",
    icon: Building2,
  },
  {
    title: "Financial Support",
    description: "Pensions, subsidies and direct benefits",
    icon: Landmark,
  },
];

function LandingPage() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [featuredScheme, setFeaturedScheme] = useState(null);
  const [schemesLoading, setSchemesLoading] = useState(true);
  const [schemeError, setSchemeError] = useState("");

  useEffect(() => {
    let active = true;
    schemeService.getSchemes()
      .then((response) => {
        const data = response?.data || response;
        const schemes = Array.isArray(data) ? data : data?.schemes || [];
        if (active) setFeaturedScheme(schemes[0] || null);
      })
      .catch((error) => {
        if (active) setSchemeError(error?.message || "Unable to load published schemes.");
      })
      .finally(() => {
        if (active) setSchemesLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-4 sm:px-8">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-700 text-white">
              <Bot className="h-6 w-6" />
            </div>

            <div>
              <p className="text-lg font-extrabold text-slate-900">
                JanSahayak AI
              </p>

              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Citizen Assistance Platform
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-8 lg:flex">
            <a
              href="#features"
              className="text-sm font-bold text-slate-600 hover:text-blue-700"
            >
              Features
            </a>

            <a
              href="#how-it-works"
              className="text-sm font-bold text-slate-600 hover:text-blue-700"
            >
              How It Works
            </a>

            <a
              href="#categories"
              className="text-sm font-bold text-slate-600 hover:text-blue-700"
            >
              Scheme Categories
            </a>
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <Link
              to="/login"
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              Sign In
            </Link>

            <Link
              to="/register"
              className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
            >
              Create Account
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setIsMenuOpen((current) => !current)}
            className="rounded-xl border border-slate-200 p-2.5 text-slate-700 lg:hidden"
            aria-label="Toggle navigation menu"
          >
            {isMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>

        {isMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-5 py-5 lg:hidden">
            <nav className="space-y-2">
              <a
                href="#features"
                onClick={() => setIsMenuOpen(false)}
                className="block rounded-xl px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Features
              </a>

              <a
                href="#how-it-works"
                onClick={() => setIsMenuOpen(false)}
                className="block rounded-xl px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                How It Works
              </a>

              <a
                href="#categories"
                onClick={() => setIsMenuOpen(false)}
                className="block rounded-xl px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Scheme Categories
              </a>
            </nav>

            <div className="mt-4 grid gap-3">
              <Link
                to="/login"
                className="rounded-xl border border-slate-200 px-5 py-3 text-center text-sm font-bold text-slate-700"
              >
                Sign In
              </Link>

              <Link
                to="/register"
                className="rounded-xl bg-blue-700 px-5 py-3 text-center text-sm font-bold text-white"
              >
                Create Account
              </Link>
            </div>
          </div>
        )}
      </header>

      <section className="overflow-hidden bg-gradient-to-br from-[#051d3f] via-[#0b3473] to-[#1763bd] text-white">
        <div className="mx-auto grid max-w-[1500px] gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,1fr)_500px] lg:items-center lg:py-28">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold text-blue-100">
              <Sparkles className="h-4 w-4" />
              Agentic AI and RAG-powered citizen assistance
            </div>

            <h1 className="mt-6 max-w-4xl text-4xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">
              Government schemes and citizen services made simpler
            </h1>

            <p className="mt-6 max-w-3xl text-base leading-8 text-blue-100 sm:text-lg">
              JanSahayak AI helps citizens discover relevant schemes, check
              eligibility, review documents, understand applications and draft
              complaints in simple language.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-blue-700 transition hover:bg-blue-50"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                to="/login"
                className="inline-flex items-center justify-center rounded-xl border border-white/30 bg-white/10 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-white/20"
              >
                Sign In
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-blue-100">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                Personalized recommendations
              </span>

              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                Hindi and English support
              </span>

              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                Citizen-friendly guidance
              </span>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -left-12 -top-12 h-44 w-44 rounded-full bg-blue-400/20 blur-3xl" />
            <div className="absolute -bottom-12 -right-12 h-44 w-44 rounded-full bg-violet-400/20 blur-3xl" />

            <div className="relative rounded-3xl border border-white/15 bg-white/10 p-5 shadow-2xl backdrop-blur sm:p-6">
              <div className="flex items-center gap-3 border-b border-white/10 pb-5">
                <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-white text-blue-700">
                  <Bot className="h-6 w-6" />

                  <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-blue-700 bg-emerald-400" />
                </div>

                <div>
                  <p className="font-bold">JanSahayak AI Assistant</p>

                  <p className="mt-1 text-xs text-blue-100">
                    Online and ready to help
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <div className="max-w-[90%] rounded-2xl rounded-tl-md bg-white p-4 text-sm leading-6 text-slate-700">
                  Namaste! Tell me your state, age and occupation. I will help
                  you find relevant government schemes.
                </div>

                <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-md bg-blue-600 p-4 text-sm leading-6 text-white">
                  I am a 21-year-old student from Uttar Pradesh.
                </div>

                <div className="max-w-[90%] rounded-2xl rounded-tl-md bg-white p-4 text-sm leading-6 text-slate-700">
                  Published scheme information is loaded from the live scheme
                  catalogue.
                </div>
              </div>

              <div className="mt-5 rounded-2xl bg-white p-4 text-slate-800">
                <p className="text-xs font-bold uppercase tracking-wide text-blue-700">
                  Latest Published Scheme
                </p>
                {featuredScheme ? (
                  <Link
                    to={`/schemes/${featuredScheme._id || featuredScheme.schemeId}`}
                    className="mt-1 block text-sm font-bold hover:text-blue-700"
                  >
                    {featuredScheme.title}
                  </Link>
                ) : (
                  <p className="mt-1 text-sm font-semibold text-slate-600">
                    {schemesLoading
                      ? "Loading published schemes..."
                      : schemeError || "No published schemes are available yet."}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="bg-[#f7f9fc] py-20">
        <div className="mx-auto max-w-[1500px] px-5 sm:px-8">
          <SectionHeading
            label="Core Features"
            title="Everything citizens need in one platform"
            description="JanSahayak AI combines scheme discovery, eligibility guidance, document support and grievance assistance."
          />

          <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {features.map(({ title, description, icon: Icon }) => (
              <article
                key={title}
                className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-lg"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <Icon className="h-6 w-6" />
                </div>

                <h3 className="mt-5 text-lg font-bold text-slate-900">
                  {title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-slate-500">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="py-20">
        <div className="mx-auto max-w-[1500px] px-5 sm:px-8">
          <SectionHeading
            label="How It Works"
            title="A simpler path to government benefits"
            description="From profile creation to application tracking, every step is designed for ordinary citizens."
          />

          <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {processSteps.map((step) => (
              <article
                key={step.number}
                className="relative rounded-3xl border border-slate-200 bg-white p-6"
              >
                <span className="text-4xl font-extrabold text-blue-100">
                  {step.number}
                </span>

                <h3 className="mt-4 text-lg font-bold text-slate-900">
                  {step.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-slate-500">
                  {step.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="categories" className="bg-[#f7f9fc] py-20">
        <div className="mx-auto max-w-[1500px] px-5 sm:px-8">
          <SectionHeading
            label="Scheme Categories"
            title="Explore benefits across major citizen needs"
            description="Find central and state schemes across education, employment, healthcare, housing and public services."
          />

          <div className="mt-12 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {categories.map(({ title, description, icon: Icon }) => (
              <article
                key={title}
                className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-blue-300 hover:shadow-md"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <Icon className="h-6 w-6" />
                </div>

                <div>
                  <h3 className="font-bold text-slate-900">{title}</h3>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 py-20 sm:px-8">
        <div className="mx-auto max-w-[1400px] overflow-hidden rounded-3xl bg-gradient-to-r from-[#062d63] to-[#1763bd] p-8 text-center text-white sm:p-12">
          <Sparkles className="mx-auto h-10 w-10 text-blue-200" />

          <h2 className="mt-5 text-3xl font-extrabold sm:text-4xl">
            Start discovering benefits made for you
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-blue-100 sm:text-base">
            Create your citizen profile and receive personalized scheme
            recommendations based on your actual information.
          </p>

          <Link
            to="/register"
            className="mt-7 inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-blue-700 hover:bg-blue-50"
          >
            Create Your Account
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-slate-950 text-slate-300">
        <div className="mx-auto grid max-w-[1500px] gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
                <Bot className="h-5 w-5" />
              </div>

              <p className="text-lg font-bold text-white">JanSahayak AI</p>
            </div>

            <p className="mt-4 max-w-xl text-sm leading-6 text-slate-400">
              An AI-assisted citizen platform for government schemes, document
              support and public-service guidance.
            </p>
          </div>

          <div className="flex flex-wrap gap-5 text-sm font-semibold">
            <Link to="/login" className="hover:text-white">
              Sign In
            </Link>

            <Link to="/register" className="hover:text-white">
              Register
            </Link>

            <a href="#features" className="hover:text-white">
              Features
            </a>

            <a href="#categories" className="hover:text-white">
              Categories
            </a>
          </div>
        </div>

        <div className="border-t border-slate-800 px-5 py-5 text-center text-xs text-slate-500">
          © 2026 JanSahayak AI. Major Project Demonstration.
        </div>
      </footer>
    </main>
  );
}

function SectionHeading({ label, title, description }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-blue-700">
        {label}
      </p>

      <h2 className="mt-3 text-3xl font-extrabold text-slate-900 sm:text-4xl">
        {title}
      </h2>

      <p className="mt-4 text-sm leading-7 text-slate-500 sm:text-base">
        {description}
      </p>
    </div>
  );
}

export default LandingPage;
