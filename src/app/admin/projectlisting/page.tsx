"use client";

import { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import { useTheme } from "@/app/providers/ThemeProvider";
import {
    Plus,
    Pencil,
    Trash2,
    Eye,
    ExternalLink,
    Link2,
    Copy,
    Check,
    ChevronDown,
    ChevronUp,
    X,
} from "lucide-react";

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
);

// ---- CONSTANTS ----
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
    linkLabel: string;
    idLabel: string;
    linkPlaceholder: string;
}[] = [
    {
        key: "google",
        label: "Google sign-in",
        linkLabel: "",
        idLabel: "Gmail ID / Email",
        linkPlaceholder: "",
    },
    {
        key: "hostinger",
        label: "Hosting (Hostinger / GoDaddy)",
        linkLabel: "Hosting Control Panel Link",
        idLabel: "Account ID / Email",
        linkPlaceholder: "Hostinger or GoDaddy login URL",
    },
    {
        key: "github",
        label: "GitHub",
        linkLabel: "Repository Link",
        idLabel: "GitHub ID / Email",
        linkPlaceholder: "https://github.com/account/repository",
    },
    {
        key: "playstore",
        label: "Google Play Store",
        linkLabel: "Play Console / App Link",
        idLabel: "Developer Account ID / Email",
        linkPlaceholder: "https://play.google.com/console",
    },
    {
        key: "ios",
        label: "iOS / App Store",
        linkLabel: "App Store Connect / App Link",
        idLabel: "Apple ID / Email",
        linkPlaceholder: "https://appstoreconnect.apple.com",
    },
    {
        key: "vercel",
        label: "Vercel",
        linkLabel: "Project / Dashboard Link",
        idLabel: "Account ID / Email",
        linkPlaceholder: "https://vercel.com/dashboard",
    },
    {
        key: "razorpay",
        label: "Razorpay",
        linkLabel: "Dashboard / Payment Link",
        idLabel: "Account ID / Email",
        linkPlaceholder: "https://dashboard.razorpay.com",
    },
];

const emptyPlatformCredentials: PlatformCredentialSet = {
    google: { link: "", accountId: "", password: "" },
    hostinger: { link: "", accountId: "", password: "" },
    github: { link: "", accountId: "", password: "" },
    playstore: { link: "", accountId: "", password: "" },
    ios: { link: "", accountId: "", password: "" },
    vercel: { link: "", accountId: "", password: "" },
    razorpay: { link: "", accountId: "", password: "" },
    env_variables: "",
    documents: [],
};

const normalizePlatformCredentials = (
    credentials?: Partial<PlatformCredentialSet> | null
): PlatformCredentialSet => ({
    google: { ...emptyPlatformCredentials.google, ...credentials?.google },
    hostinger: {
        ...emptyPlatformCredentials.hostinger,
        ...credentials?.hostinger,
        loginMethod: credentials?.hostinger?.loginMethod || "",
    },
    github: { ...emptyPlatformCredentials.github, ...credentials?.github },
    playstore: {
        ...emptyPlatformCredentials.playstore,
        ...credentials?.playstore,
        accountType: credentials?.playstore?.accountType || "",
    },
    ios: {
        ...emptyPlatformCredentials.ios,
        ...credentials?.ios,
        accountType: credentials?.ios?.accountType || "",
    },
    vercel: { ...emptyPlatformCredentials.vercel, ...credentials?.vercel },
    razorpay: { ...emptyPlatformCredentials.razorpay, ...credentials?.razorpay },
    env_variables: credentials?.env_variables || "",
    documents: credentials?.documents || [],
});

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

interface ProjectFormData {
    id: string;
    name: string;
    short_description: string;
    site_link: string;
    admin_link: string;
    admin_username: string;
    admin_password: string;
    links: ProjectLink[];
    project_types: string[];
    platform_credentials: PlatformCredentialSet;
}

const emptyForm: ProjectFormData = {
    id: "",
    name: "",
    short_description: "",
    site_link: "",
    admin_link: "",
    admin_username: "",
    admin_password: "",
    links: [],
    project_types: [],
    platform_credentials: emptyPlatformCredentials,
};

const emptyLinkDraft: ProjectLink = {
    id: "",
    title: "",
    url: "",
    username: "",
    password: "",
};

