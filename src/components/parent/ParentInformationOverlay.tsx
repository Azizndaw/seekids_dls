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
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 p-2 sm:p-5 backdrop-blur-md"
        role="dialog"
        aria-modal="true"
        aria-label="Remise des carnets du premier trimestre">
        <div className="relative flex max-h-[96dvh] w-full max-w-6xl flex-col overflow-hidden rounded-[1.5rem] border-[3px] border-amber-300 bg-[#071a32] shadow-[0_30px_100px_rgba(0,0,0,.65)] sm:rounded-[2rem]">
          <button
            type="button"
            onClick={closeReportCard}
            className="absolute right-3 top-3 z-30 flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/70 bg-slate-950/85 text-white shadow-xl backdrop-blur-sm transition active:scale-95"
            aria-label="Fermer l'annonce">
            <X className="h-6 w-6" />
          </button>

          <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[1.35fr_1fr] lg:overflow-hidden">
            <div className="relative h-[220px] shrink-0 overflow-hidden sm:h-[300px] lg:h-auto lg:min-h-[620px]">
              <img
                src="/dls-campus-2.jpg"
                alt="Dakar Leaders School"
                className="absolute inset-0 h-full w-full object-cover object-[center_42%]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#071a32] via-[#071a32]/25 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-5 text-white sm:p-8">
                <div className="mb-3 flex items-center gap-3">
                  <img src={logo} alt="Logo Dakar Leaders School" className="h-14 w-14 rounded-full bg-white p-1 object-contain sm:h-16 sm:w-16" />
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.22em] text-amber-300">
                      Dakar Leaders School
                    </p>
                    <p className="text-sm font-bold text-white/90">Année scolaire 2026-2027</p>
                  </div>
                </div>
                <p className="max-w-xl text-xl font-black leading-tight sm:text-3xl">
                  Ensemble pour le suivi scolaire de nos élèves
                </p>
              </div>
            </div>

            <div className="relative flex flex-col bg-gradient-to-br from-[#fffaf0] via-white to-[#edf5ff] px-5 pb-5 pt-7 text-center sm:px-8 sm:pb-7 sm:pt-9 lg:px-9">
              <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-100 px-4 py-2 text-[10px] font-black uppercase tracking-[0.16em] text-amber-900 sm:text-xs">
                <CalendarDays className="h-4 w-4" />
                Information aux parents
              </div>

              <h1 className="mt-5 text-3xl font-black leading-none text-[#071a32] sm:text-5xl">
                REMISE
              </h1>
              <p className="mt-1 text-lg font-black uppercase tracking-[0.15em] text-blue-800 sm:text-2xl">
                des carnets
              </p>
              <p className="mt-1 text-sm font-bold uppercase tracking-[0.18em] text-slate-500">
                Premier trimestre
              </p>

              <div className="mx-auto mt-5 w-full max-w-md rounded-[1.25rem] border-2 border-amber-400 bg-[#071a32] px-4 py-4 text-white shadow-xl sm:mt-6 sm:py-5">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
                  Rendez-vous le
                </p>
                <p className="mt-1 text-2xl font-black sm:text-4xl">Mercredi</p>
                <p className="mt-1 text-xl font-black text-amber-300 sm:text-3xl">
                  23 décembre 2026
                </p>
              </div>

              <p className="mx-auto mt-5 max-w-md text-sm font-bold leading-relaxed text-slate-700 sm:text-base">
                Les parents sont priés d’être présents pour prendre connaissance des résultats
                du premier trimestre et échanger avec l’établissement.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2 sm:mt-6">
                <div className="overflow-hidden rounded-xl border-2 border-white shadow-lg">
                  <img
                    src="/dls-campus-1.jpg"
                    alt="Dakar Leaders School site 1"
                    className="h-28 w-full object-cover object-[center_42%] sm:h-32"
                  />
                </div>
                <div className="overflow-hidden rounded-xl border-2 border-white shadow-lg">
                  <img
                    src="/dls-school-life.jpg"
                    alt="Vie scolaire Dakar Leaders School"
                    className="h-28 w-full object-cover object-[center_28%] sm:h-32"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={closeReportCard}
                className="mt-5 flex w-full items-center justify-center rounded-xl bg-[#071a32] px-6 py-4 text-base font-black text-white shadow-lg transition active:scale-[0.99] sm:text-lg">
                J’ai pris connaissance
              </button>
            </div>
          </div>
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
