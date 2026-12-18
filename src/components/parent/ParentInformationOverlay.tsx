import React, { useEffect, useState } from "react";
import { AlertTriangle, CalendarDays, GraduationCap, X } from "lucide-react";
import { useSchoolLogo } from "@/hooks/useSchoolLogo";

type WeakSubject = {
  subject: string;
  average: number;
};

interface ParentInformationOverlayProps {
  childName?: string;
  generalAverage: number | null;
  weakSubjects: WeakSubject[];
}

const REPORT_CARD_DATE = "Mercredi 23 décembre 2026";

const normalizeSubject = (subject: string) =>
  subject
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\s/]+/g, "-")
    .replace(/-+/g, "-")
    .trim();

const prioritySubjects = [
  "mathematiques",
  "physique-chimie",
  "physique",
  "chimie",
  "francais",
  "anglais",
  "espagnol",
  "histoire-geographie",
  "histoire",
  "geographie",
  "svt",
];

export const getWeakSubjectsAndAverage = (
  grades: Array<{
    subject: string;
    grade: number;
    coefficient: number;
    semester?: string;
  }>,
): { generalAverage: number | null; weakSubjects: WeakSubject[] } => {
  const semester1Grades = grades.filter((grade) => {
    if (!grade.semester) return true;
    return String(grade.semester).includes("1");
  });

  const sourceGrades = semester1Grades.length > 0 ? semester1Grades : grades;
  if (sourceGrades.length === 0) {
    return { generalAverage: null, weakSubjects: [] };
  }

  let generalWeight = 0;
  let generalWeightedSum = 0;
  const subjects = new Map<string, { name: string; weight: number; sum: number }>();

  sourceGrades.forEach((grade) => {
    const name = grade.subject || "Matière inconnue";
    const coefficient = Number.isFinite(Number(grade.coefficient))
      ? Math.max(Number(grade.coefficient), 1)
      : 1;
    const value = Number(grade.grade);
    if (!Number.isFinite(value)) return;

    generalWeight += coefficient;
    generalWeightedSum += value * coefficient;

    const key = normalizeSubject(name);
    const current = subjects.get(key) || { name, weight: 0, sum: 0 };
    current.weight += coefficient;
    current.sum += value * coefficient;
    subjects.set(key, current);
  });

  const weakSubjects: WeakSubject[] = [];
  subjects.forEach((subject) => {
    const normalized = normalizeSubject(subject.name);
    if (!prioritySubjects.includes(normalized)) return;
    const average = subject.weight > 0 ? subject.sum / subject.weight : 0;
    if (average <= 11) {
      weakSubjects.push({ subject: subject.name, average });
    }
  });

  weakSubjects.sort((a, b) => a.average - b.average);

  return {
    generalAverage: generalWeight > 0 ? generalWeightedSum / generalWeight : null,
    weakSubjects,
  };
};

