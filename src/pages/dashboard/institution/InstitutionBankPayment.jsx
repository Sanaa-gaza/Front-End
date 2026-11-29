import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Check, Clock, Copy, Landmark, FileText, Image as ImageIcon, Loader2, Lock, TriangleAlert, X } from "lucide-react";

const BASE = "/dashboard/institution";
const card = "rounded-[20px] border border-[#DDDDDD] bg-white";

// ===== بيانات تجريبية =====
// ⚠️ بيانات الحساب والرمز لازم تيجي من السيرفر (الرمز خاص بكل مؤسسة عشان تتطابق التحويلات)
const PAYMENT = { amount: 150, iban: "PS00 XXXX 0000 0000 0000", reference: "SUB-48213" };
const STEPS = ["transfer", "reference", "receipt"];
const formatSize = (bytes) =>
    bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / 1024))}KB`;
const MAX_FILE_MB = 10;
// مهلة تأكيد التحويل — بعدها بيلغى الطلب
const EXPIRY_HOURS = 72;

// ⚠️ لحد ما يصير في endpoint: التحويل المرسل بينحفظ بالمتصفح عشان يضل ظاهر "قيد المراجعة" لو رجعتي للصفحة
const PENDING_KEY = "sanaa.institution.bankPending";
const readPending = () => {
    try {
        return JSON.parse(localStorage.getItem(PENDING_KEY) || "null");
    } catch {
        return null;
    }
};
const clearPending = () => {
    try {
        localStorage.removeItem(PENDING_KEY);
    } catch {
        // بنتجاهل
    }
};
const savePending = (value) => {
    try {
        localStorage.setItem(PENDING_KEY, JSON.stringify(value));
    } catch {
        // التخزين مش متاح — بنتجاهل
    }
};

/** زر نسخ صغير — بيعرض "تم النسخ" لثانيتين */
function CopyButton({ value, label, large = false }) {
    const { t } = useTranslation("institutionDashboard");
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        if (!copied) return undefined;
        const id = setTimeout(() => setCopied(false), 2000);
        return () => clearTimeout(id);
    }, [copied]);

    return (
        <button
            type="button"
            onClick={() => {
                navigator.clipboard?.writeText(value).then(() => setCopied(true), () => {});
            }}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border font-semibold transition-colors ${large ? "h-10 rounded-xl px-4 text-[12px]" : "h-8 px-2.5 text-[11px]"} ${copied ? "border-[#BFEBCD] bg-[#F0FDF4] text-[#16A34A]" : "border-[#DDDDDD] bg-white text-[#3D8BC9] hover:bg-[#F3F8FD]"}`}
        >
            {copied ? <Check size={12} strokeWidth={3} /> : !label && <Copy size={12} />}
            {copied ? t("bankPayment.copied") : label || t("bankPayment.copy")}
        </button>
    );
}

/** مراحل الدفع: المنتهية خضرا، الحالية زرقا، والجاية بإطار */
function Steps({ current, onGo }) {
    const { t } = useTranslation("institutionDashboard");
    return (
        <ol className="flex items-start">
            {STEPS.map((key, i) => {
                const state = i < current ? "done" : i === current ? "current" : "upcoming";
                return (
                    <React.Fragment key={key}>
                        {i > 0 && (
                            <li aria-hidden="true" className={`mx-3 mt-[15px] h-0.5 flex-1 rounded-full ${i <= current ? "bg-[#4B9AD2]" : "bg-[#E2E8F0]"}`} />
                        )}
                        <li className="shrink-0">
                            <button
                                type="button"
                                disabled={state !== "done"}
                                onClick={() => onGo(i)}
                                aria-current={state === "current" ? "step" : undefined}
                                className="flex flex-col items-center text-center enabled:cursor-pointer disabled:cursor-default"
                            >
                            <span
                                className={`flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-bold ${state === "done" ? "bg-[#10B981] text-white" : state === "current" ? "bg-[#4B9AD2] text-white ring-4 ring-[#4B9AD2]/20" : "border-2 border-[#CBD5E1] bg-white text-[#64748B]"}`}
                            >
                                {state === "done" ? <Check size={15} strokeWidth={3} /> : i + 1}
                            </span>
                            <span className={`mt-2 text-[10px] ${state === "current" ? "text-[#3D8BC9]" : "text-[#94A3B8]"}`}>
                                {t("bankPayment.stepLabel", { n: i + 1 })}
                            </span>
                            <span className={`text-[12px] font-bold sm:text-[13px] ${state === "upcoming" ? "text-[#64748B]" : "text-[#1E293B]"}`}>
                                {t(`bankPayment.steps.${key}`)}
                            </span>
                            </button>
                        </li>
                    </React.Fragment>
                );
            })}
        </ol>
    );
}

