import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    Building2,
    CalendarDays,
    Camera,
    Check,
    ChevronDown,
    ChevronLeft,
    CircleCheck,
    CircleHelp,
    Clock,
    Eye,
    Info,
    MapPin,
    FileText,
    MessageSquareText,
    Package,
    PencilLine,
    Plus,
    Star,
    X,
} from "lucide-react";
import { PROJECTS, START_CHECKLIST as CHECKLIST, allProjects, defaultStartChecks, projectProvider, projectTitle } from "./projectsData";
import StartApproveModal from "./StartApproveModal";
import DateField from "../../../components/dashboard/DateField";
import MapPicker from "../../../components/dashboard/MapPicker";

const BASE = "/dashboard/institution";

// ===== بيانات تجريبية =====
// ⚠️ ما في endpoints لتفاصيل المشروع (طلب بدء التنفيذ، قائمة التحقق، الموعد) لسا.
// لما تجهز، استبدلي هالقيم بطلبات من src/api/endpoints.js — النصوص بملف الترجمة: projectView
// موعد التنفيذ المقترح
const PROPOSED_START = "2026-05-20T08:00";
const DURATION_DAYS = 102;

// مراحل المشروع: قبول العروض ← بدء التنفيذ ← قيد التنفيذ ← تسليم المشروع
const STAGES = ["accepted", "start", "executing", "delivery"];

const card = "rounded-[20px] border border-[#DDDDDD] bg-white";

// شارة حالة المشروع بالرأس
const STATUS_BADGES = {
    executing: "bg-[#DDF6E3] text-[#10B981]",
    pending: "bg-[#FFF4E5] text-[#D97706]",
    completed: "bg-[#F1F5F9] text-[#64748B]",
};

