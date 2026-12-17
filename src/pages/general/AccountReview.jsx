import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CircleCheck, Clock, LogOut, PencilLine, ShieldAlert, X } from "lucide-react";
import { getMe, logout } from "../../api/endpoints";
import { accountStatus, clearAuth, getStoredUser, homePathForRole, needsReview, saveAuth, getToken } from "../../api/session";

// صفحة التسجيل لكل نوع حساب (للتعديل وإعادة الإرسال بعد الرفض — D68)
const SIGNUP_PATH = {
    craftsman: "/craftsman-signup",
    institution: "/institution-signup",
    contractor: "/contractor-signup",
};

/**
 * شاشة "الحساب قيد المراجعة" (US-06، US-08، US-09، US-10):
 * الحرفي/المؤسسة/المقاول قبل موافقة الأدمن — قيد المراجعة، مرفوض (مع السبب)، أو موقوف.
 */
export default function AccountReview() {
    const { t, i18n } = useTranslation("signupCommon");
    const navigate = useNavigate();
    const r = "accountReview";
    const [user, setUser] = useState(getStoredUser);
    const locale = `${i18n.language}-u-nu-latn`;

    // ما في جلسة → صفحة الدخول
    useEffect(() => {
        if (!getToken()) navigate("/login", { replace: true });
        // المؤسسة (والحساب الموثّق) ما إلهم هالشاشة → لوحتهم مباشرة
        const stored = getStoredUser();
        if (stored && !needsReview(stored)) navigate(homePathForRole(stored.role), { replace: true });
    }, [navigate]);

    // نحدّث الحالة من السيرفر (الأدمن ممكن يكون وافق أو رفض من آخر دخول) — GET /auth/me
    useEffect(() => {
        let alive = true;
        getMe()
            .then((res) => {
                const fresh = res.data?.user || res.data;
                if (!alive || !fresh) return;
                setUser(fresh);
                // نخزّنها بنفس مكان الجلسة الحالية
                const remember = Boolean(localStorage.getItem("sanaa_token"));
                saveAuth({ token: getToken(), user: fresh }, remember);
                // انوافق عليه → لوحته مباشرة
                if (!needsReview(fresh)) navigate(homePathForRole(fresh.role), { replace: true });
            })
            .catch(() => {});
        return () => {
            alive = false;
        };
    }, [navigate]);

    useEffect(() => {
        document.documentElement.dir = i18n.language === "ar" ? "rtl" : "ltr";
        document.documentElement.lang = i18n.language;
    }, [i18n.language]);

    const status = accountStatus(user);
    const reason = user?.rejection_reason || user?.suspended_reason || user?.reason || "";
    const submitted = user?.submitted_at || user?.created_at;

    const signOut = async () => {
        try {
            await logout();
        } catch {
            // الجلسة ممكن تكون منتهية أصلاً
        }
        clearAuth();
        navigate("/login", { replace: true });
    };

    const view = {
        pending: { icon: Clock, tone: "bg-[#FFF7D6] text-[#9A7400]" },
        rejected: { icon: X, tone: "bg-[#FDE8E8] text-[#DC2626]" },
        suspended: { icon: ShieldAlert, tone: "bg-[#FDE8E8] text-[#DC2626]" },
        draft: { icon: PencilLine, tone: "bg-[#EEF5FC] text-[#3D8BC9]" },
    }[status] || { icon: CircleCheck, tone: "bg-[#DCFCE7] text-[#16A34A]" };
    const Icon = view.icon;
    const role = user?.role;

    return (
        <div className="flex min-h-dvh flex-col bg-gradient-to-b from-[#dbeaf5] to-white">
            <header className="bg-white py-4 shadow-md shadow-[#0000001A]">
                <div className="mx-auto flex w-[90%] items-center justify-between">
                    <button type="button" onClick={() => navigate("/")} className="cursor-pointer">
                        <img src="/images/logo w 1.svg" alt="صنعة" className="w-[110px]" />
                    </button>
                    <button
                        type="button"
                        onClick={() => i18n.changeLanguage(i18n.language === "ar" ? "en" : "ar")}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#4B9AD2] text-xs font-bold text-[#4B9AD2]"
                    >
                        {i18n.language === "ar" ? "EN" : "AR"}
                    </button>
                </div>
            </header>

            <main className="flex flex-1 items-center justify-center px-4 py-10">
                <section className="success-screen w-full max-w-[480px] rounded-3xl border border-slate-100 bg-white p-6 text-center shadow-xl shadow-slate-200/50 sm:p-10">
                    <span className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${view.tone}`}>
                        <Icon size={28} strokeWidth={2} />
                    </span>
                    <h1 className="mt-5 text-[22px] font-bold text-[#1E293B]">{t(`${r}.${status}.title`)}</h1>
                    <p className="mt-2 text-[14px] leading-[1.9] text-[#64748B]">{t(`${r}.${status}.desc`, { role: t(`${r}.roles.${role}`, "") })}</p>

                    {status === "pending" && submitted && (
                        <p className="mt-5 rounded-xl bg-[#F8FAFC] px-4 py-3 text-[13px] text-[#475569]">
                            {t(`${r}.submittedOn`)}{" "}
                            <span className="font-bold text-[#1E293B]">
                                {new Date(submitted).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })}
                            </span>
                        </p>
                    )}

                    {(status === "rejected" || status === "suspended") && (
                        <div role="alert" className="mt-5 rounded-xl bg-[#FDECEC] px-4 py-3 text-start">
                            <p className="text-[12px] font-bold text-[#B91C1C]">{t(`${r}.reasonLabel`)}</p>
                            <p className="mt-1 text-[13px] leading-[1.8] text-[#7F1D1D]">{reason || t(`${r}.noReason`)}</p>
                        </div>
                    )}

                    {status === "pending" && <p className="mt-4 text-[12px] leading-[1.8] text-[#94A3B8]">{t(`${r}.pending.note`)}</p>}

                    <div className="mt-7 flex flex-col gap-3">
                        {/* المرفوض/المسودة: يكمّل أو يصحّح بياناته ويرجع يرسلها للمراجعة */}
                        {(status === "rejected" || status === "draft") && SIGNUP_PATH[role] && (
                            <button
                                type="button"
                                onClick={() => navigate(SIGNUP_PATH[role], { state: { resubmit: true } })}
                                className="h-12 w-full cursor-pointer rounded-xl bg-[#4ba0d8] text-[15px] font-bold text-white btn-wipe"
                            >
                                {t(`${r}.${status}.action`)}
                            </button>
                        )}
                        {/* قيد المراجعة: الملف الشخصي بس (US-06 السيناريو 6) */}
                        {status === "pending" && role && (
                            <button
                                type="button"
                                onClick={() => navigate(homePathForRole(role))}
                                className="h-12 w-full cursor-pointer rounded-xl border border-[#4ba0d8] text-[15px] font-semibold text-[#4B9AD2] btn-wipe btn-wipe-outline"
                            >
                                {t(`${r}.pending.action`)}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={signOut}
                            className="mx-auto mt-1 inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-[#64748B] hover:text-[#DC2626]"
                        >
                            <LogOut size={15} className="rtl:rotate-180" />
                            {t(`${r}.logout`)}
                        </button>
                    </div>
                </section>
            </main>
        </div>
    );
}
