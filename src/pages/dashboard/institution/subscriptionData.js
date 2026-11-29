// ===== بيانات الاشتراك التجريبية =====
// ⚠️ لحد ما تجهز endpoints الاشتراك: الشهر المجاني بينتهي بنفس يوم بدء الاشتراك المدفوع

export const TRIAL = { endsOn: "2026-12-14", day: 23, total: 30, freeTenders: 1 };

// لمعاينة حالة "انتهى الشهر المجاني" قبل موعدها: افتحي أي صفحة باللوحة بـ ?trial=expired
export const EXPIRED_SAMPLE = "2026-11-02";

/** هل انتهى الشهر المجاني؟ (حسب التاريخ أو المعاينة) */
export const isTrialExpired = (params) =>
    params?.get("trial") === "expired" || new Date() >= new Date(`${TRIAL.endsOn}T00:00`);

// نافذة "انتهى شهرك المجاني" بتظهر مرة وحدة بس — بنحفظ إنها انشافت
const SEEN_KEY = "sanaa.institution.trialEndedSeen";

export function wasTrialEndedSeen() {
    try {
        return localStorage.getItem(SEEN_KEY) === "1";
    } catch {
        return false;
    }
}

export function markTrialEndedSeen() {
    try {
        localStorage.setItem(SEEN_KEY, "1");
    } catch {
        // التخزين مش متاح — بنتجاهل
    }
}