/** مراحل المشروع: المنتهية خضرا، الحالية زرقا، والجاية رمادية فاتحة */
function Stepper({ current, phase, acceptedOn = "" }) {
    const { t } = useTranslation("institutionDashboard");
    const v = "projectView.stages";
    // بمرحلة الاستلام: "قيد التنفيذ" بتصير "اكتمال التنفيذ" و"تسليم المشروع" بتصير "مراجعة الاستلام"
    const delivery = phase === "delivery";
    const titleOf = (key) =>
        delivery && (key === "executing" || key === "delivery") ? t(`${v}.${key}.deliveryTitle`) : t(`${v}.${key}.title`);
    return (
        // --half: نص عرض المرحلة (الخط بيبدأ وبينتهي بنص الدوائر)
        <ol className="relative flex items-start justify-between [--half:36px] sm:[--half:65px]">
            {/* الخط الواصل: رمادي، والجزء لحد المرحلة الحالية أخضر */}
            <span aria-hidden="true" className="absolute inset-x-[var(--half)] top-[17px] h-[3px] rounded-full bg-[#F1F5F9]" />
            <span
                aria-hidden="true"
                className="absolute start-[var(--half)] top-[17px] h-[3px] rounded-full bg-[#10B981]"
                style={{ width: `calc((100% - var(--half) * 2) * ${Math.min(current, STAGES.length - 1) / (STAGES.length - 1)})` }}
            />
            {STAGES.map((key, i) => {
                const state = i < current ? "done" : i === current ? "current" : "upcoming";
                return (
                    <li key={key} className="relative z-10 flex w-[72px] flex-col items-center text-center sm:w-[130px]">
                        <span
                            className={`flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-bold ${state === "done"
                                ? "bg-[#10B981] text-white ring-4 ring-[#10B981]/15"
                                : state === "current"
                                    ? "bg-[#5DA5D5] text-white ring-4 ring-[#5DA5D5]/25"
                                    : "border-2 border-white bg-[#F1F5F9] text-[#94A3B8] ring-1 ring-[#E2E8F0]"
                                }`}
                        >
                            {state === "done" ? <Check size={17} strokeWidth={3} /> : state === "current" && !delivery ? <Clock size={17} /> : i + 1}
                        </span>
                        <span
                            className={`mt-3 text-[13px] font-bold ${state === "current" ? "text-[#5DA5D5]" : state === "done" ? "text-[#334155]" : "text-[#94A3B8]"}`}
                        >
                            {titleOf(key)}
                        </span>
                        <span
                            className={`mt-1 text-[10px] ${state === "done"
                                ? "text-[#10B981]"
                                : state === "current"
                                    ? delivery
                                        ? "font-medium text-[#5DA5D5]"
                                        : "rounded-full border border-[#5DA5D5]/30 bg-[#5DA5D5]/10 px-2.5 py-0.5 font-medium text-[#5DA5D5]"
                                    : "text-[#CBD5E1]"
                                }`}
                        >
                            {state === "current" ? (delivery ? t(`${v}.delivery.reviewWaiting`) : t(`${v}.waiting`)) : state === "done" ? (key === "accepted" && acceptedOn) || t(`${v}.${key}.done`, { defaultValue: t(`${v}.${key}.note`) }) : t(`${v}.${key}.note`)}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}

// عناصر "طلب تحديث التنفيذ" (المحدد افتراضياً: الأربع الأوائل)
const UPDATE_ITEMS = ["progress", "done", "photos", "remaining", "risks", "schedule"];
const UPDATE_DEFAULTS = ["progress", "done", "photos", "remaining"];
const DEADLINES = ["24h", "48h", "3d", "week"];
const PRIORITIES = ["normal", "important", "urgent"];

/** نافذة "طلب تحديث التنفيذ": المؤسسة بتطلب من المقاول آخر المستجدات (عناصر التحديث + التفاصيل + المهلة والأولوية) */
function UpdateModal({ project, onClose, onSend }) {
    const { t } = useTranslation("institutionDashboard");
    const u = "projectView.updateModal";
    const [items, setItems] = useState(UPDATE_DEFAULTS);
    const [details, setDetails] = useState(() => t(`${u}.detailsDefault`));
    const [deadline, setDeadline] = useState("48h");
    const [priority, setPriority] = useState("normal");
    const [errors, setErrors] = useState({});
    const closeRef = useRef(null);

    // Escape بيسكر النافذة + منع سكرول الصفحة وراها
    useEffect(() => {
        closeRef.current?.focus();
        const onKey = (e) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            window.removeEventListener("keydown", onKey);
            document.body.style.overflow = prev;
        };
    }, [onClose]);

    const toggle = (key) => {
        setItems((list) => (list.includes(key) ? list.filter((x) => x !== key) : [...list, key]));
        setErrors((e) => ({ ...e, items: "" }));
    };

    const select =
        "h-11 w-full cursor-pointer appearance-none rounded-xl border border-[#DDDDDD] bg-white pe-10 ps-4 text-[13px] text-[#334155] outline-none focus:border-[#4B9AD2] focus:ring-1 focus:ring-[#4B9AD2]";
    const label = "mb-1.5 block text-[13px] font-bold text-[#1E293B]";

    return (
        <div
            className="fixed inset-0 z-[60] overflow-y-auto bg-[#0F172A]/40 px-4 py-8 backdrop-blur-[2px]"
            onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
            <form
                role="dialog"
                aria-modal="true"
                aria-labelledby="pv-update-title"
                noValidate
                onSubmit={(e) => {
                    e.preventDefault();
                    const next = {};
                    if (!items.length) next.items = t(`${u}.itemsRequired`);
                    if (!details.trim()) next.details = t(`${u}.required`);
                    setErrors(next);
                    if (Object.keys(next).length) return;
                    onSend({ items, details: details.trim(), deadline, priority });
                }}
                className="mx-auto w-full max-w-[600px] overflow-hidden rounded-[22px] bg-white shadow-[0_20px_60px_rgba(15,23,42,0.25)]"
            >
                {/* العنوان */}
                <div className="relative border-b border-[#DDDDDD] px-6 pb-5 pt-6">
                    <p className="text-[11px] font-semibold text-[#4B9AD2]">{t(`${u}.eyebrow`)}</p>
                    <h2 id="pv-update-title" className="mt-1 text-[21px] font-bold text-[#1E293B]">{t(`${u}.title`)}</h2>
                    <p className="mt-1 text-[12px] text-[#64748B]">{t(`${u}.subtitle`)}</p>
                    <button
                        ref={closeRef}
                        type="button"
                        onClick={onClose}
                        aria-label={t(`${u}.close`)}
                        className="absolute end-4 top-5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#94A3B8] hover:bg-[#F1F5F9] hover:text-[#334155]"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="flex flex-col gap-5 px-6 py-5">
                    {/* المشروع والمستلم */}
                    <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                        <div className="flex items-center gap-3">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EEF5FC] text-[#3D8BC9]">
                                <Building2 size={21} strokeWidth={1.7} />
                            </span>
                            <div className="min-w-0">
                                <p className="text-[10px] text-[#94A3B8]">
                                    {t(`${u}.project`)} · <bdi dir="ltr">{project.code}</bdi>
                                </p>
                                <p className="truncate text-[15px] font-bold text-[#1E293B]">{project.title}</p>
                            </div>
                        </div>
                        <p className="mt-3 text-[11px] text-[#334155]">
                            <span className="text-[#94A3B8]">{t(`${u}.to`)}</span> {t(`${u}.recipient`, { provider: project.provider })}
                        </p>
                    </div>

                    {/* عناصر التحديث */}
                    <fieldset>
                        <div className="flex items-baseline justify-between gap-3">
                            <legend className="text-[14px] font-bold text-[#1E293B]">{t(`${u}.itemsTitle`)}</legend>
                            <span className="text-[11px] font-semibold text-[#4B9AD2] tabular-nums">{t(`${u}.selected`, { count: items.length })}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#94A3B8]">{t(`${u}.itemsDesc`)}</p>
                        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                            {UPDATE_ITEMS.map((key) => {
                                const on = items.includes(key);
                                return (
                                    <label
                                        key={key}
                                        className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-3 text-[12px] transition-colors ${on ? "border-[#C7E0F1] bg-[#EEF5FC] font-semibold text-[#22455E]" : "border-[#DDDDDD] bg-white text-[#334155] hover:border-[#8EC0E4]"
                                            }`}
                                    >
                                        <input name="update_items" value={key} type="checkbox" checked={on} onChange={() => toggle(key)} className="peer sr-only" />
                                        <span
                                            aria-hidden="true"
                                            className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border-2 peer-focus-visible:ring-2 peer-focus-visible:ring-[#4B9AD2] ${on ? "border-[#4B9AD2] bg-[#4B9AD2] text-white" : "border-[#CBD5E1] bg-white"
                                                }`}
                                        >
                                            {on && <Check size={12} strokeWidth={3} />}
                                        </span>
                                        {t(`${u}.items.${key}`)}
                                    </label>
                                );
                            })}
                        </div>
                        {errors.items && <p className="mt-1.5 text-[11px] text-red-500">{errors.items}</p>}
                    </fieldset>

                    {/* التفاصيل */}
                    <div>
                        <label htmlFor="pv-update-details" className={label}>{t(`${u}.details`)}</label>
                        <textarea name="details"
                            id="pv-update-details"
                            rows={3}
                            value={details}
                            onChange={(e) => {
                                setDetails(e.target.value);
                                setErrors((er) => ({ ...er, details: "" }));
                            }}
                            aria-invalid={!!errors.details}
                            className="w-full resize-none rounded-xl border border-[#DDDDDD] px-4 py-3 text-[12px] leading-[1.9] text-[#334155] outline-none focus:border-[#4B9AD2] focus:ring-1 focus:ring-[#4B9AD2] aria-[invalid=true]:border-red-400"
                        />
                        {errors.details && <p className="mt-1 text-[11px] text-red-500">{errors.details}</p>}
                    </div>

                    {/* المهلة والأولوية */}
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor="pv-update-deadline" className={label}>{t(`${u}.deadline`)}</label>
                            <div className="relative">
                                <select name="deadline" id="pv-update-deadline" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={select}>
                                    {DEADLINES.map((k) => (
                                        <option key={k} value={k}>{t(`${u}.deadlines.${k}`)}</option>
                                    ))}
                                </select>
                                <ChevronDown size={16} className="pointer-events-none absolute end-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                            </div>
                        </div>
                        <div>
                            <label htmlFor="pv-update-priority" className={label}>{t(`${u}.priority`)}</label>
                            <div className="relative">
                                <select name="priority" id="pv-update-priority" value={priority} onChange={(e) => setPriority(e.target.value)} className={select}>
                                    {PRIORITIES.map((k) => (
                                        <option key={k} value={k}>{t(`${u}.priorities.${k}`)}</option>
                                    ))}
                                </select>
                                <ChevronDown size={16} className="pointer-events-none absolute end-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                            </div>
                        </div>
                    </div>

                    <p className="rounded-xl bg-[#F1F5F9] px-4 py-3 text-[11px] text-[#64748B]">{t(`${u}.note`)}</p>
                </div>

                {/* الأزرار */}
                <div className="flex justify-end gap-3 border-t border-[#DDDDDD] bg-[#F8FAFC] px-6 py-4">
                    <button
                        type="submit"
                        className="h-11 min-w-[150px] cursor-pointer rounded-xl bg-[#4B9AD2] px-6 text-[13px] font-semibold text-white btn-wipe"
                    >
                        {t(`${u}.send`)}
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="h-11 min-w-[90px] cursor-pointer rounded-xl border border-[#DDDDDD] bg-white px-5 text-[13px] font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC]"
                    >
                        {t(`${u}.cancel`)}
                    </button>
                </div>
            </form>
        </div>
    );
}

/** تفاصيل مشروع جاري (من "فتح" بالمشاريع الجارية): طلب اعتماد بدء التنفيذ + قائمة التحقق + موعد التنفيذ */
// ===== مرحلة "قيد التنفيذ" =====
// ⚠️ بيانات تجريبية لحد ما تجهز endpoints المهام والتحديثات والمستندات — النصوص بملف الترجمة: projectView.exec
// tone: لون شارة الموعد (soon = قريب)
const EXEC_TASKS = [
    { id: "t1", due: "tomorrow", tone: "soon", done: false },
    { id: "t2", due: "24may", tone: "normal", done: false },
    { id: "t3", due: "26may", tone: "later", done: false },
    { id: "t4", due: "30may", tone: "later", done: false },
    { id: "t5", due: "18may", tone: "normal", done: true },
    { id: "t6", due: "15may", tone: "normal", done: true },
];
const TASK_TONES = {
    soon: "bg-[#FFF7D6] text-[#9A7400]",
    normal: "bg-[#F1F5F9] text-[#64748B]",
    later: "bg-[#E3EFFA] text-[#3D8BC9]",
};
const EXEC_UPDATES = [
    { id: "u1", icon: FileText },
    { id: "u2", icon: Check },
    { id: "u3", icon: CalendarDays },
    { id: "u4", icon: Camera },
    { id: "u5", icon: Check },
];
const EXEC_DOCS = [
    { id: "d1", size: "2.4 MB" },
    { id: "d2", size: "1.8 MB" },
    { id: "d3", size: "1.8 MB" },
    { id: "d4", size: "1.8 MB" },
];
const EXEC_TABS = ["overview", "tasks", "updates", "documents"];
const OVERVIEW_TASKS = 3;
const OVERVIEW_UPDATES = 3;

/** خط زمني للتحديثات: أيقونة بدائرة وخط بيوصل بينهم */
function UpdatesTimeline({ items }) {
    const { t } = useTranslation("institutionDashboard");
    const e = "projectView.exec";
    return (
        <ol className="flex flex-col">
            {items.map(({ id, icon: Icon }, i) => (
                <li key={id} className={`relative flex items-start gap-4 ${i < items.length - 1 ? "pb-7" : ""}`}>
                    {i < items.length - 1 && (
                        <span aria-hidden="true" className="absolute start-[17px] top-10 bottom-1 w-0.5 rounded-full bg-[#E3EFFA]" />
                    )}
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEF5FC] text-[#3D8BC9]">
                        <Icon size={16} strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0 pt-0.5">
                        <p className="text-[13px] font-bold text-[#1E293B]">{t(`${e}.updates.${id}.title`)}</p>
                        <p className="mt-1 text-[11px] text-[#94A3B8]">{t(`${e}.updates.${id}.meta`)}</p>
                    </div>
                </li>
            ))}
        </ol>
    );
}

/** عرض المشروع بمرحلة التنفيذ: تبويبات (نظرة عامة/المهام/التحديثات/المستندات) + المقاول وملخص الميزانية */
/**
 * ملاحظة داخلية: ملاحظات فريق المؤسسة على المشروع — ما بيشوفها المزوّد.
 * ⚠️ محلية لحد ما يصير في endpoint (US-24: internal notes never exposed to the bidder)
 */
function InternalNotes() {
    const { t, i18n } = useTranslation("institutionDashboard");
    const n = "projectView.internalNotes";
    const locale = `${i18n.language}-u-nu-latn`;
    const [text, setText] = useState("");
    const [notes, setNotes] = useState([]);

    const save = () => {
        const v = text.trim();
        if (!v) return;
        setNotes((list) => [{ id: Date.now(), text: v, at: new Date() }, ...list]);
        setText("");
    };

    return (
        <section className={`${card} p-5`}>
            <h2 className="text-[14px] font-bold text-[#1E293B]">{t(`${n}.title`)}</h2>
            <p className="mt-0.5 text-[11px] text-[#94A3B8]">{t(`${n}.hint`)}</p>
            <textarea
                name="internal_note"
                rows={3}
                maxLength={500}
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-label={t(`${n}.title`)}
                placeholder={t(`${n}.placeholder`)}
                className="mt-3 w-full resize-none rounded-xl border border-[#DDDDDD] px-3 py-2.5 text-[12px] leading-[1.8] text-[#334155] outline-none placeholder:text-[#94A3B8] focus:border-[#4B9AD2]"
            />
            <button
                type="button"
                disabled={!text.trim()}
                onClick={save}
                className="mt-3 h-10 w-full cursor-pointer rounded-xl bg-[#4B9AD2] text-[13px] font-semibold text-white btn-wipe disabled:cursor-not-allowed disabled:bg-[#E2E8F0] disabled:text-[#94A3B8]"
            >
                {t(`${n}.save`)}
            </button>
            {notes.length > 0 && (
                <ul className="mt-4 flex flex-col gap-2.5 border-t border-[#F1F5F9] pt-4">
                    {notes.map((note) => (
                        <li key={note.id} className="rounded-xl bg-[#F8FAFC] px-3.5 py-3">
                            <p className="whitespace-pre-line text-[12px] leading-[1.8] text-[#334155]">{note.text}</p>
                            <p className="mt-1 text-[10px] text-[#94A3B8]">
                                {t(`${n}.meta`, {
                                    time: note.at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
                                })}
                            </p>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

function ExecutionView({ project, provider }) {
    const { t } = useTranslation("institutionDashboard");
    const navigate = useNavigate();
    const e = "projectView.exec";
    const [tab, setTab] = useState("overview");
    // ⚠️ إنجاز المهام محلي لحد ما يصير في endpoint
    const [doneTasks, setDoneTasks] = useState(() => EXEC_TASKS.filter((x) => x.done).map((x) => x.id));
    const openTasks = EXEC_TASKS.filter((x) => !doneTasks.includes(x.id));
    const toggleTask = (id) => setDoneTasks((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

    const value = project.value;
    const paid = Math.round((value * project.progress) / 100 / 100) * 100;
    const spent = Math.round((paid / value) * 100);
    const money = (n) => t(`${e}.budget.amount`, { value: n.toLocaleString("en-US") });
    const initials = provider.replace(/^(شركة|مؤسسة)\s+/, "").split(" ").map((w) => w.charAt(0)).slice(0, 2).join("");

    // دالة رسم مش مكوّن، عشان ما ينعاد تركيب الصف (والتركيز) مع كل تغيير
    const renderTask = ({ id, due, tone }) => {
        const done = doneTasks.includes(id);
        return (
            <li key={id}>
                <label className="flex cursor-pointer items-center gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3.5 transition-colors hover:border-[#8EC0E4]">
                    <input name={`task_${id}`} type="checkbox" checked={done} onChange={() => toggleTask(id)} className="peer sr-only" />
                    <span
                        aria-hidden="true"
                        className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#4B9AD2] ${done ? "border-[#10B981] bg-[#10B981] text-white" : "border-[#CBD5E1] bg-white"}`}
                    >
                        {done && <Check size={13} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className={`block text-[13px] font-bold ${done ? "text-[#94A3B8] line-through" : "text-[#1E293B]"}`}>
                            {t(`${e}.tasks.${id}.title`)}
                        </span>
                        <span className="mt-1 block text-[11px] text-[#94A3B8]">{t(`${e}.tasks.${id}.team`)}</span>
                    </span>
                    <span className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold ${done ? "bg-[#DCFCE7] text-[#16A34A]" : TASK_TONES[tone]}`}>
                        {done ? t(`${e}.taskDone`) : t(`${e}.due.${due}`)}
                    </span>
                </label>
            </li>
        );
    };

    return (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_270px]">
            {/* العمود الجانبي: المقاول + الميزانية — على اليسار، والتبويبات (المهام) على اليمين */}
            <aside className="flex flex-col gap-4 lg:order-last">
                <InternalNotes />
                <section className={`${card} p-5`}>
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-[14px] font-bold text-[#1E293B]">{t(`${e}.contractor.title`)}</h2>
                        <Link to={`${BASE}/providers`} className="text-[12px] font-semibold text-[#4B9AD2] hover:underline">
                            {t(`${e}.contractor.profile`)}
                        </Link>
                    </div>
                    <div className="mt-4 flex items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EEF5FC] text-[13px] font-bold text-[#3D8BC9]">
                            {initials}
                        </span>
                        <div className="min-w-0">
                            <p className="truncate text-[13px] font-bold text-[#1E293B]">{provider}</p>
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#D97706]">
                                <Star size={12} className="fill-[#F2C200] text-[#F2C200]" />
                                {t(`${e}.contractor.rating`)}
                            </p>
                        </div>
                    </div>
                    <dl className="mt-4 divide-y divide-[#F1F5F9] border-t border-[#F1F5F9] text-[12px]">
                        {["manager", "phone", "email"].map((key) => (
                            <div key={key} className="flex items-center justify-between gap-3 py-2.5">
                                <dt className="shrink-0 text-[#94A3B8]">{t(`${e}.contractor.${key}Label`)}</dt>
                                <dd className="min-w-0 truncate font-medium text-[#334155]">
                                    {key === "manager" ? t(`${e}.contractor.manager`) : <bdi dir="ltr">{t(`${e}.contractor.${key}`)}</bdi>}
                                </dd>
                            </div>
                        ))}
                    </dl>
                    <button
                        type="button"
                        onClick={() => navigate(`${BASE}/chats`, { state: { craftsman: { id: project.id, full_name: provider } } })}
                        className="mt-3 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#C7E0F1] text-[13px] font-semibold text-[#3D8BC9] btn-wipe btn-wipe-outline"
                    >
                        <MessageSquareText size={16} />
                        {t(`${e}.contractor.message`)}
                    </button>
                </section>

                <section className={`${card} p-5`}>
                    <h2 className="text-[14px] font-bold text-[#1E293B]">{t(`${e}.budget.title`)}</h2>
                    <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-[#EEF5FC] px-4 py-3.5">
                        <span className="text-[12px] text-[#475569]">{t(`${e}.budget.value`)}</span>
                        <span className="text-[20px] font-bold text-[#3D8BC9] tabular-nums">{money(value)}</span>
                    </div>
                    <dl className="mt-2 divide-y divide-[#F1F5F9] text-[12px]">
                        {[
                            ["paid", paid],
                            ["remaining", value - paid],
                        ].map(([key, n]) => (
                            <div key={key} className="flex items-center justify-between gap-3 py-2.5">
                                <dt className="text-[#94A3B8]">{t(`${e}.budget.${key}`)}</dt>
                                <dd className="font-bold text-[#1E293B] tabular-nums">{money(n)}</dd>
                            </div>
                        ))}
                    </dl>
                    <div
                        className="mt-2 h-2 overflow-hidden rounded-full bg-[#E3E9EE]"
                        role="progressbar"
                        aria-valuenow={spent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={t(`${e}.budget.title`)}
                    >
                        <div className="h-full rounded-full bg-[#4B9AD2]" style={{ width: `${spent}%` }} />
                    </div>
                    <p className="mt-2 text-[11px] text-[#94A3B8]">{t(`${e}.budget.spent`, { percent: spent })}</p>
                </section>
            </aside>

            {/* التبويبات */}
            <section className={`${card} min-w-0`}>
                <div
                    role="tablist"
                    className="flex gap-6 overflow-x-auto overflow-y-hidden px-5 shadow-[inset_0_-1px_0_#DDDDDD] [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden"
                >
                    {EXEC_TABS.map((key) => (
                        <button
                            key={key}
                            type="button"
                            role="tab"
                            aria-selected={tab === key}
                            onClick={() => setTab(key)}
                            className={`flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 py-4 text-[13px] font-semibold transition-colors ${tab === key ? "border-[#4B9AD2] text-[#3D8BC9]" : "border-transparent text-[#64748B] hover:text-[#334155]"}`}
                        >
                            {t(`${e}.tabs.${key}`)}
                            {key === "tasks" && openTasks.length > 0 && (
                                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E3EFFA] px-1.5 text-[10px] font-bold text-[#3D8BC9] tabular-nums">
                                    {openTasks.length}
                                </span>
                            )}
                        </button>
                    ))}
                </div>

                <div className="p-5 sm:p-6">
                    {tab === "overview" && (
                        <div className="flex flex-col gap-8">
                            <div>
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <h2 className="text-[15px] font-bold text-[#1E293B]">{t(`${e}.current.title`)}</h2>
                                        <p className="mt-1 text-[12px] text-[#94A3B8]">{t(`${e}.current.desc`)}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setTab("tasks")}
                                        className="shrink-0 cursor-pointer text-[12px] font-semibold text-[#4B9AD2] hover:underline"
                                    >
                                        {t(`${e}.current.all`)}
                                    </button>
                                </div>
                                {openTasks.length ? (
                                    <ul className="mt-4 flex flex-col gap-2.5">
                                        {openTasks.slice(0, OVERVIEW_TASKS).map(renderTask)}
                                    </ul>
                                ) : (
                                    <p className="mt-4 rounded-2xl bg-[#ECFDF5] px-4 py-3 text-[12px] font-medium text-[#059669]">
                                        {t(`${e}.current.empty`)}
                                    </p>
                                )}
                            </div>

                            <div>
                                <h2 className="text-[15px] font-bold text-[#1E293B]">{t(`${e}.latest.title`)}</h2>
                                <p className="mt-1 text-[12px] text-[#94A3B8]">{t(`${e}.latest.desc`)}</p>
                                <div className="mt-5">
                                    <UpdatesTimeline items={EXEC_UPDATES.slice(0, OVERVIEW_UPDATES)} />
                                </div>
                            </div>
                        </div>
                    )}

                    {tab === "tasks" && (
                        <ul className="flex flex-col gap-2.5">
                            {/* المفتوحة أول، وبعدها المنجزة */}
                            {[...openTasks, ...EXEC_TASKS.filter((x) => doneTasks.includes(x.id))].map((task) => (
                                renderTask(task)
                            ))}
                        </ul>
                    )}

                    {tab === "updates" && <UpdatesTimeline items={EXEC_UPDATES} />}

                    {tab === "documents" && (
                        <div>
                            <h2 className="text-[15px] font-semibold text-[#1E293B]">{t(`${e}.docsTitle`)}</h2>
                            <p className="mt-1 text-[11px] text-[#94A3B8]">{t(`${e}.docsDesc`)}</p>
                            <ul className="mt-5 flex flex-col gap-2.5">
                                {EXEC_DOCS.map(({ id, size }) => (
                                    <li key={id} className="flex items-center gap-3.5 rounded-2xl border border-[#E2E8F0] bg-[#FBFCFE] px-4 py-3.5">
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF5FC] text-[#3D8BC9]">
                                            <FileText size={18} strokeWidth={1.7} />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-[13px] font-bold text-[#1E293B]">{t(`${e}.docs.${id}`)}</span>
                                            <span className="mt-1 block text-[11px] text-[#94A3B8]">
                                                {t(`${e}.docUpdated`)} · <bdi dir="ltr">{size}</bdi>
                                            </span>
                                        </span>
                                        {/* ⚠️ ما في رابط ملف لسا — المعاينة بتشتغل لما تنربط الملفات بالسيرفر */}
                                        <button
                                            type="button"
                                            disabled
                                            title={t(`${e}.docSoon`)}
                                            aria-label={t(`${e}.view`)}
                                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#64748B] disabled:cursor-not-allowed"
                                        >
                                            <Eye size={18} />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
}

// ===== مرحلة "مراجعة الاستلام" =====
// ⚠️ بيانات تجريبية لحد ما تجهز endpoints التسليم — النصوص بملف الترجمة: projectView.delivery
const DELIVERY_CHECKS = [
    { id: "contract", done: true },
    { id: "notes", done: true },
    { id: "asBuilt", done: false },
    { id: "manuals", done: false },
    { id: "committee", done: false },
    { id: "payment", done: false },
];
// received: الحرفيين سلّموه
const DELIVERY_DOCS = [
    { id: "initial", received: true },
    { id: "asBuilt", received: true },
    { id: "warranty", received: false },
    { id: "manuals", received: false },
    { id: "clearance", received: false },
];
// الدفعة الختامية: نسبة من قيمة المشروع
const FINAL_PAYMENT_RATIO = 0.26;

/** عرض المشروع بمرحلة مراجعة الاستلام: مستندات الحرفيين + الدفعة + قائمة مراجعة المؤسسة + المعاينة */
// أوقات المعاينة المتاحة
const INSPECTION_TIMES = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00"];

/** نافذة "تحديد موعد المعاينة": التاريخ والوقت ومكان اللقاء مع الحرفي (على الخريطة) + ملاحظة */
function InspectionModal({ initial, minDate, onClose, onSave }) {
    const { t, i18n } = useTranslation("institutionDashboard");
    const m = "projectView.delivery.inspection.modal";
    const locale = `${i18n.language}-u-nu-latn`;
    const [date, setDate] = useState(initial?.date || "");
    const [time, setTime] = useState(initial?.time || "10:00");
    const [place, setPlace] = useState(initial?.place || null);
    const [note, setNote] = useState(initial?.note || "");
    const valid = date && time && place;

    useEffect(() => {
        const onKey = (e) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const timeLabel = (v) => {
        const [h, min] = v.split(":").map(Number);
        return new Date(2026, 0, 1, h, min).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div aria-hidden="true" onClick={onClose} className="dim-backdrop absolute inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]" />
            <form
                role="dialog"
                aria-modal="true"
                aria-labelledby="inspection-title"
                onSubmit={(e) => {
                    e.preventDefault();
                    if (valid) onSave({ date, time, place, note: note.trim() });
                }}
                className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-[600px] flex-col overflow-hidden rounded-[20px] bg-white shadow-[0_24px_60px_rgba(15,23,42,0.25)]"
            >
                <div className="flex items-center gap-4 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E3EFFA] text-[#3D8BC9]">
                        <CalendarDays size={20} strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0 flex-1">
                        <h2 id="inspection-title" className="text-[18px] font-semibold text-[#1E293B]">
                            {t(`${m}.title`)}
                        </h2>
                        <p className="mt-0.5 text-[12px] text-[#64748B]">{t(`${m}.subtitle`)}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t(`${m}.close`)}
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-[#F1F5F9]"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="flex flex-col gap-5 overflow-y-auto px-6 py-5 [scrollbar-width:thin] [scrollbar-color:#CBD5E1_transparent]">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor="inspection-date" className="mb-2 block text-[13px] font-medium text-[#1E293B]">
                                {t(`${m}.date`)} <span className="text-[#D64545]">*</span>
                            </label>
                            <DateField id="inspection-date" portal value={date} min={minDate} onChange={setDate} placeholder={t(`${m}.datePlaceholder`)} />
                        </div>
                        <label className="block">
                            <span className="mb-2 block text-[13px] font-medium text-[#1E293B]">
                                {t(`${m}.time`)} <span className="text-[#D64545]">*</span>
                            </span>
                            <span className="relative block">
                                <select
                                    name="inspection_time"
                                    value={time}
                                    onChange={(e) => setTime(e.target.value)}
                                    className="h-11 w-full cursor-pointer appearance-none rounded-xl border border-[#DDDDDD] bg-white pe-10 ps-4 text-[13px] text-[#1E293B] outline-none focus:border-[#4B9AD2]"
                                >
                                    {INSPECTION_TIMES.map((v) => (
                                        <option key={v} value={v}>
                                            {timeLabel(v)}
                                        </option>
                                    ))}
                                </select>
                                <ChevronDown size={16} className="pointer-events-none absolute end-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
                            </span>
                        </label>
                    </div>

                    <div>
                        <label htmlFor="inspection-place" className="mb-2 block text-[13px] font-medium text-[#1E293B]">
                            {t(`${m}.place`)} <span className="text-[#D64545]">*</span>
                        </label>
                        <MapPicker id="inspection-place" value={place} onChange={setPlace} />
                        <p className="mt-1.5 text-[11px] text-[#94A3B8]">{t(`${m}.placeHint`)}</p>
                    </div>

                    <label className="block">
                        <span className="mb-2 block text-[13px] font-medium text-[#1E293B]">
                            {t(`${m}.note`)} <span className="font-normal text-[#94A3B8]">{t(`${m}.optional`)}</span>
                        </span>
                        <textarea
                            name="inspection_note"
                            rows={3}
                            maxLength={500}
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder={t(`${m}.notePlaceholder`)}
                            className="w-full resize-none rounded-xl border border-[#DDDDDD] bg-white px-4 py-3 text-[13px] leading-[1.8] text-[#1E293B] outline-none placeholder:text-[#94A3B8] focus:border-[#4B9AD2]"
                        />
                    </label>
                </div>

                <div className="flex justify-end gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
                    <button
                        type="button"
                        onClick={onClose}
                        className="h-11 min-w-[100px] cursor-pointer rounded-xl border border-[#DDDDDD] bg-white px-6 text-[14px] font-medium text-[#334155] transition-colors hover:bg-[#F1F5F9]"
                    >
                        {t(`${m}.cancel`)}
                    </button>
                    <button
                        type="submit"
                        disabled={!valid}
                        className="h-11 cursor-pointer rounded-xl bg-[#4B9AD2] px-6 text-[14px] font-semibold text-white btn-wipe disabled:cursor-not-allowed disabled:bg-[#DCE6EF] disabled:text-[#94A3B8]"
                    >
                        {t(`${m}.save`)}
                    </button>
                </div>
            </form>
        </div>
    );
}

/** هيكل نافذة بنفس شكل نوافذ اللوحة (رأس + محتوى + أزرار) */
function DialogShell({ icon: Icon, tone, title, subtitle, onClose, onSubmit, children, footer }) {
    const { t } = useTranslation("institutionDashboard");
    useEffect(() => {
        const onKey = (e) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div aria-hidden="true" onClick={onClose} className="dim-backdrop absolute inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]" />
            <form
                role="dialog"
                aria-modal="true"
                aria-label={title}
                onSubmit={(e) => {
                    e.preventDefault();
                    onSubmit();
                }}
                className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-[600px] flex-col overflow-hidden rounded-[20px] bg-white shadow-[0_24px_60px_rgba(15,23,42,0.25)]"
            >
                <div className="flex items-center gap-4 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-5">
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                        <Icon size={20} strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0 flex-1">
                        <h2 className="text-[18px] font-semibold text-[#1E293B]">{title}</h2>
                        <p className="mt-0.5 text-[12px] text-[#64748B]">{subtitle}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t("projectView.delivery.dialog.close")}
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-[#F1F5F9]"
                    >
                        <X size={20} />
                    </button>
                </div>
                <div className="flex flex-col gap-5 overflow-y-auto px-6 py-5 [scrollbar-width:thin] [scrollbar-color:#CBD5E1_transparent]">{children}</div>
                <div className="flex justify-end gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
                    <button
                        type="button"
                        onClick={onClose}
                        className="h-11 min-w-[100px] cursor-pointer rounded-xl border border-[#DDDDDD] bg-white px-6 text-[14px] font-medium text-[#334155] transition-colors hover:bg-[#F1F5F9]"
                    >
                        {t("projectView.delivery.dialog.cancel")}
                    </button>
                    {footer}
                </div>
            </form>
        </div>
    );
}

// مهلة الاستكمال
const COMPLETION_DEADLINES = ["48h", "3d", "week", "2weeks"];

/** "طلب استكمال من الحرفيين": المستندات الناقصة + ملاحظات المعاينة + المهلة */
function DeliveryRequestModal({ missingDocs, provider, onClose, onSend }) {
    const { t } = useTranslation("institutionDashboard");
    const m = "projectView.delivery.requestModal";
    // المستندات الناقصة مختارة من البداية، وبنود عامة إضافية
    const items = [...missingDocs.map((id) => ({ id: `doc_${id}`, label: t(`projectView.delivery.docs.items.${id}`) })), ...["fixNotes", "remainingWork"].map((id) => ({ id, label: t(`${m}.items.${id}`) }))];
    const [picked, setPicked] = useState(() => missingDocs.map((id) => `doc_${id}`));
    const [notes, setNotes] = useState("");
    const [deadline, setDeadline] = useState("3d");
    const valid = picked.length > 0 && notes.trim();
    const toggle = (id) => setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

    return (
        <DialogShell
            icon={PencilLine}
            tone="bg-[#FEF2F2] text-[#DC2626]"
            title={t(`${m}.title`)}
            subtitle={t(`${m}.subtitle`, { provider })}
            onClose={onClose}
            onSubmit={() => valid && onSend(picked.filter((id) => id.startsWith("doc_")).map((id) => id.slice(4)))}
            footer={
                <button
                    type="submit"
                    disabled={!valid}
                    className="h-11 cursor-pointer rounded-xl bg-[#DC2626] px-6 text-[14px] font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:bg-[#DCE6EF] disabled:text-[#94A3B8]"
                >
                    {t(`${m}.send`)}
                </button>
            }
        >
            <fieldset>
                <legend className="mb-2.5 text-[13px] font-bold text-[#1E293B]">{t(`${m}.itemsTitle`)}</legend>
                <div className="flex flex-col gap-2">
                    {items.map(({ id, label }) => {
                        const on = picked.includes(id);
                        return (
                            <label
                                key={id}
                                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors ${on ? "border-[#F5B5B5] bg-[#FEF7F7]" : "border-[#E2E8F0] hover:bg-[#F8FAFC]"}`}
                            >
                                <input type="checkbox" name="completion_items" value={id} checked={on} onChange={() => toggle(id)} className="peer sr-only" />
                                <span
                                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#DC2626]/30 ${on ? "border-[#DC2626] bg-[#DC2626] text-white" : "border-[#CBD5E1] bg-white"}`}
                                >
                                    {on && <Check size={13} strokeWidth={3} />}
                                </span>
                                <span className={`text-[13px] ${on ? "font-semibold text-[#1E293B]" : "text-[#475569]"}`}>{label}</span>
                            </label>
                        );
                    })}
                </div>
            </fieldset>
            <label className="block">
                <span className="mb-2 block text-[13px] font-medium text-[#1E293B]">
                    {t(`${m}.notes`)} <span className="text-[#D64545]">*</span>
                </span>
                <textarea
                    name="completion_notes"
                    rows={3}
                    maxLength={1000}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t(`${m}.notesPlaceholder`)}
                    className="w-full resize-none rounded-xl border border-[#DDDDDD] bg-white px-4 py-3 text-[13px] leading-[1.8] text-[#1E293B] outline-none placeholder:text-[#94A3B8] focus:border-[#4B9AD2]"
                />
            </label>
            <label className="block">
                <span className="mb-2 block text-[13px] font-medium text-[#1E293B]">{t(`${m}.deadline`)}</span>
                <span className="relative block">
                    <select
                        name="completion_deadline"
                        value={deadline}
                        onChange={(e) => setDeadline(e.target.value)}
                        className="h-11 w-full cursor-pointer appearance-none rounded-xl border border-[#DDDDDD] bg-white pe-10 ps-4 text-[13px] text-[#1E293B] outline-none focus:border-[#4B9AD2]"
                    >
                        {COMPLETION_DEADLINES.map((k) => (
                            <option key={k} value={k}>
                                {t(`${m}.deadlines.${k}`)}
                            </option>
                        ))}
                    </select>
                    <ChevronDown size={16} className="pointer-events-none absolute end-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
                </span>
            </label>
        </DialogShell>
    );
}

/** "اعتماد الاستلام النهائي": ملخص المشروع + شو بيصير بعد الاعتماد + تأكيد */
function DeliveryApproveModal({ title, provider, value, onClose, onConfirm }) {
    const { t } = useTranslation("institutionDashboard");
    const m = "projectView.delivery.approveModal";
    const [confirmed, setConfirmed] = useState(false);
    const effects = ["completed", "payment"];

    return (
        <DialogShell
            icon={Check}
            tone="bg-[#DCFCE7] text-[#16A34A]"
            title={t(`${m}.title`)}
            subtitle={t(`${m}.subtitle`)}
            onClose={onClose}
            onSubmit={() => confirmed && onConfirm()}
            footer={
                <button
                    type="submit"
                    disabled={!confirmed}
                    className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-[#4B9AD2] px-6 text-[14px] font-semibold text-white btn-wipe disabled:cursor-not-allowed disabled:bg-[#DCE6EF] disabled:text-[#94A3B8]"
                >
                    <Check size={16} strokeWidth={2.5} />
                    {t(`${m}.confirmBtn`)}
                </button>
            }
        >
            <div className="flex items-center gap-3 rounded-xl border border-[#D6E6F5] bg-[#F3F8FD] p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E3EFFA] text-[#3D8BC9]">
                    <Building2 size={20} strokeWidth={1.8} />
                </span>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold text-[#1E293B]">{title}</p>
                    <p className="mt-0.5 text-[12px] text-[#64748B]">{provider}</p>
                </div>
                <span className="shrink-0 text-[15px] font-bold text-[#3D8BC9] tabular-nums">{value}</span>
            </div>
            <div className="rounded-xl border border-[#DCFCE7] bg-[#F7FEF9] px-4 py-3.5">
                <p className="text-[13px] font-bold text-[#1E293B]">{t(`${m}.effectsTitle`)}</p>
                <ul className="mt-2 divide-y divide-[#DCFCE7]">
                    {effects.map((id) => (
                        <li key={id} className="flex items-start gap-3 py-2.5">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#16A34A]">
                                {id === "payment" ? <Info size={14} /> : <Check size={14} strokeWidth={2.5} />}
                            </span>
                            <span className="min-w-0">
                                <span className="block text-[13px] font-bold text-[#1E293B]">{t(`${m}.effects.${id}.title`)}</span>
                                <span className="mt-0.5 block text-[11px] text-[#64748B]">{t(`${m}.effects.${id}.desc`, { provider })}</span>
                            </span>
                        </li>
                    ))}
                </ul>
            </div>
            <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${confirmed ? "border-[#8EC0E4] bg-[#F3F8FD]" : "border-[#DDDDDD] hover:bg-[#F8FAFC]"}`}
            >
                <input type="checkbox" name="confirm_handover" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="peer sr-only" />
                <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#4B9AD2]/40 ${confirmed ? "border-[#4B9AD2] bg-[#4B9AD2] text-white" : "border-[#CBD5E1] bg-white"}`}
                >
                    {confirmed && <Check size={13} strokeWidth={3} />}
                </span>
                <span className="min-w-0">
                    <span className="block text-[13px] font-bold text-[#1E293B]">{t(`${m}.confirm`)}</span>
                    <span className="mt-1 block text-[11px] text-[#64748B]">{t(`${m}.confirmDesc`)}</span>
                </span>
            </label>
        </DialogShell>
    );
}

function DeliveryView({ project, provider, accepted, onAccept, say }) {
    const { t, i18n } = useTranslation("institutionDashboard");
    const d = "projectView.delivery";
    const locale = `${i18n.language}-u-nu-latn`;
    // ⚠️ كل الإجراءات محلية لحد ما تجهز الـ endpoints
    const [checks, setChecks] = useState(() => Object.fromEntries(DELIVERY_CHECKS.map((c) => [c.id, accepted || c.done])));
    const [requestedDocs, setRequestedDocs] = useState([]);
    // موعد ومكان المعاينة: { date, time, place: { lat, lng, label }, note } أو null
    const [inspection, setInspection] = useState(null);
    const [pickingDate, setPickingDate] = useState(false);
    // نافذة مفتوحة: request | approve | null
    const [dialog, setDialog] = useState(null);

    const doneCount = Object.values(checks).filter(Boolean).length;
    const total = DELIVERY_CHECKS.length;
    const remaining = total - doneCount;
    const percent = Math.round((doneCount / total) * 100);
    // المشروع المكتمل: كل المستندات مستلمة
    const received = accepted ? DELIVERY_DOCS.length : DELIVERY_DOCS.filter((x) => x.received).length;
    const finalPayment = Math.round((project.value * FINAL_PAYMENT_RATIO) / 100) * 100;
    const today = new Date();
    const minDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

    return (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
            {/* العمود الجانبي: المستندات + الدفعة + القرار — على اليسار، والمراجعة على اليمين */}
            <aside className="flex flex-col gap-4 lg:order-last">
                <section className={`${card} p-5`}>
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-[14px] font-bold text-[#1E293B]">{t(`${d}.docs.title`)}</h2>
                        <span className="text-[11px] text-[#94A3B8] tabular-nums">{t(`${d}.docs.count`, { done: received, total: DELIVERY_DOCS.length })}</span>
                    </div>
                    <ul className="mt-3 divide-y divide-[#F1F5F9]">
                        {DELIVERY_DOCS.map(({ id, received: wasReceived }) => {
                            const got = accepted || wasReceived;
                            const asked = requestedDocs.includes(id);
                            return (
                                <li key={id} className="flex items-center gap-3 py-3">
                                    <span
                                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${got ? "bg-[#DCFCE7] text-[#16A34A]" : "bg-[#F1F5F9] text-[#64748B]"}`}
                                    >
                                        {got ? <Check size={15} strokeWidth={2.5} /> : <FileText size={15} />}
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-[12px] font-bold text-[#1E293B]">{t(`${d}.docs.items.${id}`)}</span>
                                        <span className="mt-0.5 block text-[10px] text-[#94A3B8]">
                                            {got ? t(`${d}.docs.received`) : asked ? t(`${d}.docs.requested`) : t(`${d}.docs.waiting`)}
                                        </span>
                                    </span>
                                    {got ? (
                                        // ⚠️ ما في رابط ملف لسا
                                        <button
                                            type="button"
                                            disabled
                                            title={t("projectView.exec.docSoon")}
                                            className="h-8 min-w-[56px] shrink-0 rounded-lg bg-[#EEF5FC] px-3 text-[11px] font-medium text-[#3D8BC9] disabled:cursor-not-allowed"
                                        >
                                            {t(`${d}.docs.view`)}
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            disabled={asked}
                                            onClick={() => {
                                                setRequestedDocs((list) => [...list, id]);
                                                say(t(`${d}.docs.requestedFlash`, { doc: t(`${d}.docs.items.${id}`) }));
                                            }}
                                            className="h-8 min-w-[56px] shrink-0 cursor-pointer rounded-lg bg-[#EEF5FC] px-3 text-[11px] font-medium text-[#3D8BC9] transition-colors hover:bg-[#E3EFFA] disabled:cursor-default disabled:bg-[#F1F5F9] disabled:text-[#94A3B8]"
                                        >
                                            {asked ? t(`${d}.docs.requestedBtn`) : t(`${d}.docs.request`)}
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </section>

                <section className={`${card} p-5`}>
                    <h2 className="text-[14px] font-bold text-[#1E293B]">{t(`${d}.payment.title`)}</h2>
                    <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-[#EEF5FC] px-4 py-3.5">
                        <span className="text-[12px] text-[#475569]">{t(`${d}.payment.final`)}</span>
                        <span className="text-[16px] font-bold text-[#3D8BC9] tabular-nums">
                            {t("projectView.exec.budget.amount", { value: finalPayment.toLocaleString("en-US") })}
                        </span>
                    </div>
                    {/* الدفع بيصير مباشرة بين المؤسسة والحرفيين برّا المنصة (D43, D51) — المبلغ للعلم */}
                    <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-[1.8] text-[#64748B]">
                        {accepted ? <CircleCheck size={13} className="mt-0.5 shrink-0 text-[#10B981]" /> : <Info size={13} className="mt-0.5 shrink-0 text-[#4B9AD2]" />}
                        {t(`${d}.payment.${accepted ? "settle" : "external"}`)}
                    </p>
                </section>

                {/* الأزرار بتضل ظاهرة دايماً؛ بعد الاعتماد بتصير معطّلة وزر الاعتماد بيوضّح إنه تم */}
                <div className="flex flex-col gap-2.5">
                    {!accepted && (
                    <button
                        type="button"
                        onClick={() => setDialog("request")}
                        aria-haspopup="dialog"
                        className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-[#4B9AD2] bg-white text-[13px] font-semibold text-[#3D8BC9] btn-wipe btn-wipe-outline disabled:cursor-not-allowed disabled:border-[#DDDDDD] disabled:text-[#94A3B8]"
                    >
                        {t(`${d}.requestMore`)}
                    </button>
                    )}
                    {accepted ? (
                        <span className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#DCFCE7] text-[13px] font-bold text-[#16A34A]">
                            <CircleCheck size={16} />
                            {t(`${d}.approvedBtn`)}
                        </span>
                    ) : (
                        <button
                            type="button"
                            disabled={remaining > 0}
                            onClick={() => setDialog("approve")}
                            aria-haspopup="dialog"
                            className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4B9AD2] text-[13px] font-bold text-white btn-wipe disabled:cursor-not-allowed disabled:bg-[#E2E8F0] disabled:text-[#94A3B8]"
                        >
                            <Check size={16} strokeWidth={2.5} />
                            {t(`${d}.approve`)}
                        </button>
                    )}
                    {!accepted && remaining > 0 && (
                        <p className="text-center text-[11px] text-[#94A3B8]">{t(`${d}.remaining`, { count: remaining })}</p>
                    )}
                </div>
            </aside>

            <div className="flex min-w-0 flex-col gap-4">
                {/* ملخص التسليم */}
                <section className={`${card} flex items-center gap-4 p-5`}>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EEF5FC] text-[#3D8BC9]">
                        <Package size={20} strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-bold text-[#1E293B]">{t(`${d}.summary.${accepted ? "acceptedTitle" : "title"}`)}</p>
                        <p className="mt-0.5 text-[12px] text-[#64748B]">{t(`${d}.summary.${accepted ? "acceptedDesc" : "desc"}`)}</p>
                    </div>
                    <span className="shrink-0 text-[15px] font-bold text-[#3D8BC9] tabular-nums" dir="ltr">
                        {doneCount}/{total}
                    </span>
                </section>

                {/* مراجعة المؤسسة للتسليم */}
                <section className={`${card} p-5 sm:p-6`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <h2 className="text-[16px] font-semibold text-[#1E293B]">{t(`${d}.review.title`)}</h2>
                            <p className="mt-1 text-[11px] text-[#94A3B8]">{t(`${d}.review.desc`)}</p>
                        </div>
                        <span className="rounded-lg bg-[#EEF5FC] px-3 py-1.5 text-[11px] font-semibold text-[#3D8BC9] tabular-nums">
                            {t(`${d}.review.percent`, { percent })}
                        </span>
                    </div>
                    <ul className="mt-4 flex flex-col gap-2.5">
                        {DELIVERY_CHECKS.map(({ id }) => {
                            const on = checks[id];
                            return (
                                <li key={id}>
                                    <label
                                        className={`flex items-center gap-3.5 rounded-2xl border px-4 py-3.5 transition-colors ${accepted ? "cursor-default" : "cursor-pointer hover:border-[#8EC0E4]"} ${on ? "border-[#BFEBCD]" : "border-[#E2E8F0]"}`}
                                    >
                                        <input
                                            name={`delivery_${id}`}
                                            type="checkbox"
                                            checked={on}
                                            disabled={accepted}
                                            onChange={() => setChecks((c) => ({ ...c, [id]: !c[id] }))}
                                            className="peer sr-only"
                                        />
                                        <span
                                            aria-hidden="true"
                                            className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#4B9AD2] ${on ? "border-[#10B981] bg-[#10B981] text-white" : "border-[#CBD5E1] bg-white"}`}
                                        >
                                            {on && <Check size={13} strokeWidth={3} />}
                                        </span>
                                        <span className="min-w-0 flex-1 text-[13px] font-bold text-[#1E293B]">{t(`${d}.review.items.${id}`)}</span>
                                        <span className={`shrink-0 text-[12px] font-medium ${on ? "text-[#10B981]" : "text-[#D97706]"}`}>
                                            {t(`${d}.review.${on ? "verified" : "waiting"}`)}
                                        </span>
                                    </label>
                                </li>
                            );
                        })}
                    </ul>
                </section>

                {dialog === "request" && (
                    <DeliveryRequestModal
                        missingDocs={DELIVERY_DOCS.filter((x) => !x.received && !requestedDocs.includes(x.id)).map((x) => x.id)}
                        provider={provider}
                        onClose={() => setDialog(null)}
                        onSend={(docs) => {
                            setRequestedDocs((list) => [...new Set([...list, ...docs])]);
                            setDialog(null);
                            say(t(`${d}.requestSent`, { provider }));
                        }}
                    />
                )}
                {dialog === "approve" && (
                    <DeliveryApproveModal
                        title={projectTitle(project, t)}
                        provider={provider}
                        value={t("projectView.exec.budget.amount", { value: project.value.toLocaleString("en-US") })}
                        onClose={() => setDialog(null)}
                        onConfirm={() => {
                            setDialog(null);
                            onAccept();
                        }}
                    />
                )}

                {/* معاينة المؤسسة للأعمال — بعد الاعتماد ما إلها لزوم */}
                {!accepted && (
                <section className={`${card} p-5 sm:p-6`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <h2 className="text-[16px] font-semibold text-[#1E293B]">{t(`${d}.inspection.title`)}</h2>
                            <p className="mt-1 text-[11px] text-[#94A3B8]">{t(`${d}.inspection.desc`)}</p>
                        </div>
                        {!accepted && (
                            <button
                                type="button"
                                onClick={() => setPickingDate(true)}
                                aria-haspopup="dialog"
                                className="h-10 min-w-[156px] shrink-0 cursor-pointer rounded-xl bg-[#EEF5FC] px-5 text-[12px] font-medium text-[#3D8BC9] transition-colors hover:bg-[#E3EFFA]"
                            >
                                {t(`${d}.inspection.${inspection ? "change" : "schedule"}`)}
                            </button>
                        )}
                    </div>
                    {pickingDate && (
                        <InspectionModal
                            initial={inspection}
                            minDate={minDate}
                            onClose={() => setPickingDate(false)}
                            onSave={(value) => {
                                setInspection(value);
                                setPickingDate(false);
                                say(t(`${d}.inspection.saved`));
                            }}
                        />
                    )}
                    <div
                        className={`mt-5 flex gap-4 rounded-2xl border px-6 ${inspection ? "items-start border-[#C7E0F1] bg-[#F3F8FD] py-5" : "min-h-[96px] items-center justify-center border-dashed border-[#B9CCE0] bg-[#F8FAFC] py-6"}`}
                    >
                        <CalendarDays size={26} strokeWidth={1.6} className={`shrink-0 ${inspection ? "mt-0.5 text-[#3D8BC9]" : "text-[#64748B]"}`} />
                        <div className={`min-w-0 ${inspection ? "flex-1" : ""}`}>
                            <p className="text-[13px] font-bold text-[#1E293B]">
                                {inspection
                                    ? t(`${d}.inspection.scheduled`, {
                                          date: new Date(`${inspection.date}T${inspection.time}`).toLocaleString(locale, {
                                              weekday: "long",
                                              day: "numeric",
                                              month: "long",
                                              hour: "2-digit",
                                              minute: "2-digit",
                                          }),
                                      })
                                    : t(`${d}.inspection.empty`)}
                            </p>
                            {inspection ? (
                                <>
                                    <p className="mt-1.5 flex items-start gap-1.5 text-[12px] text-[#475569]">
                                        <MapPin size={14} className="mt-0.5 shrink-0 text-[#4B9AD2]" />
                                        <span className="line-clamp-2">
                                            {inspection.place.label || `${inspection.place.lat.toFixed(5)}, ${inspection.place.lng.toFixed(5)}`}
                                        </span>
                                    </p>
                                    {inspection.note && <p className="mt-1.5 text-[11px] leading-[1.7] text-[#64748B]">{inspection.note}</p>}
                                    <div className="mt-2 flex flex-wrap gap-x-4 text-[12px] font-semibold">
                                        <a
                                            href={`https://www.openstreetmap.org/?mlat=${inspection.place.lat}&mlon=${inspection.place.lng}#map=17/${inspection.place.lat}/${inspection.place.lng}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-[#3D8BC9] hover:underline"
                                        >
                                            {t(`${d}.inspection.openMap`)}
                                        </a>
                                    </div>
                                    <p className="mt-1.5 text-[11px] text-[#94A3B8]">{t(`${d}.inspection.scheduledHint`, { provider })}</p>
                                </>
                            ) : (
                                <p className="mt-1 text-[11px] text-[#94A3B8]">{t(`${d}.inspection.emptyHint`)}</p>
                            )}
                        </div>
                    </div>
                </section>
                )}
            </div>
        </div>
    );
}

export default function InstitutionProjectDetails() {
    const { t, i18n } = useTranslation("institutionDashboard");
    const { projectId } = useParams();
    const project = allProjects().find((p) => p.id === projectId);
    const locale = `${i18n.language}-u-nu-latn`;
    const v = "projectView";

    // ⚠️ كل الإجراءات بالصفحة بس لحد ما تجهز الـ endpoints
    // حالة القائمة ممكن ترجع من صفحة مراجعة الطلب
    const { state: navState, hash } = useLocation();
    const [checks, setChecks] = useState(() => navState?.checks || defaultStartChecks());
    // الاعتماد ممكن ييجي من صفحة "مراجعة طلب بدء التنفيذ"
    const [approved, setApproved] = useState(() => project?.status === "executing" || Boolean(navState?.startApproved));
    const [reportReviewed, setReportReviewed] = useState(false);
    const [updating, setUpdating] = useState(false);
    // ⚠️ اعتماد الاستلام النهائي محلي
    // المشروع المكتمل: الاستلام معتمد أصلاً
    const [accepted, setAccepted] = useState(() => project?.status === "completed");
    const [approving, setApproving] = useState(false);
    const [flash, setFlash] = useState("");
    const [editingDate, setEditingDate] = useState(false);
    const [start, setStart] = useState(PROPOSED_START);
    const [draftStart, setDraftStart] = useState(PROPOSED_START);

    // جاي من "إكمال قائمة التحقق" بصفحة مراجعة الطلب: انزل للقائمة
    useEffect(() => {
        if (hash === "#project-checklist") {
            document.getElementById("project-checklist")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    }, [hash]);

    if (!project) {
        return (
            <div className={`${card} mx-auto max-w-[1100px] p-10 text-center`}>
                <p className="text-[15px] font-bold text-[#334155]">{t(`${v}.notFound`)}</p>
                <Link to={`${BASE}/projects`} className="mt-4 inline-block text-[13px] text-[#4B9AD2] hover:underline">
                    {t(`${v}.back`)}
                </Link>
            </div>
        );
    }

    const provider = projectProvider(project, t);
    const title = projectTitle(project, t);
    const code = `PRJ-2025-${String(14 + Math.max(0, PROJECTS.indexOf(project))).padStart(3, "0")}`;
    const doneCount = Object.values(checks).filter(Boolean).length;
    const percent = Math.round((doneCount / CHECKLIST.length) * 100);
    const allDone = doneCount === CHECKLIST.length;
    // بعد الاعتماد: المرحلة الحالية "قيد التنفيذ"
    // phase: start (طلب البدء — ومنها المشاريع من عروض مقبولة) | executing | delivery (مراجعة الاستلام)
    // المكتمل بيفتح على صفحة الاستلام بحالة "تم الاستلام" (للعرض)
    const phase = project.phase === "delivery" || project.status === "completed" ? "delivery" : approved ? "executing" : "start";
    const stage = phase === "delivery" ? (accepted ? 4 : 3) : approved ? 2 : 1;

    const startDate = new Date(start);
    const endDate = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + DURATION_DAYS);
    const fmtDay = (d) => d.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });

    const say = (text) => {
        setFlash(text);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    return (
        <div className="mx-auto flex max-w-[1100px] flex-col gap-5">
            <Link to={`${BASE}/projects`} className="inline-flex w-fit items-center gap-1 text-[12px] font-medium text-[#4B9AD2] hover:underline">
                <ChevronLeft size={14} className="rtl:rotate-180" />
                {t(`${v}.back`)}
            </Link>

            {/* رأس المشروع — بمرحلة الاستلام: "مراجعة التسليم النهائي" */}
            {phase === "delivery" ? (
                <section className={`${card} relative flex flex-col gap-5 overflow-hidden p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6`}>
                    {/* دوائر زخرفية خفيفة بالخلفية */}
                    <span aria-hidden="true" className="pointer-events-none absolute -top-24 start-[18%] h-56 w-56 rounded-full bg-[#F3F8FD]" />
                    <span aria-hidden="true" className="pointer-events-none absolute -bottom-28 end-[-40px] h-56 w-56 rounded-full bg-[#F8FAFC]" />
                    <div className="relative flex min-w-0 items-center gap-4">
                        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#E3EFFA] text-[#3D8BC9]">
                            <Package size={26} strokeWidth={1.7} />
                        </span>
                        <div className="min-w-0">
                            <p className="text-[11px] font-bold text-[#3D8BC9]">{t(`${v}.deliveryHeader.${accepted ? "doneLabel" : "label"}`)}</p>
                            <h1 className="mt-0.5 text-[24px] font-semibold leading-[1.4] text-[#1E293B]">{t(`${v}.deliveryHeader.${accepted ? "doneTitle" : "title"}`)}</h1>
                            <p className="mt-0.5 text-[12px] text-[#64748B]">{t(`${v}.deliveryHeader.${accepted ? "doneDesc" : "desc"}`)}</p>
                        </div>
                    </div>
                    <div className="relative shrink-0 border-[#E2E8F0] sm:border-s sm:ps-6">
                        <p className="text-[11px] text-[#94A3B8]">{t(`${v}.deliveryHeader.project`)}</p>
                        <p className="mt-1 text-[13px] font-bold text-[#1E293B]">{title}</p>
                        <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                            <bdi dir="ltr">{code}</bdi>
                        </p>
                    </div>
                </section>
            ) : (
            <section className={`${card} flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6`}>
                <div className="flex items-center gap-4">
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#EEF5FC] text-[#3D8BC9]">
                        <Building2 size={28} strokeWidth={1.7} />
                    </span>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${STATUS_BADGES[project.status]}`}>
                                {t(`projectsPage.status.${project.status}`)}
                            </span>
                            <span className="font-mono text-[11px] text-[#94A3B8]" dir="ltr">
                                {code}
                            </span>
                        </div>
                        <h1 className="mt-2 text-[24px] font-semibold leading-[1.4] text-[#1E293B]">{title}</h1>
                        <p className="mt-1 text-[12px] text-[#64748B]">{t(`${v}.subtitle`)}</p>
                    </div>
                </div>
                {phase !== "delivery" && (
                <button
                    type="button"
                    onClick={() => setUpdating(true)}
                    className="inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-[#3D8BC9] px-7 text-[14px] font-semibold text-white shadow-[0_8px_18px_rgba(61,139,201,0.3)] btn-wipe"
                >
                    <Plus size={17} />
                    {t(`${v}.requestUpdate`)}
                </button>
                )}
            </section>
            )}

            {flash && (
                <p role="status" className="rounded-xl border border-[#A7E8CF] bg-[#ECFDF5] px-4 py-3 text-[13px] text-[#059669]">
                    {flash}
                </p>
            )}

            {/* التقرير الأسبوعي (مش بمرحلة الاستلام) */}
            {phase === "delivery" ? null : reportReviewed ? (
                <section className="flex items-center gap-3 rounded-[20px] border border-[#A7E8CF] bg-[#ECFDF5] px-5 py-4 text-[#059669]">
                    <CircleCheck size={18} className="shrink-0" />
                    <p className="text-[13px] font-semibold">{t(`${v}.report.reviewed`)}</p>
                </section>
            ) : (
                <section className="flex flex-col gap-3 rounded-[20px] border border-[#F6D58E] bg-[#FFF9E8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDEFC3] text-[#D97706]">
                            <Clock size={19} />
                        </span>
                        <div>
                            <p className="text-[13px] font-bold text-[#1E293B]">{t(`${v}.report.title`)}</p>
                            <p className="mt-1 text-[11px] text-[#B7791F]">{t(`${v}.report.desc`)}</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setReportReviewed(true)}
                        className="h-10 shrink-0 cursor-pointer rounded-xl border border-[#E8C547] bg-white px-5 text-[12px] font-semibold text-[#9A7400] transition-colors hover:bg-[#FFFBEB]"
                    >
                        {t(`${v}.report.review`)}
                    </button>
                </section>
            )}

            {/* المراحل */}
            <section className={`${card} px-3 py-5 sm:py-6`}>
                <div className="mb-6 flex flex-wrap items-center justify-between gap-2 px-2 sm:px-3">
                    <h2 className="text-[12px] font-semibold text-[#94A3B8]">{t(`${v}.stagesTitle`)}</h2>
                    <p className={phase === "delivery" ? "text-[14px] font-bold text-[#3D8BC9]" : "text-[12px] text-[#334155]"}>
                        {t(`${v}.currentStage.${phase === "delivery" ? (accepted ? "accepted" : "delivery") : approved ? "executing" : "start"}`)}
                    </p>
                </div>
                <Stepper
                    current={stage}
                    phase={phase}
                    acceptedOn={project.acceptedAt ? new Date(project.acceptedAt).toLocaleDateString(locale, { day: "numeric", month: "long" }) : ""}
                />
            </section>

            {/* بعد الاعتماد: عرض مرحلة التنفيذ؛ قبله: طلب البدء + قائمة التحقق */}
            {phase === "delivery" ? (
                <DeliveryView
                    project={project}
                    provider={provider}
                    accepted={accepted}
                    say={say}
                    onAccept={() => {
                        setAccepted(true);
                        say(t(`${v}.delivery.acceptedFlash`));
                    }}
                />
            ) : approved ? (
                <ExecutionView project={project} provider={provider} />
            ) : (
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
                {/* طلب اعتماد بدء التنفيذ + قائمة التحقق */}
                <section className={`${card} p-5 sm:p-6`}>
                    <div className="flex flex-col gap-3 rounded-2xl border border-[#C7E0F1] bg-[#F3F8FD] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                        <div className="flex items-start gap-3.5">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCEBFA] text-[15px] font-bold text-[#3D8BC9]">
                                {provider.trim().charAt(0)}
                            </span>
                            <div>
                                <p className="flex items-center gap-2 text-[12px] font-bold text-[#4B9AD2]">
                                    <span className="h-2 w-2 rounded-full bg-[#4B9AD2]" aria-hidden="true" />
                                    {t(`${v}.request.label`)}
                                </p>
                                <p className="mt-1.5 text-[13px] font-bold text-[#1E293B]">{t(`${v}.request.title`)}</p>
                                <p className="mt-1 text-[12px] leading-[1.8] text-[#475569]">{t(`${v}.request.desc`, { provider })}</p>
                            </div>
                        </div>
                        <Link
                            to={`${BASE}/projects/${project.id}/start-request`}
                            state={{ checks }}
                            className="inline-flex h-10 w-fit shrink-0 items-center gap-2 rounded-xl border border-[#C7E0F1] bg-white px-4 text-[12px] font-medium text-[#475569] transition-colors hover:border-[#4B9AD2] hover:text-[#4B9AD2]"
                        >
                            <Eye size={16} className="text-[#4B9AD2]" />
                            {t(`${v}.request.view`)}
                        </Link>
                    </div>

                    <div id="project-checklist" className="mt-6 flex scroll-mt-24 flex-wrap items-start justify-between gap-3">
                        <div>
                            <p className="flex items-center gap-1.5 text-[12px] text-[#64748B]">
                                <Building2 size={14} strokeWidth={1.8} />
                                {t(`${v}.checklist.label`)}
                            </p>
                            <h2 className="mt-1.5 text-[18px] font-medium text-[#1E293B]">{t(`${v}.checklist.title`)}</h2>
                            <p className="mt-1 text-[12px] text-[#94A3B8]">{t(`${v}.checklist.desc`)}</p>
                        </div>
                        <span className="rounded-lg bg-[#EEF5FC] px-3 py-1.5 text-[12px] font-medium text-[#3D8BC9] tabular-nums">
                            {t(`${v}.checklist.count`, { done: doneCount, total: CHECKLIST.length })}
                        </span>
                    </div>

                    <div className="mt-5 flex items-center gap-3">
                        <div
                            className="h-2 flex-1 overflow-hidden rounded-full bg-[#F1F5F9]"
                            role="progressbar"
                            aria-valuenow={percent}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={t(`${v}.checklist.title`)}
                        >
                            <div className="h-full rounded-full bg-[#4B9AD2] transition-all duration-300" style={{ width: `${percent}%` }} />
                        </div>
                        <span className="shrink-0 text-[12px] font-bold text-[#4B9AD2] tabular-nums">{percent}%</span>
                    </div>

                    <ul className="mt-5 flex flex-col gap-3 sm:px-4">
                        {CHECKLIST.map(({ id }) => {
                            const on = checks[id];
                            return (
                                <li key={id}>
                                    <label
                                        className={`flex cursor-pointer items-center gap-3.5 rounded-2xl border border-[#DDDDDD] bg-white px-5 py-4 transition-colors ${approved ? "cursor-default" : "hover:border-[#8EC0E4]"}`}
                                    >
                                        <input
                                            name={`checklist_${id}`}
                                            type="checkbox"
                                            checked={on}
                                            disabled={approved}
                                            onChange={() => setChecks((c) => ({ ...c, [id]: !c[id] }))}
                                            className="peer sr-only"
                                        />
                                        <span
                                            aria-hidden="true"
                                            className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-lg border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#4B9AD2] ${on ? "border-[#10B981] bg-[#10B981] text-white" : "border-[#CBD5E1] bg-white"
                                                }`}
                                        >
                                            {on && <Check size={15} strokeWidth={3} />}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-[14px] font-bold text-[#1E293B]">{t(`${v}.checklist.items.${id}`)}</span>
                                            <span className="mt-1 block text-[12px] text-[#94A3B8]">
                                                {t(`${v}.checklist.${on ? "verified" : "pending"}`)}
                                            </span>
                                        </span>
                                        {!on && (
                                            <span className="shrink-0 pe-4 text-[13px] font-medium text-[#D97706]">
                                                {t(`${v}.checklist.required`)}
                                            </span>
                                        )}
                                    </label>
                                </li>
                            );
                        })}
                    </ul>

                    <div className="mt-5 flex items-start gap-3 rounded-2xl bg-[#EEF5FC] px-5 pb-8 pt-5">
                        <CircleHelp size={20} className="mt-0.5 shrink-0 text-[#4B9AD2]" />
                        <div>
                            <p className="text-[14px] font-bold text-[#1E293B]">{t(`${v}.decision.title`)}</p>
                            <p className="mt-1 text-[12px] leading-[1.8] text-[#475569]">{t(`${v}.decision.desc`)}</p>
                        </div>
                    </div>

                    {approved ? (
                        <p className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-[#ECFDF5] py-3 text-[13px] font-semibold text-[#059669]">
                            <CircleCheck size={17} />
                            {t(`${v}.decision.approvedNote`)}
                        </p>
                    ) : (
                        <div className="mt-5 flex justify-end">
                            <button
                                type="button"
                                disabled={!allDone}
                                title={allDone ? undefined : t(`${v}.decision.disabledHint`)}
                                onClick={() => setApproving(true)}
                                className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-[#4B9AD2] text-[14px] font-bold text-white btn-wipe disabled:cursor-not-allowed disabled:bg-[#E2E8F0] disabled:text-[#94A3B8] sm:w-[330px]"
                            >
                                <Check size={18} strokeWidth={2.5} />
                                {t(`${v}.decision.approve`)}
                            </button>
                        </div>
                    )}
                </section>

                {/* العمود الجانبي: موعد الانطلاق المقترح */}
                <aside className="flex flex-col gap-4">
                    <section className={`${card} p-5`}>
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="text-[13px] font-bold text-[#22455E]">{t(`${v}.schedule.title`)}</h2>
                            {!editingDate && !approved && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDraftStart(start);
                                        setEditingDate(true);
                                    }}
                                    className="cursor-pointer text-[12px] font-semibold text-[#4B9AD2] hover:underline"
                                >
                                    {t(`${v}.schedule.edit`)}
                                </button>
                            )}
                        </div>

                        {editingDate ? (
                            <div className="mt-3 flex flex-col gap-2">
                                <input name="start_date"
                                    type="datetime-local"
                                    value={draftStart}
                                    onChange={(e) => setDraftStart(e.target.value)}
                                    aria-label={t(`${v}.schedule.title`)}
                                    className="h-10 rounded-xl border border-[#DDDDDD] px-3 text-[12px] text-[#334155] outline-none focus:border-[#4B9AD2] focus:ring-1 focus:ring-[#4B9AD2]"
                                />
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (draftStart) setStart(draftStart);
                                            setEditingDate(false);
                                        }}
                                        className="h-9 flex-1 cursor-pointer rounded-lg bg-[#4B9AD2] text-[12px] font-semibold text-white btn-wipe"
                                    >
                                        {t(`${v}.schedule.save`)}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setEditingDate(false)}
                                        className="h-9 flex-1 cursor-pointer rounded-lg border border-[#DDDDDD] text-[12px] text-[#334155] hover:bg-[#F8FAFC]"
                                    >
                                        {t(`${v}.schedule.cancel`)}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="mt-3 flex items-center gap-3.5 rounded-xl bg-[#EEF5FC] px-4 py-4">
                                <span className="text-[32px] font-bold leading-none text-[#3D8BC9] tabular-nums">{startDate.getDate()}</span>
                                <span className="min-w-0 text-[11px] leading-[1.7] text-[#475569]">
                                    <span className="block text-[13px] font-bold text-[#1E293B]">
                                        {startDate.toLocaleDateString(locale, { month: "long", year: "numeric" })}
                                    </span>
                                    {t(`${v}.schedule.when`, {
                                        day: startDate.toLocaleDateString(locale, { weekday: "long" }),
                                        time: startDate.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
                                    })}
                                </span>
                            </div>
                        )}

                        <dl className="mt-2 divide-y divide-[#F1F5F9] text-[12px]">
                            {[
                                { key: "requester", value: provider },
                                { key: "duration", value: t(`${v}.schedule.days`, { count: DURATION_DAYS }) },
                                { key: "delivery", value: fmtDay(endDate) },
                            ].map((row) => (
                                <div key={row.key} className="flex items-center justify-between gap-3 py-3">
                                    <dt className="text-[#94A3B8]">{t(`${v}.schedule.${row.key}`)}</dt>
                                    <dd className="text-end font-semibold text-[#334155] tabular-nums">{row.value}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>

                    <InternalNotes />
                </aside>
            </div>
            )}

            {approving && (
                <StartApproveModal
                    code={`REQ-START-2025-${String(14 + Math.max(0, PROJECTS.indexOf(project))).padStart(3, "0")}`}
                    title={title}
                    provider={provider}
                    startDate={fmtDay(startDate)}
                    remaining={CHECKLIST.length - doneCount}
                    onClose={() => setApproving(false)}
                    onApprove={() => {
                        setApproving(false);
                        setApproved(true);
                        say(t(`${v}.decision.approved`));
                    }}
                />
            )}

            {updating && (
                <UpdateModal
                    project={{ code, title, provider }}
                    onClose={() => setUpdating(false)}
                    // ⚠️ الطلب بالصفحة بس لحد ما يصير في endpoint لطلبات التحديث
                    onSend={() => {
                        setUpdating(false);
                        say(t(`${v}.updateModal.sent`, { provider }));
                    }}
                />
            )}
        </div>
    );
}