const ParentInformationOverlay = ({
  childName,
  generalAverage,
  weakSubjects,
}: ParentInformationOverlayProps) => {
  const campaignEnd = new Date("2026-12-23T23:59:59");
  const shouldShowReportCard = new Date() <= campaignEnd;
  const [showReportCard, setShowReportCard] = useState(shouldShowReportCard);
  const [showTargetedAlert, setShowTargetedAlert] = useState(false);
  const logo = useSchoolLogo();

  useEffect(() => {
    setShowReportCard(shouldShowReportCard);
    setShowTargetedAlert(false);
  }, [childName, shouldShowReportCard]);

  const closeReportCard = () => {
    setShowReportCard(false);
    if (
      childName &&
      ((generalAverage !== null && generalAverage <= 11) || weakSubjects.length > 0)
    ) {
      setShowTargetedAlert(true);
    }
  };

  if (showReportCard) {
    return (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/85 p-3 sm:p-6 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-label="Remise des carnets du premier trimestre">
        <div className="relative flex max-h-[94vh] w-full max-w-5xl flex-col items-center overflow-auto rounded-[2rem] border-4 border-amber-300 bg-gradient-to-br from-[#fffaf0] via-white to-[#edf5ff] px-5 py-7 text-center shadow-[0_30px_100px_rgba(0,0,0,.55)] sm:px-10 sm:py-10">
          <button
            type="button"
            onClick={closeReportCard}
            className="absolute right-3 top-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition hover:scale-105 hover:bg-slate-800"
            aria-label="Fermer l'annonce">
            <X className="h-6 w-6" />
          </button>

          <img src={logo} alt="Dakar Leaders School" className="h-20 w-20 object-contain sm:h-24 sm:w-24" />

          <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-2 text-xs font-black uppercase tracking-[0.22em] text-amber-800 sm:text-sm">
            <CalendarDays className="h-5 w-5" />
            Information importante
          </div>

          <h1 className="mt-5 text-3xl font-black leading-tight text-slate-900 sm:text-5xl">
            Remise des carnets
          </h1>
          <h2 className="mt-2 text-xl font-bold text-blue-900 sm:text-3xl">
            Premier trimestre
          </h2>

          <div className="mt-7 grid w-full max-w-3xl grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
            <div className="hidden h-px bg-amber-400 sm:block" />
            <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 px-6 py-5 shadow-md">
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-amber-800">Date</p>
              <p className="mt-2 text-2xl font-black text-slate-950 sm:text-4xl">
                Mercredi
              </p>
              <p className="mt-1 text-xl font-black text-blue-900 sm:text-3xl">
                23 décembre 2026
              </p>
            </div>
            <div className="hidden h-px bg-amber-400 sm:block" />
          </div>

          <p className="mt-7 max-w-3xl text-base font-semibold leading-relaxed text-slate-700 sm:text-xl">
            Les parents sont priés d’être présents pour prendre connaissance des résultats
            du premier trimestre et échanger avec l’établissement.
          </p>

          <button
            type="button"
            onClick={closeReportCard}
            className="mt-7 rounded-xl bg-blue-900 px-8 py-4 text-base font-black text-white shadow-lg transition hover:bg-blue-800 sm:text-lg">
            J’ai pris connaissance
          </button>
        </div>
      </div>
    );
  }

  if (showTargetedAlert) {
    return (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/85 p-2 sm:p-6 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-label="Alerte pédagogique">
        <div className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-[1.5rem] border-4 border-red-300 bg-white shadow-[0_30px_100px_rgba(0,0,0,.55)] sm:rounded-[2rem]">
          <div className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6 sm:py-4">
            <div className="flex items-center gap-3 pr-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-red-600">
                  Signalement pédagogique
                </p>
                <p className="text-lg font-black text-slate-950 sm:text-2xl">
                  Besoin de suivi renforcé
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowTargetedAlert(false)}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white shadow-md active:scale-95"
              aria-label="Fermer l'alerte pédagogique">
              <X className="h-6 w-6" />
            </button>
          </div>

          <div className="min-h-0 overflow-y-auto px-4 py-5 sm:px-8 sm:py-6">
            {childName && (
              <p className="mb-4 text-base font-semibold text-slate-600">
                Élève concerné : <span className="font-black text-slate-950">{childName}</span>
              </p>
            )}

            {generalAverage !== null && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
                <div className="flex items-center gap-3">
                  <GraduationCap className="h-6 w-6 shrink-0 text-red-700" />
                  <p className="text-lg font-bold text-red-900">
                    Moyenne générale : {generalAverage.toFixed(2)}/20
                  </p>
                </div>
              </div>
            )}

            {weakSubjects.length > 0 && (
              <div className="mt-4">
                <p className="mb-3 font-bold text-slate-800">
                  Matières nécessitant un renforcement :
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {weakSubjects.map((item) => (
                    <div
                      key={item.subject}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                      <span className="font-semibold text-slate-700">{item.subject}</span>
                      <span className="shrink-0 rounded-lg bg-red-600 px-3 py-1 font-black text-white">
                        {item.average.toFixed(2)}/20
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold leading-relaxed text-amber-900">
              Merci d’accompagner votre enfant dans les révisions et de participer aux cours
              de renforcement recommandés par l’établissement.
            </p>
          </div>

          <div className="sticky bottom-0 z-20 border-t border-slate-200 bg-white p-3 sm:p-4">
            <button
              type="button"
              onClick={() => setShowTargetedAlert(false)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-4 text-lg font-black text-white shadow-md active:scale-[0.99]">
              <X className="h-5 w-5" />
              Fermer l’alerte
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};

export default ParentInformationOverlay;