/** نافذة "تم إرسال الإيصال بنجاح": مراحل التأكيد بعد الإرسال */
function SentModal({ sentAt, onClose }) {
    const { t, i18n } = useTranslation("institutionDashboard");
    const locale = `${i18n.language}-u-nu-latn`;
    const m = "bankPayment.sentModal";

    useEffect(() => {
        const onKey = (e) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const when = t(`${m}.now`, {
        date: sentAt.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }),
        time: sentAt.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
    });
    const steps = [
        { id: "sent", state: "done", meta: when },
        { id: "review", state: "current", meta: t(`${m}.steps.review.meta`) },
        { id: "activate", state: "upcoming", meta: t(`${m}.steps.activate.meta`) },
    ];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div aria-hidden="true" onClick={onClose} className="dim-backdrop absolute inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]" />
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="sent-title"
                className="relative max-h-[calc(100dvh-2rem)] w-full max-w-[400px] overflow-y-auto rounded-[24px] bg-white px-6 pb-6 pt-8 text-center shadow-[0_24px_60px_rgba(15,23,42,0.25)]"
            >
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#DCFCE7] text-[#16A34A]">
                    <Check size={30} strokeWidth={2.5} />
                </span>
                <h2 id="sent-title" className="mt-5 text-[20px] font-bold text-[#1E293B]">
                    {t(`${m}.title`)}
                </h2>
                <p className="mt-3 text-[13px] text-[#475569]">
                    {t(`${m}.desc`)} <bdi dir="ltr">{PAYMENT.reference}</bdi>{t(`${m}.descEnd`)}
                </p>

                {/* مراحل التأكيد */}
                <ol className="mt-5 rounded-2xl bg-[#F3F8FD] px-4 py-4 text-start">
                    {steps.map(({ id, state, meta }, i) => (
                        <li key={id} className={`relative flex items-start gap-3 ${i < steps.length - 1 ? "pb-4" : ""}`}>
                            {i < steps.length - 1 && (
                                <span
                                    aria-hidden="true"
                                    className={`absolute start-[13px] top-8 bottom-0.5 w-0.5 rounded-full ${state === "done" ? "bg-[#16A34A]" : "bg-[#CBD5E1]"}`}
                                />
                            )}
                            <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${state === "done" ? "bg-[#16A34A] text-white" : state === "current" ? "border-2 border-[#F2C200] bg-[#FFF7D6] text-[#9A7400]" : "border-2 border-[#CBD5E1] bg-white text-[#64748B]"}`}
                            >
                                {state === "done" ? <Check size={14} strokeWidth={3} /> : state === "current" ? <Clock size={13} strokeWidth={2.2} /> : i + 1}
                            </span>
                            <span className="min-w-0 pt-0.5">
                                <span className={`block text-[13px] font-bold ${state === "upcoming" ? "text-[#64748B]" : "text-[#1E293B]"}`}>
                                    {t(`${m}.steps.${id}.title`)}
                                </span>
                                <span className={`mt-0.5 block text-[11px] ${state === "current" ? "font-medium text-[#B7791F]" : "text-[#64748B]"}`}>{meta}</span>
                            </span>
                        </li>
                    ))}
                </ol>

                <p className="mt-4 text-[11px] leading-[1.8] text-[#64748B]">{t(`${m}.expiry`)}</p>
                <button
                    type="button"
                    autoFocus
                    onClick={onClose}
                    className="mt-4 h-12 w-full cursor-pointer rounded-xl border border-[#4B9AD2] text-[14px] font-semibold text-[#3D8BC9] btn-wipe btn-wipe-outline"
                >
                    {t(`${m}.close`)}
                </button>
            </div>
        </div>
    );
}

/** نافذة "تعذّر إرسال الإيصال": حاول مرة أخرى أو إغلاق (بيرجع للخطوة 3 والإيصال لسا مختار) */
function FailedModal({ onRetry, onClose }) {
    const { t } = useTranslation("institutionDashboard");
    const m = "bankPayment.failedModal";

    useEffect(() => {
        const onKey = (e) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div aria-hidden="true" onClick={onClose} className="dim-backdrop absolute inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]" />
            <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="failed-title"
                aria-describedby="failed-desc"
                className="relative max-h-[calc(100dvh-2rem)] w-full max-w-[400px] overflow-y-auto rounded-[24px] bg-white px-6 pb-6 pt-8 text-center shadow-[0_24px_60px_rgba(15,23,42,0.25)]"
            >
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FDE8E8] text-[#DC2626]">
                    <TriangleAlert size={28} strokeWidth={2} />
                </span>
                <h2 id="failed-title" className="mt-5 text-[20px] font-bold text-[#1E293B]">
                    {t(`${m}.title`)}
                </h2>
                <p id="failed-desc" className="mt-3 text-[13px] leading-[1.8] text-[#475569]">
                    {t(`${m}.desc`)}
                </p>
                <p className="mt-4 rounded-xl bg-[#F8FAFC] px-4 py-3 text-start text-[12px] leading-[1.8] text-[#64748B]">{t(`${m}.hint`)}</p>
                <button
                    type="button"
                    autoFocus
                    onClick={onRetry}
                    className="mt-5 h-12 w-full cursor-pointer rounded-xl bg-linear-to-l from-[#1A78BE] to-[#5BAEE4] text-[14px] font-bold text-white btn-wipe ltr:bg-linear-to-r"
                >
                    {t(`${m}.retry`)}
                </button>
                <button
                    type="button"
                    onClick={onClose}
                    className="mt-3 h-12 w-full cursor-pointer rounded-xl border border-[#4B9AD2] text-[14px] font-semibold text-[#3D8BC9] btn-wipe btn-wipe-outline"
                >
                    {t(`${m}.close`)}
                </button>
            </div>
        </div>
    );
}

/** صفحة "الدفع بتحويل بنكي" — بتفتح لما المؤسسة تختار التحويل البنكي عند الاشتراك */
export default function InstitutionBankPayment() {
    const { t, i18n } = useTranslation("institutionDashboard");
    const bp = "bankPayment";
    const [step, setStep] = useState(0);
    const [receipt, setReceipt] = useState(null);
    const [receiptError, setReceiptError] = useState("");
    // ⚠️ الإرسال محلي لحد ما يصير في endpoint لرفع الإيصال
    // وقت الإرسال (null = لسا ما انبعت) — بيفتح نافذة النجاح
    const [sentAt, setSentAt] = useState(null);
    // التحويل اللي انبعت وقيد المراجعة
    // جاي من "تأكيد الاشتراك" = بداية جديدة: الخطوات الثلاث من أولها
    // ⚠️ لحد ما يصير في endpoint: صفحة الاشتراك ما بتعرف بالتحويل المحفوظ، فبنمسحه هون عشان الخطوات تظهر
    const { state: navState } = useLocation();
    const [pending, setPending] = useState(() => {
        if (navState?.newTransfer) {
            clearPending();
            return null;
        }
        return readPending();
    });
    // "" | "sending" | "failed"
    const [sendState, setSendState] = useState("");
    // لمعاينة نافذة الفشل: افتحي الصفحة بـ ?send=fail
    const [params] = useSearchParams();
    const forceFail = params.get("send") === "fail";
    const navigate = useNavigate();
    // ⚠️ الرفض بيجي من الإدارة (السيرفر) — لمعاينته: ?status=rejected
    const previewRejected = params.get("status") === "rejected";
    const rejection = previewRejected
        ? { reference: PAYMENT.reference, amount: PAYMENT.amount, status: "rejected", reason: "amount", paid: 125 }
        : pending?.status === "rejected"
            ? pending
            : null;

    const resendReceipt = () => {
        clearPending();
        setPending(null);
        setReceipt(null);
        setStep(2);
        if (previewRejected) navigate(".", { replace: true });
    };
    // ⚠️ انتهاء المهلة: من وقت الإرسال (أو status من السيرفر) — لمعاينته: ?status=expired
    const expiredRequest = params.get("status") === "expired"
        ? { reference: PAYMENT.reference }
        : pending && (pending.status === "expired" || Date.now() - new Date(pending.sentAt).getTime() > EXPIRY_HOURS * 3600000)
            ? pending
            : null;

    // محاولة تحويل ثاني والأول لسا قيد المراجعة (جاي من "اشترك" بصفحة الاشتراك) — لمعاينته: ?status=duplicate
    const [showCurrent, setShowCurrent] = useState(false);
    // بطاقة "تحويل ثانٍ" بالمعاينة بس لحد ما تعرف صفحة الاشتراك بالتحويل المعلّق من السيرفر
    const duplicate = !showCurrent && params.get("status") === "duplicate";

    const otherMethod = () => {
        clearPending();
        setPending(null);
        navigate(`${BASE}/subscription`);
    };

    // ⚠️ لحد ما يصير في endpoint: الإرسال بيفشل بس إذا الجهاز من غير إنترنت (أو بالمعاينة)
    const sendReceipt = async () => {
        setSendState("sending");
        try {
            await new Promise((resolve) => setTimeout(resolve, 700));
            if (forceFail || !navigator.onLine) throw new Error("network");
            setSendState("");
            const now = new Date();
            const p = { reference: PAYMENT.reference, amount: PAYMENT.amount, sentAt: now.toISOString() };
            savePending(p);
            setPending(p);
            setSentAt(now);
        } catch {
            setSendState("failed");
        }
    };
    const amount = t(`${bp}.amount`, { value: PAYMENT.amount.toFixed(2) });
    const locale = `${i18n.language}-u-nu-latn`;

    const pickFile = (file) => {
        if (!file) return;
        if (!/^(image\/(png|jpe?g)|application\/pdf)$/.test(file.type)) {
            setReceiptError(t(`${bp}.receipt.badType`));
            return;
        }
        if (file.size > MAX_FILE_MB * 1024 * 1024) {
            setReceiptError(t(`${bp}.receipt.tooBig`, { max: MAX_FILE_MB }));
            return;
        }
        setReceiptError("");
        setReceipt(file);
    };

    // الإيصال المختار بهالجلسة — بيفتح بتبويب جديد
    const openReceipt = () => {
        if (!receipt) return;
        const url = URL.createObjectURL(receipt);
        window.open(url, "_blank", "noopener");
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    };

    // حالة التحويل بتنعرض بنفس الصفحة مكان محتوى الخطوة (والعنوان وشريط الخطوات بيضلوا)
    // statusStep: وين بيوقف شريط الخطوات مع كل حالة
    let statusView = null;
    let statusStep = STEPS.length;
    if (rejection) {
        statusStep = 2;
        statusView = (
                    <section className={`${card} mx-auto w-full max-w-[420px] px-6 pb-6 pt-5 text-center`}>
                        <span className="mx-auto mt-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#FDE8E8] text-[#DC2626]">
                            <X size={28} strokeWidth={2.2} />
                        </span>
                        <h2 className="mt-5 text-[20px] font-bold text-[#1E293B]">{t(`${bp}.rejected.title`)}</h2>
                        <div role="alert" className="mt-5 rounded-xl bg-[#FDECEC] px-4 py-3 text-start">
                            <p className="text-[12px] font-bold text-[#B91C1C]">{t(`${bp}.rejected.reasonLabel`)}</p>
                            <p className="mt-1 text-[12px] leading-[1.8] text-[#7F1D1D]">
                                {t(`${bp}.rejected.reasons.${rejection.reason}`, {
                                    paid: rejection.paid,
                                    amount: rejection.amount,
                                    defaultValue: rejection.reason,
                                })}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={resendReceipt}
                            className="mt-5 h-12 w-full cursor-pointer rounded-xl bg-linear-to-l from-[#1A78BE] to-[#5BAEE4] text-[14px] font-bold text-white btn-wipe ltr:bg-linear-to-r"
                        >
                            {t(`${bp}.rejected.resend`)}
                        </button>
                        <button
                            type="button"
                            onClick={otherMethod}
                            className="mt-3 h-12 w-full cursor-pointer rounded-xl border border-[#4B9AD2] text-[14px] font-semibold text-[#3D8BC9] btn-wipe btn-wipe-outline"
                        >
                            {t(`${bp}.rejected.otherMethod`)}
                        </button>
                    </section>
        );
    } else if (expiredRequest) {
        statusView = (
                    <section className={`${card} mx-auto w-full max-w-[420px] px-6 pb-6 pt-5 text-center`}>
                        <span className="mx-auto mt-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#F1F5F9] text-[#475569]">
                            <Clock size={28} strokeWidth={2} />
                        </span>
                        <h2 className="mt-5 text-[20px] font-bold text-[#1E293B]">{t(`${bp}.expired.title`)}</h2>
                        <p className="mt-3 text-[13px] leading-[1.8] text-[#475569]">
                            {t(`${bp}.expired.desc`)} <bdi dir="ltr">{expiredRequest.reference}</bdi> {t(`${bp}.expired.descEnd`, { hours: EXPIRY_HOURS })}
                        </p>
                        {/* اشترك من جديد = نفس "اختر وسيلة أخرى": بنلغي الطلب ونرجع للاشتراك */}
                        <button
                            type="button"
                            onClick={otherMethod}
                            className="mt-5 h-12 w-full cursor-pointer rounded-xl bg-linear-to-l from-[#1A78BE] to-[#5BAEE4] text-[14px] font-bold text-white btn-wipe ltr:bg-linear-to-r"
                        >
                            {t(`${bp}.expired.again`)}
                        </button>
                    </section>
        );
    } else if (duplicate) {
        statusView = (
                    <section className={`${card} mx-auto w-full max-w-[420px] px-6 pb-6 pt-5 text-center`}>
                        <span className="mx-auto mt-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#EEF5FC] text-[#3D8BC9]">
                            <Landmark size={26} strokeWidth={1.8} />
                        </span>
                        <h2 className="mt-5 text-[20px] font-bold text-[#1E293B]">{t(`${bp}.duplicate.title`)}</h2>
                        <p className="mt-3 text-[13px] leading-[1.8] text-[#475569]">{t(`${bp}.duplicate.desc`)}</p>
                        <button
                            type="button"
                            onClick={() => {
                                setShowCurrent(true);
                                // نشيل حالة "تحويل جديد" عشان التحديث ما يرجّع هالبطاقة
                                navigate(".", { replace: true, state: null });
                            }}
                            className="mt-5 h-12 w-full cursor-pointer rounded-xl border border-[#4B9AD2] text-[14px] font-semibold text-[#3D8BC9] btn-wipe btn-wipe-outline"
                        >
                            {t(`${bp}.duplicate.viewCurrent`)}
                        </button>
                    </section>
        );
    } else if (pending) {
            const sent = new Date(pending.sentAt);
            const details = [
                { key: "reference", value: <bdi dir="ltr">{pending.reference}</bdi> },
                { key: "amount", value: t(`${bp}.amount`, { value: Number(pending.amount).toFixed(2) }) },
                {
                    key: "sentAt",
                    value: t(`${bp}.pending.when`, {
                        date: sent.toLocaleDateString(locale, { day: "numeric", month: "long" }),
                        time: sent.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
                    }),
                },
            ];
        statusView = (
                    <section className={`${card} mx-auto w-full max-w-[420px] px-6 pb-6 pt-5 text-center`}>
                        <span className="mx-auto mt-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF7D6] text-[#9A7400]">
                            <Clock size={28} strokeWidth={2} />
                        </span>
                        <h2 className="mt-5 text-[20px] font-bold text-[#1E293B]">{t(`${bp}.pending.title`)}</h2>
                        <dl className="mt-5 divide-y divide-[#E2E8F0] overflow-hidden rounded-xl border border-[#E2E8F0] text-start">
                            {details.map(({ key, value }, i) => (
                                <div key={key} className={`flex items-center justify-between gap-3 px-4 py-3 ${i % 2 === 0 ? "bg-[#F8FAFC]" : "bg-white"}`}>
                                    <dt className="text-[12px] text-[#64748B]">{t(`${bp}.pending.${key}`)}</dt>
                                    <dd className="text-[13px] font-bold text-[#1E293B] tabular-nums">{value}</dd>
                                </div>
                            ))}
                        </dl>
                        <p className="mt-4 text-[12px] leading-[1.8] text-[#475569]">{t(`${bp}.pending.note`)}</p>
                        <button
                            type="button"
                            onClick={openReceipt}
                            disabled={!receipt}
                            title={receipt ? undefined : t(`${bp}.pending.receiptGone`)}
                            className="mt-5 h-12 w-full cursor-pointer rounded-xl border border-[#4B9AD2] text-[14px] font-semibold text-[#3D8BC9] btn-wipe btn-wipe-outline disabled:cursor-not-allowed disabled:border-[#DDDDDD] disabled:text-[#94A3B8]"
                        >
                            {t(`${bp}.pending.viewReceipt`)}
                        </button>
                    </section>
        );
    }

    const rows = [
        { key: "bank", value: t(`${bp}.account.bankName`) },
        { key: "name", value: t(`${bp}.account.accountName`), copy: true },
        { key: "iban", value: PAYMENT.iban, copy: true, ltr: true },
        { key: "amount", value: amount, copy: PAYMENT.amount.toFixed(2), bold: true },
    ];

    return (
        <div className="mx-auto flex max-w-[1100px] flex-col gap-5">
            <nav aria-label={t(`${bp}.breadcrumb`)} className="text-[11px] text-[#94A3B8]">
                <Link to={`${BASE}/subscription`} className="text-[#4B9AD2] hover:underline">
                    {t("nav.subscription")}
                </Link>
                <span className="mx-1.5">/</span>
                <span>{t(`${bp}.crumb`)}</span>
            </nav>
            <header>
                <h1 className="text-[24px] font-bold text-[#1E293B]">{t(`${bp}.title`)}</h1>
                <p className="mt-2 text-[14px] text-[#64748B]">{t(`${bp}.subtitle`)}</p>
            </header>

            <section className={`${card} px-5 py-5 sm:px-8`}>
                <Steps current={statusView ? statusStep : step} onGo={statusView ? () => {} : setStep} />
            </section>

            {statusView || (
            <section className={`${card} p-5 sm:p-6`}>
                {step === 0 && (
                    <>
                        <h2 className="text-[15px] font-bold text-[#1E293B]">{t(`${bp}.transfer.title`, { amount })}</h2>
                        <dl className="mt-5 divide-y divide-[#E2E8F0] overflow-hidden rounded-xl border border-[#E2E8F0]">
                            {rows.map(({ key, value, copy, ltr, bold }, i) => (
                                <div key={key} className={`flex items-center justify-between gap-3 px-4 py-3 ${i % 2 === 0 ? "bg-[#F8FAFC]" : "bg-white"}`}>
                                    <dt className="shrink-0 text-[12px] text-[#64748B]">{t(`${bp}.account.${key}`)}</dt>
                                    <dd className="flex min-w-0 items-center gap-3">
                                        <span className={`min-w-0 truncate text-[13px] text-[#1E293B] tabular-nums ${bold ? "font-bold" : "font-medium"}`}>
                                            {ltr ? <bdi dir="ltr">{value}</bdi> : value}
                                        </span>
                                        {copy && <CopyButton value={typeof copy === "string" ? copy : ltr ? value.replace(/\s/g, "") : value} />}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </>
                )}

                {step === 1 && (
                    <>
                        <h2 className="text-[15px] font-bold text-[#1E293B]">{t(`${bp}.reference.title`)}</h2>
                        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed border-[#C7E0F1] bg-[#EEF5FC] px-5 py-7">
                            <bdi dir="ltr" className="text-[22px] font-bold tracking-wide text-[#1E293B] tabular-nums">
                                {PAYMENT.reference}
                            </bdi>
                            <CopyButton value={PAYMENT.reference} label={t(`${bp}.reference.copy`)} large />
                        </div>
                    </>
                )}

                {step === 2 && (
                    <>
                        <h2 className="text-[15px] font-bold text-[#1E293B]">{t(`${bp}.receipt.title`)}</h2>
                        {receipt ? (
                            <div className="mt-5 flex flex-wrap items-center gap-4 rounded-2xl border border-[#BFEBCD] bg-[#EAF7EF] px-4 py-4">
                                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#D7EEDF] bg-white text-[#16A34A]">
                                    {receipt.type === "application/pdf" ? <FileText size={22} strokeWidth={1.8} /> : <ImageIcon size={22} strokeWidth={1.8} />}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[14px] font-bold text-[#1E293B]" dir="auto">{receipt.name}</span>
                                    <span className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#16A34A]">
                                        <Check size={12} strokeWidth={3} />
                                        {t(`${bp}.receipt.uploaded`)} · <bdi dir="ltr">{formatSize(receipt.size)}</bdi>
                                    </span>
                                </span>
                                <span className="flex shrink-0 gap-2">
                                    <label
                                        htmlFor="receipt-file"
                                        className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-[#DDDDDD] bg-white px-3.5 text-[12px] font-semibold text-[#3D8BC9] transition-colors hover:bg-[#F3F8FD]"
                                    >
                                        {t(`${bp}.receipt.change`)}
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => setReceipt(null)}
                                        className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[#DDDDDD] bg-white px-3.5 text-[12px] font-semibold text-[#DC2626] transition-colors hover:bg-[#FEF2F2]"
                                    >
                                        <X size={13} />
                                        {t(`${bp}.receipt.remove`)}
                                    </button>
                                </span>
                            </div>
                        ) : (
                            <label
                                htmlFor="receipt-file"
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    pickFile(e.dataTransfer.files?.[0]);
                                }}
                                className={`mt-5 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed bg-white px-5 py-9 text-center transition-colors hover:bg-[#F7FBFE] ${receiptError ? "border-red-400" : "border-[#8EC0E4]"}`}
                            >
                                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF5FC] text-[#3D8BC9]">
                                    <ImageIcon size={20} strokeWidth={1.8} />
                                </span>
                                <span className="mt-1 text-[14px] font-bold text-[#1E293B]">{t(`${bp}.receipt.cta`)}</span>
                                <span className="text-[11px] text-[#94A3B8]">
                                    {t(`${bp}.receipt.hint`, { max: MAX_FILE_MB })} <bdi dir="ltr">{PAYMENT.reference}</bdi> {t(`${bp}.receipt.hintEnd`)}
                                </span>
                            </label>
                        )}
                        <input
                            id="receipt-file"
                            name="receipt"
                            type="file"
                            accept="image/png,image/jpeg,application/pdf"
                            className="sr-only"
                            onChange={(e) => {
                                pickFile(e.target.files?.[0]);
                                e.target.value = "";
                            }}
                        />
                        {receiptError && <p role="alert" className="mt-1.5 text-[11px] text-red-500">{receiptError}</p>}
                    </>
                )}

                {/* الأسفل: ملاحظة + الأزرار */}
                <div className="mt-6 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
                    {step === 1 ? (
                        <p className="flex items-center gap-2 text-[11px] leading-[1.8] text-[#9A7400]">
                            <TriangleAlert size={14} className="shrink-0" />
                            {t(`${bp}.notes.reference`)}
                        </p>
                    ) : step === 2 ? (
                        <p className="flex items-center gap-2 text-[11px] leading-[1.8] text-[#64748B]">
                            <Clock size={14} className="shrink-0 text-[#4B9AD2]" />
                            {t(`${bp}.notes.${receipt ? "receipt" : "receiptFirst"}`)}
                        </p>
                    ) : (
                        <p className="text-[11px] leading-[1.8] text-[#64748B]">{t(`${bp}.notes.${STEPS[step]}`)}</p>
                    )}
                    <div className="flex shrink-0 gap-3">
                        {step < STEPS.length - 1 ? (
                            <button
                                type="button"
                                onClick={() => {
                                    setStep(step + 1);
                                    window.scrollTo({ top: 0, behavior: "smooth" });
                                }}
                                className="h-11 min-w-[155px] cursor-pointer rounded-xl bg-[#4B9AD2] px-6 text-[14px] font-semibold text-white btn-wipe"
                            >
                                {t(`${bp}.next`)}
                            </button>
                        ) : (
                            <button
                                type="button"
                                disabled={!receipt || sendState === "sending"}
                                onClick={sendReceipt}
                                className="inline-flex h-11 min-w-[155px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4B9AD2] px-6 text-[14px] font-semibold text-white btn-wipe disabled:cursor-not-allowed disabled:bg-linear-to-l disabled:from-[#8EC0E4] disabled:to-[#BFDDF2]"
                            >
                                {sendState === "sending" ? <Loader2 size={15} className="animate-spin" /> : !receipt && <Lock size={15} />}
                                {t(`${bp}.submit`)}
                            </button>
                        )}
                    </div>
                </div>
            </section>
            )}

            {sentAt && <SentModal sentAt={sentAt} onClose={() => setSentAt(null)} />}
            {sendState === "failed" && <FailedModal onRetry={sendReceipt} onClose={() => setSendState("")} />}
        </div>
    );
}
