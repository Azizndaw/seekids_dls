import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import httpClient from "@/api/htppClient";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

export type CantineCategory =
  | "ENTREE"
  | "PLAT"
  | "ACCOMPAGNEMENT"
  | "DESSERT"
  | "BOISSON";

export type CantineOrderStatus =
  | "CONFIRMED"
  | "PREPARED"
  | "SERVED"
  | "CANCELLED";

export type CantinePaymentStatus = "NON_PAYE" | "PAYE";

export interface CantineMenuItem {
  id: string;
  menuId?: string;
  category: CantineCategory;
  name: string;
  description?: string | null;
  price: number;
  calories?: number | null;
  allergens: string[];
  tags: string[];
  imageEmoji: string;
  isAvailable: boolean;
  sortOrder?: number;
}

export interface CantineMenu {
  id: string;
  schoolId: string;
  date: string; // YYYY-MM-DD
  title: string;
  description?: string | null;
  cutoffTime: string;
  isPublished: boolean;
  notes?: string | null;
  items: CantineMenuItem[];
  orderCount: number;
  totalOrderCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CantineSelectedItem {
  id: string;
  category: CantineCategory;
  name: string;
  price: number;
  imageEmoji?: string;
  allergens?: string[];
}

export interface CantineOrder {
  id: string;
  schoolId: string;
  menuId: string;
  date: string;
  studentId: string;
  parentId: string;
  classeId?: string | null;
  studentName: string;
  studentNom?: string;
  studentPrenom?: string;
  classeLabel: string;
  parentName: string;
  parentNom?: string;
  parentPrenom?: string;
  parentPhone?: string;
  entreeId?: string | null;
  platId?: string | null;
  accompagnementId?: string | null;
  dessertId?: string | null;
  boissonId?: string | null;
  selectedItems: CantineSelectedItem[];
  totalPrice: number;
  allergies?: string | null;
  dietaryNote?: string | null;
  status: CantineOrderStatus;
  paymentStatus: CantinePaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CantineOrdersSummary {
  totalOrders: number;
  activeOrders: number;
  cancelledOrders: number;
  confirmedCount: number;
  preparedCount: number;
  servedCount: number;
  withAllergiesCount: number;
  withNotesCount: number;
  totalRevenue: number;
  paidRevenue: number;
  unpaidCount: number;
  paidCount: number;
}

export interface KitchenDishTotal {
  itemId: string;
  name: string;
  category: CantineCategory;
  imageEmoji: string;
  count: number;
  totalPrice: number;
  orders: { studentName: string; classeLabel: string; allergies: string | null }[];
}

export interface ClassOrderBreakdown {
  classeId: string;
  classeLabel: string;
  total: number;
  confirmed: number;
  prepared: number;
  served: number;
  allergies: number;
  revenue: number;
  dishes: Record<string, number>;
}

export interface CantineOrdersResponse {
  orders: CantineOrder[];
  summary: CantineOrdersSummary;
  kitchenTotals: KitchenDishTotal[];
  byClass: ClassOrderBreakdown[];
}

export interface CantineLiveFeedResponse {
  date: string;
  totalActive: number;
  allergyCount: number;
  pendingPrep: number;
  servedCount: number;
  totalRevenue: number;
  recentOrders: CantineOrder[];
}

export const CATEGORY_META: Record<
  CantineCategory,
  {
    label: string;
    shortLabel: string;
    emoji: string;
    badgeClass: string;
    accentBorder: string;
    accentBg: string;
    requiredHint: string;
    order: number;
  }
> = {
  ENTREE: {
    label: "Entrée",
    shortLabel: "Entrée",
    emoji: "🥗",
    badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
    accentBorder: "border-emerald-300 dark:border-emerald-700",
    accentBg: "bg-emerald-50/70 dark:bg-emerald-950/30",
    requiredHint: "Au choix",
    order: 0,
  },
  PLAT: {
    label: "Plat principal",
    shortLabel: "Plat",
    emoji: "🍛",
    badgeClass: "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300",
    accentBorder: "border-orange-300 dark:border-orange-700",
    accentBg: "bg-orange-50/70 dark:bg-orange-950/30",
    requiredHint: "Recommandé",
    order: 1,
  },
  ACCOMPAGNEMENT: {
    label: "Accompagnement",
    shortLabel: "Accomp.",
    emoji: "🍚",
    badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
    accentBorder: "border-amber-300 dark:border-amber-700",
    accentBg: "bg-amber-50/70 dark:bg-amber-950/30",
    requiredHint: "Au choix",
    order: 2,
  },
  DESSERT: {
    label: "Dessert",
    shortLabel: "Dessert",
    emoji: "🍉",
    badgeClass: "bg-pink-100 text-pink-800 dark:bg-pink-900/40 dark:text-pink-300",
    accentBorder: "border-pink-300 dark:border-pink-700",
    accentBg: "bg-pink-50/70 dark:bg-pink-950/30",
    requiredHint: "Optionnel",
    order: 3,
  },
  BOISSON: {
    label: "Boisson",
    shortLabel: "Boisson",
    emoji: "🧃",
    badgeClass: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300",
    accentBorder: "border-sky-300 dark:border-sky-700",
    accentBg: "bg-sky-50/70 dark:bg-sky-950/30",
    requiredHint: "Optionnel",
    order: 4,
  },
};

export const CATEGORIES_ORDER: CantineCategory[] = [
  "ENTREE",
  "PLAT",
  "ACCOMPAGNEMENT",
  "DESSERT",
  "BOISSON",
];

export const ORDER_STATUS_META: Record<
  CantineOrderStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  CONFIRMED: {
    label: "Reçue",
    badgeClass: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
    dotClass: "bg-blue-500",
  },
  PREPARED: {
    label: "En préparation",
    badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
    dotClass: "bg-amber-500",
  },
  SERVED: {
    label: "Servie",
    badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
    dotClass: "bg-emerald-500",
  },
  CANCELLED: {
    label: "Annulée",
    badgeClass: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
    dotClass: "bg-red-500",
  },
};

export const COMMON_ALLERGENS = [
  "Arachides",
  "Gluten",
  "Lactose",
  "Œufs",
  "Poisson",
  "Fruits de mer",
  "Soja",
  "Fruits à coque",
];

export const MENU_TAGS = [
  { id: "populaire", label: "Populaire", emoji: "⭐" },
  { id: "vegetarien", label: "Végétarien", emoji: "🌱" },
  { id: "halal", label: "Halal", emoji: "✓" },
  { id: "local", label: "Local", emoji: "🇸🇳" },
  { id: "doux", label: "Sans piment", emoji: "😌" },
  { id: "equilibre", label: "Équilibré", emoji: "💚" },
];

export const EMOJI_SUGGESTIONS: Record<CantineCategory, string[]> = {
  ENTREE: ["🥗", "🥣", "🥒", "🍅", "🥕", "🥪"],
  PLAT: ["🍛", "🍗", "🐟", "🍝", "🍲", "🥩", "🥘", "🍚"],
  ACCOMPAGNEMENT: ["🍚", "🍟", "🥔", "🌽", "🥖", "🥬"],
  DESSERT: ["🍉", "🥭", "🍌", "🍎", " yogurt", "🍮", "🍰", "🍊"].map((e) =>
    e.trim() === "yogurt" ? "🥛" : e
  ),
  BOISSON: ["🧃", "💧", "🥤", "🍹", "🥛", "🫖"],
};

export function toIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getTodayIso(): string {
  return toIsoDate(new Date());
}

export function formatCurrency(amount: number): string {
  return `${Math.round(amount || 0).toLocaleString("fr-FR")} FCFA`;
}

export function formatDateLongFr(isoDate: string): string {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  const dateObj = new Date(y, (m || 1) - 1, d || 1);
  return dateObj.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatDateShortFr(isoDate: string): {
  weekday: string;
  day: string;
  month: string;
} {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dateObj = new Date(y, (m || 1) - 1, d || 1);
  return {
    weekday: dateObj.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", ""),
    day: String(d).padStart(2, "0"),
    month: dateObj.toLocaleDateString("fr-FR", { month: "short" }).replace(".", ""),
  };
}

export function getUpcomingSchoolDays(count = 7, startOffsetDays = 0): string[] {
  const days: string[] = [];
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  cursor.setDate(cursor.getDate() + startOffsetDays);
  while (days.length < count) {
    const dow = cursor.getDay();
    if (dow !== 0) {
      // Include Monday-Saturday (Senegal schools often have Saturday morning or activities)
      days.push(toIsoDate(cursor));
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

export function isOrderClosed(dateStr: string, cutoffTime = "09:00"): boolean {
  const now = new Date();
  const today = toIsoDate(now);
  if (dateStr < today) return true;
  if (dateStr > today) return false;
  const [hh, mm] = (cutoffTime || "09:00").split(":").map((n) => parseInt(n, 10) || 0);
  return now.getHours() * 60 + now.getMinutes() > hh * 60 + mm;
}

export function getTimeRemainingLabel(dateStr: string, cutoffTime = "09:00"): string | null {
  const now = new Date();
  const today = toIsoDate(now);
  if (dateStr < today) return "Date passée";
  if (dateStr > today) return `Jusqu'à ${cutoffTime} le jour même`;
  const [hh, mm] = (cutoffTime || "09:00").split(":").map((n) => parseInt(n, 10) || 0);
  const diffMin = hh * 60 + mm - (now.getHours() * 60 + now.getMinutes());
  if (diffMin <= 0) return `Clôturé depuis ${cutoffTime}`;
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")} restantes`;
  return `${m} min restantes`;
}

// ============================================================================
// REACT QUERY HOOKS
// ============================================================================

export function useCantineMenus(params?: {
  from?: string;
  to?: string;
  date?: string;
  includeUnpublished?: boolean;
}) {
  const { authUser } = useAuth();
  const schoolId = authUser?.schoolId;

  return useQuery<CantineMenu[]>({
    queryKey: ["cantine-menus", schoolId, params],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (params?.date) qs.set("date", params.date);
      if (params?.from) qs.set("from", params.from);
      if (params?.to) qs.set("to", params.to);
      if (params?.includeUnpublished) qs.set("includeUnpublished", "1");
      const query = qs.toString() ? `?${qs.toString()}` : "";
      const { data } = await httpClient.get(`/api/schools/${schoolId}/cantine/menus${query}`);
      return data ?? [];
    },
    enabled: !!schoolId,
    staleTime: 10000,
    refetchInterval: 30000,
  });
}

export function useSaveCantineMenu() {
  const { authUser } = useAuth();
  const schoolId = authUser?.schoolId;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (payload: {
      date: string;
      title: string;
      description?: string;
      cutoffTime?: string;
      isPublished?: boolean;
      notes?: string;
      items: Partial<CantineMenuItem>[];
    }) => {
      const { data } = await httpClient.post(`/api/schools/${schoolId}/cantine/menus`, payload);
      return data as CantineMenu;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["cantine-menus"] });
      toast({
        title: data.isPublished ? "Menu publié !" : "Menu enregistré en brouillon",
        description: `Le menu du ${formatDateLongFr(data.date)} est prêt.`,
      });
    },
    onError: (err: any) => {
      toast({
        title: "Erreur lors de l'enregistrement",
        description: err?.response?.data?.error || err?.message || "Impossible d'enregistrer le menu.",
        variant: "destructive",
      });
    },
  });
}

