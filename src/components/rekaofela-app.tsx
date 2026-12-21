import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  Bike,
  CalendarDays,
  Check,
  ChefHat,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Copy,
  ImagePlus,
  LayoutDashboard,
  Leaf,
  LockKeyhole,
  LogOut,
  MapPin,
  Minus,
  PackageCheck,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  Truck,
  UserPlus,
  UserRound,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import type { Database } from "@/integrations/supabase/types";
import logoAsset from "@/assets/rekaofela-logo.jpg.asset.json";
import { calculateCartSummary } from "@/lib/ordering-utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type Role = Database["public"]["Enums"]["app_role"];
type Category = Database["public"]["Tables"]["menu_categories"]["Row"];
type Meal = Database["public"]["Tables"]["menu_items"]["Row"] & { image_url?: string };
type Order = Database["public"]["Tables"]["orders"]["Row"];
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
type Reservation = Database["public"]["Tables"]["reservations"]["Row"];

type Person = {
  id: string;
  email: string;
  role: Role;
  displayName: string;
  phone: string;
};

type Panel = "customer" | "driver" | "admin";
type Modal = "account" | "cart" | "reservation" | "profile" | null;
type AdminTab = "overview" | "kitchen" | "menu" | "drivers" | "history";
type AuthMode = "sign-in" | "create-account";

const money = (amount: number) => `R${amount.toFixed(2)}`;

const shortDateTime = (value: string | null) => {
  if (!value) return "Not yet";
  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
};

