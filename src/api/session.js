/**
 * تخزين بيانات الدخول (التوكن + المستخدم).
 * "تذكرني" → localStorage (يضل بعد سكر المتصفح)، غير هيك → sessionStorage.
 */
const TOKEN_KEY = "sanaa_token";
const USER_KEY = "sanaa_user";

export function saveAuth({ token, user }, remember = false) {
    clearAuth();
    const store = remember ? localStorage : sessionStorage;
    store.setItem(TOKEN_KEY, token);
    store.setItem(USER_KEY, JSON.stringify(user));
}

export function getToken() {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

export function getStoredUser() {
    const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
    try {
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export function clearAuth() {
    [localStorage, sessionStorage].forEach((store) => {
        store.removeItem(TOKEN_KEY);
        store.removeItem(USER_KEY);
    });
}

/**
 * وين يروح المستخدم بعد الدخول حسب نوع حسابه (role من رد السيرفر، مش من صفحة الدخول).
 * كل نوع حساب إله لوحة تحكم بمجلده داخل src/pages/dashboard/
 */
const ROLE_HOME = {
    customer: "/dashboard/customer",
    craftsman: "/dashboard/craftsman",
    institution: "/dashboard/institution",
    contractor: "/dashboard/contractor",
    admin: "/dashboard/admin",
};

export function homePathForRole(role) {
    return ROLE_HOME[role] || "/dashboard";
}

// الأدوار اللي بتحتاج موافقة الأدمن قبل ما تستخدم المنصة (US-10)
const REVIEWED_ROLES = ["craftsman", "institution", "contractor"];

/**
 * حالة الحساب: approved | pending | rejected | draft | suspended
 * السيرفر ممكن يرجّعها بأكثر من اسم (status / review_status / account_status أو جوا جدول الدور).
 * العميل والأدمن: approved دايماً (إلا لو موقوف).
 */
export function accountStatus(user) {
    if (!user) return "pending";
    const profile = user.craftsman || user.institution || user.contractor || {};
    const raw = String(
        user.review_status || profile.review_status || profile.status || user.account_status || user.verification_status || ""
    ).toLowerCase();
    if (String(user.status || "").toLowerCase() === "suspended") return "suspended";
    if (!REVIEWED_ROLES.includes(user.role)) return "approved";
    if (["approved", "verified", "active"].includes(raw)) return "approved";
    if (["rejected", "draft", "pending"].includes(raw)) return raw;
    // ما رجعت حالة: بنعتمد على status العام لو فيه approved
    return String(user.status || "").toLowerCase() === "approved" ? "approved" : "pending";
}

/**
 * الحساب لسا ما انوافق عليه (أو موقوف) → شاشة المراجعة بدل اللوحة.
 * المؤسسة: بتدخل لوحتها دايماً وفيها تنبيه التوثيق (شاشة المراجعة بس لو موقوفة).
 */
export const needsReview = (user) => {
    const status = accountStatus(user);
    if (user?.role === "institution") return status === "suspended";
    return status !== "approved";
};

/** وين يروح المستخدم بعد الدخول أو التحقق (US-01، US-02) */
export function nextPathForUser(user) {
    return needsReview(user) ? "/account-review" : homePathForRole(user?.role);
}

// الدور اللي اختاره الزائر بصفحة اختيار الدور (US-01) — دور السيرفر دايماً أولى منه
const ENTRY_MODE_KEY = "sanaa_entry_mode";
export function setEntryMode(role) {
    try {
        localStorage.setItem(ENTRY_MODE_KEY, role);
    } catch {
        // التخزين مش متاح
    }
}
export function getEntryMode() {
    try {
        return localStorage.getItem(ENTRY_MODE_KEY) || "";
    } catch {
        return "";
    }
}

/**
 * بيانات التحقق من الإيميل بين الصفحات:
 * email + purpose (register | reset) + وين نروح بعد التحقق.
 */
export function setPendingVerification(email, purpose, redirect) {
    sessionStorage.setItem("sanaa_pending_email", email);
    sessionStorage.setItem("sanaa_verification_purpose", purpose);
    sessionStorage.setItem("sanaa_verification_redirect", redirect);
}

export function getPendingVerification() {
    return {
        email: sessionStorage.getItem("sanaa_pending_email") || "",
        purpose: sessionStorage.getItem("sanaa_verification_purpose") || "register",
        redirect: sessionStorage.getItem("sanaa_verification_redirect") || "/dashboard",
    };
}

export function clearPendingVerification() {
    ["sanaa_pending_email", "sanaa_verification_purpose", "sanaa_verification_redirect"].forEach((k) =>
        sessionStorage.removeItem(k)
    );
}
