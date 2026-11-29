import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";
import { EXPIRED_SAMPLE, TRIAL, isTrialExpired } from "./subscriptionData";
import { Building2, CalendarDays, Check, Clock, FileText, Gift, Landmark, Loader2, Lock, Minus, RotateCcw, Smartphone, TriangleAlert, Wallet, WifiOff, X } from "lucide-react";

const card = "rounded-[20px] border border-[#DDDDDD] bg-white";

// ===== بيانات تجريبية =====
// ⚠️ ما في endpoints للاشتراكات والفواتير لسا — النصوص بملف الترجمة: subscription
const PLAN = { price: 150, renewsOn: "2027-01-14", since: "2026-12-14", published: 4 };
const INVOICES = [
    { id: "INV-2026-000147", date: "2026-12-14", from: "2026-12-14", to: "2027-01-14", total: 150 },
    { id: "INV-2026-000131", date: "2026-11-14", from: "2026-11-14", to: "2026-12-14", total: 150 },
    { id: "INV-2026-000118", date: "2026-10-14", from: "2026-10-14", to: "2026-11-14", total: 150 },
];
const INVOICES_PREVIEW = 1;
const FEATURES = ["tenders", "invites", "badge"];
// وسائل الدفع المتاحة: تحويل بنكي أو جوال باي
const METHODS = [
    { id: "bank", icon: Landmark },
    { id: "jawwalPay", icon: Smartphone },
];

// الشهر المجاني (⚠️ تجريبي): بينتهي بنفس يوم بدء الاشتراك المدفوع
// مزايا الباقة (نفسها بالشهر المجاني وبعد انتهائه)
const PLAN_FEATURES = ["tenders", "invites", "badge"];
// مقارنة الخطة المجانية بباقة المؤسسة — true/false = ✓/✗، والنص بملف الترجمة
const COMPARE = [
    { id: "tenders", free: "text", plan: "text" },
    { id: "invites", free: false, plan: true },
    { id: "badge", free: false, plan: true },
];