const orderLabel = (status: Order["status"]) =>
  status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export function RekaofelaApp() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [person, setPerson] = useState<Person | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [categoryId, setCategoryId] = useState("all");
  const [search, setSearch] = useState("");
  const [fulfillment, setFulfillment] = useState<"delivery" | "collection">("delivery");
  const [panel, setPanel] = useState<Panel>("customer");
  const [adminTab, setAdminTab] = useState<AdminTab>("overview");
  const [modal, setModal] = useState<Modal>(null);
  const [authMode, setAuthMode] = useState<AuthMode>("sign-in");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [driverInviteToken, setDriverInviteToken] = useState("");
  const inviteAttemptedFor = useRef("");
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [drivers, setDrivers] = useState<ProfileRow[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [profileDraft, setProfileDraft] = useState({ displayName: "", phone: "" });
  const [mealDraft, setMealDraft] = useState({ name: "", description: "", price: "", category_id: "" });
  const [editingMeal, setEditingMeal] = useState<string | null>(null);
  const [categoryDraft, setCategoryDraft] = useState("");
  const [inviteDraft, setInviteDraft] = useState("");
  const [inviteLink, setInviteLink] = useState("");

  const cartSummary = useMemo(() => calculateCartSummary(meals, cart), [meals, cart]);
  const cartTotalCents = cartSummary.totalCents + (fulfillment === "delivery" && cartSummary.itemCount > 0 ? 2500 : 0);
  const mealById = useMemo(() => new Map(meals.map((meal) => [meal.id, meal])), [meals]);
  const selectedMeals = useMemo(
    () => meals.filter((meal) => categoryId === "all" || meal.category_id === categoryId),
    [meals, categoryId],
  );
  const visibleMeals = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return selectedMeals;
    return selectedMeals.filter((meal) =>
      `${meal.name} ${meal.description}`.toLocaleLowerCase().includes(term),
    );
  }, [selectedMeals, search]);

  async function refreshMenu() {
    setLoadingMenu(true);
    const [categoryResult, mealResult] = await Promise.all([
      supabase.from("menu_categories").select("*").eq("is_active", true).order("display_order").order("name"),
      supabase.from("menu_items").select("*").eq("is_available", true).order("display_order").order("name"),
    ]);
    if (categoryResult.error || mealResult.error) {
      setError("The menu could not load. Please refresh and try again.");
      setLoadingMenu(false);
      return;
    }

    const menuItems = mealResult.data ?? [];
    const withImages = await Promise.all(
      menuItems.map(async (meal) => {
        if (!meal.image_path) return meal;
        const { data } = await supabase.storage.from("rekaofela-menu").createSignedUrl(meal.image_path, 86400);
        return data?.signedUrl ? { ...meal, image_url: data.signedUrl } : meal;
      }),
    );
    setCategories(categoryResult.data ?? []);
    setMeals(withImages);
    setLoadingMenu(false);
  }

  async function refreshPerson() {
    const { data, error: userError } = await supabase.auth.getUser();
    if (userError || !data.user) {
      setPerson(null);
      return;
    }
    const [roleResult, profileResult] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", data.user.id).maybeSingle(),
      supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle(),
    ]);
    if (roleResult.error || profileResult.error) {
      setError("Your account details could not load. Please sign out and back in.");
      return;
    }
    const profile = profileResult.data;
    setPerson({
      id: data.user.id,
      email: data.user.email ?? "",
      role: roleResult.data?.role ?? "customer",
      displayName: profile?.display_name || data.user.email?.split("@")[0] || "Customer",
      phone: profile?.phone || (typeof data.user.user_metadata["phone"] === "string" ? data.user.user_metadata["phone"] : ""),
    });
    if (profile) setProfileDraft({ displayName: profile.display_name, phone: profile.phone });
  }

  async function refreshOperationalData(role: Role) {
    if (role === "customer") {
      const { data, error: queryError } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (queryError) setError("Your recent orders could not load.");
      else setCustomerOrders(data ?? []);
      return;
    }

    const query = supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(100);
    const [orderResult, driverResult, reservationResult] = await Promise.all([
      role === "admin" ? query : query.eq("assigned_driver_id", person?.id ?? ""),
      role === "admin"
        ? supabase.from("user_roles").select("user_id").eq("role", "driver")
        : Promise.resolve({ data: [], error: null }),
      role === "admin"
        ? supabase.from("reservations").select("*").order("requested_at").limit(100)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (orderResult.error) setError("The latest order list could not load.");
    else setOrders(orderResult.data ?? []);
    if (reservationResult.error) setError("Reservations could not load.");
    else setReservations(reservationResult.data ?? []);

    const driverIds = (driverResult.data ?? []).map((row) => row.user_id);
    if (role === "admin" && driverIds.length > 0) {
      const { data, error: driversError } = await supabase
        .from("profiles")
        .select("*")
        .in("id", driverIds)
        .order("display_name");
      if (driversError) setError("The driver list could not load.");
      else setDrivers(data ?? []);
    } else if (role === "admin") {
      setDrivers([]);
    }
  }

  useEffect(() => {
    void refreshMenu();
    void refreshPerson();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setPerson(null);
        setCustomerOrders([]);
        setOrders([]);
        setDrivers([]);
      }
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        window.setTimeout(() => void refreshPerson(), 0);
        void router.invalidate();
        if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
      }
    });
    const inviteToken = new URLSearchParams(window.location.search).get("invite");
    if (inviteToken && /^[A-Za-z0-9_-]{32,100}$/.test(inviteToken)) {
      setDriverInviteToken(inviteToken);
      setAuthMode("create-account");
      setModal("account");
      setNotice("You are joining the delivery team. Use the email address on your invitation.");
    }
    return () => data.subscription.unsubscribe();
  }, [queryClient, router]);

  useEffect(() => {
    if (person) void refreshOperationalData(person.role);
  }, [person?.id, person?.role]);

  useEffect(() => {
    if (!person || person.role !== "customer" || !driverInviteToken || inviteAttemptedFor.current === person.id) return;
    inviteAttemptedFor.current = person.id;
    void (async () => {
      const tokenHash = await hashToken(driverInviteToken);
      const { error: inviteError } = await supabase.rpc("redeem_driver_invite", { p_token_hash: tokenHash });
      if (inviteError) {
        setError(errorMessage(inviteError));
        return;
      }
      setDriverInviteToken("");
      window.history.replaceState({}, "", window.location.pathname);
      setModal(null);
      setNotice("Driver account activated. Welcome to the delivery team.");
      await refreshPerson();
    })();
  }, [person?.id, person?.role, driverInviteToken]);

  const beginOperation = () => {
    setError("");
    setNotice("");
  };

  async function handleAccountSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    beginOperation();
    setBusy(true);
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");
    const displayName = String(formData.get("displayName") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    const inviteToken = driverInviteToken || new URLSearchParams(window.location.search).get("invite");
    try {
      if (authMode === "create-account") {
        if (displayName.length < 2 || displayName.length > 80) throw new Error("Enter a name between 2 and 80 characters.");
        if (phone.length < 7 || phone.length > 32) throw new Error("Enter a valid contact number.");
        if (password.length < 8) throw new Error("Use a password with at least 8 characters.");
        if (inviteToken && !/^[A-Za-z0-9_-]{32,100}$/.test(inviteToken)) throw new Error("This delivery invitation is not valid.");
        const redirectUrl = inviteToken
          ? `${window.location.origin}/?invite=${encodeURIComponent(inviteToken)}`
          : window.location.origin;
        const { data, error: signupError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: redirectUrl,
            data: { full_name: displayName, phone },
          },
        });
        if (signupError) throw signupError;
        if (data.user && data.session) {
          const { error: profileError } = await supabase
            .from("profiles")
            .update({ display_name: displayName, phone })
            .eq("id", data.user.id);
          if (profileError) throw profileError;
          await refreshPerson();
          setModal(null);
          setNotice(inviteToken ? "Your account is ready. Driver access will activate when your invitation is confirmed." : "Your account is ready.");
        } else {
          setNotice("Check your email to confirm your account, then return here to sign in.");
          setModal(null);
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        await refreshPerson();
        setModal(null);
        setNotice("You are signed in.");
      }
    } catch (operationError) {
      setError(errorMessage(operationError));
    } finally {
      setBusy(false);
    }
  }

  async function handleSocialLogin(provider: "google" | "lovable") {
    beginOperation();
    const { error: oauthError } = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    if (oauthError) setError(errorMessage(oauthError));
  }

  async function handleSignOut() {
    beginOperation();
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    setModal(null);
    setPanel("customer");
    setNotice("You have signed out.");
  }

  async function handleProfileSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!person) return;
    beginOperation();
    setBusy(true);
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ display_name: profileDraft.displayName.trim(), phone: profileDraft.phone.trim() })
      .eq("id", person.id);
    if (updateError) setError(errorMessage(updateError));
    else {
      setPerson({ ...person, displayName: profileDraft.displayName.trim(), phone: profileDraft.phone.trim() });
      setModal(null);
      setNotice("Your details have been saved.");
    }
    setBusy(false);
  }

  async function handleInitialAdminClaim() {
    if (!person) return;
    beginOperation();
    setBusy(true);
    const { data, error: claimError } = await supabase.rpc("claim_initial_admin");
    if (claimError) setError(errorMessage(claimError));
    else if (!data) setError("Only the approved, verified initial administrator can claim this account.");
    else {
      await refreshPerson();
      setPanel("admin");
      setNotice("Kitchen administrator access is ready.");
    }
    setBusy(false);
  }

  async function handleCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!person) {
      setModal("account");
      setAuthMode("sign-in");
      setNotice("Sign in or create an account to place your order.");
      return;
    }
    const items = Object.entries(cart)
      .filter(([, quantity]) => quantity > 0)
      .map(([menuItemId, quantity]) => ({ menu_item_id: menuItemId, quantity }));
    const orderFulfillment = fulfillment;
    beginOperation();
    setBusy(true);
    const formData = new FormData(event.currentTarget);
    const result = await supabase.rpc("create_customer_order", {
      p_items: items,
      p_fulfillment: orderFulfillment,
      p_recipient_name: String(formData.get("recipientName") ?? "").trim(),
      p_recipient_phone: String(formData.get("recipientPhone") ?? "").trim(),
      p_delivery_address: orderFulfillment === "delivery" ? String(formData.get("deliveryAddress") ?? "").trim() : null,
      p_delivery_instructions: String(formData.get("deliveryInstructions") ?? "").trim(),
    });
    if (result.error) setError(errorMessage(result.error));
    else {
      setCart({});
      setFulfillment("delivery");
      setModal(null);
      setPanel("customer");
      setNotice(`Order placed. Your order number is ${result.data.slice(0, 8).toUpperCase()}. ${orderFulfillment === "delivery" ? "Pay in cash when it arrives." : "Pay in cash when collecting."}`);
      await refreshOperationalData("customer");
    }
    setBusy(false);
  }

  async function handleReservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!person) {
      setModal("account");
      setAuthMode("sign-in");
      setNotice("Sign in or create an account to request a table.");
      return;
    }
    const formData = new FormData(event.currentTarget);
    beginOperation();
    setBusy(true);
    const { error: reservationError } = await supabase.from("reservations").insert({
      customer_id: person.id,
      requested_at: String(formData.get("requestedAt") ?? ""),
      guest_count: Number(formData.get("guestCount")),
      notes: String(formData.get("reservationNotes") ?? "").trim(),
    });
    if (reservationError) setError(errorMessage(reservationError));
    else {
      setModal(null);
      setNotice("Your table request has been sent to the restaurant.");
      await refreshOperationalData(person.role);
    }
    setBusy(false);
  }

  async function refreshAfterOperation() {
    await refreshMenu();
    if (person) await refreshOperationalData(person.role);
  }

  async function updateOrderStatus(orderId: string, nextStatus: Database["public"]["Enums"]["order_status"]) {
    beginOperation();
    const { error: updateError } = await supabase.rpc("transition_order", {
      p_order_id: orderId,
      p_next_status: nextStatus,
    });
    if (updateError) setError(errorMessage(updateError));
    else {
      setNotice(`Order status updated to ${orderLabel(nextStatus)}.`);
      if (person) await refreshOperationalData(person.role);
    }
  }

  async function assignDriver(orderId: string, driverId: string) {
    beginOperation();
    const { error: assignError } = await supabase.rpc("assign_delivery_driver", {
      p_order_id: orderId,
      p_driver_id: driverId,
    });
    if (assignError) setError(errorMessage(assignError));
    else {
      setNotice("The delivery has been assigned.");
      if (person) await refreshOperationalData(person.role);
    }
  }

  async function inviteDriver(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!person || person.role !== "admin") return;
    beginOperation();
    setBusy(true);
    const randomBytes = crypto.getRandomValues(new Uint8Array(32));
    const rawToken = bytesToBase64Url(randomBytes);
    const tokenHash = await hashToken(rawToken);
    const { error: inviteError } = await supabase.rpc("create_driver_invite", {
      p_email: inviteDraft.trim().toLowerCase(),
      p_token_hash: tokenHash,
    });
    if (inviteError) setError(errorMessage(inviteError));
    else {
      setInviteLink(`${window.location.origin}/?invite=${rawToken}`);
      setInviteDraft("");
      setNotice("Driver invitation created. Copy the private link and share it with the invited email address.");
      await refreshOperationalData("admin");
    }
    setBusy(false);
  }

  async function copyInvite() {
    if (!inviteLink) return;
    await navigator.clipboard.writeText(inviteLink);
    setNotice("The driver invitation link has been copied.");
  }

  async function addMenuItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!person || person.role !== "admin") return;
    const price = Number(mealDraft.price);
    if (!mealDraft.category_id || !mealDraft.name.trim() || !Number.isFinite(price) || price < 0 || price > 100000) {
      setError("Choose a category, enter a meal name, and enter a valid price.");
      return;
    }
    beginOperation();
    const { error: insertError } = await supabase.from("menu_items").insert({
      category_id: mealDraft.category_id,
      name: mealDraft.name.trim(),
      description: mealDraft.description.trim(),
      price: Math.round(price * 100) / 100,
    });
    if (insertError) setError(errorMessage(insertError));
    else {
      setMealDraft({ name: "", description: "", price: "", category_id: categories[0]?.id ?? "" });
      setNotice("Meal added to the menu.");
      await refreshAfterOperation();
    }
  }

  async function saveMenuItem(meal: Meal) {
    if (!person || person.role !== "admin") return;
    const price = Number(mealDraft.price);
    if (!mealDraft.name.trim() || !Number.isFinite(price) || price < 0 || price > 100000) {
      setError("Enter a meal name and a valid price.");
      return;
    }
    beginOperation();
    const { error: updateError } = await supabase
      .from("menu_items")
      .update({
        name: mealDraft.name.trim(),
        description: mealDraft.description.trim(),
        price: Math.round(price * 100) / 100,
        category_id: mealDraft.category_id,
      })
      .eq("id", meal.id);
    if (updateError) setError(errorMessage(updateError));
    else {
      setEditingMeal(null);
      setNotice("Meal changes saved.");
      await refreshAfterOperation();
    }
  }

  async function uploadMealPicture(meal: Meal, event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || !person || person.role !== "admin") return;
    if (!(["image/jpeg", "image/png", "image/webp"].includes(file.type)) || file.size > 5 * 1024 * 1024) {
      setError("Choose a JPG, PNG, or WebP image smaller than 5 MB.");
      return;
    }
    beginOperation();
    const safeExtension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const nextPath = `${meal.id}/${crypto.randomUUID()}.${safeExtension}`;
    const { error: uploadError } = await supabase.storage.from("rekaofela-menu").upload(nextPath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type,
    });
    if (uploadError) {
      setError(errorMessage(uploadError));
      return;
    }
    const { error: updateError } = await supabase.from("menu_items").update({ image_path: nextPath }).eq("id", meal.id);
    if (updateError) {
      setError(errorMessage(updateError));
      await supabase.storage.from("rekaofela-menu").remove([nextPath]);
      return;
    }
    if (meal.image_path) await supabase.storage.from("rekaofela-menu").remove([meal.image_path]);
    setNotice("Meal picture updated.");
    await refreshAfterOperation();
  }

  async function removeMenuItem(meal: Meal) {
    if (!person || person.role !== "admin" || !window.confirm(`Remove ${meal.name} from the menu?`)) return;
    beginOperation();
    const { error: deleteError } = await supabase.from("menu_items").delete().eq("id", meal.id);
    if (deleteError) setError(errorMessage(deleteError));
    else {
      if (meal.image_path) await supabase.storage.from("rekaofela-menu").remove([meal.image_path]);
      setNotice("Meal removed from the menu.");
      await refreshAfterOperation();
    }
  }

  async function addCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!person || person.role !== "admin" || categoryDraft.trim().length < 2 || categoryDraft.length > 80) {
      setError("Category names must contain 2 to 80 characters.");
      return;
    }
    beginOperation();
    const { error: insertError } = await supabase.from("menu_categories").insert({
      name: categoryDraft.trim(),
      display_order: categories.length + 1,
    });
    if (insertError) setError(errorMessage(insertError));
    else {
      setCategoryDraft("");
      setNotice("Category added.");
      await refreshAfterOperation();
    }
  }

  async function removeCategory(category: Category) {
    if (!person || person.role !== "admin" || !window.confirm(`Remove ${category.name} and its meals from the menu?`)) return;
    beginOperation();
    const { error: deleteError } = await supabase.from("menu_categories").delete().eq("id", category.id);
    if (deleteError) setError(errorMessage(deleteError));
    else {
      setNotice("Category removed.");
      await refreshAfterOperation();
    }
  }

  async function editCategoryName(category: Category) {
    const name = window.prompt("Edit category name", category.name)?.trim();
    if (!name || name === category.name || !person || person.role !== "admin") return;
    if (name.length > 80) {
      setError("Category names must be 80 characters or fewer.");
      return;
    }
    beginOperation();
    const { error: updateError } = await supabase.from("menu_categories").update({ name }).eq("id", category.id);
    if (updateError) setError(errorMessage(updateError));
    else {
      setNotice("Category name updated.");
      await refreshAfterOperation();
    }
  }

  function chooseOperatorPanel(next: Panel) {
    setPanel(next);
    if (next === "admin") setAdminTab("overview");
    setError("");
  }

  const isOperator = person?.role === "admin" || person?.role === "driver";

  return (
    <div className="rekaofela-app">
      <header className="site-header">
        <div className="header-inner">
          <a className="brand-lockup" href="#home" onClick={() => setPanel("customer")}>
            <img className="brand-logo" src={logoAsset.url} alt="Rekaofela African Cuisine" width="64" height="64" fetchPriority="high" />
            <span className="brand-copy">
              <span className="brand-name">Rekaofela</span>
              <span className="brand-kicker">AFRICAN CUISINE</span>
            </span>
          </a>
          <nav className="desktop-nav" aria-label="Main navigation">
            <button type="button" className={panel === "customer" ? "nav-link nav-link-active" : "nav-link"} onClick={() => setPanel("customer")}>Menu</button>
            {person && <button type="button" className={panel === "customer" && person.role === "customer" ? "nav-link" : "nav-link"} onClick={() => { if (!person) return; setPanel(person.role === "admin" ? "admin" : person.role === "driver" ? "driver" : "customer"); }}>My orders</button>}
            {person?.role === "driver" && <button type="button" className={panel === "driver" ? "nav-link nav-link-active" : "nav-link"} onClick={() => chooseOperatorPanel("driver")}>Driver view</button>}
            {person?.role === "admin" && <button type="button" className={panel === "admin" ? "nav-link nav-link-active" : "nav-link"} onClick={() => chooseOperatorPanel("admin")}>Kitchen & admin</button>}
          </nav>
          <div className="header-actions">
            <Button className="icon-button header-search" variant="ghost" size="icon" aria-label="Search menu" onClick={() => { setPanel("customer"); document.getElementById("menu-search")?.focus(); }}><Search /></Button>
            <Button className="icon-button account-button" variant="ghost" size="icon" aria-label={person ? "Open account" : "Sign in"} onClick={() => person ? setModal("profile") : setModal("account")}>
              {person ? <span className="account-initial">{person.displayName.charAt(0).toUpperCase()}</span> : <UserRound />}
            </Button>
            <Button className="cart-header-button" onClick={() => setModal("cart")}>
              <ShoppingCart size={17} />
              <span className="cart-button-label">Cart</span>
              {cartSummary.itemCount > 0 && <span className="cart-count">{cartSummary.itemCount}</span>}
            </Button>
          </div>
        </div>
      </header>

      {(notice || error) && <div className={error ? "status-message status-error" : "status-message"} role={error ? "alert" : "status"}>
        <span>{error || notice}</span><button aria-label="Dismiss message" type="button" onClick={() => { setError(""); setNotice(""); }}><X size={16} /></button>
      </div>}

      {panel === "customer" && <main id="home" className="customer-view">
        <section className="welcome-row">
          <div>
            <p className="eyebrow">A taste of home, made with heart</p>
            <h1>Good food. <em>Good company.</em></h1>
            <p className="welcome-subtitle">South African favourites, freshly prepared for your table.</p>
          </div>
          <div className="service-note"><span className="open-indicator" /><div><strong>Here for your next meal</strong><span>Delivery & collection</span></div></div>
        </section>

        <button type="button" className="reservation-banner" onClick={() => setModal("reservation")}>
          <span className="reservation-icon"><CalendarDays size={23} /></span>
          <span className="reservation-copy"><strong>Book a table</strong><small>Plan a visit with friends and family</small></span>
          <span className="reservation-cta">Request a table <ArrowRight size={17} /></span>
        </button>

        <section className="fulfillment-switch" aria-label="Choose an order type">
          <button type="button" className={fulfillment === "delivery" ? "fulfillment-option is-selected" : "fulfillment-option"} onClick={() => setFulfillment("delivery")}><Truck size={16} />Delivery</button>
          <button type="button" className={fulfillment === "collection" ? "fulfillment-option is-selected" : "fulfillment-option"} onClick={() => setFulfillment("collection")}><ShoppingBag size={16} />Collection</button>
        </section>

        <section className="featured-card">
          <div className="featured-pattern" aria-hidden="true"><span /><span /><span /><span /></div>
          <div className="featured-content">
            <span className="featured-label"><Leaf size={13} /> FROM OUR MENU</span>
            <p className="featured-kicker">A little something for the table</p>
            <h2>Platter for Two</h2>
            <p className="featured-description">Double Beef Chuck, Boerewors, 2 Drumsticks and any 2 sides.</p>
            <div className="featured-bottom"><strong>{money(356.9)}</strong><Button className="featured-action" onClick={() => { setCart((items) => ({ ...items, "20000000-0000-4000-8000-000000000001": (items["20000000-0000-4000-8000-000000000001"] ?? 0) + 1 })); setNotice("Platter for Two added to your cart."); }}>Add platter <ArrowRight size={15} /></Button></div>
          </div>
          <span className="featured-sun" aria-hidden="true">R</span>
        </section>

        <section className="menu-toolbar" aria-label="Menu categories and search">
          <div className="category-strip">
            <button type="button" className={categoryId === "all" ? "category-pill category-active" : "category-pill"} onClick={() => setCategoryId("all")}><UtensilsCrossed size={14} />All menu</button>
            {categories.map((category) => <button key={category.id} type="button" className={categoryId === category.id ? "category-pill category-active" : "category-pill"} onClick={() => setCategoryId(category.id)}>{category.name}</button>)}
          </div>
          <label className="search-box"><Search size={17} /><span className="sr-only">Search meals</span><input id="menu-search" value={search} onChange={(event) => setSearch(event.currentTarget.value)} placeholder="Find something delicious" maxLength={80} /></label>
        </section>

        <section id="menu" className="menu-section">
          <div className="section-heading"><div><p className="eyebrow">Made for sharing</p><h2>{categoryId === "all" ? "The menu" : categories.find((category) => category.id === categoryId)?.name}</h2></div><span className="menu-count">{visibleMeals.length} dishes</span></div>
          {loadingMenu ? <div className="menu-empty"><span className="loader-dot" />Preparing the menu…</div> : visibleMeals.length === 0 ? <div className="menu-empty"><UtensilsCrossed /><strong>No dishes found</strong><span>Try a different search or category.</span></div> : <div className="meal-grid">{visibleMeals.map((meal) => <article className="meal-card" key={meal.id}>
            {meal.image_url ? <img className="meal-photo" src={meal.image_url} alt={meal.name} loading="lazy" width="160" height="132" /> : <div className="meal-symbol" aria-hidden="true"><UtensilsCrossed size={24} /><span>REKAOFELA</span></div>}
            <div className="meal-copy"><div className="meal-card-top"><span className="meal-category-name">{categories.find((category) => category.id === meal.category_id)?.name}</span>{meal.is_featured && <span className="featured-tag">House favourite</span>}</div><h3>{meal.name}</h3><p className="meal-description">{meal.description || "Prepared fresh when you order."}</p><div className="meal-card-bottom"><strong>{money(meal.price)}</strong><Button size="sm" className="add-button" aria-label={`Add ${meal.name}`} onClick={() => { setCart((items) => ({ ...items, [meal.id]: (items[meal.id] ?? 0) + 1 })); setNotice(`${meal.name} added to your cart.`); }}><Plus size={15} />Add</Button></div></div>
          </article>)}</div>}
        </section>

        <section className="account-nudge"><span className="nudge-icon"><Clock3 size={20} /></span><div><strong>Your meals, all in one place</strong><span>Sign in to track an order and save your details for next time.</span></div><Button variant="outline" onClick={() => setModal(person ? "profile" : "account")}>{person ? "My account" : "Sign in"}<ChevronRight size={15} /></Button></section>

        {person && <section className="customer-orders" id="orders"><div className="section-heading"><div><p className="eyebrow">Your kitchen journey</p><h2>Recent orders</h2></div><span className="menu-count">{customerOrders.length} orders</span></div>{customerOrders.length === 0 ? <div className="empty-orders">Your order history will appear here after you place your first order.</div> : <div className="order-history-list">{customerOrders.map((order) => <CustomerOrderCard key={order.id} order={order} />)}</div>}</section>}
      </main>}

      {panel === "admin" && person?.role === "admin" && <AdminPanel
        activeTab={adminTab} setActiveTab={setAdminTab} orders={orders} drivers={drivers} categories={categories} meals={meals} reservations={reservations}
        mealDraft={mealDraft} setMealDraft={setMealDraft} editingMeal={editingMeal} setEditingMeal={setEditingMeal}
        categoryDraft={categoryDraft} setCategoryDraft={setCategoryDraft} inviteDraft={inviteDraft} setInviteDraft={setInviteDraft} inviteLink={inviteLink}
        onInviteDriver={inviteDriver} onCopyInvite={copyInvite} onStatus={updateOrderStatus} onAssign={assignDriver}
        onAddMeal={addMenuItem} onSaveMeal={saveMenuItem} onRemoveMeal={removeMenuItem} onUploadPicture={uploadMealPicture}
        onAddCategory={addCategory} onEditCategory={editCategoryName} onRemoveCategory={removeCategory}
      />}

      {panel === "driver" && person?.role === "driver" && <DriverPanel orders={orders} onStatus={updateOrderStatus} driverName={person.displayName} />}

      {isOperator && <nav className="operator-tabs" aria-label="Workspace"><button type="button" className={panel === "customer" ? "operator-tab selected" : "operator-tab"} onClick={() => setPanel("customer")}><ShoppingBag size={16} />Customer</button>{person?.role === "driver" && <button type="button" className={panel === "driver" ? "operator-tab selected" : "operator-tab"} onClick={() => chooseOperatorPanel("driver")}><Bike size={16} />Delivery route</button>}{person?.role === "admin" && <button type="button" className={panel === "admin" ? "operator-tab selected" : "operator-tab"} onClick={() => chooseOperatorPanel("admin")}><ShieldCheck size={16} />Kitchen & admin</button>}</nav>}

      {!person && <div className="admin-claim-card"><span><ShieldCheck size={17} /></span><div><strong>Kitchen administrator?</strong><small>The approved first administrator can claim access after confirming their email.</small></div><Button variant="outline" size="sm" onClick={() => setModal("account")}>Sign in to continue</Button></div>}

      <footer className="site-footer"><div className="footer-brand"><img src={logoAsset.url} alt="" width="32" height="32" /><span>Rekaofela African Cuisine</span></div><span>Good food brings us together.</span><button type="button" onClick={() => setModal("reservation")}><CalendarDays size={14} /> Table reservations</button></footer>

      <nav className="mobile-dock" aria-label="Mobile navigation">
        <button type="button" className={panel === "customer" ? "dock-item dock-active" : "dock-item"} onClick={() => setPanel("customer")}><UtensilsCrossed size={18} /><span>Menu</span></button>
        <button type="button" className="dock-item" onClick={() => person ? document.getElementById("orders")?.scrollIntoView({ behavior: "smooth" }) : setModal("account")}><PackageCheck size={18} /><span>Orders</span></button>
        {person?.role === "admin" && <button type="button" className={panel === "admin" ? "dock-item dock-active" : "dock-item"} onClick={() => chooseOperatorPanel("admin")}><ChefHat size={18} /><span>Kitchen</span></button>}
        {person?.role === "driver" && <button type="button" className={panel === "driver" ? "dock-item dock-active" : "dock-item"} onClick={() => chooseOperatorPanel("driver")}><Bike size={18} /><span>Deliveries</span></button>}
        <button type="button" className="dock-item" onClick={() => setModal(person ? "profile" : "account")}><UserRound size={18} /><span>Account</span></button>
      </nav>

      {cartSummary.itemCount > 0 && <button type="button" className="floating-cart" onClick={() => setModal("cart")}><ShoppingCart size={18} /><span><b>View cart</b><small>{cartSummary.itemCount} items</small></span><strong>{money(cartTotalCents / 100)}</strong><ChevronRight size={18} /></button>}

      <Dialog open={modal !== null} onOpenChange={(open) => { if (!open) setModal(null); }}>
        <DialogContent className="reka-dialog">
          {modal === "account" && <>
            <DialogHeader className="dialog-header-brand"><img src={logoAsset.url} alt="" width="54" height="54" /><span className="eyebrow">WELCOME TO OUR TABLE</span><DialogTitle>{authMode === "sign-in" ? "Good to see you again" : "Join the table"}</DialogTitle><DialogDescription>{driverInviteToken ? "Use the email address your administrator invited to join the delivery team." : "Sign in to order your favourites and keep track of every delivery."}</DialogDescription></DialogHeader>
            <form className="stacked-form" onSubmit={handleAccountSubmit}>
              {authMode === "create-account" && <><label>Your name<Input name="displayName" autoComplete="name" minLength={2} maxLength={80} required placeholder="Name shown on your order" /></label><label>Phone number<Input name="phone" autoComplete="tel" type="tel" minLength={7} maxLength={32} required placeholder="Your contact number" /></label></>}
              <label>Email address<Input name="email" autoComplete="email" type="email" maxLength={255} required placeholder="you@example.com" /></label>
              <label>Password<Input name="password" autoComplete={authMode === "sign-in" ? "current-password" : "new-password"} type="password" minLength={8} maxLength={128} required placeholder="At least 8 characters" /></label>
              {error && <p className="inline-error" role="alert">{error}</p>}
              <Button className="form-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : authMode === "sign-in" ? "Sign in" : "Create account"}<ArrowRight size={16} /></Button>
            </form>
            <div className="auth-divider"><span />or continue with<span /></div>
            <div className="social-buttons">
              <Button type="button" variant="outline" className="google-button" onClick={() => void handleSocialLogin("google")}><GoogleMark />Continue with Google</Button>
              <Button type="button" variant="outline" className="lovable-button" onClick={() => void handleSocialLogin("lovable")}><LovableMark />Continue with Lovable</Button>
            </div>
            <p className="auth-switch">{authMode === "sign-in" ? "New to Rekaofela?" : "Already have an account?"}<button type="button" onClick={() => { setAuthMode(authMode === "sign-in" ? "create-account" : "sign-in"); setError(""); }}>{authMode === "sign-in" ? "Create an account" : "Sign in"}</button></p>
          </>}

          {modal === "cart" && <>
            <DialogHeader><span className="eyebrow">ORDER SUMMARY</span><DialogTitle>Your basket</DialogTitle><DialogDescription>Everything is prepared fresh for your order.</DialogDescription></DialogHeader>
            {cartSummary.itemCount === 0 ? <div className="cart-empty"><ShoppingBag size={28} /><strong>Your basket is waiting</strong><span>Explore the menu and add your favourites.</span><Button variant="outline" onClick={() => setModal(null)}>Back to menu</Button></div> : <>
              <div className="checkout-fulfillment"><button type="button" className={fulfillment === "delivery" ? "checkout-choice active" : "checkout-choice"} onClick={() => setFulfillment("delivery")}><Truck size={17} /><span>Delivery</span></button><button type="button" className={fulfillment === "collection" ? "checkout-choice active" : "checkout-choice"} onClick={() => setFulfillment("collection")}><ShoppingBag size={17} /><span>Collection</span></button></div>
              <div className="cart-lines">{Object.entries(cart).map(([id, quantity]) => { const meal = mealById.get(id); if (!meal) return null; return <div key={id} className="cart-line"><div className="cart-line-copy"><strong>{meal.name}</strong><span>{money(meal.price)} each</span></div><div className="quantity-control"><button type="button" aria-label={`Remove one ${meal.name}`} onClick={() => setCart((items) => { const next = { ...items }; if ((next[id] ?? 0) <= 1) delete next[id]; else next[id] = (next[id] ?? 1) - 1; return next; })}><Minus size={13} /></button><span>{quantity}</span><button type="button" aria-label={`Add one ${meal.name}`} onClick={() => setCart((items) => ({ ...items, [id]: Math.min((items[id] ?? 0) + 1, 99) }))}><Plus size={13} /></button></div><strong>{money(meal.price * quantity)}</strong></div>; })}</div>
              <div className="cart-costs"><div><span>Meals</span><strong>{money(cartSummary.totalCents / 100)}</strong></div>{fulfillment === "delivery" && <div><span>Flat delivery fee</span><strong>{money(25)}</strong></div>}<div className="cart-total"><span>Order total</span><strong>{money(cartTotalCents / 100)}</strong></div></div>
              <p className="payment-note"><CircleDollarSign size={17} />Cash on delivery. {fulfillment === "delivery" ? "A flat R25.00 delivery charge is included." : "Collection has no delivery charge."}</p>
              <form className="stacked-form checkout-form" onSubmit={handleCheckout}>
                <label>Name for the order<Input name="recipientName" autoComplete="name" maxLength={100} defaultValue={person?.displayName ?? ""} required placeholder="Full name" /></label>
                <label>Contact number<Input name="recipientPhone" autoComplete="tel" type="tel" maxLength={32} defaultValue={person?.phone ?? ""} required placeholder="Phone number" /></label>
                {fulfillment === "delivery" && <><label>Delivery address<Input name="deliveryAddress" autoComplete="street-address" maxLength={500} required placeholder="Street, suburb and town" /></label><label>Delivery notes <span className="optional-label">(optional)</span><Textarea name="deliveryInstructions" maxLength={1000} rows={2} placeholder="Gate code, directions, or a note for the driver" /></label></>}
                {!person && <p className="sign-in-hint">You will sign in or create an account before placing this order.</p>}
                {error && <p className="inline-error" role="alert">{error}</p>}
                <Button className="form-submit" type="submit" disabled={busy}>{person ? "Place order" : "Continue to sign in"}<ArrowRight size={16} /></Button>
              </form>
            </>}
          </>}

          {modal === "reservation" && <>
            <DialogHeader><span className="eyebrow">SAVE A SEAT</span><DialogTitle>Request a table</DialogTitle><DialogDescription>Let us know when you would like to visit. The restaurant will confirm your booking.</DialogDescription></DialogHeader>
            <form className="stacked-form" onSubmit={handleReservation}>
              <label>Date and time<Input name="requestedAt" type="datetime-local" required /></label>
              <label>Number of guests<Input name="guestCount" type="number" min="1" max="20" required defaultValue="2" /></label>
              <label>Anything we should know? <span className="optional-label">(optional)</span><Textarea name="reservationNotes" rows={3} maxLength={800} placeholder="A special occasion, accessibility request, or seating preference" /></label>
              {error && <p className="inline-error" role="alert">{error}</p>}
              <Button className="form-submit" type="submit" disabled={busy}>{person ? "Send table request" : "Continue to sign in"}<ArrowRight size={16} /></Button>
            </form>
          </>}

          {modal === "profile" && person && <>
            <DialogHeader><span className="eyebrow">YOUR ACCOUNT</span><DialogTitle>Hello, {person.displayName}</DialogTitle><DialogDescription>{person.email} · {roleName(person.role)}</DialogDescription></DialogHeader>
            <form className="stacked-form" onSubmit={handleProfileSave}>
              <label>Your name<Input autoComplete="name" value={profileDraft.displayName} onChange={(event) => setProfileDraft((draft) => ({ ...draft, displayName: event.currentTarget.value }))} maxLength={80} minLength={2} required /></label>
              <label>Phone number<Input autoComplete="tel" type="tel" value={profileDraft.phone} onChange={(event) => setProfileDraft((draft) => ({ ...draft, phone: event.currentTarget.value }))} maxLength={32} minLength={7} required /></label>
              {error && <p className="inline-error" role="alert">{error}</p>}
              <Button className="form-submit" type="submit" disabled={busy}>Save details<Check size={16} /></Button>
            </form>
            {person.email.toLowerCase() === "mozksolutions@gmail.com" && person.role === "customer" && <Button className="claim-admin-button" variant="outline" onClick={() => void handleInitialAdminClaim()} disabled={busy}><ShieldCheck size={16} />Claim kitchen administrator access</Button>}
            <Button className="signout-button" variant="ghost" onClick={() => void handleSignOut()}><LogOut size={15} />Sign out</Button>
          </>}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AdminPanel(props: {
  activeTab: AdminTab;
  setActiveTab: (tab: AdminTab) => void;
  orders: Order[];
  drivers: ProfileRow[];
  categories: Category[];
  meals: Meal[];
  reservations: Reservation[];
  mealDraft: { name: string; description: string; price: string; category_id: string };
  setMealDraft: (draft: { name: string; description: string; price: string; category_id: string }) => void;
  editingMeal: string | null;
  setEditingMeal: (id: string | null) => void;
  categoryDraft: string;
  setCategoryDraft: (value: string) => void;
  inviteDraft: string;
  setInviteDraft: (value: string) => void;
  inviteLink: string;
  onInviteDriver: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onCopyInvite: () => Promise<void>;
  onStatus: (orderId: string, next: Database["public"]["Enums"]["order_status"]) => Promise<void>;
  onAssign: (orderId: string, driverId: string) => Promise<void>;
  onAddMeal: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onSaveMeal: (meal: Meal) => Promise<void>;
  onRemoveMeal: (meal: Meal) => Promise<void>;
  onUploadPicture: (meal: Meal, event: ChangeEvent<HTMLInputElement>) => Promise<void>;
  onAddCategory: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onEditCategory: (category: Category) => Promise<void>;
  onRemoveCategory: (category: Category) => Promise<void>;
}) {
  const stageMap: Record<string, Database["public"]["Enums"]["order_status"]> = {
    pending: "confirmed",
    confirmed: "preparing",
    preparing: "ready",
  };
  const activeOrders = props.orders.filter((order) => !["delivered", "cancelled"].includes(order.status));
  const deliveredOrders = props.orders.filter((order) => order.status === "delivered");
  const tabs: { value: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { value: "overview", label: "Overview", icon: LayoutDashboard },
    { value: "kitchen", label: "Kitchen orders", icon: ChefHat },
    { value: "menu", label: "Menu", icon: UtensilsCrossed },
    { value: "drivers", label: "Drivers", icon: Bike },
    { value: "history", label: "Delivery history", icon: Activity },
  ];

  return <main className="workspace-view">
    <div className="workspace-heading"><div className="workspace-heading-icon"><ShieldCheck size={22} /></div><div><p className="eyebrow">REKAOFELA WORKSPACE</p><h1>Kitchen & administration</h1><p>Orders, menu, drivers and delivery timelines in one place.</p></div><span className="role-badge admin-badge">Administrator</span></div>
    <div className="workspace-layout">
      <aside className="workspace-sidebar"><span className="sidebar-label">WORKSPACE</span>{tabs.map((tab) => <button key={tab.value} type="button" className={props.activeTab === tab.value ? "sidebar-item active" : "sidebar-item"} onClick={() => props.setActiveTab(tab.value)}><tab.icon size={17} />{tab.label}{tab.value === "kitchen" && activeOrders.length > 0 && <span>{activeOrders.length}</span>}</button>)}<div className="sidebar-help"><span><LockKeyhole size={16} /></span><strong>Admin controls</strong><small>Driver access is granted by email invitation only.</small></div></aside>
      <section className="workspace-content">
        {props.activeTab === "overview" && <>
          <div className="workspace-title-row"><div><p className="eyebrow">AT A GLANCE</p><h2>Today's workspace</h2></div><span className="live-badge"><span />Connected to live order records</span></div>
          <div className="metric-grid"><MetricCard label="Open orders" value={String(activeOrders.length)} helper="Across all kitchen stages" icon={ShoppingBag} /><MetricCard label="Drivers onboarded" value={String(props.drivers.length)} helper="Invitation-controlled access" icon={Bike} /><MetricCard label="Delivered orders" value={String(deliveredOrders.length)} helper="Recent delivery history" icon={PackageCheck} /><MetricCard label="Table requests" value={String(props.reservations.filter((row) => row.status === "pending").length)} helper="Waiting for a response" icon={CalendarDays} /></div>
          <div className="overview-columns"><section className="panel-card"><div className="panel-heading"><div><span className="eyebrow">LATEST</span><h3>Kitchen queue</h3></div><button type="button" onClick={() => props.setActiveTab("kitchen")}>View all <ArrowRight size={14} /></button></div>{activeOrders.length === 0 ? <EmptyState icon={ChefHat} title="No active orders" description="New orders will appear here when customers check out." /> : activeOrders.slice(0, 5).map((order) => <CompactOrder key={order.id} order={order} />)}</section><section className="panel-card"><div className="panel-heading"><div><span className="eyebrow">ON THE MENU</span><h3>Menu categories</h3></div><button type="button" onClick={() => props.setActiveTab("menu")}>Manage <ArrowRight size={14} /></button></div>{props.categories.map((category) => <div key={category.id} className="category-row"><span className="category-dot" />{category.name}<small>{props.meals.filter((meal) => meal.category_id === category.id).length} meals</small></div>)}<div className="reservation-summary"><CalendarDays size={17} /><span>{props.reservations.length} table requests</span><button type="button" onClick={() => props.setActiveTab("kitchen")}>Review</button></div></section></div>
        </>}

        {props.activeTab === "kitchen" && <><div className="workspace-title-row"><div><p className="eyebrow">FRESH FROM THE COUNTER</p><h2>Kitchen order board</h2><p className="workspace-intro">Update preparation stages. Collection orders can be marked handed over; deliveries are assigned from “Ready”.</p></div><span className="live-badge"><span />{activeOrders.length} open</span></div><div className="kitchen-order-grid">{activeOrders.length === 0 ? <EmptyState icon={ChefHat} title="The kitchen is clear" description="Incoming customer orders will be ready for the team here." /> : activeOrders.map((order) => <AdminOrderCard key={order.id} order={order} drivers={props.drivers} onStatus={props.onStatus} onAssign={props.onAssign} />)}</div><section className="panel-card reservations-panel"><div className="panel-heading"><div><span className="eyebrow">FRONT OF HOUSE</span><h3>Table requests</h3></div></div>{props.reservations.length === 0 ? <p className="plain-empty">No reservation requests at the moment.</p> : props.reservations.slice(0, 12).map((reservation) => <div key={reservation.id} className="reservation-admin-row"><div><strong>{shortDateTime(reservation.requested_at)}</strong><span>{reservation.guest_count} guests · {reservation.notes || "No extra notes"}</span></div><span className={`status-chip status-${reservation.status}`}>{orderLabel(reservation.status as Order["status"])}</span></div>)}</section></>}

        {props.activeTab === "menu" && <><div className="workspace-title-row"><div><p className="eyebrow">YOUR MENU, YOUR WAY</p><h2>Menu management</h2><p className="workspace-intro">Add meals, update descriptions and prices, change pictures, or organise the categories.</p></div><span className="live-badge">{props.meals.length} listed meals</span></div><div className="menu-admin-columns"><section className="panel-card"><div className="panel-heading"><div><span className="eyebrow">CATEGORIES</span><h3>Organise the menu</h3></div></div><form className="inline-add-form" onSubmit={props.onAddCategory}><Input value={props.categoryDraft} onChange={(event) => props.setCategoryDraft(event.currentTarget.value)} maxLength={80} minLength={2} required placeholder="New category name" /><Button type="submit" size="sm"><Plus size={15} />Add</Button></form>{props.categories.map((category) => <div className="category-admin-row" key={category.id}><span>{category.name}</span><div><Button type="button" size="icon-sm" variant="ghost" aria-label={`Edit ${category.name}`} onClick={() => void props.onEditCategory(category)}><Pencil size={15} /></Button><Button type="button" size="icon-sm" variant="ghost" aria-label={`Delete ${category.name}`} onClick={() => void props.onRemoveCategory(category)}><Trash2 size={15} /></Button></div></div>)}</section><section className="panel-card new-meal-panel"><div className="panel-heading"><div><span className="eyebrow">ADD TO THE TABLE</span><h3>New meal</h3></div></div><form className="stacked-form" onSubmit={props.onAddMeal}><label>Meal name<Input value={props.mealDraft.name} onChange={(event) => props.setMealDraft({ ...props.mealDraft, name: event.currentTarget.value })} maxLength={100} required placeholder="A name customers know" /></label><label>Description<Textarea value={props.mealDraft.description} onChange={(event) => props.setMealDraft({ ...props.mealDraft, description: event.currentTarget.value })} maxLength={600} rows={2} placeholder="What's in it?" /></label><label>Price (R)<Input type="number" inputMode="decimal" min="0" max="100000" step="0.01" value={props.mealDraft.price} onChange={(event) => props.setMealDraft({ ...props.mealDraft, price: event.currentTarget.value })} required placeholder="0.00" /></label><label>Category<Select value={props.mealDraft.category_id || "none"} onValueChange={(categoryId) => props.setMealDraft({ ...props.mealDraft, category_id: categoryId === "none" ? "" : categoryId })}><SelectTrigger aria-label="Meal category"><SelectValue placeholder="Choose a category" /></SelectTrigger><SelectContent><SelectItem value="none">Choose a category</SelectItem>{props.categories.map((category) => <SelectItem value={category.id} key={category.id}>{category.name}</SelectItem>)}</SelectContent></Select></label><Button type="submit" disabled={props.categories.length === 0}><Plus size={15} />Add meal</Button></form></section></div><div className="meal-admin-list">{props.meals.map((meal) => <article className="meal-admin-card" key={meal.id}>{meal.image_url ? <img src={meal.image_url} width="96" height="82" loading="lazy" alt="" /> : <div className="meal-admin-icon"><UtensilsCrossed size={20} /></div>}{props.editingMeal === meal.id ? <div className="meal-edit-fields"><Input aria-label={`${meal.name} name`} value={props.mealDraft.name} onChange={(event) => props.setMealDraft({ ...props.mealDraft, name: event.currentTarget.value })} maxLength={100} /><Textarea aria-label={`${meal.name} description`} value={props.mealDraft.description} onChange={(event) => props.setMealDraft({ ...props.mealDraft, description: event.currentTarget.value })} maxLength={600} rows={2} /><Input aria-label={`${meal.name} price`} type="number" min="0" step="0.01" value={props.mealDraft.price} onChange={(event) => props.setMealDraft({ ...props.mealDraft, price: event.currentTarget.value })} /><Select value={props.mealDraft.category_id || "none"} onValueChange={(categoryId) => props.setMealDraft({ ...props.mealDraft, category_id: categoryId === "none" ? "" : categoryId })}><SelectTrigger aria-label={`${meal.name} category`}><SelectValue placeholder="Choose a category" /></SelectTrigger><SelectContent>{props.categories.map((category) => <SelectItem value={category.id} key={category.id}>{category.name}</SelectItem>)}</SelectContent></Select><div className="meal-action-row"><Button type="button" size="sm" onClick={() => void props.onSaveMeal(meal)}>Save changes</Button><Button type="button" variant="ghost" size="sm" onClick={() => props.setEditingMeal(null)}>Cancel</Button></div></div> : <><div className="meal-admin-description"><div className="meal-admin-top"><div><strong>{meal.name}</strong><span>{props.categories.find((category) => category.id === meal.category_id)?.name}</span></div><b>{money(meal.price)}</b></div><p>{meal.description || "No description yet."}</p></div><div className="meal-actions"><label className="picture-upload-button"><ImagePlus size={15} /><span>{meal.image_path ? "Change picture" : "Add picture"}</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void props.onUploadPicture(meal, event)} /></label><Button type="button" size="icon-sm" variant="ghost" aria-label={`Edit ${meal.name}`} onClick={() => { props.setEditingMeal(meal.id); props.setMealDraft({ name: meal.name, description: meal.description, price: meal.price.toFixed(2), category_id: meal.category_id }); }}><Pencil size={15} /></Button><Button type="button" size="icon-sm" variant="ghost" aria-label={`Delete ${meal.name}`} onClick={() => void props.onRemoveMeal(meal)}><Trash2 size={15} /></Button></div></>}</article>)}</div></>}

        {props.activeTab === "drivers" && <><div className="workspace-title-row"><div><p className="eyebrow">A SMALL, TRUSTED TEAM</p><h2>Driver access</h2><p className="workspace-intro">Only kitchen administrators can invite a driver. The invitation works once and must be accepted by the matching email address.</p></div><span className="role-badge admin-badge"><ShieldCheck size={14} />Admin only</span></div><div className="driver-invite-layout"><section className="panel-card"><div className="panel-heading"><div><span className="eyebrow">NEW INVITATION</span><h3>Onboard a driver</h3></div><div className="panel-round-icon"><UserPlus size={18} /></div></div><form className="stacked-form" onSubmit={props.onInviteDriver}><label>Driver email address<Input type="email" autoComplete="email" maxLength={255} value={props.inviteDraft} onChange={(event) => props.setInviteDraft(event.currentTarget.value)} required placeholder="driver@example.com" /></label><Button type="submit"><UserPlus size={15} />Create driver invitation</Button></form>{props.inviteLink && <div className="invite-link-card"><div><strong>Private invitation link</strong><span>Send this link only to the invited email address. It expires after seven days.</span></div><Button type="button" variant="outline" onClick={() => void props.onCopyInvite()}><Copy size={15} />Copy link</Button></div>}</section><section className="panel-card driver-directory"><div className="panel-heading"><div><span className="eyebrow">DELIVERY TEAM</span><h3>Onboarded drivers</h3></div><span className="menu-count">{props.drivers.length} drivers</span></div>{props.drivers.length === 0 ? <EmptyState icon={Bike} title="No drivers yet" description="Create an invitation and share it with your first driver." /> : props.drivers.map((driver) => <div className="driver-row" key={driver.id}><span className="driver-avatar">{(driver.display_name || "D").charAt(0).toUpperCase()}</span><div><strong>{driver.display_name || "Delivery driver"}</strong><span>{driver.phone || "Phone not added"}</span></div><span className="driver-ready"><Check size={12} />Active</span></div>)}</section></div></>}

        {props.activeTab === "history" && <><div className="workspace-title-row"><div><p className="eyebrow">EVERY HANDOVER MATTERS</p><h2>Delivery history</h2><p className="workspace-intro">See when each delivery left the kitchen and when the customer received it.</p></div><span className="live-badge"><span />Saved order records</span></div><div className="history-table-wrap"><table className="history-table"><thead><tr><th>Order</th><th>Status</th><th>Fulfilment</th><th>Total</th><th>Picked up</th><th>Customer received</th></tr></thead><tbody>{props.orders.length === 0 ? <tr><td colSpan={6}>Delivery events will appear here after the first order.</td></tr> : props.orders.map((order) => <tr key={order.id}><td><strong>#{order.id.slice(0, 8).toUpperCase()}</strong><small>{shortDateTime(order.created_at)}</small></td><td><span className={`status-chip status-${order.status}`}>{orderLabel(order.status)}</span></td><td>{order.fulfillment}</td><td>{money(order.total)}</td><td>{shortDateTime(order.picked_up_at)}</td><td>{shortDateTime(order.customer_received_at)}</td></tr>)}</tbody></table></div><section className="history-mobile-list">{props.orders.map((order) => <div key={order.id} className="history-mobile-row"><div><strong>#{order.id.slice(0, 8).toUpperCase()}</strong><span>{orderLabel(order.status)} · {money(order.total)}</span></div><div><small>Picked up</small><span>{shortDateTime(order.picked_up_at)}</span></div><div><small>Received</small><span>{shortDateTime(order.customer_received_at)}</span></div></div>)}</section><p className="history-note"><Clock3 size={15} /> Pickup and customer receipt times are recorded against each order as they are confirmed.</p></>}
      </section>
    </div>
  </main>;
}

function DriverPanel({ orders, onStatus, driverName }: { orders: Order[]; onStatus: (orderId: string, next: Database["public"]["Enums"]["order_status"]) => Promise<void>; driverName: string }) {
  const activeDeliveries = orders.filter((order) => ["assigned", "picked_up"].includes(order.status));
  return <main className="workspace-view driver-view"><div className="workspace-heading"><div className="workspace-heading-icon driver-heading-icon"><Bike size={23} /></div><div><p className="eyebrow">YOUR DELIVERY WORKSPACE</p><h1>Good day, {driverName}</h1><p>Assigned deliveries and safe handovers.</p></div><span className="role-badge driver-badge">Driver</span></div><div className="driver-summary"><div><span>Assigned to you</span><strong>{activeDeliveries.length}</strong></div><div><span>Ready for collection</span><strong>{activeDeliveries.filter((order) => order.status === "assigned").length}</strong></div><div><span>Completed today</span><strong>{orders.filter((order) => order.status === "delivered").length}</strong></div></div><div className="workspace-title-row"><div><p className="eyebrow">YOUR ROUTE</p><h2>Active deliveries</h2></div><span className="live-badge">Secure order details</span></div>{activeDeliveries.length === 0 ? <EmptyState icon={Truck} title="No deliveries assigned" description="The kitchen team will add your next order here." /> : <div className="driver-delivery-list">{activeDeliveries.map((order) => <article className="driver-delivery-card" key={order.id}><div className="driver-card-header"><div><span className="order-number">ORDER #{order.id.slice(0, 8).toUpperCase()}</span><h3>{order.recipient_name}</h3></div><span className={`status-chip status-${order.status}`}>{orderLabel(order.status)}</span></div><div className="delivery-details"><div><MapPin size={16} /><span>{order.delivery_address || "Collection order — no delivery address"}</span></div><div><Phone size={16} /><a href={`tel:${encodeURIComponent(order.recipient_phone)}`}>{order.recipient_phone}</a></div><div><CircleDollarSign size={16} /><span>{money(order.total)} · cash on delivery</span></div></div><div className="delivery-timeline"><span className={order.picked_up_at ? "timeline-dot complete" : "timeline-dot"} /><div><strong>Collected from kitchen</strong><span>{shortDateTime(order.picked_up_at)}</span></div><span className={order.customer_received_at ? "timeline-dot complete" : "timeline-dot"} /><div><strong>Received by customer</strong><span>{shortDateTime(order.customer_received_at)}</span></div></div>{order.status === "assigned" ? <Button onClick={() => void onStatus(order.id, "picked_up")}><PackageCheck size={16} />Confirm collection from kitchen</Button> : <Button onClick={() => void onStatus(order.id, "delivered")}><Check size={16} />Confirm customer received order</Button>}</article>)}</div>}<div className="driver-security-note"><LockKeyhole size={16} /><span>You can see only orders assigned to your driver account. Your collection and delivery times are recorded when you confirm each handover.</span></div></main>;
}

function AdminOrderCard({ order, drivers, onStatus, onAssign }: { order: Order; drivers: ProfileRow[]; onStatus: (orderId: string, next: Database["public"]["Enums"]["order_status"]) => Promise<void>; onAssign: (orderId: string, driverId: string) => Promise<void> }) {
  const nextStatus: Partial<Record<Order["status"], Database["public"]["Enums"]["order_status"]>> = {
    pending: "confirmed",
    confirmed: "preparing",
    preparing: "ready",
  };
  return <article className="kitchen-order-card"><div className="kitchen-card-heading"><div><span className="order-number">ORDER #{order.id.slice(0, 8).toUpperCase()}</span><h3>{order.recipient_name}</h3></div><span className={`status-chip status-${order.status}`}>{orderLabel(order.status)}</span></div><div className="kitchen-order-info"><span><span className="order-info-label">Type</span>{order.fulfillment}</span><span><span className="order-info-label">Placed</span>{shortDateTime(order.created_at)}</span><strong>{money(order.total)} <small>cash on delivery</small></strong></div>{order.fulfillment === "delivery" && order.status === "ready" && <div className="driver-assignment"><span>Assign delivery</span>{drivers.length === 0 ? <small>Onboard a driver before assigning orders.</small> : <div className="driver-assignment-buttons">{drivers.map((driver) => <Button key={driver.id} type="button" variant="outline" size="sm" onClick={() => void onAssign(order.id, driver.id)}><Bike size={14} />{driver.display_name || "Driver"}</Button>)}</div>}</div>}{nextStatus[order.status] && <Button type="button" onClick={() => void onStatus(order.id, nextStatus[order.status] ?? "confirmed")}><ChefHat size={15} />Move to {orderLabel(nextStatus[order.status] ?? "confirmed")}</Button>}{order.fulfillment === "collection" && order.status === "ready" && <Button type="button" onClick={() => void onStatus(order.id, "delivered")}><Check size={15} />Confirm handed to customer</Button>}{order.status === "assigned" && <div className="order-milestone"><Truck size={15} /><span>Assigned to driver · collected at {shortDateTime(order.picked_up_at)}</span></div>}{order.status === "delivered" && <div className="order-milestone"><PackageCheck size={15} /><span>Customer received order at {shortDateTime(order.customer_received_at)}</span></div>}</article>;
}

function CustomerOrderCard({ order }: { order: Order }) {
  return <article className="customer-order-card"><span className="customer-order-icon"><PackageCheck size={19} /></span><div className="customer-order-copy"><strong>Order #{order.id.slice(0, 8).toUpperCase()}</strong><span>{shortDateTime(order.created_at)} · {order.fulfillment}</span></div><span className={`status-chip status-${order.status}`}>{orderLabel(order.status)}</span><strong className="customer-order-price">{money(order.total)}</strong>{order.fulfillment === "delivery" && <div className="customer-order-time">{order.picked_up_at ? <span><Truck size={13} />Collected {shortDateTime(order.picked_up_at)}</span> : <span><Clock3 size={13} />Waiting for collection</span>}{order.customer_received_at && <span><Check size={13} />Received {shortDateTime(order.customer_received_at)}</span>}</div>}</article>;
}

function CompactOrder({ order }: { order: Order }) {
  return <div className="compact-order"><div className="compact-order-icon"><ShoppingBag size={16} /></div><div className="compact-order-copy"><strong>#{order.id.slice(0, 8).toUpperCase()} · {order.recipient_name}</strong><span>{order.fulfillment} · {shortDateTime(order.created_at)}</span></div><strong>{money(order.total)}</strong><span className={`status-chip status-${order.status}`}>{orderLabel(order.status)}</span></div>;
}

function MetricCard({ label, value, helper, icon: Icon }: { label: string; value: string; helper: string; icon: typeof LayoutDashboard }) {
  return <article className="metric-card"><span className="metric-icon"><Icon size={18} /></span><span className="metric-label">{label}</span><strong>{value}</strong><small>{helper}</small><ArrowDownRight className="metric-mark" size={17} /></article>;
}

function EmptyState({ icon: Icon, title, description }: { icon: typeof LayoutDashboard; title: string; description: string }) {
  return <div className="empty-state"><span><Icon size={23} /></span><strong>{title}</strong><p>{description}</p></div>;
}

function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>;
}

function SparkleMark() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M12 2.4 14.2 9.8 21.6 12l-7.4 2.2-2.2 7.4-2.2-7.4L2.4 12l7.4-2.2L12 2.4Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="m19.4 2 .8 2.8L23 5.6l-2.8.8-.8 2.8-.8-2.8-2.8-.8 2.8-.8.8-2.8Z" fill="currentColor"/></svg>;
}

function roleName(role: Role) {
  if (role === "admin") return "Kitchen administrator";
  if (role === "driver") return "Delivery driver";
  return "Customer";
}

function errorMessage(error: unknown) {
  if (!(error instanceof Error)) return "Something went wrong. Please try again.";
  if (error.message.includes("duplicate key")) return "An item with that name already exists.";
  return error.message;
}

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function bytesToBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}