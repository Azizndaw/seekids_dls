import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  CATEGORY_META,
  ORDER_STATUS_META,
  formatCurrency,
  formatDateLongFr,
  type CantineOrdersResponse,
} from "@/hooks/useCantine";

export function exportCantineExcel(
  data: CantineOrdersResponse,
  date: string,
  schoolName = "Dakar Leaders School"
) {
  const orderRows = data.orders.map((o) => {
    const byCat = (cat: string) =>
      o.selectedItems
        .filter((i) => i.category === cat)
        .map((i) => i.name)
        .join(", ");

    return {
      Date: o.date,
      Élève: o.studentName,
      Classe: o.classeLabel,
      Parent: o.parentName,
      Téléphone: o.parentPhone || "",
      Entrée: byCat("ENTREE"),
      Plat: byCat("PLAT"),
      Accompagnement: byCat("ACCOMPAGNEMENT"),
      Dessert: byCat("DESSERT"),
      Boisson: byCat("BOISSON"),
      Allergies: o.allergies || "",
      "Note particulière": o.dietaryNote || "",
      "Montant (FCFA)": o.totalPrice,
      Statut: ORDER_STATUS_META[o.status]?.label || o.status,
      Paiement: o.paymentStatus === "PAYE" ? "Payé" : "Non payé",
      "Heure commande": new Date(o.createdAt).toLocaleString("fr-FR"),
    };
  });

  const kitchenRows = data.kitchenTotals.map((k) => ({
    Catégorie: CATEGORY_META[k.category]?.label || k.category,
    Plat: k.name,
    "Quantité à préparer": k.count,
    "Chiffre d'affaires (FCFA)": k.totalPrice,
    "Alertes allergies": k.orders
      .filter((x) => x.allergies)
      .map((x) => `${x.studentName} (${x.allergies})`)
      .join(" | "),
  }));

  const classRows = data.byClass.map((cl) => ({
    Classe: cl.classeLabel,
    "Total commandes": cl.total,
    Reçues: cl.confirmed,
    "En préparation": cl.prepared,
    Servies: cl.served,
    Allergies: cl.allergies,
    "Total (FCFA)": cl.revenue,
    Détail: Object.entries(cl.dishes)
      .map(([name, count]) => `${count}× ${name}`)
      .join(", "),
  }));

  const wb = XLSX.utils.book_new();
  const wsOrders = XLSX.utils.json_to_sheet(orderRows.length ? orderRows : [{ Info: "Aucune commande" }]);
  const wsKitchen = XLSX.utils.json_to_sheet(kitchenRows.length ? kitchenRows : [{ Info: "Aucun plat" }]);
  const wsClasses = XLSX.utils.json_to_sheet(classRows.length ? classRows : [{ Info: "Aucune classe" }]);

  XLSX.utils.book_append_sheet(wb, wsOrders, "Commandes");
  XLSX.utils.book_append_sheet(wb, wsKitchen, "Synthèse Cuisine");
  XLSX.utils.book_append_sheet(wb, wsClasses, "Par Classe");

  const safeSchool = schoolName.replace(/[^a-zA-Z0-9_-]/g, "_");
  XLSX.writeFile(wb, `Cantine_${safeSchool}_${date}.xlsx`);
}

export function exportCantineKitchenPDF(
  data: CantineOrdersResponse,
  date: string,
  schoolName = "Dakar Leaders School",
  menuTitle?: string
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(234, 88, 12); // warm orange-600
  doc.rect(0, 0, pageWidth, 26, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("FEUILLE DE SERVICE CANTINE", 14, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  const subtitle = `${schoolName}  •  ${formatDateLongFr(date)}${menuTitle ? `  •  ${menuTitle}` : ""}`;
  doc.text(subtitle, 14, 19);

  // KPI strip
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9.5);
  const kpiY = 34;
  const kpis = [
    `Repas actifs : ${data.summary.activeOrders}`,
    `Allergies : ${data.summary.withAllergiesCount}`,
    `Servies : ${data.summary.servedCount}`,
    `Total : ${formatCurrency(data.summary.totalRevenue)}`,
  ];
  const colW = (pageWidth - 28) / 4;
  kpis.forEach((text, i) => {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14 + i * colW, kpiY - 5, colW - 3, 10, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.text(text, 17 + i * colW, kpiY + 1.5);
  });

  // 1. Kitchen Totals Table
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text("1. Quantités à préparer (Cuisine)", 14, 50);

  autoTable(doc, {
    startY: 53,
    head: [["Catégorie", "Plat", "Quantité", "Alertes allergies"]],
    body: data.kitchenTotals.map((k) => [
      CATEGORY_META[k.category]?.label || k.category,
      k.name,
      `${k.count}`,
      k.orders
        .filter((x) => x.allergies)
        .map((x) => `${x.studentName} (${x.allergies})`)
        .join(", ") || "—",
    ]),
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: [234, 88, 12], textColor: 255 },
    columnStyles: {
      2: { halign: "center", fontStyle: "bold" },
    },
    margin: { left: 14, right: 14 },
  });

  // 2. Distribution list
  const afterKitchenY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 10 : 100;
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("2. Liste de distribution par élève", 14, afterKitchenY);

  const activeOrders = data.orders
    .filter((o) => o.status !== "CANCELLED")
    .sort((a, b) => a.classeLabel.localeCompare(b.classeLabel) || a.studentName.localeCompare(b.studentName));

  autoTable(doc, {
    startY: afterKitchenY + 3,
    head: [["Classe", "Élève", "Menu choisi", "Allergies / Note", "Statut", "OK"]],
    body: activeOrders.map((o) => [
      o.classeLabel,
      o.studentName,
      o.selectedItems.map((i) => i.name).join(" • "),
      [o.allergies ? `ALLERGIE: ${o.allergies}` : "", o.dietaryNote || ""].filter(Boolean).join(" | ") || "—",
      ORDER_STATUS_META[o.status]?.label || o.status,
      "[ ]",
    ]),
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    didParseCell: (hookData) => {
      if (hookData.section === "body" && hookData.column.index === 3) {
        const val = String(hookData.cell.raw || "");
        if (val.includes("ALLERGIE:")) {
          hookData.cell.styles.textColor = [185, 28, 28];
          hookData.cell.styles.fontStyle = "bold";
        }
      }
    },
    margin: { left: 14, right: 14 },
  });

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Généré le ${new Date().toLocaleString("fr-FR")} — ${schoolName} — Page ${i}/${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: "center" }
    );
  }

  doc.save(`Feuille_Cantine_${date}.pdf`);
}
