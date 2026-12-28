import { REALTIME_SUBSCRIBE_STATES } from "@supabase/supabase-js";
import { useEffect, useState, type FormEvent } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { orderMessageError } from "@/lib/delivery-utils";
import { shortDateTime, type Order } from "@/components/rekaofela-model";

export function OrderMessages({ order }: { order: Order }) {
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><Button type="button" size="sm" variant="outline" className="order-message-button"><MessageCircle size={15} />Messages · #{order.id.slice(0, 8).toUpperCase()}</Button></DialogTrigger>
    <DialogContent className="order-messages-dialog">
      <DialogHeader><DialogTitle>Order #{order.id.slice(0, 8).toUpperCase()} messages</DialogTitle><DialogDescription>A private conversation between the person who placed this order and the kitchen team.</DialogDescription></DialogHeader>
      {open && <OrderConversation order={order} />}
    </DialogContent>
  </Dialog>;
}

function OrderConversation({ order }: { order: Order }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [liveError, setLiveError] = useState("");
  const queryKey = ["order-messages", order.id];
  const messages = useInfiniteQuery({
    queryKey,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const result = await supabase.from("order_messages").select("*").eq("order_id", order.id)
        .order("created_at", { ascending: false }).order("id", { ascending: false }).range(pageParam, pageParam + 49);
      if (result.error) throw new Error("Messages could not load. Please retry.");
      return result.data;
    },
    getNextPageParam: (lastPage, pages) => lastPage.length === 50 ? pages.reduce((count, page) => count + page.length, 0) : undefined,
  });
  const send = useMutation({
    mutationFn: async (body: string) => {
      const validation = orderMessageError(body);
      if (validation) throw new Error(validation);
      const user = await supabase.auth.getUser();
      if (user.error || !user.data.user) throw new Error("Sign in again before sending a message.");
      const result = await supabase.from("order_messages").insert({ order_id: order.id, sender_id: user.data.user.id, body: body.trim() });
      if (result.error) throw new Error("Your message could not be sent. Please retry.");
    },
    onSuccess: async () => {
      setDraft(""); setError("");
      await queryClient.invalidateQueries({ queryKey: ["order-messages", order.id] });
    },
    onError: (failure) => setError(failure.message),
  });
  useEffect(() => {
    let timer: number | undefined;
    function refresh() {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => { void queryClient.invalidateQueries({ queryKey: ["order-messages", order.id] }); }, 150);
    }
    const channel = supabase.channel(`order-chat-${order.id}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "order_messages", filter: `order_id=eq.${order.id}` }, refresh)
      .subscribe((status) => {
        if (status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) { setLiveError(""); refresh(); }
        if (status === REALTIME_SUBSCRIBE_STATES.CHANNEL_ERROR || status === REALTIME_SUBSCRIBE_STATES.TIMED_OUT) setLiveError("Live messages disconnected. Use Refresh messages to check for replies.");
      });
    window.addEventListener("focus", refresh);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      void supabase.removeChannel(channel);
    };
  }, [order.id, queryClient]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send.mutate(draft);
  }
  const rows = messages.data?.pages.flat().toReversed() ?? [];
  return <>
    <div className="order-chat-controls"><Button type="button" variant="outline" size="sm" onClick={() => void messages.refetch()}>Refresh messages</Button>
      {messages.hasNextPage && <Button type="button" variant="outline" size="sm" disabled={messages.isFetchingNextPage} onClick={() => void messages.fetchNextPage()}>Load earlier messages</Button>}
    </div>
    {(liveError || messages.error) && <p role="alert" className="inline-error">{liveError || messages.error?.message}</p>}
    <div className="order-chat-log" role="log" aria-live="polite" aria-label="Order conversation">
      {messages.isPending ? <p>Loading messages…</p> : rows.length === 0 ? <p>No messages yet. Ask the kitchen a question about this order.</p> : rows.map((row) => <article key={row.id} className={row.sender_id === order.customer_id ? "order-chat-message customer-message" : "order-chat-message kitchen-message"}>
        <div><strong>{row.sender_id === order.customer_id ? "Customer" : "Kitchen team"}</strong><time dateTime={row.created_at}>{shortDateTime(row.created_at)}</time></div><p>{row.body}</p>
      </article>)}
    </div>
    <form onSubmit={submit} className="order-chat-form">
      <label htmlFor={`message-${order.id}`}>Message about this order</label>
      <Textarea id={`message-${order.id}`} value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={1000} rows={3} required placeholder="Type your message to the customer or kitchen…" disabled={send.isPending} />
      {error && <p role="alert" className="inline-error">{error}</p>}
      <Button type="submit" disabled={send.isPending || !draft.trim()}><Send size={15} />{send.isPending ? "Sending…" : "Send message"}</Button>
    </form>
  </>;
}