export function useDuplicateCantineMenu() {
  const { authUser } = useAuth();
  const schoolId = authUser?.schoolId;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ menuId, targetDate }: { menuId: string; targetDate: string }) => {
      const { data } = await httpClient.post(
        `/api/schools/${schoolId}/cantine/menus/${menuId}/duplicate`,
        { targetDate }
      );
      return data as CantineMenu;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["cantine-menus"] });
      toast({
        title: "Menu dupliqué",
        description: `Copié vers le ${formatDateLongFr(data.date)}.`,
      });
    },
    onError: (err: any) => {
      toast({
        title: "Erreur",
        description: err?.response?.data?.error || "Impossible de dupliquer ce menu.",
        variant: "destructive",
      });
    },
  });
}

export function useDeleteCantineMenu() {
  const { authUser } = useAuth();
  const schoolId = authUser?.schoolId;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (menuId: string) => {
      await httpClient.delete(`/api/schools/${schoolId}/cantine/menus/${menuId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cantine-menus"] });
      toast({
        title: "Menu supprimé",
        description: "Le menu a été retiré du planning cantine.",
      });
    },
    onError: (err: any) => {
      toast({
        title: "Erreur",
        description: err?.response?.data?.error || "Impossible de supprimer ce menu.",
        variant: "destructive",
      });
    },
  });
}

export function useParentCantineOrders(params?: {
  studentId?: string;
  date?: string;
  from?: string;
  to?: string;
}) {
  const { authUser } = useAuth();
  const schoolId = authUser?.schoolId;
  const parentId = authUser?.id;

  return useQuery<CantineOrder[]>({
    queryKey: ["cantine-parent-orders", schoolId, parentId, params],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (params?.studentId) qs.set("studentId", params.studentId);
      if (params?.date) qs.set("date", params.date);
      if (params?.from) qs.set("from", params.from);
      if (params?.to) qs.set("to", params.to);
      const query = qs.toString() ? `?${qs.toString()}` : "";
      const { data } = await httpClient.get(
        `/api/schools/${schoolId}/cantine/orders/parent/${parentId}${query}`
      );
      return data ?? [];
    },
    enabled: !!schoolId && !!parentId,
    staleTime: 5000,
    refetchInterval: 20000,
  });
}

export function useSubmitCantineOrder() {
  const { authUser } = useAuth();
  const schoolId = authUser?.schoolId;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (payload: {
      studentId: string;
      parentId?: string;
      menuId: string;
      date: string;
      entreeId?: string | null;
      platId?: string | null;
      accompagnementId?: string | null;
      dessertId?: string | null;
      boissonId?: string | null;
      selectedItemIds?: string[];
      allergies?: string;
      dietaryNote?: string;
    }) => {
      const { data } = await httpClient.post(`/api/schools/${schoolId}/cantine/orders`, payload);
      return data as CantineOrder;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["cantine-parent-orders"] });
      queryClient.invalidateQueries({ queryKey: ["cantine-admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["cantine-live-feed"] });
      queryClient.invalidateQueries({ queryKey: ["cantine-menus"] });
      toast({
        title: "Commande envoyée à l'administration !",
        description: `Repas de ${data.studentName} confirmé pour le ${formatDateLongFr(data.date)}.`,
      });
    },
    onError: (err: any) => {
      toast({
        title: "Impossible d'envoyer la commande",
        description: err?.response?.data?.error || err?.message || "Veuillez réessayer.",
        variant: "destructive",
      });
    },
  });
}

export function useCancelCantineOrder() {
  const { authUser } = useAuth();
  const schoolId = authUser?.schoolId;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (orderId: string) => {
      await httpClient.delete(`/api/schools/${schoolId}/cantine/orders/${orderId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cantine-parent-orders"] });
      queryClient.invalidateQueries({ queryKey: ["cantine-admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["cantine-live-feed"] });
      queryClient.invalidateQueries({ queryKey: ["cantine-menus"] });
      toast({
        title: "Commande annulée",
        description: "L'administration a été informée de l'annulation.",
      });
    },
    onError: (err: any) => {
      toast({
        title: "Erreur",
        description: err?.response?.data?.error || "Impossible d'annuler cette commande.",
        variant: "destructive",
      });
    },
  });
}

export function useAdminCantineOrders(params: {
  date?: string;
  from?: string;
  to?: string;
  classeId?: string;
  status?: string;
  search?: string;
}) {
  const { authUser } = useAuth();
  const schoolId = authUser?.schoolId;

  return useQuery<CantineOrdersResponse>({
    queryKey: ["cantine-admin-orders", schoolId, params],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (params.date) qs.set("date", params.date);
      if (params.from) qs.set("from", params.from);
      if (params.to) qs.set("to", params.to);
      if (params.classeId && params.classeId !== "ALL") qs.set("classeId", params.classeId);
      if (params.status && params.status !== "ALL") qs.set("status", params.status);
      if (params.search?.trim()) qs.set("search", params.search.trim());
      const query = qs.toString() ? `?${qs.toString()}` : "";
      const { data } = await httpClient.get(`/api/schools/${schoolId}/cantine/orders${query}`);
      return data;
    },
    enabled: !!schoolId,
    staleTime: 5000,
    refetchInterval: 10000, // Live refresh every 10s so admin sees orders instantaneously!
  });
}

export function useUpdateCantineOrderStatus() {
  const { authUser } = useAuth();
  const schoolId = authUser?.schoolId;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({
      orderId,
      status,
      paymentStatus,
    }: {
      orderId: string;
      status?: CantineOrderStatus;
      paymentStatus?: CantinePaymentStatus;
    }) => {
      const { data } = await httpClient.put(
        `/api/schools/${schoolId}/cantine/orders/${orderId}/status`,
        { status, paymentStatus }
      );
      return data as CantineOrder;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cantine-admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["cantine-live-feed"] });
      queryClient.invalidateQueries({ queryKey: ["cantine-parent-orders"] });
    },
    onError: (err: any) => {
      toast({
        title: "Erreur",
        description: err?.response?.data?.error || "Impossible de mettre à jour la commande.",
        variant: "destructive",
      });
    },
  });
}