/** نافذة بسيطة بنفس شكل نوافذ اللوحة — بتسكر بزر X أو Esc أو الضغط برا */
function Modal({ icon: Icon, tone, title, subtitle, onClose, children, footer }) {
    const { t } = useTranslation("institutionDashboard");
    useEffect(() => {
        const onKey = (e) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div aria-hidden="true" onClick={onClose} className="dim-backdrop absolute inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]" />
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="sub-modal-title"
                className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-[520px] flex-col overflow-hidden rounded-[20px] bg-white shadow-[0_24px_60px_rgba(15,23,42,0.25)]"
            >
                <div className="flex items-center gap-4 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-5">
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                        <Icon size={20} strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0 flex-1">
                        <h2 id="sub-modal-title" className="text-[18px] font-semibold text-[#1E293B]">
                            {title}
                        </h2>
                        <p className="mt-0.5 text-[12px] text-[#64748B]">{subtitle}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t("subscription.close")}
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-[#F1F5F9]"
                    >
                        <X size={20} />
                    </button>
                </div>
                <div className="overflow-y-auto px-6 py-5">{children}</div>
                <div className="flex justify-end gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">{footer}</div>
            </div>
        </div>
    );
}

/** "اشتراكي" بعد الاشتراك — باقة المؤسسة ووسيلة الدفع والفواتير */
function ActiveView({ initialMethod, initialFlash }) {
    const { t, i18n } = useTranslation("institutionDashboard");
    const locale = `${i18n.language}-u-nu-latn`;
    const sb = "subscription";

    // ⚠️ كل الإجراءات محلية لحد ما تجهز الـ endpoints
    const [method, setMethod] = useState(initialMethod);
    const [pickedMethod, setPickedMethod] = useState(initialMethod);
    const [autoRenew, setAutoRenew] = useState(true);
    const [modal, setModal] = useState(null); // "method" | "cancel" | null
    const [showAll, setShowAll] = useState(false);
    const [flash, setFlash] = useState(initialFlash || "");

    const fmt = (d, opts = { day: "numeric", month: "long", year: "numeric" }) => new Date(`${d}T00:00`).toLocaleDateString(locale, opts);
    const money = (n) => t(`${sb}.money`, { value: n.toFixed(2) });
    const invoices = showAll ? INVOICES : INVOICES.slice(0, INVOICES_PREVIEW);

    const info = [
        { key: autoRenew ? "renews" : "ends", icon: Clock, value: fmt(PLAN.renewsOn) },
        { key: "method", icon: Wallet, value: t(`${sb}.methods.${method}.label`) },
        { key: "since", icon: CalendarDays, value: fmt(PLAN.since) },
    ];

    return (
        <div className="mx-auto flex max-w-[1100px] flex-col gap-5">
            <h1 className="text-[24px] font-bold text-[#1E293B]">{t(`${sb}.title`)}</h1>

            {flash && (
                <p role="status" className="rounded-xl border border-[#A7E8CF] bg-[#ECFDF5] px-4 py-3 text-[13px] text-[#059669]">
                    {flash}
                </p>
            )}

            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
                <div className="flex min-w-0 flex-col gap-8">
                    {/* الباقة */}
                    <section className={`${card} p-5 sm:p-6`}>
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <h2 className="text-[20px] font-bold text-[#1E293B]">{t(`${sb}.plan.name`)}</h2>
                                <p className="mt-1 text-[12px] text-[#64748B]">{t(`${sb}.plan.price`, { price: PLAN.price })}</p>
                            </div>
                            <span
                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${autoRenew ? "bg-[#DCFCE7] text-[#16A34A]" : "bg-[#FFF7D6] text-[#9A7400]"}`}
                            >
                                <span className={`h-1.5 w-1.5 rounded-full ${autoRenew ? "bg-[#16A34A]" : "bg-[#D97706]"}`} aria-hidden="true" />
                                {t(`${sb}.plan.${autoRenew ? "active" : "ending"}`)}
                            </span>
                        </div>

                        <dl className="mt-5 grid gap-3 sm:grid-cols-3">
                            {info.map(({ key, icon: Icon, value }) => (
                                <div key={key} className="rounded-xl bg-[#F8FAFC] px-4 py-3.5">
                                    <dt className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                                        <Icon size={13} strokeWidth={1.8} />
                                        {t(`${sb}.info.${key}`)}
                                    </dt>
                                    <dd className="mt-1.5 text-[14px] font-bold text-[#1E293B] tabular-nums">{value}</dd>
                                </div>
                            ))}
                        </dl>

                        <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-[#F1F5F9] pt-5">
                            <button
                                type="button"
                                onClick={() => {
                                    setPickedMethod(method);
                                    setModal("method");
                                }}
                                className="h-11 cursor-pointer rounded-xl border border-[#4B9AD2] px-5 text-[13px] font-semibold text-[#3D8BC9] btn-wipe btn-wipe-outline"
                            >
                                {t(`${sb}.changeMethod`)}
                            </button>
                            {autoRenew ? (
                                <button
                                    type="button"
                                    onClick={() => setModal("cancel")}
                                    className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-[#F5B5B5] px-5 text-[13px] font-semibold text-[#DC2626] transition-colors hover:bg-[#FEF2F2]"
                                >
                                    <X size={15} />
                                    {t(`${sb}.cancelRenewal`)}
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAutoRenew(true);
                                        setFlash(t(`${sb}.resumedFlash`));
                                    }}
                                    className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-[#16A34A] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#15803D]"
                                >
                                    <RotateCcw size={15} />
                                    {t(`${sb}.resumeRenewal`)}
                                </button>
                            )}
                        </div>
                    </section>

                    {/* الفواتير */}
                    <section>
                        <div className="flex items-center justify-between gap-3">
                            <h2 className="text-[17px] font-bold text-[#1E293B]">{t(`${sb}.invoices.title`)}</h2>
                            {INVOICES.length > INVOICES_PREVIEW && (
                                <button
                                    type="button"
                                    onClick={() => setShowAll((x) => !x)}
                                    aria-expanded={showAll}
                                    className="cursor-pointer text-[12px] font-semibold text-[#4B9AD2] hover:underline"
                                >
                                    {t(`${sb}.invoices.${showAll ? "less" : "all"}`)}
                                </button>
                            )}
                        </div>
                        <div className="mt-3 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
                            <table className="w-full min-w-[560px] text-[12px]">
                                <thead className="bg-[#F8FAFC] text-[11px] text-[#64748B]">
                                    <tr>
                                        {["number", "date", "period", "total"].map((k) => (
                                            <th key={k} scope="col" className="px-4 py-3 text-start font-medium">
                                                {t(`${sb}.invoices.cols.${k}`)}
                                            </th>
                                        ))}
                                        <th scope="col" className="px-4 py-3">
                                            <span className="sr-only">{t(`${sb}.invoices.cols.file`)}</span>
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#F1F5F9]">
                                    {invoices.map((inv) => (
                                        <tr key={inv.id}>
                                            <td className="px-4 py-3.5 font-bold text-[#3D8BC9]">
                                                <bdi dir="ltr">{inv.id}</bdi>
                                            </td>
                                            <td className="px-4 py-3.5 text-[#334155] tabular-nums">{fmt(inv.date)}</td>
                                            <td className="px-4 py-3.5 text-[#334155] tabular-nums">
                                                {t(`${sb}.invoices.period`, {
                                                    from: fmt(inv.from, { day: "numeric", month: "long" }),
                                                    to: fmt(inv.to, { day: "numeric", month: "long" }),
                                                })}
                                            </td>
                                            <td className="px-4 py-3.5 font-semibold text-[#1E293B] tabular-nums">{money(inv.total)}</td>
                                            <td className="px-4 py-3.5 text-end">
                                                {/* ⚠️ ما في رابط PDF لسا */}
                                                <button
                                                    type="button"
                                                    disabled
                                                    title={t(`${sb}.invoices.soon`)}
                                                    className="inline-flex h-7 items-center gap-1 rounded-md bg-[#EEF5FC] px-2.5 text-[10px] font-semibold text-[#3D8BC9] disabled:cursor-not-allowed"
                                                >
                                                    <FileText size={12} />
                                                    PDF
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>

                {/* ما يشمله الاشتراك */}
                <aside className={`${card} p-5`}>
                    <h2 className="text-[15px] font-bold text-[#1E293B]">{t(`${sb}.features.title`)}</h2>
                    <ul className="mt-4 flex flex-col gap-3.5">
                        {FEATURES.map((id) => (
                            <li key={id} className="flex items-start gap-2.5 text-[13px] text-[#334155]">
                                <Check size={16} strokeWidth={2.5} className="mt-0.5 shrink-0 text-[#10B981]" />
                                {t(`${sb}.features.items.${id}`, { count: PLAN.published })}
                            </li>
                        ))}
                    </ul>
                </aside>
            </div>

            {modal === "method" && (
                <Modal
                    icon={Wallet}
                    tone="bg-[#E3EFFA] text-[#3D8BC9]"
                    title={t(`${sb}.methodModal.title`)}
                    subtitle={t(`${sb}.methodModal.subtitle`)}
                    onClose={() => setModal(null)}
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setModal(null)}
                                className="h-11 min-w-[100px] cursor-pointer rounded-xl border border-[#DDDDDD] bg-white px-6 text-[14px] font-medium text-[#334155] transition-colors hover:bg-[#F1F5F9]"
                            >
                                {t(`${sb}.cancel`)}
                            </button>
                            <button
                                type="button"
                                disabled={pickedMethod === method}
                                onClick={() => {
                                    setMethod(pickedMethod);
                                    setModal(null);
                                    setFlash(t(`${sb}.methodFlash`, { method: t(`${sb}.methods.${pickedMethod}.label`) }));
                                }}
                                className="h-11 cursor-pointer rounded-xl bg-[#4B9AD2] px-6 text-[14px] font-semibold text-white btn-wipe disabled:cursor-not-allowed disabled:bg-[#DCE6EF] disabled:text-[#94A3B8]"
                            >
                                {t(`${sb}.save`)}
                            </button>
                        </>
                    }
                >
                    <div role="radiogroup" className="flex flex-col gap-2.5">
                        {METHODS.map(({ id, icon: Icon }) => {
                            const on = pickedMethod === id;
                            return (
                                <label
                                    key={id}
                                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3.5 transition-colors ${on ? "border-[#4B9AD2] bg-[#F3F8FD]" : "border-[#DDDDDD] hover:bg-[#F8FAFC]"}`}
                                >
                                    <input
                                        type="radio"
                                        name="payment_method"
                                        value={id}
                                        checked={on}
                                        onChange={() => setPickedMethod(id)}
                                        className="sr-only"
                                    />
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF5FC] text-[#3D8BC9]">
                                        <Icon size={18} strokeWidth={1.8} />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-[13px] font-bold text-[#1E293B]">{t(`${sb}.methods.${id}.label`)}</span>
                                        <span className="mt-0.5 block text-[11px] text-[#64748B]">{t(`${sb}.methods.${id}.desc`)}</span>
                                    </span>
                                    {on && <Check size={18} strokeWidth={2.5} className="shrink-0 text-[#4B9AD2]" />}
                                </label>
                            );
                        })}
                    </div>
                </Modal>
            )}

            {modal === "cancel" && (
                <Modal
                    icon={TriangleAlert}
                    tone="bg-[#FEF2F2] text-[#DC2626]"
                    title={t(`${sb}.cancelModal.title`)}
                    subtitle={t(`${sb}.cancelModal.subtitle`)}
                    onClose={() => setModal(null)}
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setModal(null)}
                                className="h-11 min-w-[100px] cursor-pointer rounded-xl border border-[#DDDDDD] bg-white px-6 text-[14px] font-medium text-[#334155] transition-colors hover:bg-[#F1F5F9]"
                            >
                                {t(`${sb}.cancelModal.keep`)}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setAutoRenew(false);
                                    setModal(null);
                                    setFlash(t(`${sb}.cancelledFlash`, { date: fmt(PLAN.renewsOn) }));
                                }}
                                className="h-11 cursor-pointer rounded-xl bg-[#DC2626] px-6 text-[14px] font-semibold text-white transition-colors hover:bg-[#B91C1C]"
                            >
                                {t(`${sb}.cancelModal.confirm`)}
                            </button>
                        </>
                    }
                >
                    <p className="text-[13px] leading-[1.9] text-[#475569]">{t(`${sb}.cancelModal.body`, { date: fmt(PLAN.renewsOn) })}</p>
                    <div className="mt-4 flex items-start gap-3 rounded-xl bg-[#F8FAFC] p-4">
                        <Building2 size={18} className="mt-0.5 shrink-0 text-[#64748B]" />
                        <p className="text-[12px] leading-[1.8] text-[#64748B]">{t(`${sb}.cancelModal.note`)}</p>
                    </div>
                </Modal>
            )}
        </div>
    );
}

