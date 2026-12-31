import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { money } from "@/components/rekaofela-model";
import { formatKilometres } from "@/lib/delivery-utils";
import { AddressSuggestions, callShop, DeliveryQuote, type AddressSuggestion } from "@/lib/shop-api";

export function DeliveryAddress({ address, onAddress, quote, onQuote, signedIn }: {
  address: string; onAddress: (value: string) => void;
  quote: DeliveryQuote | null; onQuote: (quote: DeliveryQuote | null) => void; signedIn: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(address.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [address]);
  const searching = signedIn && !quote && term.length >= 3;
  const suggestions = useQuery({
    queryKey: ["address-search", term],
    queryFn: async () => AddressSuggestions.parse(await callShop(`address-search?q=${encodeURIComponent(term)}`)).suggestions,
    enabled: searching,
    staleTime: 300000,
    retry: false,
  });
  const pricing = useMutation({
    mutationFn: async (suggestion: AddressSuggestion) => DeliveryQuote.parse(await callShop("delivery-quote", {
      address: suggestion.label, longitude: suggestion.longitude, latitude: suggestion.latitude,
    })),
    onSuccess: (result) => onQuote(result),
  });
  function choose(suggestion: AddressSuggestion) {
    onAddress(suggestion.label);
    setFocused(false);
    pricing.mutate(suggestion);
  }
  const rows = searching ? suggestions.data ?? [] : [];
  return <div className="delivery-address-fields" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <label htmlFor="delivery-address">Delivery address</label>
    <Input id="delivery-address" name="deliveryAddress" autoComplete="off" value={address}
      onChange={(event) => { onAddress(event.target.value); onQuote(null); pricing.reset(); setFocused(true); }}
      onFocus={() => setFocused(true)} maxLength={500} required
      placeholder="Start typing your street address" aria-describedby="delivery-address-help" />
    {focused && rows.length > 0 && <div className="delivery-suggestions" aria-label="Address suggestions">
      {rows.map((suggestion) => <button key={`${suggestion.label}-${suggestion.longitude}-${suggestion.latitude}`} type="button"
        onMouseDown={(event) => event.preventDefault()} onClick={() => choose(suggestion)}>
        <span><MapPin size={13} aria-hidden="true" /> {suggestion.label}</span>
      </button>)}
    </div>}
    {!signedIn && <p id="delivery-address-help" className="delivery-help">Sign in to look up your address and see the delivery price.</p>}
    {signedIn && !quote && <p id="delivery-address-help" className="delivery-help" role="status">
      {pricing.isPending ? "Working out your delivery distance…"
        : suggestions.isFetching ? "Looking up addresses…"
        : searching && suggestions.isSuccess && rows.length === 0 ? "No matching address found. Try adding your street name or suburb."
        : "Type your address and choose it from the list. Delivery is R9 per km from the restaurant."}
    </p>}
    {quote && <p id="delivery-address-help" className="delivery-quote" role="status"><MapPin size={14} aria-hidden="true" /> {formatKilometres(quote.distanceMeters)} from the restaurant · delivery {money(quote.fee)}</p>}
    {(suggestions.isError || pricing.isError) && <p role="alert" className="inline-error">{(pricing.error ?? suggestions.error)?.message}</p>}
  </div>;
}