export function useBulkUpdateCantineOrders() {
  const { authUser } = useAuth();
  const schoolId = authUser?.schoolId;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({
      orderIds,
      status,
      paymentStatus,
    }: {
      orderIds: string[];
      status?: CantineOrderStatus;
      paymentStatus?: CantinePaymentStatus;
    }) => {
      const { data } = await httpClient.put(
        `/api/schools/${schoolId}/cantine/orders/bulk-status`,
        { orderIds, status, paymentStatus }
      );
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["cantine-admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["cantine-live-feed"] });
      queryClient.invalidateQueries({ queryKey: ["cantine-parent-orders"] });
      toast({
        title: "Mise à jour groupée effectuée",
        description: `${data.count} commande(s) actualisée(s).`,
      });
    },
    onError: (err: any) => {
      toast({
        title: "Erreur",
        description: err?.response?.data?.error || "Échec de la mise à jour groupée.",
        variant: "destructive",
      });
    },
  });
}

export function useCantineLiveFeed(date?: string) {
  const { authUser } = useAuth();
  const schoolId = authUser?.schoolId;
  const targetDate = date || getTodayIso();

  return useQuery<CantineLiveFeedResponse>({
    queryKey: ["cantine-live-feed", schoolId, targetDate],
    queryFn: async () => {
      const { data } = await httpClient.get(
        `/api/schools/${schoolId}/cantine/live-feed?date=${targetDate}`
      );
      return data;
    },
    enabled: !!schoolId,
    staleTime: 5000,
    refetchInterval: 10000,
  });
}