/**
 * نافذة وسطية: أيقونة صفرا + عنوان + نص + ملاحظة رمادية، وزر رئيسي ورابط ثانوي.
 * نفس شكل نافذة "انتهى شهرك المجاني" بلوحة المؤسسة.
 */
export function CenteredDialog({ icon: Icon, title, body, note, primary, onPrimary, secondary, secondaryTone = "text-[#3D8BC9]", onSecondary, onClose }) {
    useEffect(() => {
        const onKey = (e) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div aria-hidden="true" onClick={onClose} className="dim-backdrop absolute inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]" />
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="centered-dialog-title"
                className="relative max-h-[calc(100dvh-2rem)] w-full max-w-[420px] overflow-y-auto rounded-[24px] bg-white px-6 pb-6 pt-8 text-center shadow-[0_24px_60px_rgba(15,23,42,0.25)]"
            >
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF3D6] text-[#D97706]">
                    <Icon size={26} strokeWidth={2} />
                </span>
                <h2 id="centered-dialog-title" className="mt-5 text-[20px] font-bold text-[#1E293B]">
                    {title}
                </h2>
                <p className="mt-3 text-[13px] leading-[1.9] text-[#475569]">{body}</p>
                {note && <p className="mt-4 rounded-xl bg-[#F8FAFC] px-4 py-3 text-start text-[12px] leading-[1.8] text-[#64748B]">{note}</p>}
                <button
                    type="button"
                    autoFocus
                    onClick={onPrimary}
                    className="mt-5 h-12 w-full cursor-pointer rounded-xl bg-linear-to-l from-[#1A78BE] to-[#5BAEE4] text-[15px] font-bold text-white btn-wipe ltr:bg-linear-to-r"
                >
                    {primary}
                </button>
                <button type="button" onClick={onSecondary} className={`mx-auto mt-4 block cursor-pointer text-[13px] font-medium hover:underline ${secondaryTone}`}>
                    {secondary}
                </button>
            </div>
        </div>
    );
}

// ⚠️ رقم آخر دفعة (تجريبي) — لما يصير في endpoint بييجي من آخر عملية دفع للمؤسسة
const LAST_WALLET = "0599123412";
const OTP_LENGTH = 6;
// رقم جوال فلسطيني (جوال 059 / أوريدو 056)
const isWalletNumber = (v) => /^05[69]\d{7}$/.test(v.replace(/\s/g, ""));
const formatWallet = (v) => {
    const d = v.replace(/\D/g, "").slice(0, 10);
    return [d.slice(0, 4), d.slice(4, 7), d.slice(7)].filter(Boolean).join(" ");
};

// إعادة إرسال الرمز مسموحة بعد دقيقة
const RESEND_SECONDS = 42;
// بعد 3 محاولات خاطئة بيلغى الدفع وبيرجع لرقم المحفظة
const MAX_ATTEMPTS = 3;
// انتظار تأكيد جوال باي: بعد دقيقة من غير تأكيد بنطمّن المستخدم إنو رح نعلمه
const CONFIRM_SLOW_SECONDS = 60;
// ⚠️ تجريبي: التأكيد بيوصل بعد 3 ثواني (لمعاينة الانتظار الطويل: ?pay=slow)
const CONFIRM_DEMO_MS = 3000;
// ⚠️ رقم فاتورة تجريبي — بيرجعه السيرفر بعد الدفع
const DEMO_INVOICE = "INV-2026-000124";
// 0599123412 ← 059•••••12
const maskWallet = (v) => {
    const d = v.replace(/\D/g, "");
    return d.length > 5 ? `${d.slice(0, 3)}${"•".repeat(d.length - 5)}${d.slice(-2)}` : d;
};

/** مربعات رمز التحقق: كل رقم بمربع، بينتقل لحاله، وبيقبل لصق الرمز كامل */
function OtpBoxes({ value, onChange, length, label, error = false }) {
    const refs = useRef([]);
    const digits = Array.from({ length }, (_, i) => value[i] || "");

    // نفس حركة إدخال الرمز بصفحات إنشاء الحساب
    // React بيعيد كتابة className لما يتغير لون الإطار، فبنشغّل الحركة بعد الرسم
    const pop = (i, delay = 0) => {
        requestAnimationFrame(() => {
            const el = refs.current[i];
            if (!el) return;
            el.style.animationDelay = `${delay}ms`;
            el.classList.remove("digit-animate");
            void el.offsetWidth;
            el.classList.add("digit-animate");
        });
    };

    const setAt = (i, d) => {
        const next = digits.slice();
        next[i] = d;
        onChange(next.join("").slice(0, length));
    };

    return (
        <div dir="ltr" role="group" aria-label={label} className="flex justify-center gap-2.5">
            {digits.map((d, i) => (
                <input
                    key={i}
                    ref={(el) => (refs.current[i] = el)}
                    name={`otp_${i + 1}`}
                    type="text"
                    inputMode="numeric"
                    autoComplete={i === 0 ? "one-time-code" : "off"}
                    autoFocus={i === 0}
                    maxLength={1}
                    value={d}
                    aria-label={`${label} ${i + 1}`}
                    onChange={(e) => {
                        const v = e.target.value.replace(/\D/g, "");
                        if (!v) return setAt(i, "");
                        setAt(i, v.slice(-1));
                        pop(i);
                        refs.current[i + 1]?.focus();
                    }}
                    onKeyDown={(e) => {
                        if (e.key === "Backspace" && !digits[i] && i > 0) {
                            setAt(i - 1, "");
                            refs.current[i - 1]?.focus();
                        }
                        if (e.key === "ArrowLeft") refs.current[i - 1]?.focus();
                        if (e.key === "ArrowRight") refs.current[i + 1]?.focus();
                    }}
                    onPaste={(e) => {
                        const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
                        if (!pasted) return;
                        e.preventDefault();
                        onChange(pasted);
                        // الأرقام الملصوقة بتنط ورا بعض
                        pasted.split("").forEach((_, k) => pop(k, k * 60));
                        refs.current[Math.min(pasted.length, length - 1)]?.focus();
                    }}
                    onFocus={(e) => e.target.select()}
                    className={`h-12 w-11 rounded-xl border bg-white text-center text-[20px] font-bold text-[#1E293B] outline-none transition-colors focus:border-[#4B9AD2] focus:ring-2 focus:ring-[#4B9AD2]/20 sm:h-14 sm:w-12 ${error ? "border-[#DC2626] bg-[#FFFAFA] text-[#B91C1C] focus:border-[#DC2626] focus:ring-[#DC2626]/15" : d ? "border-[#4B9AD2]" : "border-[#DDDDDD]"}`}
                />
            ))}
        </div>
    );
}

/**
 * نافذة "الدفع بجوال باي" على نفس صفحة الاشتراك:
 * 1) رقم المحفظة ← "أرسل الرمز"  2) رمز الـ SMS ← "تأكيد الدفع". ما في خصم بدون الرمز.
 */
function JawwalPayModal({ onClose, onOtherMethod, onPaid, onBank, startDate }) {
    const { t, i18n } = useTranslation("institutionDashboard");
    const locale = `${i18n.language}-u-nu-latn`;
    const navigate = useNavigate();
    const j = "subscription.jawwal";
    // ⚠️ لمعاينة "جوال باي غير متاح" قبل ما يصير في endpoint لحالة الخدمة: ?jawwal=down
    const [params] = useSearchParams();
    const jawwalDown = params.get("jawwal") === "down";
    const [step, setStep] = useState(() => (jawwalDown ? "unavailable" : "phone")); // phone | otp | confirming | success | failed | wallet | unavailable
    // سبب مشكلة المحفظة: low (رصيد غير كافٍ) | none (محفظة غير موجودة)
    const [walletIssue, setWalletIssue] = useState("low");
    const [wallet, setWallet] = useState(() => formatWallet(LAST_WALLET));
    const [touched, setTouched] = useState(false);
    const [code, setCode] = useState("");
    const [busy, setBusy] = useState(false);
    const [resendIn, setResendIn] = useState(0);
    // المحاولات الخاطئة؛ wrong = آخر رمز اندخل غلط (بيروح لما يتعدّل الرمز)؛ cancelled = انلغى بعد 3 محاولات
    const [attempts, setAttempts] = useState(0);
    const [wrong, setWrong] = useState(false);
    const [cancelled, setCancelled] = useState(false);
    const validWallet = isWalletNumber(wallet);
    // ⚠️ لمعاينة الرمز الخاطئ قبل ما يصير في endpoint: افتحي الصفحة بـ ?otp=wrong
    const forceWrong = params.get("otp") === "wrong";
    const slowConfirm = params.get("pay") === "slow";
    // ⚠️ لمعاينة فشل الدفع قبل ما يصير في endpoint: ?pay=fail
    const failConfirm = params.get("pay") === "fail";
    // ⚠️ لمعاينة مشكلة المحفظة عند "أرسل الرمز": ?wallet=low أو ?wallet=none
    const walletPreview = params.get("wallet");
    // ثواني الانتظار بخطوة "جارٍ التأكيد"
    const [waited, setWaited] = useState(0);

    useEffect(() => {
        if (step !== "confirming") return undefined;
        const tick = setInterval(() => setWaited((n) => n + 1), 1000);
        const done = slowConfirm ? null : setTimeout(() => setStep(failConfirm ? "failed" : "success"), CONFIRM_DEMO_MS);
        return () => {
            clearInterval(tick);
            if (done) clearTimeout(done);
        };
    }, [step, slowConfirm, failConfirm]);
    const slow = waited >= CONFIRM_SLOW_SECONDS;

    useEffect(() => {
        if (step !== "otp" || resendIn <= 0) return undefined;
        const id = setTimeout(() => setResendIn((n) => n - 1), 1000);
        return () => clearTimeout(id);
    }, [step, resendIn]);

    useEffect(() => {
        const onKey = (e) => e.key === "Escape" && closeIfAllowed();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    });

    // أثناء التأكيد ما بنسكّر النافذة إلا بعد ما يطوّل (وقتها بنعلمه لما يتأكد)
    const closeIfAllowed = () => {
        if (step === "confirming" && !slow) return;
        if (step === "success") onPaid();
        else onClose();
    };

    // ⚠️ محلي لحد ما يصير في endpoint لإرسال الرمز والتحقق منه
    const sendCode = () => {
        setTouched(true);
        if (!validWallet) return;
        setBusy(true);
        setTimeout(() => {
            setBusy(false);
            if (walletPreview === "low" || walletPreview === "none") {
                setWalletIssue(walletPreview);
                setStep("wallet");
                return;
            }
            setCode("");
            setWrong(false);
            setCancelled(false);
            setStep("otp");
            setResendIn(RESEND_SECONDS);
        }, 600);
    };
    const confirm = () => {
        if (code.length !== OTP_LENGTH) return;
        setBusy(true);
        setTimeout(() => {
            if (!forceWrong) {
                setBusy(false);
                setWaited(0);
                setStep("confirming");
                return;
            }
            setBusy(false);
            const used = attempts + 1;
            if (used >= MAX_ATTEMPTS) {
                // انلغى الدفع: نرجع لرقم المحفظة من جديد
                setAttempts(0);
                setWrong(false);
                setCode("");
                setCancelled(true);
                setStep("phone");
                return;
            }
            setAttempts(used);
            setWrong(true);
        }, 600);
    };
    const editCode = (v) => {
        setCode(v);
        setWrong(false);
    };
    const left = MAX_ATTEMPTS - attempts;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div aria-hidden="true" onClick={closeIfAllowed} className="dim-backdrop absolute inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]" />
            <form
                role="dialog"
                aria-modal="true"
                aria-labelledby="jawwal-title"
                aria-busy={step === "confirming"}
                onSubmit={(e) => {
                    e.preventDefault();
                    if (step === "phone") sendCode();
                    else confirm();
                }}
                className="relative max-h-[calc(100dvh-2rem)] w-full max-w-[420px] overflow-y-auto rounded-[24px] bg-white px-6 pb-6 pt-5 text-center shadow-[0_24px_60px_rgba(15,23,42,0.25)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
                <div className="flex min-h-8 items-center justify-end">
                    {(step !== "confirming" || slow) && (
                        <button
                            type="button"
                            onClick={closeIfAllowed}
                            aria-label={t("subscription.close")}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#94A3B8] transition-colors hover:bg-[#F1F5F9]"
                        >
                            <X size={17} />
                        </button>
                    )}
                </div>
                {step === "success" ? (
                    // نفس حركة النجاح بصفحات إنشاء الحساب: الدائرة بتنط، الصح بينرسم، والقصاصات بتنفجر
                    <div className="success-screen relative mx-auto mt-2 h-16 w-16">
                        <div className="confetti-wrapper inset-0">
                            {Array.from({ length: 12 }, (_, i) => (
                                <span key={i} className={`particle p-${i + 1} top-1/2 left-1/2`} />
                            ))}
                        </div>
                        <div className="check-card relative z-10 flex h-16 w-16 items-center justify-center rounded-full bg-[#DCFCE7]">
                            <svg className="check-icon h-8 w-8" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path d="M5 13l4 4L19 7" stroke="#16A34A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </div>
                    </div>
                ) : (
                    <span
                        className={`mx-auto mt-2 flex h-14 w-14 items-center justify-center rounded-full ${step === "success" ? "bg-[#DCFCE7] text-[#16A34A]" : step === "unavailable" ? "bg-[#F1F5F9] text-[#64748B]" : step === "wallet" ? "bg-[#FFF7D6] text-[#9A7400]" : wrong || step === "failed" ? "bg-[#FDE8E8] text-[#DC2626]" : "bg-[#EEF5FC] text-[#3D8BC9]"}`}
                    >
                        {step === "unavailable" ? (
                            <WifiOff size={24} strokeWidth={1.8} />
                        ) : step === "success" ? (
                            <Check size={26} strokeWidth={2.5} />
                        ) : step === "failed" ? (
                            <X size={26} strokeWidth={2.2} />
                        ) : step === "phone" || step === "wallet" ? (
                            <Wallet size={24} strokeWidth={1.8} />
                        ) : step === "confirming" ? (
                            <Loader2 size={26} strokeWidth={2} className="animate-spin text-[#4B9AD2]" />
                        ) : (
                            <Lock size={24} strokeWidth={1.8} />
                        )}
                    </span>
                )}
                <h2 id="jawwal-title" className="mt-4 text-[20px] font-bold text-[#1E293B]">
                    {step === "wallet" ? t(`${j}.wallet.${walletIssue}.title`) : t(`${j}.${step}.title`)}
                    {step === "otp" && (
                        <>
                            {" "}
                            <bdi dir="ltr">{maskWallet(wallet)}</bdi>
                        </>
                    )}
                </h2>

                {step === "unavailable" ? (
                    <>
                        <p className="mt-3 text-[13px] text-[#64748B]">{t(`${j}.unavailable.desc`)}</p>
                        {/* الخيار معطّل بصرياً */}
                        <div aria-disabled="true" className="mt-5 flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3.5 text-start text-[13px] text-[#94A3B8]">
                            <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border-2 border-[#CBD5E1]" />
                            {t(`${j}.unavailable.option`)}
                        </div>
                        <button
                            type="button"
                            autoFocus
                            onClick={onBank}
                            className="mt-5 h-12 w-full cursor-pointer rounded-xl bg-linear-to-l from-[#1A78BE] to-[#5BAEE4] text-[15px] font-bold text-white btn-wipe ltr:bg-linear-to-r"
                        >
                            {t(`${j}.failed.bank`)}
                        </button>
                    </>
                ) : step === "wallet" ? (
                    <>
                        <p className="mt-4 rounded-xl bg-[#F8FAFC] px-4 py-3 text-[12px] leading-[1.8] text-[#64748B]">
                            {t(`${j}.wallet.${walletIssue}.desc`, {
                                amount: t("subscription.money", { value: PLAN.price.toFixed(2) }),
                                number: wallet,
                            })}
                        </p>
                        <button
                            type="button"
                            autoFocus
                            onClick={onBank}
                            className="mt-5 h-12 w-full cursor-pointer rounded-xl bg-linear-to-l from-[#1A78BE] to-[#5BAEE4] text-[15px] font-bold text-white btn-wipe ltr:bg-linear-to-r"
                        >
                            {t(`${j}.failed.bank`)}
                        </button>
                        <button type="button" onClick={() => setStep("phone")} className="mx-auto mt-4 block cursor-pointer text-[13px] font-medium text-[#3D8BC9] hover:underline">
                            {t(`${j}.otp.changeNumber`)}
                        </button>
                    </>
                ) : step === "failed" ? (
                    <>
                        <p className="mt-3 text-[13px] text-[#64748B]">{t(`${j}.failed.desc`)}</p>
                        <button
                            type="button"
                            autoFocus
                            onClick={() => {
                                // من أول: رقم المحفظة (معبّى) ← رمز جديد
                                setCode("");
                                setWrong(false);
                                setAttempts(0);
                                setStep("phone");
                            }}
                            className="mt-5 h-12 w-full cursor-pointer rounded-xl bg-linear-to-l from-[#1A78BE] to-[#5BAEE4] text-[15px] font-bold text-white btn-wipe ltr:bg-linear-to-r"
                        >
                            {t(`${j}.failed.retry`)}
                        </button>
                        <button
                            type="button"
                            onClick={onBank}
                            className="mt-3 h-12 w-full cursor-pointer rounded-xl border border-[#4B9AD2] text-[14px] font-semibold text-[#3D8BC9] btn-wipe btn-wipe-outline"
                        >
                            {t(`${j}.failed.bank`)}
                        </button>
                    </>
                ) : step === "success" ? (
                    <div className="success-screen">
                        <p className="mt-3 text-[13px] text-[#64748B]">
                            {t(`${j}.success.period`, {
                                from: startDate.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }),
                                to: new Date(startDate.getFullYear(), startDate.getMonth() + 1, startDate.getDate()).toLocaleDateString(locale, {
                                    day: "numeric",
                                    month: "long",
                                    year: "numeric",
                                }),
                            })}
                        </p>
                        <p className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-[#F3F8FD] px-4 py-3 text-[12px] text-[#475569]">
                            <FileText size={15} className="shrink-0 text-[#4B9AD2]" />
                            <span>
                                {t(`${j}.success.invoice`)} <bdi dir="ltr">{DEMO_INVOICE}</bdi> {t(`${j}.success.invoiceSent`)}
                            </span>
                        </p>
                        {/* أول شي بتعمله المؤسسة بعد الاشتراك: نشر مناقصة */}
                        <button
                            type="button"
                            autoFocus
                            onClick={() => {
                                onPaid();
                                navigate("/dashboard/institution/tenders/new");
                            }}
                            className="mt-5 h-12 w-full cursor-pointer rounded-xl bg-linear-to-l from-[#1A78BE] to-[#5BAEE4] text-[15px] font-bold text-white btn-wipe ltr:bg-linear-to-r"
                        >
                            {t(`${j}.success.newTender`)}
                        </button>
                        <button type="button" onClick={onPaid} className="mx-auto mt-4 block cursor-pointer text-[13px] font-medium text-[#3D8BC9] hover:underline">
                            {t(`${j}.success.mySubscription`)}
                        </button>
                    </div>
                ) : step === "confirming" ? (
                    <>
                        <p className="mt-2 text-[13px] text-[#64748B]">{t(`${j}.confirming.desc`)}</p>
                        <div className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-[#F3F8FD] px-4 py-3.5">
                            <span className="text-[12px] text-[#475569]">{t("subscription.subscribeModal.plan")}</span>
                            <span className="text-[14px] font-bold text-[#1E293B] tabular-nums">{t("subscription.money", { value: PLAN.price.toFixed(2) })}</span>
                        </div>
                        <p role="status" className="mt-4 rounded-xl bg-[#F8FAFC] px-4 py-3 text-[12px] leading-[1.8] text-[#64748B]">
                            {t(`${j}.confirming.${slow ? "slow" : "note"}`)}
                        </p>
                    </>
                ) : step === "phone" ? (
                    <>
                        {cancelled && (
                            <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-[#FDECEC] px-4 py-3 text-start text-[12px] leading-[1.8] text-[#B91C1C]">
                                <TriangleAlert size={15} className="mt-0.5 shrink-0" />
                                {t(`${j}.otp.cancelled`, { count: MAX_ATTEMPTS })}
                            </p>
                        )}
                        <div className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-[#F3F8FD] px-4 py-3.5">
                            <span className="text-[12px] text-[#475569]">{t("subscription.subscribeModal.plan")}</span>
                            <span className="text-[14px] font-bold text-[#1E293B] tabular-nums">{t("subscription.money", { value: PLAN.price.toFixed(2) })}</span>
                        </div>
                        <label className="mt-5 block text-start">
                            <span className="mb-2 block text-[14px] font-bold text-[#1E293B]">{t(`${j}.phone.label`)}</span>
                            <span className="relative block">
                                <input
                                    name="wallet_number"
                                    type="tel"
                                    inputMode="numeric"
                                    autoComplete="tel"
                                    autoFocus
                                    dir="ltr"
                                    value={wallet}
                                    onChange={(e) => setWallet(formatWallet(e.target.value))}
                                    onBlur={() => setTouched(true)}
                                    aria-invalid={touched && !validWallet}
                                    placeholder="0599 123 456"
                                    className="h-12 w-full rounded-xl border border-[#4B9AD2] bg-white pe-4 ps-11 text-start text-[15px] font-medium tracking-wide text-[#1E293B] outline-none placeholder:text-[#94A3B8] focus:ring-2 focus:ring-[#4B9AD2]/20 aria-[invalid=true]:border-red-400 rtl:text-right"
                                />
                                <Smartphone size={18} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-[#64748B] rtl:start-auto rtl:end-3.5" />
                            </span>
                            {touched && !validWallet ? (
                                <span role="alert" className="mt-1.5 block text-[11px] text-red-500">{t(`${j}.phone.invalid`)}</span>
                            ) : (
                                <span className="mt-1.5 block text-[11px] text-[#64748B]">{t(`${j}.phone.hint`)}</span>
                            )}
                        </label>
                    </>
                ) : (
                    <>
                        {!wrong && <p className="mt-2 text-[13px] text-[#64748B]">{t(`${j}.otp.desc`)}</p>}
                        <div className="mt-5">
                            <OtpBoxes value={code} onChange={editCode} length={OTP_LENGTH} label={t(`${j}.otp.label`)} error={wrong} />
                        </div>
                        {wrong ? (
                            <p role="alert" className="mt-4 flex items-center gap-2 rounded-xl bg-[#FDECEC] px-4 py-3 text-start text-[12px] text-[#B91C1C]">
                                <TriangleAlert size={15} className="shrink-0" />
                                {t(`${j}.otp.wrong`, { count: left })}
                            </p>
                        ) : (
                        <p className="mt-4 text-[12px] text-[#64748B]">
                            {resendIn > 0 ? (
                                <>
                                    {t(`${j}.otp.resendIn`)}{" "}
                                    <span className="font-bold text-[#1E293B] tabular-nums" dir="ltr">
                                        {Math.floor(resendIn / 60)}:{String(resendIn % 60).padStart(2, "0")}
                                    </span>
                                </>
                            ) : (
                                <button type="button" onClick={sendCode} className="cursor-pointer font-semibold text-[#3D8BC9] hover:underline">
                                    {t(`${j}.otp.resend`)}
                                </button>
                            )}
                        </p>
                        )}
                    </>
                )}

                {["confirming", "success", "failed", "wallet", "unavailable"].includes(step) ? null : wrong ? (
                    <button
                        type="button"
                        onClick={sendCode}
                        disabled={busy}
                        className="mt-5 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#4B9AD2] text-[15px] font-bold text-[#3D8BC9] btn-wipe btn-wipe-outline disabled:cursor-wait"
                    >
                        {busy && <Loader2 size={16} className="animate-spin" />}
                        {t(`${j}.otp.resend`)}
                    </button>
                ) : (
                <button
                    type="submit"
                    disabled={busy || (step === "otp" && code.length !== OTP_LENGTH)}
                    className="mt-5 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-linear-to-l from-[#1A78BE] to-[#5BAEE4] text-[15px] font-bold text-white btn-wipe disabled:cursor-not-allowed disabled:from-[#8EC0E4] disabled:to-[#BFDDF2] ltr:bg-linear-to-r"
                >
                    {busy && <Loader2 size={16} className="animate-spin" />}
                    {t(`${j}.${step}.submit`, { amount: t("subscription.money", { value: PLAN.price.toFixed(2) }) })}
                </button>
                )}
                {["confirming", "success", "failed", "wallet", "unavailable"].includes(step) ? null : wrong ? (
                    <p className="mt-4 text-[11px] leading-[1.8] text-[#64748B]">{t(`${j}.otp.attemptsNote`, { count: MAX_ATTEMPTS })}</p>
                ) : step === "phone" ? (
                    <button type="button" onClick={onOtherMethod} className="mx-auto mt-4 block cursor-pointer text-[13px] font-medium text-[#3D8BC9] hover:underline">
                        {t(`${j}.otherMethod`)}
                    </button>
                ) : (
                    <button type="button" onClick={() => setStep("phone")} className="mx-auto mt-4 block cursor-pointer text-[13px] font-medium text-[#3D8BC9] hover:underline">
                        {t(`${j}.otp.changeNumber`)}
                    </button>
                )}
            </form>
        </div>
    );
}

// نسبة ضريبة القيمة المضافة (السعر شامل الضريبة)
const VAT = 0.16;
// وسائل الدفع بنافذة الاشتراك: جوال باي (فوري) أو تحويل بنكي (خلال يوم عمل)
const PAY_OPTIONS = [
    { id: "jawwalPay", tone: "bg-[#E8F7EE] text-[#15803D]" },
    { id: "bank", tone: "bg-[#EEF5FC] text-[#3D8BC9]" },
];

/** نافذة "الاشتراك في باقة المؤسسة": ملخص السعر والضريبة + اختيار وسيلة الدفع */
function SubscribeModal({ startDate, picked, onPick, onClose, onContinue }) {
    const { t, i18n } = useTranslation("institutionDashboard");
    const locale = `${i18n.language}-u-nu-latn`;
    const m = "subscription.subscribeModal";

    useEffect(() => {
        const onKey = (e) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const beforeTax = PLAN.price / (1 + VAT);
    const money = (n) => t("subscription.money", { value: n.toFixed(2) });
    const endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, startDate.getDate());
    const fmt = (d) => d.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div aria-hidden="true" onClick={onClose} className="dim-backdrop absolute inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]" />
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="subscribe-title"
                className="relative max-h-[calc(100dvh-2rem)] w-full max-w-[620px] overflow-y-auto rounded-[24px] bg-white px-7 py-6 shadow-[0_24px_60px_rgba(15,23,42,0.25)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h2 id="subscribe-title" className="text-[20px] font-bold text-[#1E293B]">
                            {t(`${m}.title`)}
                        </h2>
                        <p className="mt-1 text-[13px] text-[#64748B]">{t(`${m}.subtitle`)}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t("subscription.close")}
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#F1F5F9] text-[#64748B] transition-colors hover:bg-[#E2E8F0]"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* ملخص السعر */}
                <div className="mt-4 rounded-2xl bg-[#F3F8FD] px-5 py-4">
                    <div className="flex items-center justify-between gap-3">
                        <span className="text-[14px] font-bold text-[#1E293B]">{t(`${m}.plan`)}</span>
                        <span className="text-[15px] font-bold text-[#1E293B] tabular-nums">{money(PLAN.price)}</span>
                    </div>
                    <dl className="mt-2.5 flex flex-col gap-1.5 text-[12px] text-[#64748B]">
                        <div className="flex items-center justify-between gap-3">
                            <dt>{t(`${m}.beforeTax`)}</dt>
                            <dd className="tabular-nums">{money(beforeTax)}</dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <dt>{t(`${m}.vat`, { rate: VAT * 100 })}</dt>
                            <dd className="tabular-nums">{money(PLAN.price - beforeTax)}</dd>
                        </div>
                    </dl>
                    <p className="mt-2.5 border-t border-[#E2E8F0] pt-2.5 text-[11px] leading-[1.8] text-[#64748B]">
                        {t(`${m}.period`, { from: fmt(startDate), to: fmt(endDate) })}
                    </p>
                </div>

                {/* وسيلة الدفع */}
                <p className="mt-4 text-[14px] font-bold text-[#1E293B]">{t(`${m}.method`)}</p>
                <div role="radiogroup" className="mt-2.5 flex flex-col gap-2.5">
                    {PAY_OPTIONS.map(({ id, tone }) => {
                        const on = picked === id;
                        return (
                            <label
                                key={id}
                                className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 transition-colors ${on ? "border-[#4B9AD2] bg-[#F3F8FD]" : "border-[#DDDDDD] hover:bg-[#F8FAFC]"}`}
                            >
                                <input type="radio" name="payment_method" value={id} checked={on} onChange={() => onPick(id)} className="peer sr-only" />
                                <span
                                    aria-hidden="true"
                                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#4B9AD2]/40 ${on ? "border-[#4B9AD2]" : "border-[#CBD5E1]"}`}
                                >
                                    {on && <span className="h-2.5 w-2.5 rounded-full bg-[#4B9AD2]" />}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="flex flex-wrap items-center gap-2">
                                        <span className="text-[15px] font-bold text-[#1E293B]">{t(`${m}.options.${id}.title`)}</span>
                                        <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#64748B]">{t(`${m}.options.${id}.badge`)}</span>
                                    </span>
                                    <span className="mt-1 block text-[11px] leading-[1.7] text-[#64748B]">{t(`${m}.options.${id}.desc`)}</span>
                                </span>
                                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                                    {id === "bank" ? (
                                        <Landmark size={20} strokeWidth={1.8} />
                                    ) : (
                                        <span className="text-center text-[9px] font-bold leading-tight" dir="ltr">
                                            Jawwal
                                            <br />
                                            Pay
                                        </span>
                                    )}
                                </span>
                            </label>
                        );
                    })}
                </div>

                <button
                    type="button"
                    onClick={onContinue}
                    className="mt-5 h-12 w-full cursor-pointer rounded-xl bg-linear-to-l from-[#1A78BE] to-[#5BAEE4] text-[15px] font-bold text-white btn-wipe ltr:bg-linear-to-r"
                >
                    {t(`${m}.continue.${picked}`)}
                </button>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-[#64748B]">
                    <Lock size={12} />
                    {t(`${m}.secure`)}
                </p>
            </div>
        </div>
    );
}

/** خلية المقارنة: ✓ / ✗ أو نص */
function CompareCell({ value, text }) {
    if (value === "text") return <span className="font-semibold text-[#1E293B]">{text}</span>;
    return value ? (
        <Check size={16} strokeWidth={2.5} className="mx-auto text-[#10B981]" aria-label="✓" />
    ) : (
        <X size={15} className="mx-auto text-[#94A3B8]" aria-label="✗" />
    );
}

/** أول صفحة بالاشتراكات: الشهر المجاني + المقارنة + الاشتراك الآن */
function TrialView({ onSubscribe, expired = false, endsOnDate = TRIAL.endsOn }) {
    const { t, i18n } = useTranslation("institutionDashboard");
    const locale = `${i18n.language}-u-nu-latn`;
    const tr = "subscription.trial";
    const [modal, setModal] = useState(null); // "subscribe" | "jawwal" | null
    const [picked, setPicked] = useState("jawwalPay");

    const left = TRIAL.total - TRIAL.day;
    const percent = Math.round((TRIAL.day / TRIAL.total) * 100);
    const endsOn = new Date(`${endsOnDate}T00:00`).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });

    return (
        <div className="mx-auto flex max-w-[1100px] flex-col gap-5">
            <h1 className="text-[24px] font-bold text-[#1E293B]">{t(`${tr}.title`)}</h1>

            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
                {expired ? (
                    <div className="flex min-w-0 flex-col gap-3">
                        {/* انتهى الشهر المجاني */}
                        <section className={`${card} flex items-start gap-4 px-5 py-4`}>
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF7D6] text-[#9A7400]">
                                <Clock size={20} strokeWidth={1.8} />
                            </span>
                            <div className="min-w-0">
                                <p className="text-[14px] font-bold text-[#1E293B]">{t(`${tr}.expired.title`, { date: endsOn })}</p>
                                <p className="mt-1 text-[12px] leading-[1.8] text-[#64748B]">{t(`${tr}.expired.desc`)}</p>
                            </div>
                        </section>
                        <p className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-[12px] text-[#475569]">
                            <Lock size={14} className="shrink-0 text-[#64748B]" />
                            {t(`${tr}.expired.locked`)}
                        </p>
                    </div>
                ) : (
                <div className="flex min-w-0 flex-col gap-4">
                    {/* حالة الشهر المجاني */}
                    <section
                        className="flex items-center gap-4 rounded-[20px] border border-[#C7E0F1] bg-[#EEF5FC] px-5 py-4"
                    >
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#3D8BC9]">
                            <Gift size={20} strokeWidth={1.8} />
                        </span>
                        <div className="min-w-0">
                            <p className="text-[14px] font-bold text-[#1E293B]">
                                {t(`${tr}.bannerTitle`, { date: endsOn })}
                            </p>
                            <p className="mt-0.5 text-[12px] text-[#64748B]">
                                {t(`${tr}.bannerDesc`, { days: t(`${tr}.days`, { count: left }) })}
                            </p>
                        </div>
                    </section>

                    {/* التقدّم */}
                    <section className={`${card} p-5`}>
                        <div className="flex items-center justify-between gap-3">
                            <h2 className="text-[15px] font-bold text-[#1E293B]">{t(`${tr}.progress`)}</h2>
                            <span className="text-[12px] font-semibold text-[#3D8BC9] tabular-nums">
                                {t(`${tr}.progressCount`, { day: TRIAL.day, total: TRIAL.total })}
                            </span>
                        </div>
                        <div
                            className="mt-3 h-2 overflow-hidden rounded-full bg-[#E3E9EE]"
                            role="progressbar"
                            aria-valuenow={percent}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={t(`${tr}.progress`)}
                        >
                            <div className="h-full rounded-full bg-[#4B9AD2]" style={{ width: `${percent}%` }} />
                        </div>
                    </section>

                    {/* ماذا يحدث بعد الشهر المجاني */}
                    <section className={`${card} p-5`}>
                        <h2 className="text-[15px] font-bold text-[#1E293B]">{t(`${tr}.compareTitle`)}</h2>
                        <div className="mt-4 overflow-x-auto rounded-xl border border-[#E2E8F0]">
                            <table className="w-full min-w-[460px] text-[12px]">
                                <thead className="bg-[#F8FAFC] text-[11px] text-[#64748B]">
                                    <tr>
                                        <th scope="col" className="px-4 py-3 text-start font-medium">{t(`${tr}.cols.feature`)}</th>
                                        <th scope="col" className="w-[28%] px-4 py-3 text-center font-medium">{t(`${tr}.cols.free`)}</th>
                                        <th scope="col" className="w-[28%] px-4 py-3 text-center font-medium">{t(`${tr}.cols.plan`)}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#F1F5F9]">
                                    {COMPARE.map((row) => (
                                        <tr key={row.id}>
                                            <th scope="row" className="px-4 py-3.5 text-start font-normal text-[#475569]">{t(`${tr}.rows.${row.id}.label`)}</th>
                                            <td className="px-4 py-3.5 text-center text-[#64748B]">
                                                <CompareCell value={row.free} text={t(`${tr}.rows.${row.id}.free`, { count: TRIAL.freeTenders })} />
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                <CompareCell value={row.plan} text={t(`${tr}.rows.${row.id}.plan`)} />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
                )}

                {/* بطاقة الاشتراك */}
                <aside className={`${card} p-5 sm:p-6`}>
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-[15px] font-bold text-[#1E293B]">{t(`${tr}.planTitle`)}</h2>
                        {expired && (
                            <span className="shrink-0 rounded-full bg-[#FFF7D6] px-3 py-1 text-[10px] font-semibold text-[#9A7400]">{t(`${tr}.expired.badge`)}</span>
                        )}
                    </div>
                    <p className="mt-4 flex items-baseline gap-2 border-b border-[#F1F5F9] pb-5">
                        <span className="text-[30px] font-bold leading-none text-[#1E293B] tabular-nums">{t(`${tr}.price`, { price: PLAN.price })}</span>
                        <span className="text-[12px] text-[#94A3B8]">{t(`${tr}.perMonth`)}</span>
                    </p>
                    <ul className="mt-5 flex flex-col gap-3">
                        {PLAN_FEATURES.map((id) => (
                            <li key={id} className="flex items-start gap-2.5 text-[13px] text-[#1E293B]">
                                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[#16A34A]">
                                    <Check size={11} strokeWidth={3} />
                                </span>
                                {t(`${tr}.expired.features.${id}`)}
                            </li>
                        ))}
                        <li className="flex items-start gap-2.5 text-[12px] text-[#94A3B8]">
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9]">
                                <Minus size={11} strokeWidth={3} />
                            </span>
                            {t(`${tr}.expired.features.without`)}
                        </li>
                    </ul>
                    <button
                        type="button"
                        onClick={() => setModal("subscribe")}
                        className="mt-6 h-12 w-full cursor-pointer rounded-xl bg-linear-to-l from-[#1A78BE] to-[#5BAEE4] text-[15px] font-bold text-white btn-wipe ltr:bg-linear-to-r"
                    >
                        {t(`${tr}.subscribe`)}
                    </button>
                    {!expired && <p className="mt-3 text-center text-[11px] leading-[1.8] text-[#94A3B8]">{t(`${tr}.subscribeNote`)}</p>}
                </aside>
            </div>

            {modal === "subscribe" && (
                <SubscribeModal
                    startDate={expired ? new Date() : new Date(`${endsOnDate}T00:00`)}
                    picked={picked}
                    onPick={setPicked}
                    onClose={() => setModal(null)}
                    // التحويل البنكي بصفحة خطوات خاصة؛ جوال باي بنافذة على نفس الصفحة
                    onContinue={() => (picked === "bank" ? onSubscribe("bank") : setModal("jawwal"))}
                />
            )}

            {modal === "jawwal" && (
                <JawwalPayModal
                    startDate={expired ? new Date() : new Date(`${endsOnDate}T00:00`)}
                    onClose={() => setModal(null)}
                    onOtherMethod={() => setModal("subscribe")}
                    onPaid={() => onSubscribe("jawwalPay")}
                    onBank={() => onSubscribe("bank")}
                />
            )}
        </div>
    );
}

/** صفحة الاشتراكات: الشهر المجاني أول، وبعد "اشترك الآن" بتصير صفحة "اشتراكي" */
export default function InstitutionSubscription() {
    // ⚠️ حالة الاشتراك محلية لحد ما يصير في endpoint — trial | active
    const [status, setStatus] = useState("trial");
    const [method, setMethod] = useState("bank");
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const preview = params.get("trial") === "expired";
    const endsOnDate = preview ? EXPIRED_SAMPLE : TRIAL.endsOn;
    const expired = isTrialExpired(params);

    if (status === "active") {
        return <ActiveView initialMethod={method} />;
    }
    return (
        <TrialView
            expired={expired}
            endsOnDate={endsOnDate}
            onSubscribe={(m) => {
                // التحويل البنكي بيحتاج خطوات (تحويل + رمز + إيصال) بصفحة خاصة
                if (m === "bank") {
                    navigate("/dashboard/institution/subscription/bank", { state: { newTransfer: true } });
                    return;
                }
                setMethod(m);
                setStatus("active");
                window.scrollTo({ top: 0, behavior: "smooth" });
            }}
        />
    );
}
