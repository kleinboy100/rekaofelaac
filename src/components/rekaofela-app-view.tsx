import {
  ArrowRight, Bike, CalendarDays, Check, ChefHat, ChevronRight, CircleDollarSign, Clock3, CreditCard,
  LogOut, Minus, PackageCheck, Plus, Search, ShieldCheck, ShoppingBag, ShoppingCart,
  Truck, UserRound, UtensilsCrossed, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
// Bundled with the app so the logo loads on any host, not only on Lovable hosting.
import logoUrl from "@/assets/rekaofela-logo.jpg";
import { AdminPanel, CustomerOrderCard, DriverPanel, GoogleMark } from "@/components/rekaofela-workspaces";
import { money, roleName } from "@/components/rekaofela-model";
import { formatKilometres } from "@/lib/delivery-utils";
import type { ReKaofelaControllerModel } from "@/components/rekaofela-controller";
import { OrderAlerts } from "@/components/rekaofela-order-alerts";
import { DeliveryAddress } from "@/components/rekaofela-delivery-address";
import { FeaturedMeals } from "@/components/rekaofela-featured-meals";

export function RekaofelaAppView({ app }: { app: ReKaofelaControllerModel }) {
  const {
    categories, meals, person, cart, setCart, cartSummary, cartTotalCents, mealById, categoryId,
    setCategoryId, search, setSearch, visibleMeals, fulfillment, setFulfillment, panel,
    setPanel, adminTab, setAdminTab, modal, setModal, authMode, setAuthMode, busy, notice,
    error, setNotice, setError, loadingMenu, customerOrders, orders, drivers, reservations,
    profileDraft, setProfileDraft, mealDraft, setMealDraft, editingMeal, setEditingMeal,
    categoryDraft, setCategoryDraft, inviteDraft, setInviteDraft, inviteLink, isOperator,
    driverInviteToken, handleAccountSubmit, handleCheckout, handleReservation, handleProfileSave,
    handleInitialAdminClaim, handleSignOut, handleSocialLogin, inviteDriver, copyInvite,
    updateOrderStatus, assignDriver, addMenuItem, saveMenuItem, removeMenuItem, uploadMealPicture,
    addCategory, editCategoryName, removeCategory, removeMealPicture, updateReservationStatus,
    chooseOperatorPanel,
  } = app;
  return (
    <div className="rekaofela-app">
      <header className="site-header">
        <div className="header-inner">
          <a className="brand-lockup" href="#home" onClick={() => setPanel("customer")}>
            <img className="brand-logo" src={logoUrl} alt="Re Kaofela African Cuisine" width="64" height="64" fetchPriority="high" />
            <span className="brand-copy">
              <span className="brand-name">Re Kaofela</span>
              <span className="brand-kicker">AFRICAN CUISINE</span>
            </span>
          </a>
          <nav className="desktop-nav" aria-label="Main navigation">
            <button type="button" className={panel === "customer" ? "nav-link nav-link-active" : "nav-link"} onClick={() => setPanel("customer")}>Menu</button>
            {person && <button type="button" className="nav-link" onClick={() => { setPanel(person.role === "admin" ? "admin" : person.role === "driver" ? "driver" : "customer"); }}>{person.role === "customer" ? "My orders" : "My workspace"}</button>}
            {person?.role === "driver" && <button type="button" className={panel === "driver" ? "nav-link nav-link-active" : "nav-link"} onClick={() => chooseOperatorPanel("driver")}>Driver view</button>}
            {person?.role === "admin" && <button type="button" className={panel === "admin" ? "nav-link nav-link-active" : "nav-link"} onClick={() => chooseOperatorPanel("admin")}>Kitchen & admin</button>}
          </nav>
          <div className="header-actions">
            {person && <OrderAlerts alerts={app.orderAlerts} />}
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
        <button type="button" className="reservation-banner" onClick={() => setModal("reservation")}>
          <span className="reservation-icon"><CalendarDays size={23} /></span>
          <span className="reservation-copy"><strong>Book a table</strong><small>Plan a visit with friends and family</small></span>
          <span className="reservation-cta">Request a table <ArrowRight size={17} /></span>
        </button>

        <section className="fulfillment-switch" aria-label="Choose an order type">
          <button type="button" className={fulfillment === "delivery" ? "fulfillment-option is-selected" : "fulfillment-option"} onClick={() => setFulfillment("delivery")}><Truck size={16} />Delivery</button>
          <button type="button" className={fulfillment === "collection" ? "fulfillment-option is-selected" : "fulfillment-option"} onClick={() => setFulfillment("collection")}><ShoppingBag size={16} />Collection</button>
        </section>

        <FeaturedMeals meals={meals} onAdd={(meal) => { setCart((items) => ({ ...items, [meal.id]: (items[meal.id] ?? 0) + 1 })); setNotice(`${meal.name} added to your cart.`); }} />

        <section className="menu-toolbar" aria-label="Menu categories and search">
          <div className="category-strip">
            <button type="button" className={categoryId === "all" ? "category-pill category-active" : "category-pill"} onClick={() => setCategoryId("all")}><UtensilsCrossed size={14} />All menu</button>
            {categories.map((category) => <button key={category.id} type="button" className={categoryId === category.id ? "category-pill category-active" : "category-pill"} onClick={() => setCategoryId(category.id)}>{category.name}</button>)}
          </div>
          <label className="search-box"><Search size={17} /><span className="sr-only">Search meals</span><input id="menu-search" value={search} onChange={(event) => setSearch(event.currentTarget.value)} placeholder="Find something delicious" maxLength={80} /></label>
        </section>

        <section id="menu" className="menu-section">
          <div className="section-heading"><div><p className="eyebrow">Made for sharing</p><h2>{categoryId === "all" ? "The menu" : categories.find((category) => category.id === categoryId)?.name}</h2></div><span className="menu-count">{visibleMeals.length} items</span></div>
          {loadingMenu ? <div className="menu-empty"><span className="loader-dot" />Preparing the menu…</div> : visibleMeals.length === 0 ? <div className="menu-empty"><UtensilsCrossed /><strong>Nothing found</strong><span>Try a different search or category.</span></div> : <div className="meal-grid">{visibleMeals.map((meal) => <article className="meal-card" key={meal.id}>
            {meal.image_url ? <img className="meal-photo" src={meal.image_url} alt={meal.name} loading="lazy" width="160" height="132" /> : <div className="meal-symbol" aria-hidden="true"><UtensilsCrossed size={24} /><span>REKAOFELA</span></div>}
            <div className="meal-copy"><div className="meal-card-top"><span className="meal-category-name">{categories.find((category) => category.id === meal.category_id)?.name}</span>{meal.is_featured && <span className="featured-tag">House favourite</span>}</div><h3>{meal.name}</h3>{meal.description && <p className="meal-description">{meal.description}</p>}<div className="meal-card-bottom"><strong>{money(meal.price)}</strong><Button size="sm" className="add-button" aria-label={`Add ${meal.name}`} onClick={() => { setCart((items) => ({ ...items, [meal.id]: (items[meal.id] ?? 0) + 1 })); setNotice(`${meal.name} added to your cart.`); }}><Plus size={15} />Add</Button></div></div>
          </article>)}</div>}
        </section>

        <section className="account-nudge"><span className="nudge-icon"><Clock3 size={20} /></span><div><strong>Your meals, all in one place</strong><span>Sign in to track an order and save your details for next time.</span></div><Button variant="outline" onClick={() => setModal(person ? "profile" : "account")}>{person ? "My account" : "Sign in"}<ChevronRight size={15} /></Button></section>

        {person && <section className="customer-orders" id="orders"><div className="section-heading"><div><p className="eyebrow">Your kitchen journey</p><h2>Recent orders</h2></div><span className="menu-count">{customerOrders.length} orders</span></div>{customerOrders.length === 0 ? <div className="empty-orders">Your order history will appear here after you place your first order.</div> : <div className="order-history-list">{customerOrders.map((order) => <CustomerOrderCard key={order.id} order={order} onPay={app.startOnlinePayment} />)}</div>}</section>}
      </main>}

      {panel === "admin" && person?.role === "admin" && <AdminPanel
        canManageStaff={app.canManageStaff} onAssignStaff={app.assignStaffRole} busy={busy}
        activeTab={adminTab} setActiveTab={setAdminTab} orders={orders} drivers={drivers} categories={categories} meals={meals} reservations={reservations}
        mealDraft={mealDraft} setMealDraft={setMealDraft} editingMeal={editingMeal} setEditingMeal={setEditingMeal}
        categoryDraft={categoryDraft} setCategoryDraft={setCategoryDraft} inviteDraft={inviteDraft} setInviteDraft={setInviteDraft} inviteLink={inviteLink}
        onInviteDriver={inviteDriver} onCopyInvite={copyInvite} onStatus={updateOrderStatus} onAssign={assignDriver}
        onAddMeal={addMenuItem} onSaveMeal={saveMenuItem} onRemoveMeal={removeMenuItem} onUploadPicture={uploadMealPicture}
        onAddCategory={addCategory} onEditCategory={editCategoryName} onRemoveCategory={removeCategory}
        onRemovePicture={removeMealPicture}
        onReservationStatus={updateReservationStatus}
      />}

      {panel === "driver" && person?.role === "driver" && <DriverPanel orders={orders} onStatus={updateOrderStatus} driverName={person.displayName} />}

      {isOperator && <nav className="operator-tabs" aria-label="Workspace"><button type="button" className={panel === "customer" ? "operator-tab selected" : "operator-tab"} onClick={() => setPanel("customer")}><ShoppingBag size={16} />Customer</button>{person?.role === "driver" && <button type="button" className={panel === "driver" ? "operator-tab selected" : "operator-tab"} onClick={() => chooseOperatorPanel("driver")}><Bike size={16} />Delivery route</button>}{person?.role === "admin" && <button type="button" className={panel === "admin" ? "operator-tab selected" : "operator-tab"} onClick={() => chooseOperatorPanel("admin")}><ShieldCheck size={16} />Kitchen & admin</button>}</nav>}

      <footer className="site-footer"><div className="footer-brand"><img src={logoUrl} alt="" width="32" height="32" /><span>Rekaofela African Cuisine</span></div><span>Good food brings us together.</span><button type="button" onClick={() => setModal("reservation")}><CalendarDays size={14} /> Table reservations</button></footer>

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
            <DialogHeader className="dialog-header-brand"><img src={logoUrl} alt="" width="54" height="54" /><span className="eyebrow">WELCOME TO OUR TABLE</span><DialogTitle>{authMode === "sign-in" ? "Good to see you again" : "Join the table"}</DialogTitle><DialogDescription>{driverInviteToken ? "Use the email address your administrator invited to join the delivery team." : "Sign in to order your favourites and keep track of every delivery."}</DialogDescription></DialogHeader>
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
            </div>
            <p className="auth-switch">{authMode === "sign-in" ? "New to Rekaofela?" : "Already have an account?"}<button type="button" onClick={() => { setAuthMode(authMode === "sign-in" ? "create-account" : "sign-in"); setError(""); }}>{authMode === "sign-in" ? "Create an account" : "Sign in"}</button></p>
          </>}

          {modal === "cart" && <>
            <DialogHeader><span className="eyebrow">ORDER SUMMARY</span><DialogTitle>Your basket</DialogTitle><DialogDescription>Everything is prepared fresh for your order.</DialogDescription></DialogHeader>
            {cartSummary.itemCount === 0 ? <div className="cart-empty"><ShoppingBag size={28} /><strong>Your basket is waiting</strong><span>Explore the menu and add your favourites.</span><Button variant="outline" onClick={() => setModal(null)}>Back to menu</Button></div> : <>
              <div className="checkout-fulfillment"><button type="button" className={fulfillment === "delivery" ? "checkout-choice active" : "checkout-choice"} onClick={() => setFulfillment("delivery")}><Truck size={17} /><span>Delivery</span></button><button type="button" className={fulfillment === "collection" ? "checkout-choice active" : "checkout-choice"} onClick={() => setFulfillment("collection")}><ShoppingBag size={17} /><span>Collection</span></button></div>
              <div className="cart-lines">{Object.entries(cart).map(([id, quantity]) => { const meal = mealById.get(id); if (!meal) return null; return <div key={id} className="cart-line"><div className="cart-line-copy"><strong>{meal.name}</strong><span>{money(meal.price)} each</span></div><div className="quantity-control"><button type="button" aria-label={`Remove one ${meal.name}`} onClick={() => setCart((items) => { const next = { ...items }; if ((next[id] ?? 0) <= 1) delete next[id]; else next[id] = (next[id] ?? 1) - 1; return next; })}><Minus size={13} /></button><span>{quantity}</span><button type="button" aria-label={`Add one ${meal.name}`} onClick={() => setCart((items) => ({ ...items, [id]: Math.min((items[id] ?? 0) + 1, 99) }))}><Plus size={13} /></button></div><strong>{money(meal.price * quantity)}</strong></div>; })}</div>
              <div className="cart-costs"><div><span>Meals</span><strong>{money(cartSummary.totalCents / 100)}</strong></div>{fulfillment === "delivery" && <div><span>Delivery fee{app.deliveryQuote ? ` · ${formatKilometres(app.deliveryQuote.distanceMeters)}` : ""}</span><strong>{app.deliveryQuote ? money(app.deliveryFee) : "Enter address"}</strong></div>}<div className="cart-total"><span>Order total</span><strong>{money(cartTotalCents / 100)}{fulfillment === "delivery" && !app.deliveryQuote ? " + delivery" : ""}</strong></div></div>
              {app.onlinePaymentsAvailable && <div className="checkout-fulfillment" role="group" aria-label="Payment method"><button type="button" aria-pressed={app.paymentProvider === "cash_on_delivery"} className={app.paymentProvider === "cash_on_delivery" ? "checkout-choice active" : "checkout-choice"} onClick={() => app.setPaymentProvider("cash_on_delivery")}><CircleDollarSign size={17} /><span>Pay cash</span></button><button type="button" aria-pressed={app.paymentProvider === "yoco"} className={app.paymentProvider === "yoco" ? "checkout-choice active" : "checkout-choice"} onClick={() => app.setPaymentProvider("yoco")}><CreditCard size={17} /><span>Pay online</span></button></div>}
              <p className="payment-note"><CircleDollarSign size={17} />{app.onlinePaymentsAvailable && app.paymentProvider === "yoco" ? "Pay securely online with Yoco after placing your order." : fulfillment === "delivery" ? "Cash on delivery." : "Pay in cash when collecting."} {fulfillment === "delivery" ? "Delivery is R9 per km from the restaurant." : "Collection has no delivery charge."}</p>
              <form className="stacked-form checkout-form" onSubmit={handleCheckout}>
                <label>Name for the order<Input name="recipientName" autoComplete="name" maxLength={100} defaultValue={person?.displayName ?? ""} required placeholder="Full name" /></label>
                <label>Contact number<Input name="recipientPhone" autoComplete="tel" type="tel" maxLength={32} defaultValue={person?.phone ?? ""} required placeholder="Phone number" /></label>
                {fulfillment === "delivery" && <><DeliveryAddress address={app.deliveryAddress} onAddress={app.setDeliveryAddress} quote={app.deliveryQuote} onQuote={app.setDeliveryQuote} signedIn={!!person} /><label>Delivery notes <span className="optional-label">(optional)</span><Textarea name="deliveryInstructions" maxLength={1000} rows={2} placeholder="Gate code, directions, or a note for the driver" /></label></>}
                {fulfillment === "delivery" && <p className={app.deliveryError ? "inline-error" : "delivery-help"} role="status">{app.deliveryError || "Delivery fees above R50 require at least R150.00 in meals, excluding delivery."}</p>}
                {!person && <p className="sign-in-hint">You will sign in or create an account before placing this order.</p>}
                {error && <p className="inline-error" role="alert">{error}</p>}
                <Button className="form-submit" type="submit" disabled={busy || (!!person && !!app.deliveryError)}>{!person ? "Continue to sign in" : app.onlinePaymentsAvailable && app.paymentProvider === "yoco" ? "Place order and pay" : "Place order"}<ArrowRight size={16} /></Button>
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
