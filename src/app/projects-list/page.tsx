"use client";

import { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";
import { useTheme } from "@/app/providers/ThemeProvider";
import {
    ExternalLink,
    Link2,
    Copy,
    Check,
    ChevronDown,
    ChevronUp,
    X,
    Lock,
    Eye,
    EyeOff,
    Building2,
    Search,
    Sun,
    Moon,
    FileText,
} from "lucide-react";

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
);

// ---- CONSTANTS ----
const COMPANY_NAME = "Rakvih Private Solutions";
const ACCESS_CODE = "Rakvih@2026";
const ACCESS_SESSION_KEY = "rakvih_projects_unlocked";

const PROJECT_TYPE_OPTIONS = [
    "In-house",
    "Clients",
    "3D Website",
    "E-commerce Website",
    "App & iOS",
    "Demo",
];

// ---- TYPES ----
interface ProjectLink {
    id: string;
    title: string;
    url: string;
    username?: string;
    password?: string;
}

interface ProjectDocument {
    id: string;
    fileName: string;
    storagePath: string;
    url: string;
    title: string;
    description: string;
}

type PlatformCredentialKey = "google" | "hostinger" | "github" | "playstore" | "ios" | "vercel" | "razorpay";
type PlatformLoginMethod = "" | "google" | "rakvih" | "not_specified";
type PlatformAccountType = "" | "rakvih" | "own";

interface PlatformCredential {
    link: string;
    accountId: string;
    password: string;
    loginMethod?: PlatformLoginMethod;
    accountType?: PlatformAccountType;
}

type PlatformCredentialSet = Record<PlatformCredentialKey, PlatformCredential> & {
    env_variables: string;
    documents: ProjectDocument[];
};

const PLATFORM_CREDENTIALS: {
    key: PlatformCredentialKey;
    label: string;
}[] = [
    { key: "google", label: "Google sign-in" },
    { key: "hostinger", label: "Hosting (Hostinger / GoDaddy)" },
    { key: "github", label: "GitHub" },
    { key: "playstore", label: "Google Play Store" },
    { key: "ios", label: "iOS / App Store" },
    { key: "vercel", label: "Vercel" },
    { key: "razorpay", label: "Razorpay" },
];

interface Project {
    id: string;
    name: string;
    short_description: string;
    site_link: string;
    admin_link: string;
    admin_username?: string;
    admin_password?: string;
    links: ProjectLink[];
    project_types: string[];
    platform_credentials?: Partial<PlatformCredentialSet> | null;
    created_at?: string;
}

