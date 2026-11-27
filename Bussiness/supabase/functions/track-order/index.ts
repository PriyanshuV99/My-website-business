import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
};

const orderStatuses = [
  "request_received",
  "confirmed",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
] as const;

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function normalizePhone(value: string) {
  return value.replace(/\D/g, "");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return respond({ error: "Method not allowed." }, 405);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return respond({ error: "Invalid request." }, 400);
  }
  if (!isRecord(payload)) {
    return respond({ error: "Invalid request." }, 400);
  }

  const orderId = typeof payload.orderId === "string" ? payload.orderId.trim().toUpperCase() : "";
  const phone = typeof payload.phone === "string" ? normalizePhone(payload.phone) : "";
  if (!/^MJ-[A-Z0-9-]{10,64}$/.test(orderId) || phone.length < 7 || phone.length > 20) {
    return respond({ error: "Enter a valid order ID and checkout phone number." }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Order tracking requires server-side Supabase credentials.");
    return respond({ error: "Order tracking is temporarily unavailable." }, 500);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase
    .from("orders")
    .select("id, phone, items, total, currency, order_status, estimated_delivery, tracking_carrier, tracking_number, tracking_url, created_at, status_updated_at")
    .eq("id", orderId)
    .maybeSingle();

  if (error) {
    console.error("Order tracking lookup failed.", error.message);
    return respond({ error: "Order tracking is temporarily unavailable." }, 500);
  }
  if (!data || normalizePhone(data.phone) !== phone) {
    return respond({ error: "No order matched those details. Check your order ID and checkout phone number." }, 404);
  }

  if (!orderStatuses.includes(data.order_status)) {
    console.error("Order has an invalid tracking status.");
    return respond({ error: "Order tracking is temporarily unavailable." }, 500);
  }

  const items = Array.isArray(data.items)
    ? data.items.filter(isRecord).map((item) => ({
      name: typeof item.name === "string" ? item.name.slice(0, 120) : "Jewellery item",
      quantity: typeof item.quantity === "number" && Number.isFinite(item.quantity)
        ? Math.max(1, Math.min(99, Math.trunc(item.quantity)))
        : 1,
      weight: typeof item.weight === "number" && Number.isFinite(item.weight) ? item.weight : null,
      price: typeof item.price === "number" && Number.isFinite(item.price) ? item.price : null,
    }))
    : [];
  const trackingUrl = typeof data.tracking_url === "string"
    && /^https:\/\/\S+$/i.test(data.tracking_url)
    ? data.tracking_url
    : null;

  return respond({
    orderId: data.id,
    status: data.order_status,
    createdAt: data.created_at,
    statusUpdatedAt: data.status_updated_at,
    estimatedDelivery: data.estimated_delivery,
    carrier: typeof data.tracking_carrier === "string" ? data.tracking_carrier : null,
    trackingNumber: typeof data.tracking_number === "string" ? data.tracking_number : null,
    trackingUrl,
    currency: data.currency === "USD" ? "USD" : "INR",
    total: typeof data.total === "number" ? data.total : Number(data.total),
    items,
  });
});
