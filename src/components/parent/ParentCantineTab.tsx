import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChefHat,
  Clock3,
  Leaf,
  Utensils,
  WalletCards,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CATEGORIES_ORDER,
  CATEGORY_META,
  ORDER_STATUS_META,
  formatCurrency,
  formatDateLongFr,
  formatDateShortFr,
  getUpcomingSchoolDays,
  isOrderClosed,
  useCancelCantineOrder,
  useCantineMenus,
  useParentCantineOrders,
  useSubmitCantineOrder,
  type CantineMenuItem,
  type CantineOrder,
} from "@/hooks/useCantine";

interface ParentCantineTabProps {
  studentId: string;
  studentName: string;
}

const ParentCantineTab = ({ studentId, studentName }: ParentCantineTabProps) => {
  const from = getUpcomingSchoolDays(1)[0];
  const dates = getUpcomingSchoolDays(14);
  const [selectedDate, setSelectedDate] = useState(from);
  const [selectedItems, setSelectedItems] = useState<Record<string, string>>({});
  const [allergies, setAllergies] = useState("");
  const [dietaryNote, setDietaryNote] = useState("");
  const [confirmation, setConfirmation] = useState<CantineOrder | null>(null);

  const { data: menus = [], isLoading: menusLoading } = useCantineMenus({
    from: dates[0],
    to: dates[dates.length - 1],
  });
  const { data: parentOrders = [] } = useParentCantineOrders({
    studentId,
    from: dates[0],
    to: dates[dates.length - 1],
  });
  const submitOrder = useSubmitCantineOrder();
  const cancelOrder = useCancelCantineOrder();

  const menu = menus.find((item) => item.date === selectedDate && item.isPublished);
  const existingOrder = parentOrders.find(
    (order) => order.date === selectedDate && order.status !== "CANCELLED",
  );

  React.useEffect(() => {
    if (!existingOrder) {
      setSelectedItems({});
      setAllergies("");
      setDietaryNote("");
      return;
    }

    const nextSelection: Record<string, string> = {};
    existingOrder.selectedItems.forEach((item) => {
      nextSelection[item.category] = item.id;
    });
    setSelectedItems(nextSelection);
    setAllergies(existingOrder.allergies || "");
    setDietaryNote(existingOrder.dietaryNote || "");
  }, [existingOrder?.id, selectedDate]);

  const itemsByCategory = useMemo(() => {
    const result: Record<string, CantineMenuItem[]> = {};
    CATEGORIES_ORDER.forEach((category) => {
      result[category] = (menu?.items || []).filter(
        (item) => item.category === category && item.isAvailable,
      );
    });
    return result;
  }, [menu]);

  const totalPrice = useMemo(
    () =>
      Object.values(selectedItems).reduce((total, itemId) => {
        const item = menu?.items.find((candidate) => candidate.id === itemId);
        return total + (item?.price || 0);
      }, 0),
    [menu, selectedItems],
  );

  const requiredCategoriesSelected =
    itemsByCategory.PLAT?.length > 0 && Boolean(selectedItems.PLAT);

  const submit = async () => {
    if (!menu) return;
    if (!requiredCategoriesSelected) return;

    const order = await submitOrder.mutateAsync({
      studentId,
      menuId: menu.id,
      date: selectedDate,
      selectedItemIds: Object.values(selectedItems),
      allergies: allergies.trim() || undefined,
      dietaryNote: dietaryNote.trim() || undefined,
    });
    setConfirmation(order);
  };

  const closed = menu ? isOrderClosed(selectedDate, menu.cutoffTime) : false;

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden border-0 bg-gradient-to-r from-orange-600 via-orange-500 to-amber-400 text-white shadow-xl">
        <CardContent className="p-5 sm:p-7">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-orange-100">
                <ChefHat className="h-5 w-5" />
                Cantine scolaire
              </div>
              <h2 className="mt-2 text-2xl font-black sm:text-4xl">
                Composez le repas de {studentName}
              </h2>
              <p className="mt-2 max-w-2xl text-sm font-semibold text-orange-50 sm:text-base">
                Consultez le menu du jour, choisissez les plats et informez-nous des allergies.
              </p>
            </div>
            {existingOrder && (
              <Badge className="w-fit bg-white px-4 py-2 text-sm font-black text-orange-700">
                <Check className="mr-1 h-4 w-4" />
                Commande enregistrée
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="border border-slate-200 shadow-sm dark:border-slate-700">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <CalendarDays className="h-5 w-5 text-orange-600" />
            Choisir une date
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-2 sm:flex sm:flex-wrap">
            {dates.slice(0, 12).map((date) => {
              const short = formatDateShortFr(date);
              const hasMenu = menus.some((item) => item.date === date && item.isPublished);
              const active = selectedDate === date;
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => setSelectedDate(date)}
                  className={`relative rounded-2xl border p-2 text-center transition sm:min-w-[78px] sm:p-3 ${
                    active
                      ? "border-orange-500 bg-orange-500 text-white shadow-lg"
                      : "border-slate-200 bg-white text-slate-700 hover:border-orange-300 hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  }`}>
                  {hasMenu && (
                    <span className={`absolute right-2 top-2 h-2 w-2 rounded-full ${active ? "bg-white" : "bg-emerald-500"}`} />
                  )}
                  <span className="block text-[10px] font-bold uppercase">{short.weekday}</span>
                  <span className="mt-1 block text-xl font-black">{short.day}</span>
                  <span className="block text-[10px] font-semibold uppercase">{short.month}</span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {menusLoading ? (
        <Card className="p-10 text-center text-slate-500">Chargement du menu…</Card>
      ) : !menu ? (
        <Card className="border-dashed p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <Utensils className="h-7 w-7" />
          </div>
          <h3 className="mt-4 text-lg font-black text-slate-900 dark:text-white">
            Aucun menu publié
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Aucun repas n’est encore disponible pour le {formatDateLongFr(selectedDate)}.
          </p>
        </Card>
      ) : (
        <>
          <Card className="overflow-hidden border border-orange-200 dark:border-orange-900">
            <CardHeader className="bg-orange-50/80 dark:bg-orange-950/20">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <CardTitle className="text-xl font-black text-slate-950 dark:text-white">
                    {menu.title}
                  </CardTitle>
                  {menu.description && (
                    <p className="mt-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
                      {menu.description}
                    </p>
                  )}
                </div>
                <Badge className={closed ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}>
                  <Clock3 className="mr-1 h-4 w-4" />
                  {closed ? "Commande clôturée" : `Avant ${menu.cutoffTime}`}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="space-y-5 p-4 sm:p-6">
              {CATEGORIES_ORDER.map((category) => {
                const categoryItems = itemsByCategory[category];
                if (!categoryItems?.length) return null;
                const meta = CATEGORY_META[category];
                return (
                  <section key={category}>
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="flex items-center gap-2 font-black text-slate-900 dark:text-white">
                        <span className="text-xl">{meta.emoji}</span>
                        {meta.label}
                      </h3>
                      <Badge variant="outline" className="text-[10px] font-bold">
                        {meta.requiredHint}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {categoryItems.map((item) => {
                        const active = selectedItems[category] === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={closed}
                            onClick={() =>
                              setSelectedItems((current) => ({ ...current, [category]: item.id }))
                            }
                            className={`flex min-h-[88px] items-center gap-3 rounded-2xl border p-3 text-left transition ${
                              active
                                ? "border-orange-500 bg-orange-50 ring-2 ring-orange-200 dark:bg-orange-950/30"
                                : "border-slate-200 bg-white hover:border-orange-300 hover:bg-orange-50/40 dark:border-slate-700 dark:bg-slate-900"
                            } disabled:cursor-not-allowed disabled:opacity-60`}>
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-2xl shadow-sm dark:bg-slate-800">
                              {item.imageEmoji || meta.emoji}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block font-black text-slate-900 dark:text-white">
                                {item.name}
                              </span>
                              {item.description && (
                                <span className="mt-1 block text-xs text-slate-500">
                                  {item.description}
                                </span>
                              )}
                              {item.allergens?.length > 0 && (
                                <span className="mt-1 flex items-center gap-1 text-[10px] font-bold text-amber-700">
                                  <AlertTriangle className="h-3 w-3" />
                                  {item.allergens.join(", ")}
                                </span>
                              )}
                            </span>
                            <span className="shrink-0 text-right">
                              <span className="block text-sm font-black text-orange-700">
                                {item.price ? formatCurrency(item.price) : "Inclus"}
                              </span>
                              {active && (
                                <span className="mt-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-orange-500 text-white">
                                  <Check className="h-4 w-4" />
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}

              <section className="grid grid-cols-1 gap-3 border-t pt-5 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-800 dark:text-slate-200">
                    Allergies ou restrictions
                  </label>
                  <Input
                    value={allergies}
                    onChange={(event) => setAllergies(event.target.value)}
                    disabled={closed}
                    placeholder="Ex. arachides, lactose…"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-800 dark:text-slate-200">
                    Note particulière
                  </label>
                  <Textarea
                    value={dietaryNote}
                    onChange={(event) => setDietaryNote(event.target.value)}
                    disabled={closed}
                    placeholder="Ex. sauce à part, repas doux…"
                    rows={2}
                  />
                </div>
              </section>
            </CardContent>
          </Card>

          <div className="sticky bottom-2 z-30 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-[0_12px_40px_rgba(15,23,42,.18)] backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Total repas</p>
                <p className="text-xl font-black text-slate-950 dark:text-white">
                  {formatCurrency(totalPrice)}
                </p>
              </div>
              <Button
                type="button"
                onClick={submit}
                disabled={closed || !requiredCategoriesSelected || submitOrder.isPending}
                className="h-12 rounded-xl bg-orange-600 px-5 font-black text-white hover:bg-orange-700">
                {submitOrder.isPending ? (
                  "Envoi…"
                ) : existingOrder ? (
                  "Modifier la commande"
                ) : (
                  "Confirmer la commande"
                )}
              </Button>
            </div>
          </div>
        </>
      )}

      {parentOrders.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <WalletCards className="h-5 w-5 text-orange-600" />
              Mes commandes cantine
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {parentOrders
              .slice()
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((order) => (
                <div
                  key={order.id}
                  className="flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-black text-slate-900 dark:text-white">
                      {formatDateLongFr(order.date)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {order.selectedItems.map((item) => item.name).join(" • ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={ORDER_STATUS_META[order.status].badgeClass}>
                      {ORDER_STATUS_META[order.status].label}
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isOrderClosed(order.date, "09:00") || cancelOrder.isPending}
                      onClick={() => cancelOrder.mutate(order.id)}>
                      <X className="mr-1 h-4 w-4" />
                      Annuler
                    </Button>
                  </div>
                </div>
              ))}
          </CardContent>
        </Card>
      )}

      <Dialog open={Boolean(confirmation)} onOpenChange={(open) => !open && setConfirmation(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-700">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100">
                <Check className="h-6 w-6" />
              </span>
              Commande confirmée
            </DialogTitle>
          </DialogHeader>
          {confirmation && (
            <div className="space-y-3">
              <p className="font-bold text-slate-900 dark:text-white">
                {confirmation.studentName} — {formatDateLongFr(confirmation.date)}
              </p>
              <div className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-900">
                {confirmation.selectedItems.map((item) => (
                  <div key={item.id} className="flex justify-between gap-3 py-1">
                    <span>{item.imageEmoji} {item.name}</span>
                    <span className="font-bold">{formatCurrency(item.price)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setConfirmation(null)} className="w-full">
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ParentCantineTab;
