const ordersKey = "mj-allegance-demo-orders";
function formatCurrency(value, currency = "USD") {
  const isRupee = currency === "INR";
  return new Intl.NumberFormat(isRupee ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: isRupee ? 0 : 2,
    minimumFractionDigits: 0,
  }).format(value);
}
const ordersList = document.querySelector(".orders-list");
const ordersEmpty = document.querySelector(".orders-empty");
const ordersStatus = document.querySelector(".orders-status");
const ordersSuccess = document.querySelector(".orders-success");
const successOrderId = document.querySelector(".success-order-id");

document.querySelector("#current-year").textContent = String(new Date().getFullYear());

const orderStatusLabels = {
  request_received: "Request submitted",
};

function isValidOrder(order) {
  return order
    && typeof order.id === "string"
    && typeof order.placedAt === "string"
    && Number.isFinite(Date.parse(order.placedAt))
    && Array.isArray(order.items)
    && order.items.length > 0
    && order.items.every((item) => item
      && typeof item.name === "string"
      && typeof item.image === "string"
      && Number.isFinite(item.price)
      && item.price > 0
      && (item.currency === undefined || item.currency === "INR" || item.currency === "USD")
      && Number.isInteger(item.quantity)
      && item.quantity > 0)
    && (order.currency === undefined || order.currency === "INR" || order.currency === "USD")
    && Number.isFinite(order.total)
    && order.total >= 0;
}

function loadOrders() {
  let savedOrders;

  try {
    savedOrders = localStorage.getItem(ordersKey);
  } catch (error) {
    console.error("Could not access saved demo orders.", error);
    ordersStatus.textContent = "Order history is unavailable in this browser.";
    return [];
  }

  if (!savedOrders) return [];

  try {
    const parsedOrders = JSON.parse(savedOrders);
    if (!Array.isArray(parsedOrders)) {
      throw new TypeError("Saved order history is not a list.");
    }

    const validOrders = parsedOrders.filter(isValidOrder);
    if (validOrders.length !== parsedOrders.length) {
      console.error("Invalid entries were found in saved demo orders.");
      ordersStatus.textContent = "Some saved orders could not be displayed.";
    }
    return validOrders;
  } catch (error) {
    console.error("Could not read saved demo orders.", error);
    ordersStatus.textContent = "Order history could not be read in this browser.";
    return [];
  }
}

function renderOrder(order) {
  const card = document.createElement("article");
  card.className = "order-card";

  const header = document.createElement("header");
  header.className = "order-card-header";
  const identity = document.createElement("div");
  const heading = document.createElement("h2");
  heading.textContent = `Order ${order.id}`;
  const date = document.createElement("time");
  date.dateTime = order.placedAt;
  date.textContent = `Placed ${new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(order.placedAt))}`;
  identity.append(heading, date);
  const badge = document.createElement("span");
  badge.className = "order-status";
  badge.textContent = order.submitted
    ? orderStatusLabels[order.order_status] || "Request submitted"
    : "Local demo order";
  header.append(identity, badge);

  const items = document.createElement("div");
  items.className = "order-items";
  order.items.forEach((item) => {
    const row = document.createElement("div");
    row.className = "order-item";
    const image = document.createElement("img");
    image.src = item.image;
    image.alt = item.name;
    const description = document.createElement("div");
    description.className = "order-item-description";
    const name = document.createElement("h3");
    name.textContent = item.name;
    const currency = item.currency || order.currency || "USD";
    const quantity = document.createElement("p");
    const weight = Number.isFinite(item.weight) ? ` · ${item.weight} g net gold` : "";
    quantity.textContent = `Qty ${item.quantity} · ${formatCurrency(item.price, currency)} each${weight}`;
    description.append(name, quantity);
    const lineTotal = document.createElement("strong");
    lineTotal.textContent = formatCurrency(item.price * item.quantity, currency);
    row.append(image, description, lineTotal);
    items.append(row);
  });

  const total = document.createElement("footer");
  total.className = "order-total";
  const totalLabel = document.createElement("span");
  totalLabel.textContent = order.submitted ? "Requested total" : "Demo order total";
  const totalPrice = document.createElement("strong");
  totalPrice.textContent = formatCurrency(order.total, order.currency || "USD");
  total.append(totalLabel, totalPrice);

  card.append(header, items, total);
  return card;
}

const orders = loadOrders();
orders.forEach((order) => {
  ordersList.append(renderOrder(order));
});

const requestedOrderId = new URLSearchParams(window.location.search).get("placed");
const placedOrderId = requestedOrderId && /^MJ-[A-Z0-9-]{10,64}$/i.test(requestedOrderId)
  ? requestedOrderId.toUpperCase()
  : null;
ordersEmpty.hidden = orders.length !== 0 || Boolean(placedOrderId);

if (placedOrderId) {
  successOrderId.textContent = placedOrderId;
  ordersSuccess.hidden = false;
}

const menuToggle = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".main-nav");

menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Open navigation" : "Close navigation");
  mainNav.classList.toggle("is-open", !isOpen);
});

mainNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mainNav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation");
  });
});
