import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ClasseAverageDTO } from "@/hooks/useAverage";
import { calculatePeriodStats } from "@/utils/gradeUtils";

type Period = "all" | "semestre1" | "semestre2";

const loadImageAsDataUrl = async (url: string): Promise<{ dataUrl: string; format: "PNG" | "JPEG" } | null> => {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    const format = blob.type.includes("png") ? "PNG" : "JPEG";
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ dataUrl: String(reader.result), format });
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

const formatValue = (value: number) => Number(value || 0).toFixed(2);

const getAppreciation = (average: number) => {
  if (average >= 18) return "Excellent travail";
  if (average >= 16) return "Très bien";
  if (average >= 14) return "Bien";
  if (average >= 12) return "Assez bien";
  if (average >= 10) return "Passable";
  if (average >= 8) return "Insuffisant";
  return "Très insuffisant";
};

const getRankLabel = (rank: number) => (rank === 1 ? "1er" : `${rank}ème`);

export const generateClassGradeReport = async (
  classeReport: ClasseAverageDTO,
  logoUrl: string,
  options?: { studentId?: string; role?: "admin" | "parent"; period?: Period }
) => {
  const period = options?.period || "all";
  const periodLabel =
    period === "semestre1"
      ? "Premier semestre"
      : period === "semestre2"
        ? "Deuxième semestre"
        : "Année scolaire";

  const allStudents = classeReport.studentsData || [];
  const studentsWithStats = allStudents.map((student) => ({
    student,
    stats: calculatePeriodStats(student.grades, period),
  }));

  const rankedStudents = [...studentsWithStats]
    .filter((entry) => entry.stats.totalCoef > 0)
    .sort((a, b) => b.stats.average - a.stats.average);

  const rankByStudent = new Map<string, number>();
  rankedStudents.forEach((entry, index) => {
    const higherCount = rankedStudents.filter(
      (candidate) => candidate.stats.average > entry.stats.average
    ).length;
    rankByStudent.set(entry.student.id, higherCount + 1);
  });

  const studentsToPrint = options?.studentId
    ? studentsWithStats.filter((entry) => entry.student.id === options.studentId)
    : rankedStudents.length > 0
      ? rankedStudents
      : studentsWithStats;

  const doc = new jsPDF("portrait", "mm", "a4");
  const logo = await loadImageAsDataUrl(logoUrl);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const drawWatermark = () => {
    if (!logo) return;
    doc.saveGraphicsState();
    if ((doc as any).GState) {
      doc.setGState(new (doc as any).GState({ opacity: 0.055 }));
    }
    doc.addImage(logo.dataUrl, logo.format, pageWidth / 2 - 35, pageHeight / 2 - 35, 70, 70);
    doc.restoreGraphicsState();
  };

  const drawHeader = () => {
    doc.setFillColor(29, 78, 216);
    doc.rect(0, 0, pageWidth, 8, "F");
    doc.setFillColor(250, 204, 21);
    doc.rect(0, 8, pageWidth / 3, 2, "F");
    doc.setFillColor(220, 38, 38);
    doc.rect(pageWidth / 3, 8, pageWidth / 3, 2, "F");
    doc.setFillColor(22, 163, 74);
    doc.rect((pageWidth / 3) * 2, 8, pageWidth / 3, 2, "F");

    if (logo) {
      doc.addImage(logo.dataUrl, logo.format, 13, 13, 25, 25);
    }

    doc.setTextColor(30, 41, 59);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("RÉPUBLIQUE DU SÉNÉGAL", 43, 16);
    doc.setFont("helvetica", "normal");
    doc.text("Un Peuple - Un But - Une Foi", 43, 21);
    doc.text("Ministère de l'Éducation nationale", 43, 26);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("DAKAR LEADERS SCHOOL", pageWidth - 13, 16, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text("Année scolaire 2026 - 2027", pageWidth - 13, 22, { align: "right" });
    doc.text(periodLabel, pageWidth - 13, 27, { align: "right" });

    doc.setFillColor(245, 248, 252);
    doc.roundedRect(13, 43, pageWidth - 26, 12, 2, 2, "F");
    doc.setDrawColor(191, 203, 217);
    doc.roundedRect(13, 43, pageWidth - 26, 12, 2, 2, "S");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text("CARNET DE NOTES", pageWidth / 2, 51, { align: "center" });
  };

  const drawFooter = (pageNumber: number) => {
    doc.setDrawColor(203, 213, 225);
    doc.line(13, pageHeight - 12, pageWidth - 13, pageHeight - 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text("Dakar Leaders School • Document pédagogique confidentiel", 13, pageHeight - 7);
    doc.text(`Page ${pageNumber}`, pageWidth - 13, pageHeight - 7, { align: "right" });
  };

  studentsToPrint.forEach(({ student, stats }, pageIndex) => {
    if (pageIndex > 0) doc.addPage();

    const rank = rankByStudent.get(student.id) || null;
    drawHeader();
    drawWatermark();

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    doc.text("ÉLÈVE", 13, 63);
    doc.setFontSize(12);
    doc.text(`${student.firstName} ${student.lastName}`.trim(), 13, 70);

    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Classe : ${classeReport.classe}`, 13, 77);
    doc.text(`Effectif : ${allStudents.length} élève(s)`, 75, 77);
    doc.text(`Absences : ${(student.attendance || []).filter((item) => ["ABSCENCE", "ABSENCE"].includes(item.type)).length}`, 115, 77);
    doc.text(`Retards : ${(student.attendance || []).filter((item) => item.type === "RETARD").length}`, 150, 77);

    const summaryY = 83;
    doc.setFillColor(30, 64, 175);
    doc.roundedRect(13, summaryY, pageWidth - 26, 19, 2, 2, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("MOYENNE GÉNÉRALE", 20, summaryY + 7);
    doc.text("RANG", 98, summaryY + 7);
    doc.text("COEFF. TOTAL", 145, summaryY + 7);
    doc.setFontSize(14);
    doc.text(stats.totalCoef > 0 ? `${formatValue(stats.average)}/20` : "Non noté", 20, summaryY + 14);
    doc.text(rank ? getRankLabel(rank) : "—", 98, summaryY + 14);
    doc.text(String(stats.totalCoef), 145, summaryY + 14);

    const subjectRows = stats.gradesData.map((grade) => {
      const peers = studentsWithStats
        .map((entry) => ({
          value: calculatePeriodStats(entry.student.grades, period).gradesData.find(
            (item) => item.discipline === grade.discipline
          )?.average,
        }))
        .filter((entry) => entry.value !== undefined)
        .sort((a, b) => (b.value || 0) - (a.value || 0));

      const rankValue =
        peers.length > 0
          ? peers.filter((peer) => (peer.value || 0) > grade.average).length + 1
          : null;

      return [
        grade.discipline,
        grade.hasDevoir ? formatValue(grade.devoir) : "—",
        grade.hasComposition ? formatValue(grade.composition) : "—",
        formatValue(grade.average),
        String(grade.coefficient),
        rankValue ? getRankLabel(rankValue) : "—",
        getAppreciation(grade.average),
      ];
    });

    autoTable(doc, {
      startY: 108,
      head: [["Matière", "Devoir", "Comp.", "Moyenne", "Coef.", "Rang", "Appréciation"]],
      body: subjectRows.length > 0 ? subjectRows : [["Aucune note", "—", "—", "—", "—", "—", "—"]],
      theme: "grid",
      margin: { left: 13, right: 13 },
      styles: {
        font: "helvetica",
        fontSize: 8,
        textColor: [51, 65, 85],
        cellPadding: 2.5,
        valign: "middle",
      },
      headStyles: {
        fillColor: [30, 64, 175],
        textColor: 255,
        fontStyle: "bold",
        halign: "center",
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { cellWidth: 42, fontStyle: "bold" },
        1: { halign: "center", cellWidth: 17 },
        2: { halign: "center", cellWidth: 17 },
        3: { halign: "center", cellWidth: 21, fontStyle: "bold" },
        4: { halign: "center", cellWidth: 14 },
        5: { halign: "center", cellWidth: 17 },
        6: { cellWidth: 43 },
      },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 3) {
          const average = Number(subjectRows[data.row.index]?.[3] || 0);
          data.cell.styles.textColor = average >= 10 ? [21, 128, 61] : [185, 28, 28];
        }
      },
    });

    const tableEnd = (doc as any).lastAutoTable?.finalY || 180;
    const attendanceY = Math.min(tableEnd + 9, 236);

    doc.setFillColor(248, 250, 252);
    doc.roundedRect(13, attendanceY, pageWidth - 26, 24, 2, 2, "F");
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(13, attendanceY, pageWidth - 26, 24, 2, 2, "S");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text("ASSIDUITÉ", 18, attendanceY + 7);
    doc.setFont("helvetica", "normal");
    doc.text(
      `Absences : ${(student.attendance || []).filter((item) => ["ABSCENCE", "ABSENCE"].includes(item.type)).length}`,
      18,
      attendanceY + 15
    );
    doc.text(
      `Retards : ${(student.attendance || []).filter((item) => item.type === "RETARD").length}`,
      65,
      attendanceY + 15
    );

    const decisionText =
      stats.average >= 16
        ? "Tableau d'honneur"
        : stats.average >= 14
          ? "Encouragement"
          : stats.average >= 10
            ? "Avis satisfaisant"
            : "Renforcement pédagogique requis";

    doc.text("Décision :", 112, attendanceY + 7);
    doc.setFont("helvetica", "bold");
    doc.text(decisionText, 112, attendanceY + 15);

    const signatureY = 276;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text("Signature du responsable", 13, signatureY);
    doc.text("Le Directeur des Études", pageWidth - 13, signatureY, { align: "right" });
    doc.setDrawColor(148, 163, 184);
    doc.line(13, signatureY + 10, 83, signatureY + 10);
    doc.line(pageWidth - 83, signatureY + 10, pageWidth - 13, signatureY + 10);

    drawFooter(pageIndex + 1);
  });

  const safeClassName = classeReport.classe.replace(/[^a-zA-Z0-9_-]/g, "_");
  doc.save(`Carnet_Notes_${safeClassName}_${period === "all" ? "Annee" : period}.pdf`);
};
