import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { getMenuImageUrls } from "@/lib/menu-images.functions";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import type { Database } from "@/integrations/supabase/types";
import { deliveryMinimumError } from "@/lib/delivery-utils";
import { callShop, type DeliveryQuote } from "@/lib/shop-api";
import { z } from "zod";
import { calculateCartSummary, calculateCheckoutTotalCents } from "@/lib/ordering-utils";
import { fetchOrderingRecords } from "@/components/rekaofela-order-data";
import { useRekaofelaMenuManagement } from "@/components/rekaofela-menu-management";
import { useOrderAlerts } from "@/hooks/use-order-alerts";
import { selectCategoryMeals } from "@/components/rekaofela-menu-selection";
import {
  bytesToBase64Url, canOpenWorkspace, errorMessage, formText, hashToken, orderLabel,
  type AdminTab, type AuthMode, type Category, type Meal, type Modal,
  type Order, type Panel, type Person, type ProfileRow, type Reservation, type Role,
} from "@/components/rekaofela-model";

export function useRekaofelaController() {

  const queryClient = useQueryClient();
  const router = useRouter();
  const fetchMenuImageUrls = useServerFn(getMenuImageUrls);
  const [categories, setCategories] = useState<Category[]>([]);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [person, setPerson] = useState<Person | null>(null);
  const [canManageStaff, setCanManageStaff] = useState(false);
  const orderAlerts = useOrderAlerts(person?.id);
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
  const [inviteDraft, setInviteDraft] = useState("");
  const [inviteLink, setInviteLink] = useState("");

  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryQuote, setDeliveryQuote] = useState<DeliveryQuote | null>(null);
  const [paymentProvider, setPaymentProvider] = useState<"cash_on_delivery" | "yoco">("cash_on_delivery");
  const onlinePaymentsQuery = useQuery({
    queryKey: ["online-payments-available"],
    queryFn: async () => {
      const result = await supabase.rpc("online_payments_available");
      if (result.error) throw new Error("Payment options could not load.");
      return result.data;
    },
    staleTime: 60000,
  });
  const onlinePaymentsAvailable = onlinePaymentsQuery.data === true;
  const deliveryFee = fulfillment === "delivery" ? deliveryQuote?.fee ?? 0 : 0;
  const cartSummary = useMemo(() => calculateCartSummary(meals, cart), [meals, cart]);
  const cartTotalCents = calculateCheckoutTotalCents(
    cartSummary.totalCents,
    fulfillment,
    Math.round(deliveryFee * 100),
  );
  const deliveryError = fulfillment === "delivery"
    ? !deliveryQuote ? "Choose your address from the suggestions to see the delivery fee." : deliveryMinimumError(cartSummary.totalCents, deliveryFee)
    : "";
  const mealById = useMemo(() => new Map(meals.map((meal) => [meal.id, meal])), [meals]);
  const selectedMeals = useMemo(
    () => selectCategoryMeals(meals, categories, categoryId),
    [meals, categories, categoryId],
  );
  const visibleMeals = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return selectedMeals;
    return selectedMeals.filter((meal) =>
      `${meal.name} ${meal.description}`.toLocaleLowerCase().includes(term),
    );
  }, [selectedMeals, search]);

  const refreshMenu = useCallback(async () => {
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
    const imageUrls = await fetchMenuImageUrls().catch((): Record<string, string> => ({}));
    const withImages = menuItems.map((meal) => {
      const imageUrl = imageUrls[meal.id];
      return imageUrl ? { ...meal, image_url: imageUrl } : meal;
    });
    setCategories(categoryResult.data ?? []);
    setMeals(withImages);
    setLoadingMenu(false);
  }, [fetchMenuImageUrls]);

  const refreshPerson = useCallback(async () => {
    const { data, error: userError } = await supabase.auth.getUser();
    if (userError || !data.user) {
      setPerson(null);
      setCanManageStaff(false);
      return;
    }
    const [roleResult, profileResult, managerResult] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", data.user.id).maybeSingle(),
      supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle(),
      supabase.rpc("is_staff_manager"),
    ]);
    if (roleResult.error || profileResult.error) {
      setPerson(null);
      setCanManageStaff(false);
      setError("Your account details could not load. Please sign out and back in.");
      return;
    }
    const profile = profileResult.data;
    setCanManageStaff(!managerResult.error && managerResult.data === true);
    setPerson({
      id: data.user.id,
      email: data.user.email ?? "",
      role: roleResult.data?.role ?? "customer",
      displayName: profile?.display_name || data.user.email?.split("@")[0] || "Customer",
      phone: profile?.phone || (typeof data.user.user_metadata["phone"] === "string" ? data.user.user_metadata["phone"] : ""),
    });
    if (profile) {
      setProfileDraft({
        displayName: profile.display_name,
        phone: profile.phone || (typeof data.user.user_metadata["phone"] === "string" ? data.user.user_metadata["phone"] : ""),
      });
    }
  }, []);

  useEffect(() => {
    const outcome = new URLSearchParams(window.location.search).get("payment");
    if (!outcome) return;
    if (outcome === "success") setNotice("Thank you. Your payment is being confirmed and will show under Recent orders shortly.");
    else setError(outcome === "cancelled" ? "Payment was cancelled. Your order is saved; use Pay now under Recent orders to finish." : "The payment did not go through. Use Pay now under Recent orders to try again.");
    window.history.replaceState({}, "", window.location.pathname);
  }, []);

  const refreshOperationalData = useCallback(async (role: Role) => {
    try {
      const records = await fetchOrderingRecords(role, person?.id ?? "");
      if (records.customerOrders) setCustomerOrders(records.customerOrders);
      if (records.orders) setOrders(records.orders);
      if (records.drivers) setDrivers(records.drivers);
      if (records.reservations) setReservations(records.reservations);
    } catch (loadError) {
      setError(errorMessage(loadError));
    }
  }, [person?.id]);

  useEffect(() => {
    void refreshMenu();
    void refreshPerson();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setPerson(null);
        setCanManageStaff(false);
        setPanel("customer");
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
    const inviteToken = new URLSearchParams(window.location.search).get("invite") ||
      window.sessionStorage.getItem("rekaofela_driver_invite");
    if (inviteToken && /^[A-Za-z0-9_-]{32,100}$/.test(inviteToken)) {
      setDriverInviteToken(inviteToken);
      window.sessionStorage.setItem("rekaofela_driver_invite", inviteToken);
      setAuthMode("create-account");
      setModal("account");
      setNotice("You are joining the delivery team. Use the email address on your invitation.");
    }
    return () => data.subscription.unsubscribe();
  }, [queryClient, router, refreshMenu, refreshPerson]);

  const personId = person?.id;
  const personRole = person?.role;
  useEffect(() => {
    if (!canOpenWorkspace(personRole, panel)) setPanel("customer");
  }, [personRole, panel]);
  useEffect(() => {
    const refresh = () => { void refreshPerson(); };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refreshPerson]);
  useEffect(() => {
    if (personRole) void refreshOperationalData(personRole);
  }, [personId, personRole, refreshOperationalData]);

  useEffect(() => {
    if (!personId || personRole !== "customer" || !driverInviteToken || inviteAttemptedFor.current === personId) return;
    inviteAttemptedFor.current = personId;
    void (async () => {
      const tokenHash = await hashToken(driverInviteToken);
      const { error: inviteError } = await supabase.rpc("redeem_driver_invite", { p_token_hash: tokenHash });
      if (inviteError) {
        setError(errorMessage(inviteError));
        return;
      }
      setDriverInviteToken("");
      window.sessionStorage.removeItem("rekaofela_driver_invite");
      window.history.replaceState({}, "", window.location.pathname);
      setModal(null);
      setNotice("Driver account activated. Welcome to the delivery team.");
      await refreshPerson();
    })();
  }, [personId, personRole, driverInviteToken, refreshPerson]);

  useEffect(() => {
    if (!personId || !personRole) return;
    let refreshTimer: number | undefined;
    const filter = personRole === "customer"
      ? `customer_id=eq.${personId}`
      : personRole === "driver"
        ? `assigned_driver_id=eq.${personId}`
        : null;
    const channel = supabase.channel(`orders-${personId}-${crypto.randomUUID()}`);
    const queueRefresh = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        refreshTimer = undefined;
        void refreshOperationalData(personRole);
      }, 250);
    };
    channel
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "orders",
        ...(filter ? { filter } : {}),
      }, queueRefresh)
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "orders",
        ...(filter ? { filter } : {}),
      }, queueRefresh);
    if (personRole === "driver") {
      channel.on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "orders",
        filter: `customer_id=eq.${personId}`,
      }, queueRefresh);
    }
    channel.subscribe();
    return () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer);
      void supabase.removeChannel(channel);
    };
  }, [personId, personRole, refreshOperationalData]);

  const beginOperation = () => {
    setError("");
    setNotice("");
  };

  async function handleAccountSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    beginOperation();
    setBusy(true);
    const formData = new FormData(event.currentTarget);
    const email = formText(formData, "email").trim().toLowerCase();
    const password = formText(formData, "password");
    const displayName = formText(formData, "displayName").trim();
    const phone = formText(formData, "phone").trim();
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

  async function handleSocialLogin(provider: "google") {
    beginOperation();
    if (driverInviteToken) window.sessionStorage.setItem("rekaofela_driver_invite", driverInviteToken);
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

  async function startOnlinePayment(orderId: string) {
    try {
      const checkout = z.object({ redirectUrl: z.url() }).parse(await callShop("yoco-checkout", { orderId }));
      window.location.assign(checkout.redirectUrl);
      return true;
    } catch (paymentError) {
      setError(`Your order is saved, but the payment page could not open. ${paymentError instanceof Error ? paymentError.message : ""} Use Pay now under Recent orders to try again.`);
      setBusy(false);
      return false;
    }
  }

  async function handleCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!person) {
      setModal("account");
      setAuthMode("sign-in");
      setNotice("Sign in or create an account to place your order.");
      return;
    }
    if (deliveryError) { setError(deliveryError); return; }
    const items = Object.entries(cart)
      .filter(([, quantity]) => quantity > 0)
      .map(([menuItemId, quantity]) => ({ menu_item_id: menuItemId, quantity }));
    const orderFulfillment = fulfillment;
    beginOperation();
    setBusy(true);
    const formData = new FormData(event.currentTarget);
    const provider = onlinePaymentsAvailable ? paymentProvider : "cash_on_delivery";
    const checkoutInput: Database["public"]["Functions"]["create_distance_order"]["Args"] = {
      p_items: items,
      p_fulfillment: orderFulfillment,
      p_recipient_name: formText(formData, "recipientName").trim(),
      p_recipient_phone: formText(formData, "recipientPhone").trim(),
      p_delivery_instructions: formText(formData, "deliveryInstructions").trim(),
      p_payment_provider: provider,
      // Collection orders carry no delivery quote; the placeholder is ignored for them.
      p_quote_id: orderFulfillment === "delivery" && deliveryQuote ? deliveryQuote.id : "00000000-0000-0000-0000-000000000000",
    };
    const result = await supabase.rpc("create_distance_order", checkoutInput);
    if (result.error) setError(result.error.message);
    else {
      setCart({});
      setFulfillment("delivery");
      setDeliveryQuote(null);
      setDeliveryAddress("");
      setModal(null);
      setPanel("customer");
      if (provider === "yoco") {
        const paid = await startOnlinePayment(result.data);
        if (paid) return;
      } else setNotice(`Order placed. Your order number is ${result.data.slice(0, 8).toUpperCase()}. ${orderFulfillment === "delivery" ? "Pay in cash when it arrives." : "Pay in cash when collecting."}`);
      await refreshOperationalData(person.role);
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
    const requestedAt = new Date(formText(formData, "requestedAt"));
    if (Number.isNaN(requestedAt.getTime())) {
      setError("Choose a valid reservation date and time.");
      return;
    }
    beginOperation();
    setBusy(true);
    const { error: reservationError } = await supabase.from("reservations").insert({
      customer_id: person.id,
      requested_at: requestedAt.toISOString(),
      guest_count: Number(formText(formData, "guestCount")),
      notes: formText(formData, "reservationNotes").trim(),
    });
    if (reservationError) setError(errorMessage(reservationError));
    else {
      setModal(null);
      setNotice("Your table request has been sent to the restaurant.");
      await refreshOperationalData(person.role);
    }
    setBusy(false);
  }

  const refreshAfterOperation = useCallback(async () => {
    await refreshMenu();
    if (person?.role) await refreshOperationalData(person.role);
  }, [person?.role, refreshMenu, refreshOperationalData]);

  const menuManagement = useRekaofelaMenuManagement({
    person,
    categories,
    setError,
    setNotice,
    refreshAfterOperation,
  });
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
    if (!person || !canManageStaff) return;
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
    try {
      await navigator.clipboard.writeText(inviteLink);
      setNotice("The driver invitation link has been copied.");
    } catch {
      setError("This browser could not copy the invitation. Please select and copy it manually.");
    }
  }

  async function assignStaffRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManageStaff) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const role = formText(values, "staffRole");
    if (role !== "admin" && role !== "driver" && role !== "customer") return;
    beginOperation();
    setBusy(true);
    const { error: assignmentError } = await supabase.rpc("assign_staff_role", {
      p_email: formText(values, "staffEmail").trim(), p_role: role,
    });
    if (assignmentError) setError(assignmentError.message);
    else {
      form.reset();
      setNotice("Staff access updated. Ask the person to refresh their app to see their assigned workspace.");
      await refreshOperationalData("admin");
    }
    setBusy(false);
  }

  async function updateReservationStatus(reservationId: string, status: Reservation["status"]) {
    beginOperation();
    const { error: updateError } = await supabase
      .from("reservations")
      .update({ status })
      .eq("id", reservationId);
    if (updateError) setError(errorMessage(updateError));
    else {
      setNotice(`Table request marked ${status}.`);
      await refreshOperationalData("admin");
    }
  }

  function chooseOperatorPanel(next: Panel) {
    if (!canOpenWorkspace(person?.role, next)) return;
    setPanel(next);
    if (next === "admin") setAdminTab("overview");
    setError("");
  }

  const isOperator = person?.role === "admin" || person?.role === "driver";
  return {
    deliveryAddress, setDeliveryAddress, deliveryQuote, setDeliveryQuote, deliveryFee, deliveryError,
    paymentProvider, setPaymentProvider, onlinePaymentsAvailable, startOnlinePayment,
    categories, meals, person, cart, setCart, cartSummary, cartTotalCents, mealById, categoryId, setCategoryId,
    search, setSearch, visibleMeals, fulfillment, setFulfillment, panel, setPanel, adminTab, setAdminTab,
    modal, setModal, authMode, setAuthMode, busy, notice, error, setNotice, setError, loadingMenu,
    customerOrders, orders, drivers, reservations, profileDraft, setProfileDraft, inviteDraft, setInviteDraft,
    inviteLink, isOperator, driverInviteToken, handleAccountSubmit, handleCheckout, handleReservation,
    handleProfileSave, handleInitialAdminClaim, handleSignOut, handleSocialLogin, inviteDriver,
    copyInvite, updateOrderStatus, assignDriver, orderAlerts, canManageStaff, assignStaffRole,
    ...menuManagement, updateReservationStatus, chooseOperatorPanel,
  };
}

export type ReKaofelaControllerModel = ReturnType<typeof useRekaofelaController>;
