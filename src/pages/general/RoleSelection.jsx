import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getStoredUser, getToken, nextPathForUser, setEntryMode } from "../../api/session";

export default function RoleSelection() {
    const navigate = useNavigate();
    const { t, i18n } = useTranslation("roleSelection");

    const [flip, setFlip] = useState("in");
    useEffect(() => {
        setFlip("in");
    }, []);

    // عنده جلسة → ما بنعرض الشاشة، بنوديه لواجهة دوره (أو شاشة المراجعة) — US-01
    useEffect(() => {
        const user = getStoredUser();
        if (getToken() && user) navigate(nextPathForUser(user), { replace: true });
    }, [navigate]);

    // بنحفظ الدور المختار محلياً للزيارات الجاية
    const pick = (role, path) => {
        setEntryMode(role);
        goTo(path);
    };

    // مزامنة اتجاه الصفحة (RTL/LTR) مع اللغة الحالية
    useEffect(() => {
        document.documentElement.dir = i18n.language === "ar" ? "rtl" : "ltr";
        document.documentElement.lang = i18n.language;
    }, [i18n.language]);

    const goTo = (path) => {
        setFlip("out");
        setTimeout(() => navigate(path), 400);
    };

    const toggleLang = () => {
        i18n.changeLanguage(i18n.language === "ar" ? "en" : "ar");
    };

    return (
        <div className="min-h-dvh bg-gradient-to-b from-white to-[#dbeaf5]" style={{ perspective: "1200px" }}>
            <header className="bg-white py-4 shadow-md shadow-[#0000001A]">
                {/* محتوى الهيدر بعرض 90% بعيداً عن الحواف */}
                <div className="mx-auto flex w-[90%] items-center justify-between">
                    <button type="button" onClick={() => goTo("/")} className="cursor-pointer">
                        <img src="/images/logo w 1.svg" alt="صنعة" className="w-[110px]" />
                    </button>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={toggleLang}
                            className="w-9 h-9 rounded-full border border-[#4B9AD2] text-xs text-[#4B9AD2] flex items-center justify-center font-bold cursor-pointer"
                        >
                            {i18n.language === "ar" ? "EN" : "AR"}
                        </button>
                    </div>
                </div>
            </header>

            <main className={`px-4 py-10 ${flip === "in" ? "page-flip-in" : "page-flip-out"}`}>
                <section className="text-center max-w-6xl mx-auto">
                    <h1 className="text-[#141415D1] text-2xl font-bold mb-2">{t("title")}</h1>
                    <p className="text-[#89949D] text-xl mb-10">{t("subtitle")}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7">

                        <RoleCard
                            icon="/images/العميل.svg"
                            iconAlt={t("client.title")}
                            title={t("client.title")}
                            description={t("client.desc")}
                            buttonLabel={t("client.btn")}
                            onClick={() => pick("customer", "/signup")}
                        />

                        <RoleCard
                            icon="/images/الحرفي.svg"
                            iconAlt={t("craftsman.title")}
                            title={t("craftsman.title")}
                            description={t("craftsman.desc")}
                            buttonLabel={t("craftsman.btn")}
                            onClick={() => pick("craftsman", "/craftsman-signup")}
                        />

                        <RoleCard
                            icon="/images/users-profiles-minus.svg"
                            iconAlt={t("contractor.title")}
                            title={t("contractor.title")}
                            description={t("contractor.desc")}
                            buttonLabel={t("contractor.btn")}
                            onClick={() => pick("contractor", "/contractor-signup")}
                        />

                        <RoleCard
                            icon="/images/luggage-02.svg"
                            iconAlt={t("institution.title")}
                            title={t("institution.title")}
                            description={t("institution.desc")}
                            buttonLabel={t("institution.btn")}
                            onClick={() => pick("institution", "/institution-signup")}
                        />
                    </div>

                    <p className="text-[#89949D] text-sm mt-10">
                        {t("haveAccount")}{" "}
                        <button
                            type="button"
                            onClick={() => goTo("/login")}
                            className="text-[#4B9AD2] font-semibold hover:underline cursor-pointer"
                        >
                            {t("login")}
                        </button>
                    </p>
                </section>
            </main>
        </div>
    );
}

function RoleCard({ icon, iconAlt, title, description, buttonLabel, onClick }) {
    return (
        // نفس ظل بطاقات صفحة الحرفيين (عادي + عند المرور)
        <div className="bg-white border border-[#0000000F] rounded-2xl shadow-[0_6px_20px_rgba(43,91,120,0.08)]
     text-center py-8 px-4 flex flex-col items-center transition-all duration-300 ease-out hover:-translate-y-1.5 hover:shadow-[0_16px_32px_rgba(75,154,210,0.22)]">
            <div className="bg-[#DEE8FC] rounded-full flex items-center justify-center w-14 h-14 mb-4">
                <img src={icon} alt={iconAlt} className="w-6 h-6" />
            </div>
            <h2 className="text-[#141415D1] text-lg font-bold mb-2.5">{title}</h2>
            <p className="text-[#89949D] text-sm leading-6 mb-4">{description}</p>
            <button
                type="button"
                onClick={onClick}
                className="mt-auto text-[#141415D1] bg-[#DEE8FC] btn-wipe btn-wipe-light rounded-lg py-2.5 w-full font-medium cursor-pointer text-sm"
            >
                {buttonLabel}
            </button>
        </div>
    );
}