export default function ProjectsListPage() {
    const { darkMode, toggleTheme } = useTheme();

    const [projects, setProjects] = useState<Project[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [copiedId, setCopiedId] = useState<string | null>(null);

    // Which project card is expanded, and (within it) which sub-sections are open
    const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);
    const [expandedLinkId, setExpandedLinkId] = useState<string | null>(null);
    const [adminCredsOpen, setAdminCredsOpen] = useState(false);

    // --- FILTERING STATE ---
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>("all");

    // --- ACCESS CODE / LOCK SCREEN STATE ---
    const [isUnlocked, setIsUnlocked] = useState(false);
    const [accessCode, setAccessCode] = useState("");
    const [accessError, setAccessError] = useState("");
    const [showAccessCode, setShowAccessCode] = useState(false);

    useEffect(() => {
        try {
            if (sessionStorage.getItem(ACCESS_SESSION_KEY) === "true") {
                setIsUnlocked(true);
            }
        } catch {
            // sessionStorage unavailable — fall back to prompting
        }
    }, []);

    useEffect(() => {
        if (isUnlocked) {
            fetchProjects();
        }
    }, [isUnlocked]);

    const handleUnlock = (e: React.FormEvent) => {
        e.preventDefault();
        if (accessCode === ACCESS_CODE) {
            setIsUnlocked(true);
            setAccessError("");
            try {
                sessionStorage.setItem(ACCESS_SESSION_KEY, "true");
            } catch {
                // ignore storage errors
            }
        } else {
            setAccessError("Incorrect access code. Please try again.");
            setAccessCode("");
        }
    };

    const fetchProjects = async () => {
        try {
            setIsLoading(true);
            const { data, error } = await supabase
                .from("projects")
                .select("*")
                .order("created_at", { ascending: false });
            if (error) throw error;
            setProjects(data || []);
        } catch (err) {
            console.error("Error fetching projects:", err);
        } finally {
            setIsLoading(false);
        }
    };

    // ---- EXPAND / COLLAPSE ----
    const toggleProjectExpand = (id: string) => {
        setExpandedProjectId((prev) => (prev === id ? null : id));
        setExpandedLinkId(null);
        setAdminCredsOpen(false);
    };

    // ---- COPY HELPERS ----
    const copyGeneric = (text: string, keyId: string) => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        setCopiedId(keyId);
        setTimeout(() => setCopiedId(null), 2000);
    };

    const handleCopyLink = (link: ProjectLink, keyId: string) => {
        let textBlock = `*${link.title || "Link"}*\n*URL:* ${link.url}`;
        if (link.username) textBlock += `\n*Username:* ${link.username}`;
        if (link.password) textBlock += `\n*Password:* ${link.password}`;
        navigator.clipboard.writeText(textBlock);
        setCopiedId(keyId);
        setTimeout(() => setCopiedId(null), 2000);
    };

    const handleCopyAdminCreds = (project: Project, keyId: string) => {
        let textBlock = `*Admin Login*\n*URL:* ${project.admin_link}`;
        if (project.admin_username) textBlock += `\n*Username:* ${project.admin_username}`;
        if (project.admin_password) textBlock += `\n*Password:* ${project.admin_password}`;
        navigator.clipboard.writeText(textBlock);
        setCopiedId(keyId);
        setTimeout(() => setCopiedId(null), 2000);
    };

    const handleCopyPlatformCredentials = (
        project: Project,
        key: PlatformCredentialKey,
        label: string,
        keyId: string
    ) => {
        const credentials = project.platform_credentials?.[key];
        if (!credentials) return;

        let textBlock = `*${label}*`;
        const isStore = key === "playstore" || key === "ios";
        const isRakvihHosted =
            (isStore && credentials.accountType === "rakvih") ||
            ((key === "hostinger" || key === "razorpay") && credentials.loginMethod === "rakvih");
        const usesSharedGoogle =
            (key === "hostinger" || key === "razorpay") && credentials.loginMethod === "google";

        if (key !== "google" && (!isStore || credentials.accountType) && credentials.link) {
            textBlock += `\n*Link:* ${credentials.link}`;
        }
        if (key === "hostinger" || key === "razorpay") {
            const signInMethod =
                credentials.loginMethod === "google"
                    ? "Google sign-in"
                    : credentials.loginMethod === "rakvih"
                      ? "Rakvih account"
                      : credentials.loginMethod === "not_specified"
                        ? "Not specified"
                        : "Not preferred";
            textBlock += `\n*Sign-in:* ${signInMethod}`;
        }
        if (credentials.accountType) {
            textBlock += `\n*Account type:* ${credentials.accountType === "rakvih" ? "Rakvih account" : "Own account"}`;
        }
        if (!usesSharedGoogle && !isRakvihHosted) {
            if (credentials.accountId) textBlock += `\n*ID / Email:* ${credentials.accountId}`;
            if (credentials.password) textBlock += `\n*Password:* ${credentials.password}`;
        }
        navigator.clipboard.writeText(textBlock);
        setCopiedId(keyId);
        setTimeout(() => setCopiedId(null), 2000);
    };

    const handleCopyProjectPackage = (project: Project, keyId: string) => {
        let textBlock = `*Project:* ${project.name}\n*Description:* ${project.short_description || "—"}`;
        if (project.project_types?.length) {
            textBlock += `\n*Type:* ${project.project_types.join(", ")}`;
        }
        if (project.site_link) textBlock += `\n*Site:* ${project.site_link}`;
        if (project.admin_link || project.admin_username || project.admin_password) {
            if (project.admin_link) textBlock += `\n*Admin:* ${project.admin_link}`;
            if (project.admin_username) textBlock += `\n*Admin Username:* ${project.admin_username}`;
            if (project.admin_password) textBlock += `\n*Admin Password:* ${project.admin_password}`;
        }
        if (project.links?.length) {
            textBlock += `\n\n*Additional Links:*`;
            project.links.forEach((l) => {
                textBlock += `\n- ${l.title || "Link"}: ${l.url}`;
                if (l.username) textBlock += ` | user: ${l.username}`;
                if (l.password) textBlock += ` | pass: ${l.password}`;
            });
        }
        const documents = project.platform_credentials?.documents || [];
        if (documents.length) {
            textBlock += `\n\n*Project Documents:*`;
            documents.forEach((document) => {
                textBlock += `\n- ${document.title || document.fileName}: ${document.url}`;
                if (document.description) textBlock += ` | ${document.description}`;
            });
        }
        PLATFORM_CREDENTIALS.forEach(({ key, label }) => {
            const credentials = project.platform_credentials?.[key];
            if (
                !credentials?.link &&
                !credentials?.accountId &&
                !credentials?.password &&
                !credentials?.loginMethod &&
                !credentials?.accountType
            ) {
                return;
            }
            textBlock += `\n\n*${label}*`;
            const isStore = key === "playstore" || key === "ios";
            if (key !== "google" && (!isStore || credentials.accountType) && credentials.link) {
                textBlock += `\nLink: ${credentials.link}`;
            }
            if (key === "hostinger" || key === "razorpay") {
                const signInMethod =
                    credentials.loginMethod === "google"
                        ? "Google sign-in"
                        : credentials.loginMethod === "rakvih"
                          ? "Rakvih account"
                          : credentials.loginMethod === "not_specified"
                            ? "Not specified"
                            : "Not preferred";
                textBlock += `\nSign-in: ${signInMethod}`;
            }
            if (credentials.accountType) {
                textBlock += `\nAccount type: ${credentials.accountType === "rakvih" ? "Rakvih account" : "Own account"}`;
            }
            const usesSharedGoogle =
                (key === "hostinger" || key === "razorpay") && credentials.loginMethod === "google";
            const isRakvihHosted =
                (isStore && credentials.accountType === "rakvih") ||
                ((key === "hostinger" || key === "razorpay") && credentials.loginMethod === "rakvih");
            if (!usesSharedGoogle && !isRakvihHosted) {
                if (credentials.accountId) textBlock += `\nID / Email: ${credentials.accountId}`;
                if (credentials.password) textBlock += `\nPassword: ${credentials.password}`;
            }
        });
        const envVariables = project.platform_credentials?.env_variables;
        if (envVariables) textBlock += `\n\n*Environment Variables*\n${envVariables}`;
        navigator.clipboard.writeText(textBlock);
        setCopiedId(keyId);
        setTimeout(() => setCopiedId(null), 2000);
    };

    // ---- FILTERING ----
    const filteredProjects = projects.filter((p) => {
        if (selectedTypeFilter !== "all" && !p.project_types?.includes(selectedTypeFilter)) {
            return false;
        }
        if (searchQuery.trim() !== "") {
            const q = searchQuery.toLowerCase().trim();
            const nameMatch = p.name.toLowerCase().includes(q);
            const descMatch = (p.short_description || "").toLowerCase().includes(q);
            if (!nameMatch && !descMatch) return false;
        }
        return true;
    });

    // ---- SHARED STYLE HELPERS ----
    const cardBg = darkMode
        ? "bg-[#151916] border-white/[0.08]"
        : "bg-white border-slate-200/80";
    const subCardBg = darkMode
        ? "border-white/[0.08] bg-[#0f140d]/80"
        : "border-[#505824]/15 bg-[#f4f7ee]/80";
    const innerTileBg = darkMode
        ? "border-white/[0.06] bg-white/[0.02]"
        : "border-slate-200/70 bg-white";
    const inputBase = darkMode
        ? "bg-[#0d110b] border-white/[0.1] text-white focus:border-[#d4e19c]/70 placeholder-zinc-500"
        : "bg-[#f6f8f1] border-[#505824]/15 text-slate-800 focus:border-[#505824] placeholder-slate-400";
    const labelBase = darkMode ? "text-zinc-400" : "text-slate-500";

    const typeBadge = (type: string) => (
        <span
            key={type}
            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                darkMode
                    ? "bg-[#d4e19c]/10 border-[#d4e19c]/20 text-[#d4e19c]"
                    : "bg-[#edf2e4] border-[#505824]/15 text-[#505824]"
            }`}
        >
            {type}
        </span>
    );

    // ---- LOCK SCREEN (shown until the correct access code is entered) ----
    if (!isUnlocked) {
        return (
            <div
                className={`relative min-h-screen antialiased flex items-center justify-center p-4 transition-colors duration-300 ${
                    darkMode ? "bg-[#0b0f0a] text-zinc-100" : "bg-[#e9eee0] text-slate-900"
                }`}
            >
                <div
                    aria-hidden="true"
                    className="pointer-events-none fixed inset-x-0 top-0 z-20 h-[3px] bg-gradient-to-r from-[#505824] via-[#ffcf0f] to-[#505824]"
                />
                <div
                    aria-hidden="true"
                    className={`pointer-events-none fixed inset-x-0 top-0 h-96 ${
                        darkMode
                            ? "bg-[radial-gradient(ellipse_at_top_right,_rgba(255,207,15,0.08),_transparent_48%),radial-gradient(ellipse_at_top_left,_rgba(163,190,94,0.12),_transparent_55%)]"
                            : "bg-[radial-gradient(ellipse_at_top_right,_rgba(255,207,15,0.18),_transparent_48%),radial-gradient(ellipse_at_top_left,_rgba(80,88,36,0.13),_transparent_55%)]"
                    }`}
                />
                <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label={`Switch to ${darkMode ? "light" : "dark"} mode`}
                    className={`fixed top-4 right-4 z-10 flex h-10 w-10 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                        darkMode
                            ? "border-white/10 bg-[#151916] text-amber-300 hover:bg-white/[0.08]"
                            : "border-slate-200 bg-white text-[#505824] shadow-xs hover:bg-slate-50"
                    }`}
                >
                    {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>

                <div
                    className={`relative w-full max-w-sm border rounded-3xl p-7 shadow-xl transition-colors duration-300 ${cardBg}`}
                >
                    <div className="flex flex-col items-center text-center mb-6">
                        <div
                            className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 border ${
                                darkMode
                                    ? "bg-[#d4e19c]/10 border-[#d4e19c]/25 text-[#d4e19c]"
                                    : "bg-[#edf2e4] border-[#505824]/15 text-[#505824]"
                            }`}
                        >
                            <Building2 className="w-6 h-6" strokeWidth={2.25} />
                        </div>
                        <h1 className={`text-base font-black tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}>
                            {COMPANY_NAME}
                        </h1>
                        <p className={`text-xs font-medium mt-1 ${labelBase}`}>
                            Enter the access code to open Projects.
                        </p>
                    </div>

                    <form onSubmit={handleUnlock} className="space-y-3">
                        <div>
                            <label className={`text-[10px] font-bold uppercase block mb-1 ${labelBase}`}>
                                Access Code
                            </label>
                            <div className="relative">
                                <Lock className={`absolute inset-y-0 left-3 my-auto w-4 h-4 ${labelBase}`} />
                                <input
                                    type={showAccessCode ? "text" : "password"}
                                    autoFocus
                                    placeholder="Enter access code"
                                    value={accessCode}
                                    onChange={(e) => {
                                        setAccessCode(e.target.value);
                                        if (accessError) setAccessError("");
                                    }}
                                    className={`w-full h-11 border rounded-xl pl-9 pr-10 font-semibold text-sm outline-none transition-all ${inputBase}`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowAccessCode((v) => !v)}
                                    className={`absolute inset-y-0 right-3 my-auto flex items-center cursor-pointer ${labelBase}`}
                                    title={showAccessCode ? "Hide code" : "Show code"}
                                >
                                    {showAccessCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                            {accessError && (
                                <p className="text-[11px] font-bold text-rose-500 mt-1.5">{accessError}</p>
                            )}
                        </div>

                        <button
                            type="submit"
                            className="w-full h-11 text-xs font-semibold rounded-xl bg-gradient-to-r from-[#ffcf0f] to-[#f0bc00] text-[#181f10] shadow-[0_6px_18px_rgba(255,207,15,0.28)] cursor-pointer transition-all hover:brightness-105"
                        >
                            Unlock
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div
            className={`relative min-h-screen antialiased p-4 md:p-8 pt-6 space-y-6 transition-colors duration-300 ${
                darkMode ? "bg-[#0b0f0a] text-zinc-100" : "bg-[#e9eee0] text-slate-900"
            }`}
        >
            <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-x-0 top-0 z-20 h-[3px] bg-gradient-to-r from-[#505824] via-[#ffcf0f] to-[#505824]"
            />
            <div
                aria-hidden="true"
                className={`pointer-events-none fixed inset-x-0 top-0 h-96 ${
                    darkMode
                        ? "bg-[radial-gradient(ellipse_at_top_right,_rgba(255,207,15,0.08),_transparent_48%),radial-gradient(ellipse_at_top_left,_rgba(163,190,94,0.12),_transparent_55%)]"
                        : "bg-[radial-gradient(ellipse_at_top_right,_rgba(255,207,15,0.18),_transparent_48%),radial-gradient(ellipse_at_top_left,_rgba(80,88,36,0.13),_transparent_55%)]"
                }`}
            />

            <div className="relative max-w-5xl mx-auto space-y-6">
                {/* HEADER */}
                <div
                    className={`flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 p-5 sm:p-6 rounded-2xl sm:rounded-3xl border shadow-xs transition-colors duration-300 ${cardBg}`}
                >
                    <div className="min-w-0">
                        <span
                            className={`text-[10px] font-bold uppercase tracking-[0.16em] ${
                                darkMode ? "text-[#d4e19c]" : "text-[#505824]"
                            }`}
                        >
                            {COMPANY_NAME}
                        </span>
                        <h1
                            className={`mt-0.5 text-lg sm:text-xl font-black tracking-tight ${
                                darkMode ? "text-white" : "text-slate-900"
                            }`}
                        >
                            Projects Register
                        </h1>
                        <p className={`text-xs font-medium mt-0.5 ${labelBase}`}>
                            Browse every project&apos;s links, platform credentials, documents, and environment details.
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
                        {/* TYPE FILTER */}
                        <div className="relative min-w-[170px] flex-1 sm:flex-initial">
                            <select
                                value={selectedTypeFilter}
                                onChange={(e) => setSelectedTypeFilter(e.target.value)}
                                className={`w-full h-10 px-3 pr-8 text-xs font-bold rounded-xl border appearance-none outline-none cursor-pointer transition-all ${inputBase}`}
                            >
                                <option value="all">All Project Types</option>
                                {PROJECT_TYPE_OPTIONS.map((t) => (
                                    <option key={t} value={t}>
                                        {t}
                                    </option>
                                ))}
                            </select>
                            <div className={`absolute inset-y-0 right-3 flex items-center pointer-events-none ${labelBase}`}>
                                <ChevronDown className="w-3.5 h-3.5" strokeWidth={2.5} />
                            </div>
                        </div>

                        {/* SEARCH */}
                        <div className="relative flex-1 sm:flex-initial min-w-[220px]">
                            <Search className={`absolute inset-y-0 left-3 my-auto w-3.5 h-3.5 pointer-events-none ${labelBase}`} />
                            <input
                                type="text"
                                placeholder="Search project name or description..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className={`w-full h-10 pl-9 pr-8 text-xs font-bold rounded-xl border outline-none transition-all ${inputBase}`}
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute inset-y-0 right-3 flex items-center cursor-pointer"
                                >
                                    <X className={`w-4 h-4 ${labelBase}`} />
                                </button>
                            )}
                        </div>

                        {/* THEME TOGGLE */}
                        <button
                            type="button"
                            onClick={toggleTheme}
                            aria-label={`Switch to ${darkMode ? "light" : "dark"} mode`}
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer self-end sm:self-auto ${
                                darkMode
                                    ? "border-white/10 bg-white/[0.04] text-amber-300 hover:bg-white/[0.09]"
                                    : "border-slate-200 bg-white text-[#505824] hover:bg-slate-50"
                            }`}
                        >
                            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                        </button>
                    </div>
                </div>

                {/* RESULTS COUNT */}
                {!isLoading && (
                    <div className={`px-1 text-[10px] font-bold uppercase tracking-[0.16em] ${labelBase}`}>
                        {filteredProjects.length} project{filteredProjects.length === 1 ? "" : "s"}
                    </div>
                )}

                {/* LIST */}
                <div className="space-y-3">
                    {isLoading ? (
                        <div
                            className={`p-12 text-center text-xs font-bold animate-pulse tracking-wide rounded-2xl sm:rounded-3xl border ${cardBg} ${labelBase}`}
                        >
                            Loading projects...
                        </div>
                    ) : filteredProjects.length === 0 ? (
                        <div
                            className={`p-12 text-center text-xs italic rounded-2xl sm:rounded-3xl border ${cardBg} ${labelBase}`}
                        >
                            No projects found for the selected criteria.
                        </div>
                    ) : (
                        filteredProjects.map((project) => {
                            const isExpanded = expandedProjectId === project.id;
                            const activePlatforms = PLATFORM_CREDENTIALS.filter(({ key }) => {
                                const credentials = project.platform_credentials?.[key];
                                return (
                                    credentials?.accountId ||
                                    credentials?.password ||
                                    (key !== "google" && credentials?.link) ||
                                    credentials?.loginMethod ||
                                    credentials?.accountType
                                );
                            });
                            const documents = project.platform_credentials?.documents || [];
                            const envVariables = project.platform_credentials?.env_variables || "";

                            return (
                                <div
                                    key={project.id}
                                    className={`rounded-2xl sm:rounded-3xl border overflow-hidden shadow-xs transition-colors duration-300 ${cardBg}`}
                                >
                                    {/* CLICKABLE PROJECT HEADER ROW */}
                                    <button
                                        type="button"
                                        onClick={() => toggleProjectExpand(project.id)}
                                        className={`w-full flex items-center justify-between gap-4 text-left px-5 sm:px-6 py-4 cursor-pointer transition-colors ${
                                            darkMode ? "hover:bg-white/[0.025]" : "hover:bg-[#f4f7ee]"
                                        }`}
                                    >
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span
                                                    className={`font-black text-sm sm:text-base truncate ${
                                                        darkMode ? "text-white" : "text-slate-900"
                                                    }`}
                                                >
                                                    {project.name}
                                                </span>
                                                {project.links?.length ? (
                                                    <span
                                                        className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                                                            darkMode
                                                                ? "bg-white/[0.03] border-white/[0.08] text-zinc-400"
                                                                : "bg-slate-100 border-slate-200 text-slate-600"
                                                        }`}
                                                    >
                                                        <Link2 className="w-2.5 h-2.5" />
                                                        {project.links.length}
                                                    </span>
                                                ) : null}
                                                {documents.length > 0 && (
                                                    <span
                                                        className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                                                            darkMode
                                                                ? "bg-white/[0.03] border-white/[0.08] text-zinc-400"
                                                                : "bg-slate-100 border-slate-200 text-slate-600"
                                                        }`}
                                                    >
                                                        <FileText className="w-2.5 h-2.5" />
                                                        {documents.length}
                                                    </span>
                                                )}
                                            </div>
                                            <p className={`text-xs font-medium mt-0.5 line-clamp-1 ${labelBase}`}>
                                                {project.short_description || "No description"}
                                            </p>
                                            {project.project_types?.length ? (
                                                <div className="flex flex-wrap gap-1 mt-2">
                                                    {project.project_types.map((t) => typeBadge(t))}
                                                </div>
                                            ) : null}
                                        </div>
                                        <div
                                            className={`shrink-0 w-9 h-9 rounded-xl flex items-center justify-center border transition-colors ${
                                                darkMode
                                                    ? "bg-white/[0.03] border-white/[0.08] text-zinc-400"
                                                    : "bg-[#f2f5ea] border-[#505824]/15 text-[#505824]"
                                            }`}
                                        >
                                            {isExpanded ? (
                                                <ChevronUp className="w-4 h-4" strokeWidth={2.5} />
                                            ) : (
                                                <ChevronDown className="w-4 h-4" strokeWidth={2.5} />
                                            )}
                                        </div>
                                    </button>

                                    {/* EXPANDED DETAILS */}
                                    {isExpanded && (
                                        <div
                                            className={`px-5 sm:px-6 pb-6 pt-5 space-y-5 border-t ${
                                                darkMode ? "border-white/[0.08]" : "border-slate-200/80"
                                            }`}
                                        >
                                            {/* TOP ACTION BAR */}
                                            <div className="flex flex-wrap items-center justify-between gap-2.5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    {project.site_link && (
                                                        <a
                                                            href={project.site_link}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className={`h-9 px-3.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
                                                                darkMode
                                                                    ? "border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.09]"
                                                                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                                            }`}
                                                        >
                                                            <ExternalLink className="w-3.5 h-3.5" /> Open Site
                                                        </a>
                                                    )}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => handleCopyProjectPackage(project, `pkg-${project.id}`)}
                                                    className={`h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                                                        copiedId === `pkg-${project.id}`
                                                            ? "bg-[#edf2e4] dark:bg-[#d4e19c]/20 border border-[#505824]/30 dark:border-[#d4e19c]/35 text-[#505824] dark:text-[#d4e19c]"
                                                            : darkMode
                                                                ? "bg-[#d4e19c] text-[#181f10] hover:bg-[#e1ecaf]"
                                                                : "bg-[#505824] text-white hover:bg-[#3f461b]"
                                                    }`}
                                                >
                                                    {copiedId === `pkg-${project.id}` ? (
                                                        <>
                                                            <Check className="w-3.5 h-3.5" /> Package Copied
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Copy className="w-3.5 h-3.5" /> Copy Full Package
                                                        </>
                                                    )}
                                                </button>
                                            </div>

                                            {/* ACCESS & LINKS */}
                                            {(project.site_link || project.admin_link) && (
                                                <section className="space-y-2.5">
                                                    <h4 className={`text-[10px] font-bold uppercase tracking-[0.16em] ${labelBase}`}>
                                                        Access &amp; Links
                                                    </h4>
                                                    <div className="grid grid-cols-1 gap-3">
                                                        {project.site_link && (
                                                            <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 ${subCardBg}`}>
                                                                <div className="min-w-0 flex-1">
                                                                    <span className={`block text-[9px] font-bold uppercase tracking-wider ${labelBase}`}>
                                                                        Live Site URL
                                                                    </span>
                                                                    <a
                                                                        href={project.site_link}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className={`mt-0.5 block truncate font-mono text-xs font-semibold hover:underline ${
                                                                            darkMode ? "text-[#d4e19c]" : "text-[#505824]"
                                                                        }`}
                                                                    >
                                                                        {project.site_link}
                                                                    </a>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => copyGeneric(project.site_link, `site-${project.id}`)}
                                                                    className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                                                                        darkMode
                                                                            ? "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09]"
                                                                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                                                    }`}
                                                                >
                                                                    {copiedId === `site-${project.id}` ? (
                                                                        <><Check className="h-3 w-3 text-[#505824] dark:text-[#d4e19c]" /> Copied</>
                                                                    ) : (
                                                                        <><Copy className="h-3 w-3" /> Copy</>
                                                                    )}
                                                                </button>
                                                            </div>
                                                        )}

                                                        {project.admin_link && (
                                                            <div className={`overflow-hidden rounded-2xl border ${subCardBg}`}>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setAdminCredsOpen(!adminCredsOpen)}
                                                                    className={`flex h-11 w-full items-center justify-between px-4 text-left transition-colors cursor-pointer ${
                                                                        darkMode ? "hover:bg-white/[0.03]" : "hover:bg-white/70"
                                                                    }`}
                                                                >
                                                                    <span className="flex min-w-0 items-center gap-2 text-xs font-bold">
                                                                        <ExternalLink className={`h-3.5 w-3.5 shrink-0 ${darkMode ? "text-[#d4e19c]" : "text-[#505824]"}`} />
                                                                        <span className="truncate">Admin Panel Credentials</span>
                                                                    </span>
                                                                    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${labelBase}`}>
                                                                        {adminCredsOpen ? "Hide" : "Reveal"}
                                                                        {adminCredsOpen ? (
                                                                            <ChevronUp className="h-3.5 w-3.5" />
                                                                        ) : (
                                                                            <ChevronDown className="h-3.5 w-3.5" />
                                                                        )}
                                                                    </span>
                                                                </button>
                                                                {adminCredsOpen && (
                                                                    <div
                                                                        className={`space-y-3 border-t p-4 ${
                                                                            darkMode ? "border-white/[0.08]" : "border-slate-200/80 bg-white"
                                                                        }`}
                                                                    >
                                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                                            <div className="min-w-0 flex-1">
                                                                                <span className={`block text-[9px] font-bold uppercase tracking-wider ${labelBase}`}>
                                                                                    Admin URL
                                                                                </span>
                                                                                <a
                                                                                    href={project.admin_link}
                                                                                    target="_blank"
                                                                                    rel="noopener noreferrer"
                                                                                    className={`mt-0.5 block break-all font-mono text-xs font-semibold hover:underline ${
                                                                                        darkMode ? "text-[#d4e19c]" : "text-[#505824]"
                                                                                    }`}
                                                                                >
                                                                                    {project.admin_link}
                                                                                </a>
                                                                            </div>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleCopyAdminCreds(project, `admin-creds-${project.id}`)}
                                                                                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-bold transition-colors cursor-pointer ${
                                                                                    copiedId === `admin-creds-${project.id}`
                                                                                        ? "border-[#505824]/30 bg-[#edf2e4] text-[#505824] dark:border-[#d4e19c]/35 dark:bg-[#d4e19c]/15 dark:text-[#d4e19c]"
                                                                                        : darkMode
                                                                                            ? "border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.09]"
                                                                                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                                                                                }`}
                                                                            >
                                                                                {copiedId === `admin-creds-${project.id}` ? (
                                                                                    <><Check className="h-3 w-3" /> Copied</>
                                                                                ) : (
                                                                                    <><Copy className="h-3 w-3" /> Copy Admin Login</>
                                                                                )}
                                                                            </button>
                                                                        </div>
                                                                        {(project.admin_username || project.admin_password) && (
                                                                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                                                                {project.admin_username && (
                                                                                    <div className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${innerTileBg}`}>
                                                                                        <div className="min-w-0 flex-1">
                                                                                            <span className={`block text-[9px] font-bold uppercase ${labelBase}`}>
                                                                                                Username
                                                                                            </span>
                                                                                            <span className="mt-0.5 block truncate font-mono text-xs font-bold">
                                                                                                {project.admin_username}
                                                                                            </span>
                                                                                        </div>
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => copyGeneric(project.admin_username || "", `admin-user-${project.id}`)}
                                                                                            title="Copy username"
                                                                                            className={`shrink-0 rounded-lg p-1.5 transition-colors cursor-pointer ${
                                                                                                darkMode ? "text-zinc-400 hover:bg-white/[0.08] hover:text-white" : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                                                                            }`}
                                                                                        >
                                                                                            {copiedId === `admin-user-${project.id}` ? (
                                                                                                <Check className="h-3.5 w-3.5 text-[#505824] dark:text-[#d4e19c]" />
                                                                                            ) : (
                                                                                                <Copy className="h-3.5 w-3.5" />
                                                                                            )}
                                                                                        </button>
                                                                                    </div>
                                                                                )}
                                                                                {project.admin_password && (
                                                                                    <div className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${innerTileBg}`}>
                                                                                        <div className="min-w-0 flex-1">
                                                                                            <span className={`block text-[9px] font-bold uppercase ${labelBase}`}>
                                                                                                Password
                                                                                            </span>
                                                                                            <span className="mt-0.5 block truncate font-mono text-xs font-bold text-[#505824] dark:text-[#d4e19c]">
                                                                                                {project.admin_password}
                                                                                            </span>
                                                                                        </div>
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => copyGeneric(project.admin_password || "", `admin-pass-${project.id}`)}
                                                                                            title="Copy password"
                                                                                            className={`shrink-0 rounded-lg p-1.5 transition-colors cursor-pointer ${
                                                                                                darkMode ? "text-zinc-400 hover:bg-white/[0.08] hover:text-white" : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                                                                            }`}
                                                                                        >
                                                                                            {copiedId === `admin-pass-${project.id}` ? (
                                                                                                <Check className="h-3.5 w-3.5 text-[#505824] dark:text-[#d4e19c]" />
                                                                                            ) : (
                                                                                                <Copy className="h-3.5 w-3.5" />
                                                                                            )}
                                                                                        </button>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </section>
                                            )}

                                            {/* PLATFORM ACCOUNTS (2-COLUMN ALIGNED GRID) */}
                                            {activePlatforms.length > 0 && (
                                                <section className="space-y-2.5">
                                                    <h4 className={`text-[10px] font-bold uppercase tracking-[0.16em] ${labelBase}`}>
                                                        Platform Accounts ({activePlatforms.length})
                                                    </h4>
                                                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                                        {activePlatforms.map(({ key, label }) => {
                                                            const credentials = project.platform_credentials?.[key];
                                                            if (!credentials) return null;
                                                            const isStore = key === "playstore" || key === "ios";
                                                            const isRakvihHosted =
                                                                (isStore && credentials.accountType === "rakvih") ||
                                                                ((key === "hostinger" || key === "razorpay") &&
                                                                    credentials.loginMethod === "rakvih");
                                                            const usesSharedGoogle =
                                                                (key === "hostinger" || key === "razorpay") &&
                                                                credentials.loginMethod === "google";
                                                            const showLink = key !== "google" && (!isStore || Boolean(credentials.accountType));

                                                            return (
                                                                <div
                                                                    key={key}
                                                                    className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 ${subCardBg}`}
                                                                >
                                                                    <div className="space-y-2.5">
                                                                        <div className="flex items-start justify-between gap-2">
                                                                            <div className="min-w-0">
                                                                                <h5 className={`text-xs font-black tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}>
                                                                                    {label}
                                                                                </h5>
                                                                                {(key === "hostinger" || key === "razorpay") && (
                                                                                    <span
                                                                                        className={`mt-1 inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                                                                            darkMode
                                                                                                ? "bg-[#d4e19c]/10 text-[#d4e19c]"
                                                                                                : "bg-[#edf2e4] text-[#505824]"
                                                                                        }`}
                                                                                    >
                                                                                        Sign-in:{" "}
                                                                                        {credentials.loginMethod === "google"
                                                                                            ? "Google sign-in"
                                                                                            : credentials.loginMethod === "rakvih"
                                                                                              ? "Rakvih account"
                                                                                              : credentials.loginMethod === "not_specified"
                                                                                                ? "Not specified"
                                                                                                : "Not preferred"}
                                                                                    </span>
                                                                                )}
                                                                                {isStore && credentials.accountType && (
                                                                                    <span
                                                                                        className={`mt-1 inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                                                                            darkMode
                                                                                                ? "bg-[#d4e19c]/10 text-[#d4e19c]"
                                                                                                : "bg-[#edf2e4] text-[#505824]"
                                                                                        }`}
                                                                                    >
                                                                                        Account:{" "}
                                                                                        {credentials.accountType === "rakvih" ? "Rakvih account" : "Own account"}
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    handleCopyPlatformCredentials(
                                                                                        project,
                                                                                        key,
                                                                                        label,
                                                                                        `${project.id}-${key}-creds`
                                                                                    )
                                                                                }
                                                                                className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[10px] font-bold transition-colors cursor-pointer ${
                                                                                    copiedId === `${project.id}-${key}-creds`
                                                                                        ? "border-[#505824]/30 bg-[#edf2e4] text-[#505824] dark:border-[#d4e19c]/35 dark:bg-[#d4e19c]/15 dark:text-[#d4e19c]"
                                                                                        : darkMode
                                                                                            ? "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09]"
                                                                                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                                                                }`}
                                                                            >
                                                                                {copiedId === `${project.id}-${key}-creds` ? (
                                                                                    <><Check className="h-3 w-3" /> Copied</>
                                                                                ) : (
                                                                                    <><Copy className="h-3 w-3" /> Copy</>
                                                                                )}
                                                                            </button>
                                                                        </div>

                                                                        {showLink && credentials.link && (
                                                                            <div className={`rounded-xl border px-3 py-2 ${innerTileBg}`}>
                                                                                <span className={`block text-[9px] font-bold uppercase ${labelBase}`}>
                                                                                    Link
                                                                                </span>
                                                                                <a
                                                                                    href={credentials.link}
                                                                                    target="_blank"
                                                                                    rel="noopener noreferrer"
                                                                                    className={`mt-0.5 block break-all font-mono text-[11px] font-semibold hover:underline ${
                                                                                        darkMode ? "text-[#d4e19c]" : "text-[#505824]"
                                                                                    }`}
                                                                                >
                                                                                    {credentials.link}
                                                                                </a>
                                                                            </div>
                                                                        )}

                                                                        {!usesSharedGoogle && !isRakvihHosted && (credentials.accountId || credentials.password) && (
                                                                            <div className="space-y-2">
                                                                                {credentials.accountId && (
                                                                                    <div className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${innerTileBg}`}>
                                                                                        <div className="min-w-0 flex-1">
                                                                                            <span className={`block text-[9px] font-bold uppercase ${labelBase}`}>
                                                                                                ID / Email
                                                                                            </span>
                                                                                            <span className="mt-0.5 block truncate font-mono text-xs font-bold">
                                                                                                {credentials.accountId}
                                                                                            </span>
                                                                                        </div>
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => copyGeneric(credentials.accountId, `${project.id}-${key}-id`)}
                                                                                            title="Copy ID / Email"
                                                                                            className={`shrink-0 rounded-lg p-1.5 transition-colors cursor-pointer ${
                                                                                                darkMode ? "text-zinc-400 hover:bg-white/[0.08] hover:text-white" : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                                                                            }`}
                                                                                        >
                                                                                            {copiedId === `${project.id}-${key}-id` ? (
                                                                                                <Check className="h-3.5 w-3.5 text-[#505824] dark:text-[#d4e19c]" />
                                                                                            ) : (
                                                                                                <Copy className="h-3.5 w-3.5" />
                                                                                            )}
                                                                                        </button>
                                                                                    </div>
                                                                                )}
                                                                                {credentials.password && (
                                                                                    <div className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${innerTileBg}`}>
                                                                                        <div className="min-w-0 flex-1">
                                                                                            <span className={`block text-[9px] font-bold uppercase ${labelBase}`}>
                                                                                                Password
                                                                                            </span>
                                                                                            <span className="mt-0.5 block truncate font-mono text-xs font-bold text-[#505824] dark:text-[#d4e19c]">
                                                                                                {credentials.password}
                                                                                            </span>
                                                                                        </div>
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => copyGeneric(credentials.password, `${project.id}-${key}-pass`)}
                                                                                            title="Copy password"
                                                                                            className={`shrink-0 rounded-lg p-1.5 transition-colors cursor-pointer ${
                                                                                                darkMode ? "text-zinc-400 hover:bg-white/[0.08] hover:text-white" : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                                                                            }`}
                                                                                        >
                                                                                            {copiedId === `${project.id}-${key}-pass` ? (
                                                                                                <Check className="h-3.5 w-3.5 text-[#505824] dark:text-[#d4e19c]" />
                                                                                            ) : (
                                                                                                <Copy className="h-3.5 w-3.5" />
                                                                                            )}
                                                                                        </button>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </section>
                                            )}

                                            {/* PROJECT DOCUMENTS */}
                                            {documents.length > 0 && (
                                                <section className="space-y-2.5">
                                                    <h4 className={`text-[10px] font-bold uppercase tracking-[0.16em] ${labelBase}`}>
                                                        Project Documents ({documents.length})
                                                    </h4>
                                                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                                        {documents.map((document) => (
                                                            <a
                                                                key={document.id}
                                                                href={document.url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className={`group flex items-start justify-between gap-3 rounded-2xl border p-3.5 transition-colors ${
                                                                    darkMode
                                                                        ? "border-white/[0.08] bg-[#0f140d]/80 hover:border-[#d4e19c]/40"
                                                                        : "border-[#505824]/15 bg-[#f4f7ee]/80 hover:border-[#505824]/40 hover:bg-white"
                                                                }`}
                                                            >
                                                                <div className="min-w-0 flex-1">
                                                                    <p
                                                                        className={`truncate text-xs font-bold group-hover:underline ${
                                                                            darkMode ? "text-[#d4e19c]" : "text-[#505824]"
                                                                        }`}
                                                                    >
                                                                        {document.title || document.fileName}
                                                                    </p>
                                                                    {document.description && (
                                                                        <p className={`mt-1 line-clamp-2 text-[11px] ${darkMode ? "text-zinc-400" : "text-slate-600"}`}>
                                                                            {document.description}
                                                                        </p>
                                                                    )}
                                                                    <p className={`mt-1 truncate font-mono text-[10px] ${labelBase}`}>
                                                                        {document.fileName}
                                                                    </p>
                                                                </div>
                                                                <ExternalLink className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${labelBase}`} />
                                                            </a>
                                                        ))}
                                                    </div>
                                                </section>
                                            )}

                                            {/* ENVIRONMENT VARIABLES */}
                                            {envVariables && (
                                                <section className="space-y-2.5">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <h4 className={`text-[10px] font-bold uppercase tracking-[0.16em] ${labelBase}`}>
                                                            Environment Variables
                                                        </h4>
                                                        <button
                                                            type="button"
                                                            onClick={() => copyGeneric(envVariables, `env-${project.id}`)}
                                                            className={`inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[10px] font-bold transition-colors cursor-pointer ${
                                                                copiedId === `env-${project.id}`
                                                                    ? "border-[#505824]/30 bg-[#edf2e4] text-[#505824] dark:border-[#d4e19c]/35 dark:bg-[#d4e19c]/15 dark:text-[#d4e19c]"
                                                                    : darkMode
                                                                        ? "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09]"
                                                                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                                            }`}
                                                        >
                                                            {copiedId === `env-${project.id}` ? (
                                                                <><Check className="h-3 w-3" /> Copied</>
                                                            ) : (
                                                                <><Copy className="h-3 w-3" /> Copy Env</>
                                                            )}
                                                        </button>
                                                    </div>
                                                    <pre
                                                        className={`max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-2xl border p-4 font-mono text-xs leading-relaxed ${
                                                            darkMode
                                                                ? "border-white/[0.08] bg-[#0d110b] text-zinc-300"
                                                                : "border-[#505824]/15 bg-[#f4f7ee] text-slate-700"
                                                        }`}
                                                    >
                                                        {envVariables}
                                                    </pre>
                                                </section>
                                            )}

                                            {/* ADDITIONAL LINKS */}
                                            <section className="space-y-2.5">
                                                <h4 className={`text-[10px] font-bold uppercase tracking-[0.16em] ${labelBase}`}>
                                                    Additional Links ({project.links?.length || 0})
                                                </h4>
                                                {!project.links || project.links.length === 0 ? (
                                                    <div
                                                        className={`rounded-2xl border border-dashed px-4 py-4 text-center text-xs ${
                                                            darkMode
                                                                ? "border-white/[0.08] text-zinc-500"
                                                                : "border-slate-200 text-slate-400"
                                                        }`}
                                                    >
                                                        No additional links added for this project.
                                                    </div>
                                                ) : (
                                                    <div className="space-y-2">
                                                        {project.links.map((link) => {
                                                            const isOpen = expandedLinkId === link.id;
                                                            const hasCreds = Boolean(link.username || link.password);
                                                            return (
                                                                <div key={link.id} className={`overflow-hidden rounded-2xl border ${subCardBg}`}>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setExpandedLinkId(isOpen ? null : link.id)}
                                                                        className={`flex h-11 w-full items-center justify-between gap-3 px-4 text-left transition-colors cursor-pointer ${
                                                                            darkMode ? "hover:bg-white/[0.03]" : "hover:bg-white/70"
                                                                        }`}
                                                                    >
                                                                        <div className="flex min-w-0 items-center gap-2">
                                                                            <Link2 className={`h-3.5 w-3.5 shrink-0 ${darkMode ? "text-[#d4e19c]" : "text-[#505824]"}`} />
                                                                            <span className="truncate text-xs font-bold">
                                                                                {link.title || "Untitled Link"}
                                                                            </span>
                                                                            {hasCreds && (
                                                                                <span
                                                                                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                                                                        darkMode
                                                                                            ? "bg-white/[0.06] text-zinc-400"
                                                                                            : "bg-slate-200/70 text-slate-600"
                                                                                    }`}
                                                                                >
                                                                                    Credentials
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        {isOpen ? (
                                                                            <ChevronUp className={`h-3.5 w-3.5 shrink-0 ${labelBase}`} />
                                                                        ) : (
                                                                            <ChevronDown className={`h-3.5 w-3.5 shrink-0 ${labelBase}`} />
                                                                        )}
                                                                    </button>
                                                                    {isOpen && (
                                                                        <div
                                                                            className={`space-y-3 border-t p-4 ${
                                                                                darkMode ? "border-white/[0.08]" : "border-slate-200/80 bg-white"
                                                                            }`}
                                                                        >
                                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                                <div className="min-w-0 flex-1">
                                                                                    <span className={`block text-[9px] font-bold uppercase ${labelBase}`}>
                                                                                        URL
                                                                                    </span>
                                                                                    <a
                                                                                        href={link.url}
                                                                                        target="_blank"
                                                                                        rel="noopener noreferrer"
                                                                                        className={`mt-0.5 block break-all font-mono text-xs font-semibold hover:underline ${
                                                                                            darkMode ? "text-[#d4e19c]" : "text-[#505824]"
                                                                                        }`}
                                                                                    >
                                                                                        {link.url}
                                                                                    </a>
                                                                                </div>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handleCopyLink(link, link.id)}
                                                                                    className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-bold transition-colors cursor-pointer ${
                                                                                        copiedId === link.id
                                                                                            ? "border-[#505824]/30 bg-[#edf2e4] text-[#505824] dark:border-[#d4e19c]/35 dark:bg-[#d4e19c]/15 dark:text-[#d4e19c]"
                                                                                            : darkMode
                                                                                                ? "border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.09]"
                                                                                                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                                                                                    }`}
                                                                                >
                                                                                    {copiedId === link.id ? (
                                                                                        <><Check className="h-3 w-3" /> Copied</>
                                                                                    ) : (
                                                                                        <><Copy className="h-3 w-3" /> Copy{hasCreds ? " All" : ""}</>
                                                                                    )}
                                                                                </button>
                                                                            </div>
                                                                            {hasCreds && (
                                                                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                                                                    {link.username && (
                                                                                        <div className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${innerTileBg}`}>
                                                                                            <div className="min-w-0 flex-1">
                                                                                                <span className={`block text-[9px] font-bold uppercase ${labelBase}`}>
                                                                                                    Username
                                                                                                </span>
                                                                                                <span className="mt-0.5 block truncate font-mono text-xs font-bold">
                                                                                                    {link.username}
                                                                                                </span>
                                                                                            </div>
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => copyGeneric(link.username || "", `link-user-${link.id}`)}
                                                                                                title="Copy username"
                                                                                                className={`shrink-0 rounded-lg p-1.5 transition-colors cursor-pointer ${
                                                                                                    darkMode ? "text-zinc-400 hover:bg-white/[0.08] hover:text-white" : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                                                                                }`}
                                                                                            >
                                                                                                {copiedId === `link-user-${link.id}` ? (
                                                                                                    <Check className="h-3.5 w-3.5 text-[#505824] dark:text-[#d4e19c]" />
                                                                                                ) : (
                                                                                                    <Copy className="h-3.5 w-3.5" />
                                                                                                )}
                                                                                            </button>
                                                                                        </div>
                                                                                    )}
                                                                                    {link.password && (
                                                                                        <div className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${innerTileBg}`}>
                                                                                            <div className="min-w-0 flex-1">
                                                                                                <span className={`block text-[9px] font-bold uppercase ${labelBase}`}>
                                                                                                    Password
                                                                                                </span>
                                                                                                <span className="mt-0.5 block truncate font-mono text-xs font-bold text-[#505824] dark:text-[#d4e19c]">
                                                                                                    {link.password}
                                                                                                </span>
                                                                                            </div>
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => copyGeneric(link.password || "", `link-pass-${link.id}`)}
                                                                                                title="Copy password"
                                                                                                className={`shrink-0 rounded-lg p-1.5 transition-colors cursor-pointer ${
                                                                                                    darkMode ? "text-zinc-400 hover:bg-white/[0.08] hover:text-white" : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                                                                                }`}
                                                                                            >
                                                                                                {copiedId === `link-pass-${link.id}` ? (
                                                                                                    <Check className="h-3.5 w-3.5 text-[#505824] dark:text-[#d4e19c]" />
                                                                                                ) : (
                                                                                                    <Copy className="h-3.5 w-3.5" />
                                                                                                )}
                                                                                            </button>
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </section>
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
        </div>
    );
}
