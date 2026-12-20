import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ChefHat,
  CircleDollarSign,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Utensils,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CATEGORIES_ORDER,
  CATEGORY_META,
  ORDER_STATUS_META,
  formatCurrency,
  formatDateLongFr,
  getTodayIso,
  getUpcomingSchoolDays,
  useAdminCantineOrders,
  useBulkUpdateCantineOrders,
  useCantineLiveFeed,
  useCantineMenus,
  useSaveCantineMenu,
  useUpdateCantineOrderStatus,
  type CantineMenuItem,
  type CantineCategory,
  type CantineOrderStatus,
  type CantinePaymentStatus,
} from "@/hooks/useCantine";
import { exportCantineExcel, exportCantineKitchenPDF } from "@/utils/cantineExport";
import { useSchoolLogo } from "@/hooks/useSchoolLogo";

type DraftItem = Partial<CantineMenuItem> & {
  uid: string;
  category: CantineCategory;
  name: string;
  price: number;
  isAvailable: boolean;
};

const AdminCantine = () => {
  const navigate = useNavigate();
  const logo = useSchoolLogo();
  const [activeTab, setActiveTab] = useState("live");
  const [selectedDate, setSelectedDate] = useState(getTodayIso());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedOrders, setSelectedOrders] = useState<string[]>([]);

  const { data: live } = useCantineLiveFeed(selectedDate);
  const { data: ordersData, isLoading: ordersLoading } = useAdminCantineOrders({
    date: selectedDate,
    status: statusFilter,
    search,
  });
  const { data: menus = [] } = useCantineMenus({
    date: selectedDate,
    includeUnpublished: true,
  });
  const saveMenu = useSaveCantineMenu();
  const updateOrder = useUpdateCantineOrderStatus();
  const bulkUpdate = useBulkUpdateCantineOrders();

  const existingMenu = menus[0];
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftCutoff, setDraftCutoff] = useState("09:00");
  const [draftPublished, setDraftPublished] = useState(true);
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);

  React.useEffect(() => {
    if (!existingMenu) {
      setDraftTitle("");
      setDraftDescription("");
      setDraftCutoff("09:00");
      setDraftPublished(true);
      setDraftItems([]);
      return;
    }
    setDraftTitle(existingMenu.title);
    setDraftDescription(existingMenu.description || "");
    setDraftCutoff(existingMenu.cutoffTime);
    setDraftPublished(existingMenu.isPublished);
    setDraftItems(
      existingMenu.items.map((item, index) => ({
        ...item,
        uid: item.id || `existing-${index}`,
        price: item.price || 0,
        isAvailable: item.isAvailable,
      })),
    );
  }, [existingMenu?.id, selectedDate]);

  const addDraftItem = (category: CantineCategory) => {
    setDraftItems((items) => [
      ...items,
      {
        uid: `tmp-${crypto.randomUUID()}`,
        category,
        name: "",
        description: "",
        price: 0,
        calories: null,
        allergens: [],
        tags: [],
        imageEmoji: CATEGORY_META[category].emoji,
        isAvailable: true,
        sortOrder: items.length,
      },
    ]);
  };

  const updateDraftItem = (uid: string, patch: Partial<DraftItem>) => {
    setDraftItems((items) =>
      items.map((item) => (item.uid === uid ? { ...item, ...patch } : item)),
    );
  };

  const saveDraft = async () => {
    if (!draftTitle.trim()) return;
    await saveMenu.mutateAsync({
      date: selectedDate,
      title: draftTitle.trim(),
      description: draftDescription.trim(),
      cutoffTime: draftCutoff,
      isPublished: draftPublished,
      items: draftItems
        .filter((item) => item.name.trim())
        .map((item, index) => ({
          id: item.uid.startsWith("tmp-") ? undefined : item.uid,
          category: item.category,
          name: item.name.trim(),
          description: item.description?.trim() || "",
          price: Number(item.price || 0),
          calories: item.calories,
          allergens: item.allergens || [],
          tags: item.tags || [],
          imageEmoji: item.imageEmoji || CATEGORY_META[item.category].emoji,
          isAvailable: item.isAvailable,
          sortOrder: index,
        })),
    });
  };

  const orders = ordersData?.orders || [];
  const summary = ordersData?.summary;
  const kitchenTotals = ordersData?.kitchenTotals || [];
  const byClass = ordersData?.byClass || [];

  const upcomingDates = useMemo(() => getUpcomingSchoolDays(14), []);

  const toggleSelectedOrder = (id: string) => {
    setSelectedOrders((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 p-3 dark:bg-slate-950 sm:p-6">
      <div className="mx-auto max-w-[1500px] space-y-5">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <img src={logo} alt="Logo" className="h-12 w-12 object-contain" />
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-orange-600">
                Service restauration
              </p>
              <h1 className="text-xl font-black text-slate-950 dark:text-white sm:text-3xl">
                Gestion de la cantine
              </h1>
            </div>
          </div>
          <Button variant="outline" onClick={() => navigate("/admin-dashboard")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Retour
          </Button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {upcomingDates.map((date) => (
            <button
              key={date}
              type="button"
              onClick={() => setSelectedDate(date)}
              className={`min-w-[96px] rounded-xl border px-3 py-2 text-center transition ${
                selectedDate === date
                  ? "border-orange-500 bg-orange-500 text-white shadow-lg"
                  : "border-slate-200 bg-white text-slate-700 hover:border-orange-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              }`}>
              <span className="block text-[10px] font-black uppercase">
                {new Date(`${date}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short" })}
              </span>
              <span className="block text-lg font-black">
                {new Date(`${date}T12:00:00`).toLocaleDateString("fr-FR", {
                  day: "2-digit",
                  month: "short",
                })}
              </span>
            </button>
          ))}
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
          <TabsList className="grid h-auto w-full grid-cols-3 bg-white p-1 dark:bg-slate-900">
            <TabsTrigger value="live">Tableau live</TabsTrigger>
            <TabsTrigger value="orders">Commandes</TabsTrigger>
            <TabsTrigger value="menu">Menus</TabsTrigger>
          </TabsList>

          <TabsContent value="live" className="space-y-5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {[
                { label: "Commandes actives", value: live?.totalActive || summary?.activeOrders || 0, icon: Users, color: "text-orange-600 bg-orange-100" },
                { label: "À préparer", value: live?.pendingPrep || summary?.confirmedCount || 0, icon: ChefHat, color: "text-amber-700 bg-amber-100" },
                { label: "Servies", value: live?.servedCount || summary?.servedCount || 0, icon: ClipboardCheck, color: "text-emerald-700 bg-emerald-100" },
                { label: "Allergies", value: live?.allergyCount || summary?.withAllergiesCount || 0, icon: AlertTriangle, color: "text-red-700 bg-red-100" },
                { label: "Montant", value: formatCurrency(live?.totalRevenue || summary?.totalRevenue || 0), icon: CircleDollarSign, color: "text-blue-700 bg-blue-100" },
              ].map((stat) => (
                <Card key={stat.label} className="border-0 shadow-sm">
                  <CardContent className="p-4">
                    <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${stat.color}`}>
                      <stat.icon className="h-5 w-5" />
                    </div>
                    <p className="text-xl font-black text-slate-950 dark:text-white">{stat.value}</p>
                    <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.05fr_.95fr]">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ChefHat className="h-5 w-5 text-orange-600" />
                    Synthèse cuisine
                  </CardTitle>
                  <CardDescription>Quantités à préparer pour {formatDateLongFr(selectedDate)}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {kitchenTotals.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-500">Aucune commande pour cette date.</p>
                  ) : kitchenTotals.map((dish) => (
                    <div key={dish.itemId} className="flex items-center justify-between rounded-xl border p-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-2xl">
                          {dish.imageEmoji}
                        </span>
                        <div>
                          <p className="font-black text-slate-900 dark:text-white">{dish.name}</p>
                          <p className="text-xs text-slate-500">{CATEGORY_META[dish.category].label}</p>
                        </div>
                      </div>
                      <Badge className="bg-orange-100 text-base text-orange-800">× {dish.count}</Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-blue-600" />
                    Répartition par classe
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {byClass.map((row) => (
                    <div key={row.classeId || row.classeLabel} className="rounded-xl border p-3">
                      <div className="flex items-center justify-between">
                        <p className="font-black text-slate-900 dark:text-white">{row.classeLabel}</p>
                        <Badge variant="outline">{row.total} repas</Badge>
                      </div>
                      <div className="mt-2 flex gap-2 text-xs">
                        <Badge className="bg-blue-100 text-blue-700">{row.confirmed} reçues</Badge>
                        <Badge className="bg-amber-100 text-amber-700">{row.prepared} préparation</Badge>
                        <Badge className="bg-emerald-100 text-emerald-700">{row.served} servies</Badge>
                      </div>
                    </div>
                  ))}
                  {byClass.length === 0 && (
                    <p className="py-8 text-center text-sm text-slate-500">Aucune classe concernée.</p>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Dernières commandes reçues</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(live?.recentOrders || orders.slice(0, 8)).map((order) => (
                  <div key={order.id} className="flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-black text-slate-900 dark:text-white">{order.studentName}</p>
                      <p className="text-xs text-slate-500">{order.classeLabel} • {order.selectedItems.map((item) => item.name).join(" • ")}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {order.allergies && (
                        <Badge className="bg-red-100 text-red-700">⚠ {order.allergies}</Badge>
                      )}
                      <Badge className={ORDER_STATUS_META[order.status].badgeClass}>
                        {ORDER_STATUS_META[order.status].label}
                      </Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="orders" className="space-y-4">
            <Card>
              <CardContent className="p-3 sm:p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Élève, classe, parent, plat ou allergie…"
                      className="pl-9"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                    <option value="ALL">Tous les statuts</option>
                    <option value="CONFIRMED">Reçues</option>
                    <option value="PREPARED">En préparation</option>
                    <option value="SERVED">Servies</option>
                    <option value="CANCELLED">Annulées</option>
                  </select>
                  <Button
                    variant="outline"
                    onClick={() => ordersData && exportCantineExcel(ordersData, selectedDate)}
                  >
                    <FileSpreadsheet className="mr-2 h-4 w-4" />
                    Excel
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      ordersData && exportCantineKitchenPDF(ordersData, selectedDate, "Dakar Leaders School", existingMenu?.title)
                    }
                  >
                    <Download className="mr-2 h-4 w-4" />
                    PDF cuisine
                  </Button>
                </div>
              </CardContent>
            </Card>

            {selectedOrders.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 p-3">
                <span className="mr-auto text-sm font-bold text-orange-900">
                  {selectedOrders.length} sélectionnée(s)
                </span>
                <Button size="sm" onClick={() => bulkUpdate.mutate({ orderIds: selectedOrders, status: "PREPARED" })}>
                  En préparation
                </Button>
                <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => bulkUpdate.mutate({ orderIds: selectedOrders, status: "SERVED" })}>
                  Marquer servies
                </Button>
              </div>
            )}

            <Card>
              <CardContent className="p-0">
                {ordersLoading ? (
                  <p className="p-10 text-center text-slate-500">Chargement des commandes…</p>
                ) : orders.length === 0 ? (
                  <p className="p-10 text-center text-slate-500">Aucune commande pour ces filtres.</p>
                ) : (
                  <div className="divide-y">
                    {orders.map((order) => (
                      <div key={order.id} className="p-4">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                          <div className="flex gap-3">
                            <input
                              type="checkbox"
                              checked={selectedOrders.includes(order.id)}
                              onChange={() => toggleSelectedOrder(order.id)}
                              className="mt-1 h-4 w-4"
                            />
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-black text-slate-950 dark:text-white">{order.studentName}</p>
                                <Badge variant="outline">{order.classeLabel}</Badge>
                                {order.allergies && (
                                  <Badge className="bg-red-100 text-red-700">Allergie : {order.allergies}</Badge>
                                )}
                              </div>
                              <p className="mt-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
                                {order.selectedItems.map((item) => `${item.imageEmoji || "🍽️"} ${item.name}`).join(" • ")}
                              </p>
                              {order.dietaryNote && (
                                <p className="mt-1 text-xs text-amber-700">Note : {order.dietaryNote}</p>
                              )}
                              <p className="mt-1 text-xs text-slate-400">
                                Parent : {order.parentName} {order.parentPhone ? `• ${order.parentPhone}` : ""}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge className={ORDER_STATUS_META[order.status].badgeClass}>
                              {ORDER_STATUS_META[order.status].label}
                            </Badge>
                            <select
                              value={order.status}
                              onChange={(event) =>
                                updateOrder.mutate({
                                  orderId: order.id,
                                  status: event.target.value as CantineOrderStatus,
                                })
                              }
                              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                            >
                              <option value="CONFIRMED">Reçue</option>
                              <option value="PREPARED">En préparation</option>
                              <option value="SERVED">Servie</option>
                              <option value="CANCELLED">Annulée</option>
                            </select>
                            <select
                              value={order.paymentStatus}
                              onChange={(event) =>
                                updateOrder.mutate({
                                  orderId: order.id,
                                  paymentStatus: event.target.value as CantinePaymentStatus,
                                })
                              }
                              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                            >
                              <option value="NON_PAYE">Non payé</option>
                              <option value="PAYE">Payé</option>
                            </select>
                            <Badge className="bg-slate-900 text-white">
                              {formatCurrency(order.totalPrice)}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="menu" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Créer ou modifier le menu du {formatDateLongFr(selectedDate)}</CardTitle>
                <CardDescription>Publiez les choix disponibles aux parents.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
                  <div className="lg:col-span-2">
                    <label className="mb-2 block text-sm font-bold">Titre du menu</label>
                    <Input value={draftTitle} onChange={(event) => setDraftTitle(event.target.value)} placeholder="Ex. Menu du mercredi" />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-bold">Heure limite</label>
                    <Input type="time" value={draftCutoff} onChange={(event) => setDraftCutoff(event.target.value)} />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-bold">Publication</label>
                    <button
                      type="button"
                      onClick={() => setDraftPublished((value) => !value)}
                      className={`h-10 w-full rounded-md border px-3 text-sm font-black ${draftPublished ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-slate-300 bg-slate-50 text-slate-600"}`}>
                      {draftPublished ? "Publié aux parents" : "Brouillon"}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-bold">Description</label>
                  <Textarea value={draftDescription} onChange={(event) => setDraftDescription(event.target.value)} placeholder="Ex. Repas équilibré, spécialités locales…" />
                </div>

                {CATEGORIES_ORDER.map((category) => (
                  <section key={category} className="rounded-xl border p-3">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="flex items-center gap-2 font-black">
                        <span>{CATEGORY_META[category].emoji}</span>
                        {CATEGORY_META[category].label}
                      </h3>
                      <Button type="button" variant="outline" size="sm" onClick={() => addDraftItem(category)}>
                        <Plus className="mr-1 h-4 w-4" />
                        Ajouter
                      </Button>
                    </div>
                    <div className="space-y-2">
                      {draftItems.filter((item) => item.category === category).map((item) => (
                        <div key={item.uid} className="grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-2 sm:grid-cols-[70px_1fr_1fr_100px_90px_40px] dark:bg-slate-900">
                          <Input
                            value={item.imageEmoji || CATEGORY_META[category].emoji}
                            onChange={(event) => updateDraftItem(item.uid, { imageEmoji: event.target.value })}
                            className="text-center"
                            maxLength={4}
                          />
                          <Input
                            value={item.name}
                            onChange={(event) => updateDraftItem(item.uid, { name: event.target.value })}
                            placeholder="Nom du plat"
                          />
                          <Input
                            value={item.description || ""}
                            onChange={(event) => updateDraftItem(item.uid, { description: event.target.value })}
                            placeholder="Description"
                          />
                          <Input
                            type="number"
                            min={0}
                            value={item.price}
                            onChange={(event) => updateDraftItem(item.uid, { price: Number(event.target.value) })}
                            placeholder="Prix"
                          />
                          <button
                            type="button"
                            onClick={() => updateDraftItem(item.uid, { isAvailable: !item.isAvailable })}
                            className={`rounded-md border px-2 text-xs font-black ${item.isAvailable ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-slate-300 bg-slate-100 text-slate-500"}`}>
                            {item.isAvailable ? "Disponible" : "Masqué"}
                          </button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setDraftItems((items) => items.filter((candidate) => candidate.uid !== item.uid))}
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </div>
                      ))}
                      {draftItems.filter((item) => item.category === category).length === 0 && (
                        <p className="py-3 text-center text-xs text-slate-400">Aucun plat dans cette catégorie.</p>
                      )}
                    </div>
                  </section>
                ))}

                <Button
                  onClick={saveDraft}
                  disabled={!draftTitle.trim() || saveMenu.isPending}
                  className="h-12 w-full bg-orange-600 font-black text-white hover:bg-orange-700 sm:w-auto sm:px-10"
                >
                  {saveMenu.isPending ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Utensils className="mr-2 h-4 w-4" />}
                  Publier le menu
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminCantine;