const makeId = () =>
    typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function ProjectsPage() {
    const { darkMode } = useTheme();

    const [projects, setProjects] = useState<Project[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isViewModalOpen, setIsViewModalOpen] = useState(false);
    const [selectedProject, setSelectedProject] = useState<Project | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isUploadingDocuments, setIsUploadingDocuments] = useState(false);
    const [persistedDocumentPaths, setPersistedDocumentPaths] = useState<string[]>([]);
    const [pendingDocumentDeletions, setPendingDocumentDeletions] = useState<string[]>([]);

    const [formData, setFormData] = useState<ProjectFormData>(emptyForm);
    const documentInputRef = useRef<HTMLInputElement>(null);

    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [expandedLinkId, setExpandedLinkId] = useState<string | null>(null);
    const [adminCredsOpen, setAdminCredsOpen] = useState(false);

    // --- LINK POPUP STATE (add/edit a single link on top of the project modal) ---
    const [isLinkPopupOpen, setIsLinkPopupOpen] = useState(false);
    const [linkDraft, setLinkDraft] = useState<ProjectLink>(emptyLinkDraft);
    const [editingLinkIndex, setEditingLinkIndex] = useState<number | null>(null);

    // --- FILTERING STATE ---
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>("all");

    useEffect(() => {
        fetchProjects();
    }, []);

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

    // ---- FORM HELPERS ----
    const toggleProjectType = (type: string) => {
        setFormData((prev) => {
            const has = prev.project_types.includes(type);
            return {
                ...prev,
                project_types: has
                    ? prev.project_types.filter((t) => t !== type)
                    : [...prev.project_types, type],
            };
        });
    };

    const removeLinkRow = (id: string) => {
        setFormData((prev) => ({
            ...prev,
            links: prev.links.filter((l) => l.id !== id),
        }));
    };

    // ---- LINK POPUP HELPERS ----
    const openAddLinkPopup = () => {
        setLinkDraft({ ...emptyLinkDraft, id: makeId() });
        setEditingLinkIndex(null);
        setIsLinkPopupOpen(true);
    };

    const openEditLinkPopup = (link: ProjectLink, index: number) => {
        setLinkDraft({ ...link });
        setEditingLinkIndex(index);
        setIsLinkPopupOpen(true);
    };

    const closeLinkPopup = () => {
        setIsLinkPopupOpen(false);
        setLinkDraft(emptyLinkDraft);
        setEditingLinkIndex(null);
    };

    const updateLinkDraft = (field: keyof ProjectLink, value: string) => {
        setLinkDraft((prev) => ({ ...prev, [field]: value }));
    };

    const updatePlatformCredential = (
        key: PlatformCredentialKey,
        field: keyof PlatformCredential,
        value: string
    ) => {
        const platformUpdate: Partial<PlatformCredential> = { [field]: value };
        if (
            (key === "hostinger" || key === "razorpay") &&
            field === "loginMethod" &&
            (value === "google" || value === "rakvih")
        ) {
            platformUpdate.accountId = "";
            platformUpdate.password = "";
        }
        if (
            (key === "hostinger" || key === "razorpay") &&
            (field === "accountId" || field === "password") &&
            value.trim()
        ) {
            platformUpdate.loginMethod = "";
        }
        if ((key === "playstore" || key === "ios") && field === "accountType" && value === "rakvih") {
            platformUpdate.accountId = "";
            platformUpdate.password = "";
        }

        setFormData((prev) => ({
            ...prev,
            platform_credentials: {
                ...prev.platform_credentials,
                [key]: {
                    ...prev.platform_credentials[key],
                    ...platformUpdate,
                },
            },
        }));
    };

    const updateEnvironmentVariables = (value: string) => {
        setFormData((prev) => ({
            ...prev,
            platform_credentials: {
                ...prev.platform_credentials,
                env_variables: value,
            },
        }));
    };

    const handleProjectDocumentUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.target.files || []);
        if (!files.length) return;

        setIsUploadingDocuments(true);
        const uploadedDocuments: ProjectDocument[] = [];
        const uploadErrors: string[] = [];

        try {
            for (const file of files) {
                try {
                    const safeFileName = file.name.replace(/[^\w.-]/g, "_");
                    const storagePath = `project-listing/${makeId()}-${safeFileName}`;
                    const { error } = await supabase.storage
                        .from("project-docs")
                        .upload(storagePath, file, { contentType: file.type || undefined });

                    if (error) throw error;

                    const { data } = supabase.storage.from("project-docs").getPublicUrl(storagePath);
                    uploadedDocuments.push({
                        id: makeId(),
                        fileName: file.name,
                        storagePath,
                        url: data.publicUrl,
                        title: "",
                        description: "",
                    });
                } catch (error) {
                    uploadErrors.push(
                        `${file.name}: ${error instanceof Error ? error.message : "Unexpected upload error."}`
                    );
                }
            }

            if (uploadedDocuments.length) {
                setFormData((prev) => ({
                    ...prev,
                    platform_credentials: {
                        ...prev.platform_credentials,
                        documents: [...prev.platform_credentials.documents, ...uploadedDocuments],
                    },
                }));
            }
            if (uploadErrors.length) {
                alert(`Some documents could not be uploaded:\n${uploadErrors.join("\n")}`);
            }
        } finally {
            setIsUploadingDocuments(false);
            event.target.value = "";
        }
    };

    const updateProjectDocument = (
        documentId: string,
        field: "title" | "description",
        value: string
    ) => {
        setFormData((prev) => ({
            ...prev,
            platform_credentials: {
                ...prev.platform_credentials,
                documents: prev.platform_credentials.documents.map((document) =>
                    document.id === documentId ? { ...document, [field]: value } : document
                ),
            },
        }));
    };

    const removeProjectDocument = async (document: ProjectDocument) => {
        if (document.storagePath && !persistedDocumentPaths.includes(document.storagePath)) {
            try {
                const { error } = await supabase.storage
                    .from("project-docs")
                    .remove([document.storagePath]);
                if (error) throw error;
            } catch (error) {
                console.error("Could not remove uploaded project document:", error);
                alert(
                    `Could not remove ${document.fileName}: ${
                        error instanceof Error ? error.message : "Unexpected storage error."
                    }`
                );
                return;
            }
        }
        if (document.storagePath && persistedDocumentPaths.includes(document.storagePath)) {
            setPendingDocumentDeletions((paths) =>
                paths.includes(document.storagePath) ? paths : [...paths, document.storagePath]
            );
        }

        setFormData((prev) => ({
            ...prev,
            platform_credentials: {
                ...prev.platform_credentials,
                documents: prev.platform_credentials.documents.filter(
                    (item) => item.id !== document.id
                ),
            },
        }));
    };

    const closeProjectModal = async () => {
        const unsavedPaths = formData.platform_credentials.documents
            .filter((document) => document.storagePath && !persistedDocumentPaths.includes(document.storagePath))
            .map((document) => document.storagePath);
        if (unsavedPaths.length) {
            try {
                const { error } = await supabase.storage.from("project-docs").remove(unsavedPaths);
                if (error) throw error;
            } catch (error) {
                console.error("Could not remove unsaved project documents:", error);
                alert(
                    `Could not remove unsaved document uploads: ${
                        error instanceof Error ? error.message : "Unexpected storage error."
                    }`
                );
            }
        }
        setIsModalOpen(false);
    };

    const saveLinkDraft = () => {
        // ignore completely empty drafts
        if (!linkDraft.title.trim() && !linkDraft.url.trim()) {
            closeLinkPopup();
            return;
        }
        setFormData((prev) => {
            const links = [...prev.links];
            if (editingLinkIndex !== null) {
                links[editingLinkIndex] = linkDraft;
            } else {
                links.push(linkDraft);
            }
            return { ...prev, links };
        });
        closeLinkPopup();
    };

    const openCreateModal = () => {
        setFormData(emptyForm);
        setPersistedDocumentPaths([]);
        setPendingDocumentDeletions([]);
        setIsEditing(false);
        setIsModalOpen(true);
    };

    const openEditModal = (project: Project) => {
        setFormData({
            id: project.id,
            name: project.name,
            short_description: project.short_description || "",
            site_link: project.site_link || "",
            admin_link: project.admin_link || "",
            admin_username: project.admin_username || "",
            admin_password: project.admin_password || "",
            links: project.links || [],
            project_types: project.project_types || [],
            platform_credentials: normalizePlatformCredentials(project.platform_credentials),
        });
        const documentPaths = (project.platform_credentials?.documents || [])
            .map((document) => document.storagePath)
            .filter(Boolean);
        setPersistedDocumentPaths(documentPaths);
        setPendingDocumentDeletions([]);
        setIsEditing(true);
        setIsModalOpen(true);
    };

    // ---- SUBMIT / DELETE ----
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);

        const cleanLinks = formData.links
            .filter((l) => l.title.trim() || l.url.trim())
            .map((l) => ({
                id: l.id,
                title: l.title.trim(),
                url: l.url.trim(),
                username: l.username?.trim() || "",
                password: l.password?.trim() || "",
            }));

        const payload = {
            name: formData.name.trim(),
            short_description: formData.short_description.trim(),
            site_link: formData.site_link.trim(),
            admin_link: formData.admin_link.trim(),
            admin_username: formData.admin_username.trim(),
            admin_password: formData.admin_password.trim(),
            links: cleanLinks,
            project_types: formData.project_types,
            platform_credentials: {
                google: {
                    link: "",
                    accountId: formData.platform_credentials.google.accountId.trim(),
                    password: formData.platform_credentials.google.password.trim(),
                },
                hostinger: {
                    link: formData.platform_credentials.hostinger.link.trim(),
                    loginMethod: formData.platform_credentials.hostinger.loginMethod || "",
                    accountId: formData.platform_credentials.hostinger.loginMethod
                        ? ""
                        : formData.platform_credentials.hostinger.accountId.trim(),
                    password: formData.platform_credentials.hostinger.loginMethod
                        ? ""
                        : formData.platform_credentials.hostinger.password.trim(),
                },
                github: {
                    link: formData.platform_credentials.github.link.trim(),
                    accountId: formData.platform_credentials.github.accountId.trim(),
                    password: formData.platform_credentials.github.password.trim(),
                },
                playstore: {
                    link: formData.platform_credentials.playstore.accountType
                        ? formData.platform_credentials.playstore.link.trim()
                        : "",
                    accountId: formData.platform_credentials.playstore.accountType === "own"
                        ? formData.platform_credentials.playstore.accountId.trim()
                        : "",
                    password: formData.platform_credentials.playstore.accountType === "own"
                        ? formData.platform_credentials.playstore.password.trim()
                        : "",
                    accountType: formData.platform_credentials.playstore.accountType || "",
                },
                ios: {
                    link: formData.platform_credentials.ios.accountType
                        ? formData.platform_credentials.ios.link.trim()
                        : "",
                    accountId: formData.platform_credentials.ios.accountType === "own"
                        ? formData.platform_credentials.ios.accountId.trim()
                        : "",
                    password: formData.platform_credentials.ios.accountType === "own"
                        ? formData.platform_credentials.ios.password.trim()
                        : "",
                    accountType: formData.platform_credentials.ios.accountType || "",
                },
                vercel: {
                    link: formData.platform_credentials.vercel.link.trim(),
                    accountId: formData.platform_credentials.vercel.accountId.trim(),
                    password: formData.platform_credentials.vercel.password.trim(),
                },
                razorpay: {
                    link: formData.platform_credentials.razorpay.link.trim(),
                    loginMethod: formData.platform_credentials.razorpay.loginMethod || "",
                    accountId: formData.platform_credentials.razorpay.loginMethod === "google" ||
                        formData.platform_credentials.razorpay.loginMethod === "rakvih"
                        ? ""
                        : formData.platform_credentials.razorpay.accountId.trim(),
                    password: formData.platform_credentials.razorpay.loginMethod === "google" ||
                        formData.platform_credentials.razorpay.loginMethod === "rakvih"
                        ? ""
                        : formData.platform_credentials.razorpay.password.trim(),
                },
                env_variables: formData.platform_credentials.env_variables.trim(),
                documents: formData.platform_credentials.documents.map((document) => ({
                    ...document,
                    title: document.title.trim(),
                    description: document.description.trim(),
                })),
            },
        };

        try {
            if (isEditing) {
                const { error } = await supabase
                    .from("projects")
                    .update(payload)
                    .eq("id", formData.id);
                if (error) throw error;
            } else {
                const { error } = await supabase.from("projects").insert([payload]);
                if (error) throw error;
            }
            if (pendingDocumentDeletions.length) {
                const { error: removeError } = await supabase.storage
                    .from("project-docs")
                    .remove(pendingDocumentDeletions);
                if (removeError) {
                    console.error("Could not remove project documents from storage:", removeError);
                    alert(`Project saved, but some removed documents remain in storage: ${removeError.message}`);
                }
            }
            setIsModalOpen(false);
            fetchProjects();
        } catch (err: any) {
            console.error("Error saving project:", {
                message: err?.message,
                code: err?.code,
                details: err?.details,
                hint: err?.hint,
            });
            alert(`Save Failed: ${err?.message || "Check network/database configuration."}`);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Permanently delete this project?")) return;
        try {
            const project = projects.find((item) => item.id === id);
            const { error } = await supabase.from("projects").delete().eq("id", id);
            if (error) throw error;
            const documentPaths = (project?.platform_credentials?.documents || [])
                .map((document) => document.storagePath)
                .filter(Boolean);
            if (documentPaths.length) {
                const { error: removeError } = await supabase.storage
                    .from("project-docs")
                    .remove(documentPaths);
                if (removeError) {
                    console.error("Could not remove project documents after project deletion:", removeError);
                    alert(`Project deleted, but some document files remain in storage: ${removeError.message}`);
                }
            }
            fetchProjects();
        } catch (err) {
            console.error("Error deleting project:", err);
        }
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
        if (project.site_link) textBlock += `\n*Site:* ${project.site_link}`;
        if (project.admin_link) {
            textBlock += `\n*Admin:* ${project.admin_link}`;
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
            if (!credentials?.link && !credentials?.accountId && !credentials?.password && !credentials?.loginMethod && !credentials?.accountType) return;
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
        ? "bg-zinc-900 border-zinc-800"
        : "bg-white border-slate-200";
    const inputBase = darkMode
        ? "bg-zinc-950 border-zinc-800 text-white focus:border-[#d4e19c]"
        : "bg-slate-50 border-slate-200 text-slate-800 focus:border-[#505824]";
    const labelBase = darkMode ? "text-zinc-500" : "text-slate-400";

    const typeBadge = (type: string) => (
        <span
            key={type}
            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${darkMode
                    ? "bg-zinc-950 border-zinc-800 text-zinc-300"
                    : "bg-slate-100 border-slate-200 text-slate-600"
                }`}
        >
            {type}
        </span>
    );

    // Small inline "copy" button that sits inside an input (absolute positioned).
    // Pass the current field value + a unique keyId so the check-mark state is independent per field.
    const CopyMiniButton = ({ text, keyId }: { text: string; keyId: string }) => (
        <button
            type="button"
            onClick={() => copyGeneric(text, keyId)}
            disabled={!text}
            title={text ? "Copy" : "Nothing to copy"}
            className={`absolute inset-y-0 right-1.5 flex items-center px-1 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors ${darkMode ? "text-zinc-500 hover:text-white" : "text-slate-400 hover:text-slate-700"
                }`}
        >
            {copiedId === keyId ? (
                <Check className="w-3.5 h-3.5 text-[#505824] dark:text-[#d4e19c]" />
            ) : (
                <Copy className="w-3.5 h-3.5" />
            )}
        </button>
    );

    return (
        <div
            className={`antialiased space-y-6 transition-colors duration-300 ${darkMode ? "text-zinc-100" : "text-slate-800"
                }`}
        >
            <div className="max-w-7xl mx-auto space-y-6">
                {/* TOP HEADER BAR */}
                <div
                    className={`flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 p-5 sm:p-6 rounded-2xl sm:rounded-3xl border shadow-xs transition-colors duration-300 ${cardBg}`}
                >
                    <div>
                        <h1
                            className={`text-lg sm:text-xl font-black tracking-tight ${darkMode ? "text-white" : "text-slate-900"
                                }`}
                        >
                            Projects
                        </h1>
                        <p className={`text-xs font-medium mt-0.5 ${labelBase}`}>
                            Track every project's links, access panels, and category in one place.
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
                        {/* TYPE FILTER */}
                        <div className="relative min-w-[180px] flex-1 sm:flex-initial">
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
                            <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none text-slate-400 dark:text-zinc-500">
                                <ChevronDown className="w-3.5 h-3.5" strokeWidth={2.5} />
                            </div>
                        </div>

                        {/* SEARCH */}
                        <div className="relative flex-1 sm:flex-initial min-w-[200px]">
                            <input
                                type="text"
                                placeholder="Search project name or description..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className={`w-full h-10 px-4 text-xs font-bold rounded-xl border outline-none transition-all ${inputBase}`}
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute inset-y-0 right-3 flex items-center"
                                >
                                    <X className={`w-4 h-4 ${labelBase}`} />
                                </button>
                            )}
                        </div>

                        {/* ADD PROJECT (header CTA) */}
                        <button
                            onClick={openCreateModal}
                            className={`h-10 px-4 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer ${darkMode
                                    ? "bg-zinc-100 hover:bg-zinc-200 text-zinc-950"
                                    : "bg-[#505824] hover:bg-[#3e441c] text-white"
                                }`}
                        >
                            <Plus className="w-4 h-4" strokeWidth={2.5} />
                            Add Project
                        </button>
                    </div>
                </div>

                {/* TABLE / CARD WRAPPER */}
                <div
                    className={`border rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xs transition-colors duration-300 ${cardBg}`}
                >
                    {isLoading ? (
                        <div
                            className={`p-12 text-center text-xs font-bold animate-pulse tracking-wide ${labelBase}`}
                        >
                            Loading projects...
                        </div>
                    ) : (
                        <>
                            {/* DESKTOP TABLE */}
                            <div className="hidden sm:block overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
                                    <thead>
                                        <tr
                                            className={`font-bold uppercase text-[10px] border-b h-12 ${darkMode
                                                    ? "bg-zinc-900/50 text-zinc-500 border-zinc-800"
                                                    : "bg-slate-50 text-slate-400 border-slate-100"
                                                }`}
                                        >
                                            <th className="px-6">Project</th>
                                            <th className="px-6">Type</th>
                                            <th className="px-6">Quick Access</th>
                                            <th className="px-6 text-center">Links</th>
                                            <th className="px-6 text-right pr-8">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody
                                        className={`divide-y font-medium ${darkMode
                                                ? "divide-zinc-800 text-zinc-300"
                                                : "divide-slate-100 text-slate-700"
                                            }`}
                                    >
                                        {filteredProjects.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={5}
                                                    className={`text-center p-12 italic ${labelBase}`}
                                                >
                                                    No projects found for the selected criteria.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredProjects.map((project) => (
                                                <tr
                                                    key={project.id}
                                                    className={`h-16 transition-colors ${darkMode ? "hover:bg-zinc-800/20" : "hover:bg-slate-50/40"
                                                        }`}
                                                >
                                                    <td className="px-6 max-w-xs">
                                                        <div
                                                            className={`font-black whitespace-normal ${darkMode ? "text-white" : "text-slate-900"
                                                                }`}
                                                        >
                                                            {project.name}
                                                        </div>
                                                        <div
                                                            className={`text-[10px] font-semibold mt-0.5 whitespace-normal line-clamp-1 ${labelBase}`}
                                                        >
                                                            {project.short_description || "No description"}
                                                        </div>
                                                    </td>
                                                    <td className="px-6">
                                                        <div className="flex flex-wrap gap-1 max-w-[220px]">
                                                            {project.project_types?.length ? (
                                                                project.project_types.map((t) => typeBadge(t))
                                                            ) : (
                                                                <span className={`text-[10px] ${labelBase}`}>—</span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-6">
                                                        <div className="flex items-center gap-2">
                                                            {project.site_link ? (
                                                                <a
                                                                    href={project.site_link}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className={`h-8 px-3 rounded-lg text-[11px] font-bold border flex items-center gap-1.5 transition-all ${darkMode
                                                                            ? "bg-zinc-950 hover:bg-zinc-800 border-zinc-800 text-zinc-300"
                                                                            : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                                                                        }`}
                                                                >
                                                                    <ExternalLink className="w-3 h-3" /> Site
                                                                </a>
                                                            ) : null}
                                                            {project.admin_link ? (
                                                                <a
                                                                    href={project.admin_link}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className={`h-8 px-3 rounded-lg text-[11px] font-bold border flex items-center gap-1.5 transition-all ${darkMode
                                                                            ? "bg-zinc-950 hover:bg-zinc-800 border-zinc-800 text-zinc-300"
                                                                            : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                                                                        }`}
                                                                >
                                                                    <ExternalLink className="w-3 h-3" /> Admin
                                                                </a>
                                                            ) : null}
                                                            {!project.site_link && !project.admin_link && (
                                                                <span className={`text-[10px] ${labelBase}`}>—</span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-6 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedProject(project);
                                                                setExpandedLinkId(null);
                                                                setAdminCredsOpen(false);
                                                                setIsViewModalOpen(true);
                                                            }}
                                                            className={`h-8 px-3 rounded-xl text-[11px] font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${darkMode
                                                                    ? "bg-zinc-950 hover:bg-zinc-800 border-zinc-800 text-zinc-300"
                                                                    : "bg-slate-50 hover:bg-[#ffcf0f] hover:text-[#505824] border-slate-200 text-slate-700"
                                                                }`}
                                                        >
                                                            <Link2 className="w-3 h-3" />
                                                            {project.links?.length || 0} Link
                                                            {project.links?.length === 1 ? "" : "s"}
                                                        </button>
                                                    </td>
                                                    <td className="px-6 pr-8 text-right">
                                                        <div className="flex items-center justify-end gap-1">
                                                            <button
                                                                onClick={() => {
                                                                    setSelectedProject(project);
                                                                    setExpandedLinkId(null);
                                                                    setAdminCredsOpen(false);
                                                                    setIsViewModalOpen(true);
                                                                }}
                                                                className={`p-2 rounded-lg transition-colors cursor-pointer ${darkMode
                                                                        ? "text-zinc-500 hover:text-[#ffcf0f] hover:bg-zinc-950"
                                                                        : "text-slate-400 hover:text-[#505824] hover:bg-[#edf2e4]"
                                                                    }`}
                                                                title="Inspect Project"
                                                            >
                                                                <Eye className="w-4 h-4" strokeWidth={2.25} />
                                                            </button>
                                                            <button
                                                                onClick={() => openEditModal(project)}
                                                                className={`p-2 rounded-lg transition-colors cursor-pointer ${darkMode
                                                                        ? "text-zinc-500 hover:text-amber-400 hover:bg-zinc-950"
                                                                        : "text-slate-400 hover:text-amber-600 hover:bg-amber-50"
                                                                    }`}
                                                                title="Edit Project"
                                                            >
                                                                <Pencil className="w-4 h-4" strokeWidth={2.25} />
                                                            </button>
                                                            <button
                                                                onClick={() => handleDelete(project.id)}
                                                                className={`p-2 rounded-lg transition-colors cursor-pointer ${darkMode
                                                                        ? "text-zinc-500 hover:text-red-400 hover:bg-zinc-950"
                                                                        : "text-slate-400 hover:text-red-600 hover:bg-red-50"
                                                                    }`}
                                                                title="Delete Project"
                                                            >
                                                                <Trash2 className="w-4 h-4" strokeWidth={2.25} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* MOBILE CARDS */}
                            <div className={`block sm:hidden divide-y ${darkMode ? "divide-zinc-800" : "divide-slate-100"}`}>
                                {filteredProjects.length === 0 ? (
                                    <div className={`text-center p-8 italic text-xs ${labelBase}`}>
                                        No projects found for the selected criteria.
                                    </div>
                                ) : (
                                    filteredProjects.map((project) => (
                                        <div key={project.id} className="p-4 space-y-3 text-xs">
                                            <div>
                                                <span
                                                    className={`font-black block text-sm ${darkMode ? "text-white" : "text-slate-900"
                                                        }`}
                                                >
                                                    {project.name}
                                                </span>
                                                <span className={`text-[10px] font-semibold block mt-0.5 ${labelBase}`}>
                                                    {project.short_description || "No description"}
                                                </span>
                                            </div>

                                            <div className="flex flex-wrap gap-1">
                                                {project.project_types?.length
                                                    ? project.project_types.map((t) => typeBadge(t))
                                                    : <span className={`text-[10px] ${labelBase}`}>—</span>}
                                            </div>

                                            <div className="flex items-center gap-2 flex-wrap">
                                                {project.site_link && (
                                                    <a
                                                        href={project.site_link}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className={`h-8 px-3 rounded-lg text-[11px] font-bold border flex items-center gap-1.5 ${darkMode
                                                                ? "bg-zinc-950 border-zinc-800 text-zinc-300"
                                                                : "bg-slate-50 border-slate-200 text-slate-700"
                                                            }`}
                                                    >
                                                        <ExternalLink className="w-3 h-3" /> Site
                                                    </a>
                                                )}
                                                {project.admin_link && (
                                                    <a
                                                        href={project.admin_link}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className={`h-8 px-3 rounded-lg text-[11px] font-bold border flex items-center gap-1.5 ${darkMode
                                                                ? "bg-zinc-950 border-zinc-800 text-zinc-300"
                                                                : "bg-slate-50 border-slate-200 text-slate-700"
                                                            }`}
                                                    >
                                                        <ExternalLink className="w-3 h-3" /> Admin
                                                    </a>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedProject(project);
                                                        setExpandedLinkId(null);
                                                        setAdminCredsOpen(false);
                                                        setIsViewModalOpen(true);
                                                    }}
                                                    className={`h-8 px-3 rounded-lg text-[11px] font-bold border flex items-center gap-1.5 ${darkMode
                                                            ? "bg-zinc-950 border-zinc-800 text-zinc-300"
                                                            : "bg-slate-50 border-slate-200 text-slate-700"
                                                        }`}
                                                >
                                                    <Link2 className="w-3 h-3" />
                                                    {project.links?.length || 0} Links
                                                </button>
                                            </div>

                                            <div className="flex items-center gap-2 pt-1">
                                                <button
                                                    onClick={() => openEditModal(project)}
                                                    className={`flex-1 h-9 border rounded-xl flex items-center justify-center cursor-pointer ${darkMode
                                                            ? "border-zinc-800 text-zinc-400 bg-zinc-950 hover:bg-zinc-800"
                                                            : "border-slate-200 text-slate-600 bg-white hover:bg-slate-50"
                                                        }`}
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(project.id)}
                                                    className={`h-9 px-3 border rounded-xl flex items-center justify-center cursor-pointer ${darkMode
                                                            ? "border-zinc-800 text-red-400 bg-zinc-950 hover:bg-zinc-800"
                                                            : "border-slate-200 text-red-600 bg-white hover:bg-red-50"
                                                        }`}
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </>
                    )}
                </div>

                {/* ADD / EDIT MODAL */}
                {isModalOpen && (
                    <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
                        <div
                            className={`w-full max-w-4xl max-h-[calc(100dvh-2rem)] flex flex-col border rounded-3xl p-6 shadow-xl my-auto transition-all duration-300 ${darkMode ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-slate-200 text-slate-800"
                                }`}
                        >
                            <h3
                                className={`text-base font-black tracking-tight mb-4 ${darkMode ? "text-white" : "text-slate-900"
                                    }`}
                            >
                                {isEditing ? "Edit Project" : "Add New Project"}
                            </h3>

                            <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto space-y-4">
                                {/* ROW 1: Project Name & Site Link */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className={`text-[10px] font-bold uppercase block mb-1 ${labelBase}`}>
                                            Project Name
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="e.g. Rakvih Corporate Website"
                                            className={`w-full h-10 border rounded-xl px-4 font-semibold text-sm outline-none transition-all ${inputBase}`}
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className={`text-[10px] font-bold uppercase block mb-1 ${labelBase}`}>
                                            Site Link
                                        </label>
                                        <input
                                            type="url"
                                            placeholder="https://example.com"
                                            className={`w-full h-10 border rounded-xl px-4 font-medium text-sm outline-none transition-all ${inputBase}`}
                                            value={formData.site_link}
                                            onChange={(e) => setFormData({ ...formData, site_link: e.target.value })}
                                        />
                                    </div>
                                </div>

                                {/* SHORT DESCRIPTION */}
                                <div>
                                    <label className={`text-[10px] font-bold uppercase block mb-1 ${labelBase}`}>
                                        Short Description
                                    </label>
                                    <textarea
                                        placeholder="One or two lines about the project..."
                                        rows={2}
                                        className={`w-full border rounded-xl px-4 py-2 font-medium text-sm outline-none transition-all resize-none ${inputBase}`}
                                        value={formData.short_description}
                                        onChange={(e) =>
                                            setFormData({ ...formData, short_description: e.target.value })
                                        }
                                    />
                                </div>

                                {/* ROW 2: Admin Link + Credentials Side-by-Side (with copy buttons) */}
                                <div
                                    className={`p-3 rounded-xl border grid grid-cols-1 sm:grid-cols-3 gap-3 ${darkMode ? "bg-zinc-950/60 border-zinc-800" : "bg-slate-50/70 border-slate-100"
                                        }`}
                                >
                                    <div>
                                        <label className={`text-[9px] font-bold uppercase block mb-1 ${labelBase}`}>
                                            Admin Link
                                        </label>
                                        <input
                                            type="url"
                                            placeholder="https://example.com/admin"
                                            className={`w-full h-9 border rounded-lg px-3 text-xs font-medium outline-none ${inputBase}`}
                                            value={formData.admin_link}
                                            onChange={(e) => setFormData({ ...formData, admin_link: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className={`text-[9px] font-bold uppercase block mb-1 ${labelBase}`}>
                                            Admin Username
                                        </label>
                                        <div className="relative">
                                            <input
                                                type="text"
                                                placeholder="Username (optional)"
                                                className={`w-full h-9 border rounded-lg px-3 pr-8 text-xs font-medium outline-none ${inputBase}`}
                                                value={formData.admin_username}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, admin_username: e.target.value })
                                                }
                                            />
                                            <CopyMiniButton text={formData.admin_username} keyId="draft-admin-username" />
                                        </div>
                                    </div>
                                    <div>
                                        <label className={`text-[9px] font-bold uppercase block mb-1 ${labelBase}`}>
                                            Admin Password
                                        </label>
                                        <div className="relative">
                                            <input
                                                type="text"
                                                placeholder="Password (optional)"
                                                className={`w-full h-9 border rounded-lg px-3 pr-8 text-xs font-medium outline-none ${inputBase}`}
                                                value={formData.admin_password}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, admin_password: e.target.value })
                                                }
                                            />
                                            <CopyMiniButton text={formData.admin_password} keyId="draft-admin-password" />
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <div>
                                        <label className={`text-[10px] font-bold uppercase block ${labelBase}`}>
                                            Platform Accounts
                                        </label>
                                        <p className={`text-[10px] font-medium mt-0.5 ${labelBase}`}>
                                            Optional links and login details for accounts used by this project.
                                        </p>
                                    </div>
                                    <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
                                        {PLATFORM_CREDENTIALS.map(({ key, label, linkLabel, idLabel, linkPlaceholder }) => {
                                            const credentials = formData.platform_credentials[key];
                                            const isStore = key === "playstore" || key === "ios";
                                            const showLink = key !== "google" && (!isStore || Boolean(credentials.accountType));
                                            const showHostingerLoginOptions =
                                                key === "hostinger" &&
                                                Boolean(credentials.link.trim()) &&
                                                !credentials.accountId.trim() &&
                                                !credentials.password.trim();
                                            const showRazorpayLoginOptions =
                                                key === "razorpay" &&
                                                Boolean(credentials.link.trim()) &&
                                                !credentials.accountId.trim() &&
                                                !credentials.password.trim();
                                            const showCredentials =
                                                key === "google" ||
                                                key === "github" ||
                                                key === "vercel" ||
                                                (key === "razorpay" &&
                                                    credentials.loginMethod !== "google" &&
                                                    credentials.loginMethod !== "rakvih") ||
                                                (key === "hostinger" &&
                                                    credentials.loginMethod !== "google" &&
                                                    credentials.loginMethod !== "rakvih") ||
                                                (isStore && credentials.accountType === "own");

                                            return (
                                                <section
                                                    key={key}
                                                    className={`space-y-1.5 rounded-xl border p-2 ${
                                                        darkMode
                                                            ? "border-zinc-800 bg-zinc-950/60"
                                                            : "border-slate-100 bg-slate-50/70"
                                                    }`}
                                                >
                                                    <h4 className={`text-[10px] font-black uppercase ${darkMode ? "text-zinc-300" : "text-slate-700"}`}>
                                                        {label}
                                                    </h4>

                                                    {showHostingerLoginOptions && (
                                                        <fieldset>
                                                            <legend className={`mb-1 text-[9px] font-bold uppercase ${labelBase}`}>
                                                                Sign-in preference
                                                            </legend>
                                                            <div className="flex flex-wrap gap-x-3 gap-y-1">
                                                                {[
                                                                    { value: "", label: "Not preferred" },
                                                                    { value: "google", label: "Google sign-in" },
                                                                    { value: "rakvih", label: "Rakvih account" },
                                                                ].map((option) => (
                                                                    <label key={option.label} className={`inline-flex cursor-pointer items-center gap-1.5 text-[10px] font-medium ${darkMode ? "text-zinc-300" : "text-slate-600"}`}>
                                                                        <input
                                                                            type="radio"
                                                                            name="hostinger-login-method"
                                                                            value={option.value}
                                                                            checked={(credentials.loginMethod || "") === option.value}
                                                                            onChange={() => updatePlatformCredential(key, "loginMethod", option.value)}
                                                                            className="h-3.5 w-3.5 accent-[#71894b]"
                                                                        />
                                                                        {option.label}
                                                                    </label>
                                                                ))}
                                                            </div>
                                                        </fieldset>
                                                    )}

                                                    {showRazorpayLoginOptions && (
                                                        <fieldset>
                                                            <legend className={`mb-1 text-[9px] font-bold uppercase ${labelBase}`}>
                                                                Sign-in preference
                                                            </legend>
                                                            <div className="flex flex-wrap gap-x-3 gap-y-1">
                                                                {[
                                                                    { value: "not_specified", label: "Not specified" },
                                                                    { value: "google", label: "Google sign-in" },
                                                                    { value: "rakvih", label: "Rakvih account" },
                                                                ].map((option) => (
                                                                    <label key={option.value} className={`inline-flex cursor-pointer items-center gap-1.5 text-[10px] font-medium ${darkMode ? "text-zinc-300" : "text-slate-600"}`}>
                                                                        <input
                                                                            type="radio"
                                                                            name="razorpay-login-method"
                                                                            value={option.value}
                                                                            checked={(credentials.loginMethod || "") === option.value}
                                                                            onChange={() => updatePlatformCredential(key, "loginMethod", option.value)}
                                                                            className="h-3.5 w-3.5 accent-[#71894b]"
                                                                        />
                                                                        {option.label}
                                                                    </label>
                                                                ))}
                                                            </div>
                                                        </fieldset>
                                                    )}

                                                    {isStore && (
                                                        <fieldset>
                                                            <legend className={`mb-1 text-[9px] font-bold uppercase ${labelBase}`}>
                                                                Account type (optional)
                                                            </legend>
                                                            <div className="flex flex-wrap gap-x-3 gap-y-1">
                                                                {[
                                                                    { value: "rakvih", label: "Rakvih account" },
                                                                    { value: "own", label: "Own account" },
                                                                ].map((option) => (
                                                                    <label key={option.value} className={`inline-flex cursor-pointer items-center gap-1.5 text-[10px] font-medium ${darkMode ? "text-zinc-300" : "text-slate-600"}`}>
                                                                        <input
                                                                            type="radio"
                                                                            name={`${key}-account-type`}
                                                                            value={option.value}
                                                                            checked={(credentials.accountType || "") === option.value}
                                                                            onChange={() => updatePlatformCredential(key, "accountType", option.value)}
                                                                            className="h-3.5 w-3.5 accent-[#71894b]"
                                                                        />
                                                                        {option.label}
                                                                    </label>
                                                                ))}
                                                            </div>
                                                            {credentials.accountType === "rakvih" && (
                                                                <p className={`mt-1 text-[10px] ${labelBase}`}>
                                                                    Managed by Rakvih; no project account details are needed.
                                                                </p>
                                                            )}
                                                        </fieldset>
                                                    )}

                                                    {showLink && (
                                                        <div>
                                                            <label className={`mb-1 block text-[9px] font-bold uppercase ${labelBase}`}>
                                                                {linkLabel}{isStore ? " (optional)" : ""}
                                                            </label>
                                                            <input
                                                                type="url"
                                                                placeholder={linkPlaceholder}
                                                                className={`h-9 w-full rounded-lg border px-3 text-xs font-medium outline-none ${inputBase}`}
                                                                value={credentials.link}
                                                                onChange={(e) => updatePlatformCredential(key, "link", e.target.value)}
                                                            />
                                                        </div>
                                                    )}

                                                    {showCredentials && (
                                                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                                            <div>
                                                                <label className={`mb-1 block text-[9px] font-bold uppercase ${labelBase}`}>
                                                                    {idLabel}
                                                                </label>
                                                                <input
                                                                    type="text"
                                                                    placeholder="Optional"
                                                                    className={`h-9 w-full rounded-lg border px-3 text-xs font-medium outline-none ${inputBase}`}
                                                                    value={credentials.accountId}
                                                                    onChange={(e) => updatePlatformCredential(key, "accountId", e.target.value)}
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className={`mb-1 block text-[9px] font-bold uppercase ${labelBase}`}>
                                                                    Password
                                                                </label>
                                                                <div className="relative">
                                                                    <input
                                                                        type="text"
                                                                        placeholder="Optional"
                                                                        className={`h-9 w-full rounded-lg border px-3 pr-8 text-xs font-medium outline-none ${inputBase}`}
                                                                        value={credentials.password}
                                                                        onChange={(e) => updatePlatformCredential(key, "password", e.target.value)}
                                                                    />
                                                                    <CopyMiniButton text={credentials.password} keyId={`draft-${key}-password`} />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </section>
                                            );
                                        })}
                                    </div>
                                </div>

                                <section
                                    className={`space-y-2 rounded-xl border p-3 ${
                                        darkMode
                                            ? "border-zinc-800 bg-zinc-950/60"
                                            : "border-slate-100 bg-slate-50/70"
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-3">
                                        <div>
                                            <label className={`block text-[10px] font-bold uppercase ${labelBase}`}>
                                                Project Documents (Optional)
                                            </label>
                                            <p className={`mt-0.5 text-[10px] ${labelBase}`}>
                                                Multiple files are allowed. Title and description are optional. Files are publicly accessible by URL.
                                            </p>
                                        </div>
                                        <input
                                            ref={documentInputRef}
                                            type="file"
                                            multiple
                                            className="hidden"
                                            onChange={handleProjectDocumentUpload}
                                            disabled={isUploadingDocuments}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => documentInputRef.current?.click()}
                                            disabled={isUploadingDocuments}
                                            className={`h-8 shrink-0 rounded-lg px-3 text-[10px] font-bold disabled:cursor-not-allowed disabled:opacity-50 ${
                                                darkMode
                                                    ? "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                                                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                                            }`}
                                        >
                                            {isUploadingDocuments ? "Uploading..." : "Add Documents"}
                                        </button>
                                    </div>

                                    {formData.platform_credentials.documents.map((document) => (
                                        <div
                                            key={document.id}
                                            className={`grid grid-cols-1 gap-2 rounded-lg border p-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] ${
                                                darkMode
                                                    ? "border-zinc-800 bg-zinc-900/70"
                                                    : "border-slate-200 bg-white"
                                            }`}
                                        >
                                            <div className="min-w-0">
                                                <a
                                                    href={document.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="block truncate text-[10px] font-bold text-[#505824] dark:text-[#d4e19c] hover:underline"
                                                >
                                                    {document.fileName}
                                                </a>
                                                <input
                                                    type="text"
                                                    placeholder="Title (optional)"
                                                    aria-label={`Title for ${document.fileName}`}
                                                    className={`mt-1 h-8 w-full rounded-md border px-2 text-[10px] outline-none ${inputBase}`}
                                                    value={document.title}
                                                    onChange={(event) =>
                                                        updateProjectDocument(document.id, "title", event.target.value)
                                                    }
                                                />
                                            </div>
                                            <input
                                                type="text"
                                                placeholder="Description (optional)"
                                                aria-label={`Description for ${document.fileName}`}
                                                className={`h-8 w-full self-end rounded-md border px-2 text-[10px] outline-none ${inputBase}`}
                                                value={document.description}
                                                onChange={(event) =>
                                                    updateProjectDocument(document.id, "description", event.target.value)
                                                }
                                            />
                                            <button
                                                type="button"
                                                onClick={() => void removeProjectDocument(document)}
                                                className="flex h-8 items-center justify-center gap-1 self-end rounded-md px-2 text-[10px] font-bold text-rose-500 hover:bg-rose-500/10"
                                            >
                                                <Trash2 className="h-3 w-3" />
                                                Remove
                                            </button>
                                        </div>
                                    ))}
                                </section>

                                <section
                                    className={`p-3 rounded-xl border space-y-2 ${darkMode
                                            ? "bg-zinc-950/60 border-zinc-800"
                                            : "bg-slate-50/70 border-slate-100"
                                        }`}
                                >
                                    <div>
                                        <label className={`text-[10px] font-bold uppercase block ${labelBase}`}>
                                            Environment Variables (Optional)
                                        </label>
                                        <p className={`text-[10px] font-medium mt-0.5 ${labelBase}`}>
                                            Enter one KEY=value per line. Do not include secrets unless project access is restricted.
                                        </p>
                                    </div>
                                    <div className="relative">
                                        <textarea
                                            rows={5}
                                            spellCheck={false}
                                            placeholder={"NEXT_PUBLIC_API_URL=https://example.com\nAPI_SECRET=your-secret"}
                                            className={`w-full border rounded-lg px-3 py-2 pr-9 text-xs font-mono outline-none resize-y ${inputBase}`}
                                            value={formData.platform_credentials.env_variables}
                                            onChange={(e) => updateEnvironmentVariables(e.target.value)}
                                        />
                                        <button
                                            type="button"
                                            onClick={() =>
                                                copyGeneric(
                                                    formData.platform_credentials.env_variables,
                                                    "draft-env-variables"
                                                )
                                            }
                                            disabled={!formData.platform_credentials.env_variables}
                                            title="Copy environment variables"
                                            className={`absolute top-2 right-2 p-1 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer ${darkMode ? "text-zinc-500 hover:text-white" : "text-slate-400 hover:text-slate-700"
                                                }`}
                                        >
                                            {copiedId === "draft-env-variables" ? (
                                                <Check className="w-3.5 h-3.5 text-[#505824] dark:text-[#d4e19c]" />
                                            ) : (
                                                <Copy className="w-3.5 h-3.5" />
                                            )}
                                        </button>
                                    </div>
                                </section>

                                {/* PROJECT TYPE CHECKBOXES */}
                                <div>
                                    <label className={`text-[10px] font-bold uppercase block mb-2 ${labelBase}`}>
                                        Project Type
                                    </label>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                        {PROJECT_TYPE_OPTIONS.map((type) => {
                                            const checked = formData.project_types.includes(type);
                                            return (
                                                <label
                                                    key={type}
                                                    className={`flex items-center gap-2 h-9 px-3 rounded-xl border cursor-pointer text-xs font-bold transition-all ${checked
                                                            ? darkMode
                                                                ? "bg-[#d4e19c]/15 border-[#d4e19c] text-[#d4e19c]"
                                                                : "bg-[#ffcf0f]/20 border-[#505824] text-[#505824]"
                                                            : darkMode
                                                                ? "bg-zinc-950 border-zinc-800 text-zinc-400"
                                                                : "bg-slate-50 border-slate-200 text-slate-600"
                                                        }`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        className="accent-[#505824] w-3.5 h-3.5 cursor-pointer"
                                                        checked={checked}
                                                        onChange={() => toggleProjectType(type)}
                                                    />
                                                    <span className="truncate">{type}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* MULTIPLE LINKS — compact list + popup editor.
                                    Instead of the form growing taller every time you add a link,
                                    "Add Link" opens a small popup on top; saved links show as a
                                    short scrollable list here. */}
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <label className={`text-[10px] font-bold uppercase ${labelBase}`}>
                                            Additional Links
                                        </label>
                                        <button
                                            type="button"
                                            onClick={openAddLinkPopup}
                                            className={`h-7 px-2.5 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer ${darkMode
                                                    ? "bg-zinc-950 border border-zinc-800 text-zinc-300 hover:bg-zinc-800"
                                                    : "bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100"
                                                }`}
                                        >
                                            <Plus className="w-3 h-3" /> Add Link
                                        </button>
                                    </div>

                                    {formData.links.length === 0 ? (
                                        <p className={`text-[10px] font-medium ${labelBase}`}>
                                            No extra links yet — e.g. staging panel, hosting dashboard, repo.
                                        </p>
                                    ) : (
                                        <div
                                            className={`rounded-xl border divide-y overflow-hidden max-h-56 overflow-y-auto ${darkMode ? "border-zinc-800 divide-zinc-800" : "border-slate-200 divide-slate-100"
                                                }`}
                                        >
                                            {formData.links.map((link, idx) => {
                                                const rowCopyKey = `draft-link-row-${link.id}`;
                                                return (
                                                    <div
                                                        key={link.id}
                                                        className={`flex items-center justify-between gap-2 px-3 h-12 ${darkMode ? "bg-zinc-950/60" : "bg-slate-50/70"
                                                            }`}
                                                    >
                                                        <div className="min-w-0 flex-1">
                                                            <div className="text-xs font-bold truncate">
                                                                {link.title || "Untitled Link"}
                                                            </div>
                                                            <div className={`text-[10px] font-medium truncate ${labelBase}`}>
                                                                {link.url || "—"}
                                                                {(link.username || link.password) && (
                                                                    <span className="ml-1.5 opacity-70">• has credentials</span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-1 shrink-0">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    copyGeneric(
                                                                        `*${link.title || "Link"}*\n*URL:* ${link.url}${link.username ? `\n*Username:* ${link.username}` : ""
                                                                        }${link.password ? `\n*Password:* ${link.password}` : ""}`,
                                                                        rowCopyKey
                                                                    )
                                                                }
                                                                className={`p-1.5 rounded-md cursor-pointer ${darkMode ? "text-zinc-500 hover:text-[#d4e19c]" : "text-slate-400 hover:text-[#505824]"
                                                                    }`}
                                                                title="Copy link & credentials"
                                                            >
                                                                {copiedId === rowCopyKey ? (
                                                                    <Check className="w-3.5 h-3.5 text-[#505824] dark:text-[#d4e19c]" />
                                                                ) : (
                                                                    <Copy className="w-3.5 h-3.5" />
                                                                )}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditLinkPopup(link, idx)}
                                                                className={`p-1.5 rounded-md cursor-pointer ${darkMode ? "text-zinc-500 hover:text-amber-400" : "text-slate-400 hover:text-amber-600"
                                                                    }`}
                                                                title="Edit link"
                                                            >
                                                                <Pencil className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => removeLinkRow(link.id)}
                                                                className={`p-1.5 rounded-md cursor-pointer ${darkMode ? "text-zinc-500 hover:text-red-400" : "text-slate-400 hover:text-red-600"
                                                                    }`}
                                                                title="Delete link"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>

                                {/* FORM ACTIONS */}
                                <div
                                    className={`flex justify-end gap-3 pt-4 border-t ${darkMode ? "border-zinc-800" : "border-slate-100"
                                        }`}
                                >
                                    <button
                                        type="button"
                                        onClick={() => void closeProjectModal()}
                                        disabled={isUploadingDocuments}
                                        className={`h-9 px-4 text-xs font-bold cursor-pointer ${darkMode ? "text-zinc-400 hover:text-white" : "text-slate-500 hover:text-slate-800"
                                            }`}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isSubmitting || isUploadingDocuments}
                                        className={`h-9 px-5 text-xs font-black rounded-xl shadow-xs cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed ${darkMode
                                                ? "bg-zinc-100 text-zinc-950 hover:bg-zinc-200"
                                                : "bg-[#ffcf0f] text-[#505824] hover:bg-[#ebd052]"
                                            }`}
                                    >
                                        {isUploadingDocuments ? "Uploading documents..." : isSubmitting ? "Saving..." : "Save Project"}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* ADD / EDIT LINK POPUP — stacked ABOVE the project modal (higher z-index).
                    This is the "popup that covers over the top" for adding a link, so the
                    project modal itself never keeps growing taller as links are added. */}
                {isLinkPopupOpen && (
                    <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4 z-[60]">
                        <div
                            className={`w-full max-w-md border rounded-3xl p-5 shadow-2xl transition-all duration-300 ${darkMode ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-slate-200 text-slate-800"
                                }`}
                        >
                            <div className="flex items-center justify-between mb-4">
                                <h4 className={`text-sm font-black tracking-tight ${darkMode ? "text-white" : "text-slate-900"}`}>
                                    {editingLinkIndex !== null ? "Edit Link" : "Add Link"}
                                </h4>
                                <button
                                    type="button"
                                    onClick={closeLinkPopup}
                                    className={`p-1.5 rounded-lg cursor-pointer ${darkMode ? "text-zinc-500 hover:text-white hover:bg-zinc-800" : "text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                                        }`}
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="space-y-3">
                                <div>
                                    <label className={`text-[9px] font-bold uppercase block mb-1 ${labelBase}`}>
                                        Title
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Hosting Panel"
                                        autoFocus
                                        className={`w-full h-9 border rounded-lg px-3 text-xs font-semibold outline-none ${inputBase}`}
                                        value={linkDraft.title}
                                        onChange={(e) => updateLinkDraft("title", e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className={`text-[9px] font-bold uppercase block mb-1 ${labelBase}`}>
                                        URL
                                    </label>
                                    <input
                                        type="url"
                                        placeholder="https://..."
                                        className={`w-full h-9 border rounded-lg px-3 text-xs font-semibold outline-none ${inputBase}`}
                                        value={linkDraft.url}
                                        onChange={(e) => updateLinkDraft("url", e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className={`text-[9px] font-bold uppercase block mb-1 ${labelBase}`}>
                                        Username
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            placeholder="Username (optional)"
                                            className={`w-full h-9 border rounded-lg px-3 pr-8 text-xs font-medium outline-none ${inputBase}`}
                                            value={linkDraft.username}
                                            onChange={(e) => updateLinkDraft("username", e.target.value)}
                                        />
                                        <CopyMiniButton text={linkDraft.username || ""} keyId="draft-link-username" />
                                    </div>
                                </div>
                                <div>
                                    <label className={`text-[9px] font-bold uppercase block mb-1 ${labelBase}`}>
                                        Password
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            placeholder="Password (optional)"
                                            className={`w-full h-9 border rounded-lg px-3 pr-8 text-xs font-medium outline-none ${inputBase}`}
                                            value={linkDraft.password}
                                            onChange={(e) => updateLinkDraft("password", e.target.value)}
                                        />
                                        <CopyMiniButton text={linkDraft.password || ""} keyId="draft-link-password" />
                                    </div>
                                </div>
                            </div>

                            <div
                                className={`flex justify-end gap-2 pt-4 mt-2 border-t ${darkMode ? "border-zinc-800" : "border-slate-100"
                                    }`}
                            >
                                <button
                                    type="button"
                                    onClick={closeLinkPopup}
                                    className={`h-9 px-4 text-xs font-bold cursor-pointer ${darkMode ? "text-zinc-400 hover:text-white" : "text-slate-500 hover:text-slate-800"
                                        }`}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={saveLinkDraft}
                                    className={`h-9 px-5 text-xs font-black rounded-xl shadow-xs cursor-pointer transition-all ${darkMode
                                            ? "bg-zinc-100 text-zinc-950 hover:bg-zinc-200"
                                            : "bg-[#ffcf0f] text-[#505824] hover:bg-[#ebd052]"
                                        }`}
                                >
                                    {editingLinkIndex !== null ? "Update Link" : "Save Link"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* VIEW / INSPECT MODAL */}
                {isViewModalOpen && selectedProject && (
                    <div
                        className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-slate-950/50 p-3 backdrop-blur-xs sm:p-6"
                        onClick={() => setIsViewModalOpen(false)}
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className={`flex max-h-[calc(100dvh-1.5rem)] min-h-0 w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl transition-all duration-300 sm:max-h-[calc(100dvh-3rem)] sm:rounded-3xl ${
                                darkMode
                                    ? "bg-[#151916] border-white/[0.08] text-zinc-100"
                                    : "bg-white border-slate-200/90 text-slate-800"
                            }`}
                        >
                            {/* MODAL HEADER */}
                            <div
                                className={`flex shrink-0 items-start justify-between gap-4 border-b px-5 py-4 sm:px-6 ${
                                    darkMode
                                        ? "border-white/[0.08] bg-white/[0.02]"
                                        : "border-slate-200/80 bg-[#f6f7f2]/70"
                                }`}
                            >
                                <div className="min-w-0 flex-1 space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span
                                            className={`text-[10px] font-bold uppercase tracking-[0.16em] ${
                                                darkMode ? "text-[#d4e19c]" : "text-[#505824]"
                                            }`}
                                        >
                                            Project Inspection
                                        </span>
                                        {selectedProject.project_types?.length ? (
                                            <div className="flex flex-wrap items-center gap-1">
                                                {selectedProject.project_types.map((t) => typeBadge(t))}
                                            </div>
                                        ) : null}
                                    </div>
                                    <h3
                                        className={`truncate text-base font-black tracking-tight sm:text-lg ${
                                            darkMode ? "text-white" : "text-slate-900"
                                        }`}
                                    >
                                        {selectedProject.name}
                                    </h3>
                                    {selectedProject.short_description && (
                                        <p className={`text-xs leading-relaxed ${darkMode ? "text-zinc-400" : "text-slate-500"}`}>
                                            {selectedProject.short_description}
                                        </p>
                                    )}
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                    {selectedProject.site_link && (
                                        <a
                                            href={selectedProject.site_link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
                                                darkMode
                                                    ? "border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.09]"
                                                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                            }`}
                                        >
                                            <ExternalLink className="h-3.5 w-3.5" />
                                            <span className="hidden sm:inline">Open Site</span>
                                        </a>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setIsViewModalOpen(false)}
                                        aria-label="Close inspection modal"
                                        className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                                            darkMode
                                                ? "border-white/10 bg-white/[0.03] text-zinc-400 hover:bg-white/[0.08] hover:text-white"
                                                : "border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                        }`}
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>

                            {/* MODAL BODY */}
                            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-5 sm:p-6">
                                {/* QUICK LINKS & ADMIN ACCESS */}
                                {(selectedProject.site_link || selectedProject.admin_link) && (
                                    <section className="space-y-2.5">
                                        <h4 className={`text-[10px] font-bold uppercase tracking-[0.16em] ${labelBase}`}>
                                            Access &amp; Links
                                        </h4>
                                        <div className="grid grid-cols-1 gap-3">
                                            {selectedProject.site_link && (
                                                <div
                                                    className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 ${
                                                        darkMode
                                                            ? "border-white/[0.08] bg-[#0c0f0d]/70"
                                                            : "border-slate-200/80 bg-[#f6f7f2]/60"
                                                    }`}
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <span className={`block text-[9px] font-bold uppercase tracking-wider ${labelBase}`}>
                                                            Live Site URL
                                                        </span>
                                                        <a
                                                            href={selectedProject.site_link}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className={`mt-0.5 block truncate font-mono text-xs font-semibold hover:underline ${
                                                                darkMode ? "text-[#d4e19c]" : "text-[#505824]"
                                                            }`}
                                                        >
                                                            {selectedProject.site_link}
                                                        </a>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => copyGeneric(selectedProject.site_link, "site-link-view")}
                                                        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                                                            darkMode
                                                                ? "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09]"
                                                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                                        }`}
                                                    >
                                                        {copiedId === "site-link-view" ? (
                                                            <><Check className="h-3 w-3 text-[#505824] dark:text-[#d4e19c]" /> Copied</>
                                                        ) : (
                                                            <><Copy className="h-3 w-3" /> Copy</>
                                                        )}
                                                    </button>
                                                </div>
                                            )}

                                            {selectedProject.admin_link && (
                                                <div
                                                    className={`overflow-hidden rounded-2xl border ${
                                                        darkMode
                                                            ? "border-white/[0.08] bg-[#0c0f0d]/70"
                                                            : "border-slate-200/80 bg-[#f6f7f2]/60"
                                                    }`}
                                                >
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
                                                                        href={selectedProject.admin_link}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className={`mt-0.5 block break-all font-mono text-xs font-semibold hover:underline ${
                                                                            darkMode ? "text-[#d4e19c]" : "text-[#505824]"
                                                                        }`}
                                                                    >
                                                                        {selectedProject.admin_link}
                                                                    </a>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleCopyAdminCreds(selectedProject, "admin-creds")}
                                                                    className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-bold transition-colors cursor-pointer ${
                                                                        copiedId === "admin-creds"
                                                                            ? "border-[#505824]/30 bg-[#edf2e4] text-[#505824] dark:border-[#d4e19c]/30 dark:bg-[#d4e19c]/15 dark:text-[#d4e19c]"
                                                                            : darkMode
                                                                                ? "border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.09]"
                                                                                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                                                                    }`}
                                                                >
                                                                    {copiedId === "admin-creds" ? (
                                                                        <><Check className="h-3 w-3" /> Copied</>
                                                                    ) : (
                                                                        <><Copy className="h-3 w-3" /> Copy Admin Login</>
                                                                    )}
                                                                </button>
                                                            </div>
                                                            {(selectedProject.admin_username || selectedProject.admin_password) && (
                                                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                                                    {selectedProject.admin_username && (
                                                                        <div
                                                                            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                                                                                darkMode
                                                                                    ? "border-white/[0.06] bg-white/[0.02]"
                                                                                    : "border-slate-200/70 bg-slate-50/70"
                                                                            }`}
                                                                        >
                                                                            <div className="min-w-0 flex-1">
                                                                                <span className={`block text-[9px] font-bold uppercase ${labelBase}`}>
                                                                                    Username
                                                                                </span>
                                                                                <span className="mt-0.5 block truncate font-mono text-xs font-bold">
                                                                                    {selectedProject.admin_username}
                                                                                </span>
                                                                            </div>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    copyGeneric(selectedProject.admin_username || "", "admin-username-view")
                                                                                }
                                                                                className={`shrink-0 rounded-lg p-1.5 transition-colors cursor-pointer ${
                                                                                    darkMode ? "text-zinc-400 hover:bg-white/[0.08] hover:text-white" : "text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                                                                                }`}
                                                                                title="Copy username"
                                                                            >
                                                                                {copiedId === "admin-username-view" ? (
                                                                                    <Check className="h-3.5 w-3.5 text-[#505824] dark:text-[#d4e19c]" />
                                                                                ) : (
                                                                                    <Copy className="h-3.5 w-3.5" />
                                                                                )}
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                    {selectedProject.admin_password && (
                                                                        <div
                                                                            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                                                                                darkMode
                                                                                    ? "border-white/[0.06] bg-white/[0.02]"
                                                                                    : "border-slate-200/70 bg-slate-50/70"
                                                                            }`}
                                                                        >
                                                                            <div className="min-w-0 flex-1">
                                                                                <span className={`block text-[9px] font-bold uppercase ${labelBase}`}>
                                                                                    Password
                                                                                </span>
                                                                                <span className="mt-0.5 block truncate font-mono text-xs font-bold text-[#505824] dark:text-[#d4e19c]">
                                                                                    {selectedProject.admin_password}
                                                                                </span>
                                                                            </div>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    copyGeneric(selectedProject.admin_password || "", "admin-password-view")
                                                                                }
                                                                                className={`shrink-0 rounded-lg p-1.5 transition-colors cursor-pointer ${
                                                                                    darkMode ? "text-zinc-400 hover:bg-white/[0.08] hover:text-white" : "text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                                                                                }`}
                                                                                title="Copy password"
                                                                            >
                                                                                {copiedId === "admin-password-view" ? (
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
                                {(() => {
                                    const activePlatforms = PLATFORM_CREDENTIALS.filter(({ key }) => {
                                        const credentials = selectedProject.platform_credentials?.[key];
                                        return (
                                            credentials?.accountId ||
                                            credentials?.password ||
                                            (key !== "google" && credentials?.link) ||
                                            credentials?.loginMethod ||
                                            credentials?.accountType
                                        );
                                    });
                                    if (!activePlatforms.length) return null;

                                    return (
                                        <section className="space-y-2.5">
                                            <h4 className={`text-[10px] font-bold uppercase tracking-[0.16em] ${labelBase}`}>
                                                Platform Accounts ({activePlatforms.length})
                                            </h4>
                                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                                {activePlatforms.map(({ key, label }) => {
                                                    const credentials = selectedProject.platform_credentials?.[key];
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
                                                            className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 ${
                                                                darkMode
                                                                    ? "border-white/[0.08] bg-[#0c0f0d]/70"
                                                                    : "border-slate-200/80 bg-[#f6f7f2]/60"
                                                            }`}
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
                                                                                selectedProject,
                                                                                key,
                                                                                label,
                                                                                `${key}-credentials-view`
                                                                            )
                                                                        }
                                                                        className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[10px] font-bold transition-colors cursor-pointer ${
                                                                            copiedId === `${key}-credentials-view`
                                                                                ? "border-[#505824]/30 bg-[#edf2e4] text-[#505824] dark:border-[#d4e19c]/30 dark:bg-[#d4e19c]/15 dark:text-[#d4e19c]"
                                                                                : darkMode
                                                                                    ? "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09]"
                                                                                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                                                        }`}
                                                                    >
                                                                        {copiedId === `${key}-credentials-view` ? (
                                                                            <><Check className="h-3 w-3" /> Copied</>
                                                                        ) : (
                                                                            <><Copy className="h-3 w-3" /> Copy</>
                                                                        )}
                                                                    </button>
                                                                </div>

                                                                {showLink && credentials.link && (
                                                                    <div
                                                                        className={`rounded-xl border px-3 py-2 ${
                                                                            darkMode
                                                                                ? "border-white/[0.06] bg-white/[0.02]"
                                                                                : "border-slate-200/70 bg-white"
                                                                        }`}
                                                                    >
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
                                                                            <div
                                                                                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                                                                                    darkMode
                                                                                        ? "border-white/[0.06] bg-white/[0.02]"
                                                                                        : "border-slate-200/70 bg-white"
                                                                                }`}
                                                                            >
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
                                                                                    onClick={() => copyGeneric(credentials.accountId, `${key}-account-id-view`)}
                                                                                    title="Copy ID / Email"
                                                                                    className={`shrink-0 rounded-lg p-1.5 transition-colors cursor-pointer ${
                                                                                        darkMode ? "text-zinc-400 hover:bg-white/[0.08] hover:text-white" : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                                                                    }`}
                                                                                >
                                                                                    {copiedId === `${key}-account-id-view` ? (
                                                                                        <Check className="h-3.5 w-3.5 text-[#505824] dark:text-[#d4e19c]" />
                                                                                    ) : (
                                                                                        <Copy className="h-3.5 w-3.5" />
                                                                                    )}
                                                                                </button>
                                                                            </div>
                                                                        )}
                                                                        {credentials.password && (
                                                                            <div
                                                                                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                                                                                    darkMode
                                                                                        ? "border-white/[0.06] bg-white/[0.02]"
                                                                                        : "border-slate-200/70 bg-white"
                                                                                }`}
                                                                            >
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
                                                                                    onClick={() => copyGeneric(credentials.password, `${key}-password-view`)}
                                                                                    title="Copy password"
                                                                                    className={`shrink-0 rounded-lg p-1.5 transition-colors cursor-pointer ${
                                                                                        darkMode ? "text-zinc-400 hover:bg-white/[0.08] hover:text-white" : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                                                                    }`}
                                                                                >
                                                                                    {copiedId === `${key}-password-view` ? (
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
                                    );
                                })()}

                                {/* PROJECT DOCUMENTS */}
                                {!!selectedProject.platform_credentials?.documents?.length && (
                                    <section className="space-y-2.5">
                                        <h4 className={`text-[10px] font-bold uppercase tracking-[0.16em] ${labelBase}`}>
                                            Project Documents ({selectedProject.platform_credentials.documents.length})
                                        </h4>
                                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                            {selectedProject.platform_credentials.documents.map((document) => (
                                                <a
                                                    key={document.id}
                                                    href={document.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className={`group flex items-start justify-between gap-3 rounded-2xl border p-3.5 transition-colors ${
                                                        darkMode
                                                            ? "border-white/[0.08] bg-[#0c0f0d]/70 hover:border-[#d4e19c]/40"
                                                            : "border-slate-200/80 bg-[#f6f7f2]/60 hover:border-[#505824]/40 hover:bg-white"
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
                                {selectedProject.platform_credentials?.env_variables && (
                                    <section className="space-y-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <h4 className={`text-[10px] font-bold uppercase tracking-[0.16em] ${labelBase}`}>
                                                Environment Variables
                                            </h4>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    copyGeneric(
                                                        selectedProject.platform_credentials?.env_variables || "",
                                                        "env-variables-view"
                                                    )
                                                }
                                                className={`inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[10px] font-bold transition-colors cursor-pointer ${
                                                    copiedId === "env-variables-view"
                                                        ? "border-[#505824]/30 bg-[#edf2e4] text-[#505824] dark:border-[#d4e19c]/30 dark:bg-[#d4e19c]/15 dark:text-[#d4e19c]"
                                                        : darkMode
                                                            ? "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09]"
                                                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                                }`}
                                            >
                                                {copiedId === "env-variables-view" ? (
                                                    <><Check className="h-3 w-3" /> Copied</>
                                                ) : (
                                                    <><Copy className="h-3 w-3" /> Copy Env</>
                                                )}
                                            </button>
                                        </div>
                                        <pre
                                            className={`max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-2xl border p-4 font-mono text-xs leading-relaxed ${
                                                darkMode
                                                    ? "border-white/[0.08] bg-[#0c0f0d] text-zinc-300"
                                                    : "border-slate-200/80 bg-[#f6f7f2] text-slate-700"
                                            }`}
                                        >
                                            {selectedProject.platform_credentials.env_variables}
                                        </pre>
                                    </section>
                                )}

                                {/* ADDITIONAL LINKS */}
                                <section className="space-y-2.5">
                                    <h4 className={`text-[10px] font-bold uppercase tracking-[0.16em] ${labelBase}`}>
                                        Additional Links ({selectedProject.links?.length || 0})
                                    </h4>
                                    {!selectedProject.links || selectedProject.links.length === 0 ? (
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
                                            {selectedProject.links.map((link) => {
                                                const isOpen = expandedLinkId === link.id;
                                                const hasCreds = Boolean(link.username || link.password);
                                                return (
                                                    <div
                                                        key={link.id}
                                                        className={`overflow-hidden rounded-2xl border ${
                                                            darkMode
                                                                ? "border-white/[0.08] bg-[#0c0f0d]/70"
                                                                : "border-slate-200/80 bg-[#f6f7f2]/60"
                                                        }`}
                                                    >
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
                                                                                ? "border-[#505824]/30 bg-[#edf2e4] text-[#505824] dark:border-[#d4e19c]/30 dark:bg-[#d4e19c]/15 dark:text-[#d4e19c]"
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
                                                                            <div
                                                                                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                                                                                    darkMode
                                                                                        ? "border-white/[0.06] bg-white/[0.02]"
                                                                                        : "border-slate-200/70 bg-slate-50/70"
                                                                                }`}
                                                                            >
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
                                                                                        darkMode ? "text-zinc-400 hover:bg-white/[0.08] hover:text-white" : "text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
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
                                                                            <div
                                                                                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                                                                                    darkMode
                                                                                        ? "border-white/[0.06] bg-white/[0.02]"
                                                                                        : "border-slate-200/70 bg-slate-50/70"
                                                                                }`}
                                                                            >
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
                                                                                        darkMode ? "text-zinc-400 hover:bg-white/[0.08] hover:text-white" : "text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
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

                            {/* MODAL FOOTER */}
                            <div
                                className={`flex shrink-0 flex-col-reverse gap-2.5 border-t px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6 ${
                                    darkMode
                                        ? "border-white/[0.08] bg-white/[0.02]"
                                        : "border-slate-200/80 bg-[#f6f7f2]/70"
                                }`}
                            >
                                <button
                                    type="button"
                                    onClick={() => setIsViewModalOpen(false)}
                                    className={`h-10 rounded-xl border px-5 text-xs font-bold transition-colors cursor-pointer ${
                                        darkMode
                                            ? "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09]"
                                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                    }`}
                                >
                                    Close
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleCopyProjectPackage(selectedProject, "project-package")}
                                    className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 text-xs font-bold shadow-xs transition-colors cursor-pointer ${
                                        copiedId === "project-package"
                                            ? "border border-[#505824]/30 bg-[#edf2e4] text-[#505824] dark:border-[#d4e19c]/30 dark:bg-[#d4e19c]/20 dark:text-[#d4e19c]"
                                            : darkMode
                                                ? "bg-[#d4e19c] text-[#181f10] hover:bg-[#e1ecaf]"
                                                : "bg-[#505824] text-white hover:bg-[#3f461b]"
                                    }`}
                                >
                                    {copiedId === "project-package" ? (
                                        <>
                                            <Check className="h-4 w-4" /> Package Copied
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="h-4 w-4" /> Copy Full Package
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}