const slides = Array.from(document.querySelectorAll(".hero-image"));
document.querySelector("#current-year").textContent = String(new Date().getFullYear());
const currentSlide = document.querySelector(".slide-current");
const slideTotal = document.querySelector(".slide-total");
const caption = document.querySelector(".image-caption");
const progress = document.querySelector(".pagination-line span");
const captions = [
  "Traditional gold, made to treasure",
  "Sculptural gold, made to be worn",
  "A pendant with meaning",
  "Golden links for every day",
  "A bracelet to keep close",
];
let activeSlide = 0;
let carouselTimer;

slideTotal.textContent = String(slides.length).padStart(2, "0");

function showSlide(index) {
  activeSlide = (index + slides.length) % slides.length;
  const previousSlide = (activeSlide + slides.length - 1) % slides.length;
  const nextSlide = (activeSlide + 1) % slides.length;
  slides.forEach((slide, slideIndex) => {
    const isActive = slideIndex === activeSlide;
    slide.classList.toggle("hero-image-active", isActive);
    slide.classList.toggle("hero-image-previous", slideIndex === previousSlide);
    slide.classList.toggle("hero-image-next", slideIndex === nextSlide);
    slide.classList.toggle("hero-image-hidden", !isActive && slideIndex !== previousSlide && slideIndex !== nextSlide);
    slide.setAttribute("aria-hidden", String(!isActive));
    slide.tabIndex = isActive ? 0 : -1;
  });
  currentSlide.textContent = String(activeSlide + 1).padStart(2, "0");
  caption.innerHTML = `<span>${String(activeSlide + 1).padStart(2, "0")}</span> ${captions[activeSlide]}`;
  progress.style.width = `${((activeSlide + 1) / slides.length) * 100}%`;
}

showSlide(0);

function restartCarousel() {
  window.clearInterval(carouselTimer);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  carouselTimer = window.setInterval(() => showSlide(activeSlide + 1), 5000);
}

document.querySelector(".slide-next").addEventListener("click", () => {
  showSlide(activeSlide + 1);
  restartCarousel();
});

document.querySelector(".slide-previous").addEventListener("click", () => {
  showSlide(activeSlide - 1);
  restartCarousel();
});

restartCarousel();

const bagCount = document.querySelector(".bag-count");
const bagButton = document.querySelector(".bag-button");
const cartOverlay = document.querySelector("#cart-overlay");
const cartDrawer = document.querySelector(".cart-drawer");
const cartClose = document.querySelector(".cart-close");
const cartItemsContainer = document.querySelector(".cart-items");
const cartEmpty = document.querySelector(".cart-empty");
const cartFooter = document.querySelector(".cart-footer");
const cartSubtotal = document.querySelector(".cart-subtotal strong");
const cartStatus = document.querySelector(".cart-status");
const cartStorageKey = "mj-allegance-shopping-bag-inr-v2";
const ordersStorageKey = "mj-allegance-demo-orders";
const cartCheckoutButton = document.querySelector(".cart-checkout");
const orderForm = document.querySelector(".order-form");
const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const preciseCurrencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});
const gramsPerTroyOunce = 31.1034768;
const rateStatus = document.querySelector(".market-rate-status");
const rateElements = {
  gold24: document.querySelector('[data-live-rate="gold24"]'),
  gold22: document.querySelector('[data-live-rate="gold22"]'),
  silver: document.querySelector('[data-live-rate="silver"]'),
};
let liveRates = null;
let cartStorageMessage = "";
let cartItems = loadCart();
let cartReturnFocus = bagButton;
let activeProductFilter = "all";
const productSearchForm = document.querySelector(".site-search");
const productSearch = document.querySelector("#product-search");
const productCards = Array.from(document.querySelectorAll(".product-card"));
const productFilterStatus = document.querySelector(".product-filter-status");

function applyProductFilters() {
  const searchTerm = normalizeSearchText(productSearch.value);
  let visibleCount = 0;

  productCards.forEach((card) => {
    const categories = (card.dataset.categories || "").split(/\s+/);
    const searchText = normalizeSearchText(
      `${card.dataset.productId || ""} ${card.dataset.categories || ""} ${card.textContent}`,
    );
    const price = Number(card.querySelector(".add-button").dataset.price);
    const categoryMatches = activeProductFilter === "all"
      || (activeProductFilter === "under-50k"
        ? Number.isFinite(price) && price < 50000
        : categories.includes(activeProductFilter));
    const searchMatches = !searchTerm || searchText.includes(searchTerm);
    const isVisible = categoryMatches && searchMatches;
    card.hidden = !isVisible;
    if (isVisible) visibleCount += 1;
  });

  productFilterStatus.hidden = visibleCount > 0;
  productFilterStatus.textContent = searchTerm
    ? `No jewellery matched “${productSearch.value.trim()}”. Try another search or choose a category.`
    : "No designs in this edit just yet. Explore all jewellery to see the full collection.";
  document.querySelectorAll("[data-product-filter]").forEach((button) => {
    if (button.tagName === "BUTTON") {
      button.setAttribute("aria-pressed", String(button.dataset.productFilter === activeProductFilter));
    }
  });
}

function normalizeSearchText(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function isValidCartItem(item) {
  return item
    && typeof item.id === "string"
    && typeof item.name === "string"
    && typeof item.image === "string"
    && Number.isFinite(item.price)
    && item.price > 0
    && item.currency === "INR"
    && Number.isFinite(item.weight)
    && item.weight > 0
    && Number.isFinite(item.purity)
    && item.purity > 0
    && Number.isInteger(item.quantity)
    && item.quantity > 0;
}

function loadCart() {
  let savedCart;

  try {
    savedCart = localStorage.getItem(cartStorageKey);
  } catch (error) {
    console.error("Could not access the saved shopping bag.", error);
    cartStorageMessage = "Your bag could not be restored. Add your items again.";
    return [];
  }

  if (!savedCart) return [];

  try {
    const parsedCart = JSON.parse(savedCart);
    if (!Array.isArray(parsedCart)) {
      throw new TypeError("The saved shopping bag is not a list of items.");
    }

    const validItems = parsedCart.filter(isValidCartItem);
    if (validItems.length !== parsedCart.length) {
      console.error("Some invalid items were found in the saved shopping bag.");
      cartStorageMessage = "Some saved items could not be restored.";
    }
    return validItems;
  } catch (error) {
    console.error("Could not parse the saved shopping bag.", error);
    cartStorageMessage = "Your saved bag could not be read. Add your items again.";
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem(cartStorageKey, JSON.stringify(cartItems));
    cartStorageMessage = "";
  } catch (error) {
    console.error("Could not save the shopping bag.", error);
    cartStorageMessage = "Your bag is available for this visit but could not be saved.";
  }
}

function estimateJewelleryPrice(weight, purity) {
  const metalValue = liveRates.gold24 * purity * weight;
  return Math.round(metalValue * 1.12 * 1.18);
}

function updateProductCard(card) {
  const priceElement = card.querySelector(".product-price");
  const addButton = card.querySelector(".add-button");
  const weightInput = card.querySelector(".product-weight-input");
  const weight = weightInput ? Number(weightInput.value) : Number(card.dataset.weight);
  const purity = Number(card.dataset.purity);
  const minimum = Number(card.dataset.minWeight);
  const maximum = Number(card.dataset.maxWeight);
  const validWeight = Number.isInteger(weight)
    && weight > 0
    && (!weightInput || (weight >= minimum && weight <= maximum));

  if (!liveRates || !validWeight || !Number.isFinite(purity) || purity <= 0) {
    priceElement.textContent = liveRates ? "Check weight" : "Rate unavailable";
    addButton.disabled = true;
    delete addButton.dataset.price;
    delete addButton.dataset.weight;
    if (weightInput) weightInput.setAttribute("aria-invalid", String(!validWeight));
    return;
  }

  const price = estimateJewelleryPrice(weight, purity);
  priceElement.textContent = currencyFormatter.format(price);
  addButton.dataset.price = String(price);
  addButton.dataset.weight = String(weight);
  addButton.dataset.purity = String(purity);
  addButton.disabled = false;
  if (weightInput) weightInput.setAttribute("aria-invalid", "false");
}

function updateAllProductCards() {
  document.querySelectorAll(".product-card").forEach(updateProductCard);
  applyProductFilters();
}

function updateCartPrices() {
  if (!liveRates || cartItems.length === 0) return;

  cartItems.forEach((item) => {
    item.price = estimateJewelleryPrice(item.weight, item.purity);
    item.goldRateInrPerGram = liveRates.gold22;
    item.rateUpdatedAt = liveRates.goldUpdatedAt.toISOString();
    item.currency = "INR";
  });
  saveCart();
  renderCart();
}

async function fetchJson(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Rate provider returned HTTP ${response.status}.`);
  }
  return response.json();
}

function parseRateTimestamp(value) {
  const timestamp = typeof value === "number"
    ? new Date(value < 1e12 ? value * 1000 : value)
    : new Date(value);
  return Number.isNaN(timestamp.getTime()) ? new Date() : timestamp;
}

function formatRateTimestamp(timestamp) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(timestamp);
}

async function refreshMarketRates() {
  try {
    const [india, silver] = await Promise.all([
      fetchJson("https://goldprice.earth/api/price/IND"),
      fetchJson("https://api.gold-api.com/price/XAG"),
    ]);
    const gold24 = Number(india.per_gram_24k && india.per_gram_24k.spot);
    const silverUsdPerOunce = Number(silver.price);
    const rupeesPerUsd = Number(india.fx_per_usd);
    if (india.iso3 !== "IND" || india.currency !== "INR"
        || ![gold24, silverUsdPerOunce, rupeesPerUsd].every((value) => Number.isFinite(value) && value > 0)) {
      throw new TypeError("The live rate response contained invalid values.");
    }

    liveRates = {
      gold24,
      gold22: gold24 * 0.916,
      silver: silverUsdPerOunce * rupeesPerUsd / gramsPerTroyOunce,
      goldUpdatedAt: parseRateTimestamp(india.updated),
      silverUpdatedAt: parseRateTimestamp(silver.updatedAt || silver.timestamp),
    };

    rateElements.gold24.textContent = preciseCurrencyFormatter.format(liveRates.gold24);
    rateElements.gold22.textContent = preciseCurrencyFormatter.format(liveRates.gold22);
    rateElements.silver.textContent = preciseCurrencyFormatter.format(liveRates.silver);
    rateStatus.classList.remove("is-error");
    rateStatus.textContent = `Live · India gold spot updated ${formatRateTimestamp(liveRates.goldUpdatedAt)} IST · silver spot updated ${formatRateTimestamp(liveRates.silverUpdatedAt)} IST`;
    updateAllProductCards();
    updateCartPrices();
  } catch (error) {
    console.error("Could not retrieve live gold and silver rates.", error);
    liveRates = null;
    rateElements.gold24.textContent = "Unavailable";
    rateElements.gold22.textContent = "Unavailable";
    rateElements.silver.textContent = "Unavailable";
    rateStatus.classList.add("is-error");
    rateStatus.textContent = "Live rates are temporarily unavailable. Try again shortly.";
    updateAllProductCards();
    renderCart();
  }
}

function makeCartAction(label, action, productId) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.cartAction = action;
  button.dataset.productId = productId;
  button.setAttribute("aria-label", label);
  button.textContent = action === "decrease" ? "−" : "+";
  return button;
}

function renderCart() {
  cartItemsContainer.replaceChildren();

  const itemCount = cartItems.reduce((total, item) => total + item.quantity, 0);
  const subtotal = cartItems.reduce((total, item) => total + item.price * item.quantity, 0);
  const isEmpty = cartItems.length === 0;

  bagCount.textContent = String(itemCount);
  bagButton.setAttribute("aria-label", `Shopping bag, ${itemCount} ${itemCount === 1 ? "item" : "items"}`);
  cartSubtotal.textContent = liveRates ? currencyFormatter.format(subtotal) : "Rates unavailable";
  cartItemsContainer.hidden = isEmpty;
  cartEmpty.hidden = !isEmpty;
  cartFooter.hidden = isEmpty;
  cartCheckoutButton.disabled = isEmpty || !liveRates;
  cartStatus.textContent = cartStorageMessage;

  cartItems.forEach((item) => {
    const line = document.createElement("article");
    line.className = "cart-line";

    const image = document.createElement("img");
    image.className = "cart-line-image";
    image.src = item.image;
    image.alt = item.name;

    const details = document.createElement("div");
    details.className = "cart-line-details";
    const name = document.createElement("h3");
    name.textContent = item.name;
    const price = document.createElement("p");
    price.textContent = liveRates ? currencyFormatter.format(item.price) : "Rate unavailable";
    const weight = document.createElement("p");
    weight.textContent = `${item.weight} g net gold`;
    const quantity = document.createElement("div");
    quantity.className = "cart-quantity";
    quantity.append(
      makeCartAction(`Remove one ${item.name}`, "decrease", item.id),
    );
    const quantityText = document.createElement("span");
    quantityText.textContent = String(item.quantity);
    quantity.append(quantityText);
    quantity.append(makeCartAction(`Add one ${item.name}`, "increase", item.id));
    details.append(name, price, weight, quantity);

    const actions = document.createElement("div");
    actions.className = "cart-line-actions";
    const lineTotal = document.createElement("strong");
    lineTotal.className = "cart-line-total";
    lineTotal.textContent = liveRates ? currencyFormatter.format(item.price * item.quantity) : "—";
    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "cart-remove";
    removeButton.dataset.cartAction = "remove";
    removeButton.dataset.productId = item.id;
    removeButton.textContent = "Remove";
    actions.append(lineTotal, removeButton);

    line.append(image, details, actions);
    cartItemsContainer.append(line);
  });
}

async function insertDatabaseRow(table, row) {
  const config = window.MJ_SUPABASE_CONFIG;
  if (!config || typeof config.projectUrl !== "string" || typeof config.publishableKey !== "string"
      || !config.projectUrl.trim() || !config.publishableKey.trim()) {
    throw new Error("Database is not configured. Add the Supabase Project URL and publishable key.");
  }

  let projectUrl;
  try {
    const configuredProject = config.projectUrl.trim();
    const projectUrlValue = /^[a-z0-9]{20}$/.test(configuredProject)
      ? `https://${configuredProject}.supabase.co`
      : configuredProject;
    projectUrl = new URL(projectUrlValue);
  } catch (error) {
    throw new Error("The Supabase Project URL in supabase-config.js is invalid.", { cause: error });
  }
  if (projectUrl.protocol !== "https:" && projectUrl.hostname !== "localhost" && projectUrl.hostname !== "127.0.0.1") {
    throw new Error("The Supabase Project URL must use HTTPS.");
  }

  projectUrl.pathname = `${projectUrl.pathname.replace(/\/+$/, "")}/rest/v1/${table}`;
  const response = await fetch(projectUrl, {
    method: "POST",
    headers: {
      apikey: config.publishableKey,
      Authorization: `Bearer ${config.publishableKey}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(row),
  });

  if (!response.ok) {
    const errorDetails = await response.text();
    console.error(`Supabase rejected the ${table} insert with status ${response.status}.`, errorDetails);
    throw new Error(`The database rejected the submission (HTTP ${response.status}).`);
  }
}

function makeOrderId() {
  const randomBytes = new Uint8Array(16);
  window.crypto.getRandomValues(randomBytes);
  const randomPart = Array.from(randomBytes, (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
  return `MJ-${randomPart}`;
}

cartCheckoutButton.addEventListener("click", () => {
  if (cartItems.length === 0 || !liveRates) return;
  cartCheckoutButton.hidden = true;
  orderForm.hidden = false;
  orderForm.elements.namedItem("customer_name").focus();
});

orderForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (cartItems.length === 0 || !liveRates) {
    cartStatus.textContent = "Current market rates are required before submitting an order request.";
    return;
  }

  const submitButton = orderForm.querySelector('button[type="submit"]');
  const formData = new FormData(orderForm);
  submitButton.disabled = true;
  cartStatus.textContent = "Submitting your order request...";
  let order;
  try {
    order = {
      id: makeOrderId(),
      customer_name: formData.get("customer_name").trim(),
      email: formData.get("email").trim(),
      phone: formData.get("phone").trim(),
      delivery_address: formData.get("delivery_address").trim(),
      items: cartItems.map(({
        name, price, quantity, weight, purity, currency, goldRateInrPerGram, rateUpdatedAt,
      }) => ({
        name, price, quantity, weight, purity, currency, goldRateInrPerGram, rateUpdatedAt,
      })),
      total: cartItems.reduce((total, item) => total + item.price * item.quantity, 0),
    };
    await insertDatabaseRow("orders", order);
  } catch (error) {
    console.error("Could not submit the order request.", error);
    const errorMessage = error instanceof Error ? error.message : "The order request failed.";
    if (errorMessage.includes("not configured")) {
      cartStatus.textContent = errorMessage;
    } else if (errorMessage.includes("The database rejected")) {
      cartStatus.textContent = `${errorMessage} Check the Supabase setup and schema. Your bag is saved.`;
    } else {
      cartStatus.textContent = "Your order request could not be submitted. Your bag is saved; please try again.";
    }
    submitButton.disabled = false;
    return;
  }

  const localOrder = {
    id: order.id,
    placedAt: new Date().toISOString(),
    items: cartItems.map((item) => ({ ...item })),
    total: order.total,
    currency: "INR",
    order_status: "request_received",
    submitted: true,
  };
  try {
    const savedOrders = localStorage.getItem(ordersStorageKey);
    const orders = savedOrders ? JSON.parse(savedOrders) : [];
    if (!Array.isArray(orders)) {
      throw new TypeError("Saved order history is not a list.");
    }

    orders.unshift(localOrder);
    localStorage.setItem(ordersStorageKey, JSON.stringify(orders));
  } catch (error) {
    console.error("The order was submitted, but its local summary could not be saved.", error);
  }

  try {
    localStorage.removeItem(cartStorageKey);
  } catch (error) {
    console.error("The order was submitted, but the shopping bag could not be cleared.", error);
  }

  window.location.href = `orders.html?placed=${encodeURIComponent(order.id)}`;
});

function openCart(returnFocus = bagButton) {
  if (!chatPanel.hidden) setChatOpen(false);
  cartReturnFocus = returnFocus;
  cartOverlay.hidden = false;
  bagButton.setAttribute("aria-expanded", "true");
  document.body.classList.add("cart-open");
  cartClose.focus();
}

function closeCart() {
  cartOverlay.hidden = true;
  bagButton.setAttribute("aria-expanded", "false");
  document.body.classList.remove("cart-open");
  if (cartReturnFocus.isConnected) cartReturnFocus.focus();
}

renderCart();
refreshMarketRates();
window.setInterval(refreshMarketRates, 60000);

const goldMenuToggle = document.querySelector("#gold-menu-toggle");
const goldMegaMenu = document.querySelector("#gold-category-menu");

function setGoldMenuOpen(isOpen) {
  goldMegaMenu.hidden = !isOpen;
  goldMenuToggle.setAttribute("aria-expanded", String(isOpen));
}

goldMenuToggle.addEventListener("click", () => {
  setGoldMenuOpen(goldMegaMenu.hidden);
});

document.querySelectorAll("[data-product-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    productSearch.value = "";
    activeProductFilter = button.dataset.productFilter;
    setGoldMenuOpen(false);
    applyProductFilters();
    document.querySelector("#favorites").scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  });
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".gold-category-control")) setGoldMenuOpen(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setGoldMenuOpen(false);
});

productSearch.addEventListener("input", () => {
  activeProductFilter = "all";
  applyProductFilters();
});
productSearchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  activeProductFilter = "all";
  applyProductFilters();
  document.querySelector("#favorites").scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    block: "start",
  });
});

document.querySelectorAll(".product-weight-input").forEach((input) => {
  input.addEventListener("input", () => updateProductCard(input.closest(".product-card")));
});

bagButton.addEventListener("click", () => openCart());
cartClose.addEventListener("click", closeCart);
document.querySelector(".cart-continue").addEventListener("click", closeCart);
cartOverlay.addEventListener("click", (event) => {
  if (event.target === cartOverlay) closeCart();
});

cartItemsContainer.addEventListener("click", (event) => {
  const button = event.target.closest("[data-cart-action]");
  if (!button) return;

  const itemIndex = cartItems.findIndex((item) => item.id === button.dataset.productId);
  if (itemIndex === -1) return;

  if (button.dataset.cartAction === "increase") {
    cartItems[itemIndex].quantity += 1;
  } else if (button.dataset.cartAction === "decrease") {
    cartItems[itemIndex].quantity -= 1;
    if (cartItems[itemIndex].quantity === 0) cartItems.splice(itemIndex, 1);
  } else if (button.dataset.cartAction === "remove") {
    cartItems.splice(itemIndex, 1);
  } else {
    return;
  }

  saveCart();
  renderCart();
});

document.querySelectorAll(".add-button").forEach((button) => {
  button.addEventListener("click", () => {
    const name = button.dataset.product;
    const price = Number(button.dataset.price);
    const card = button.closest(".product-card");
    const image = card.querySelector(".product-image img").src;
    const weight = Number(button.dataset.weight);
    const purity = Number(button.dataset.purity);

    if (!liveRates || !name || !Number.isFinite(price) || price <= 0
        || !Number.isInteger(weight) || weight <= 0 || !Number.isFinite(purity) || purity <= 0) {
      console.error("This product has invalid cart details and could not be added.");
      cartStorageMessage = "This item could not be added. Please try again.";
      renderCart();
      openCart(button);
      return;
    }

    const id = `${name}-${weight}g`;
    const existingItem = cartItems.find((item) => item.id === id);
    if (existingItem) {
      existingItem.quantity += 1;
    } else {
      cartItems.push({
        id,
        name,
        image,
        price,
        quantity: 1,
        weight,
        purity,
        currency: "INR",
        goldRateInrPerGram: liveRates.gold22,
        rateUpdatedAt: liveRates.goldUpdatedAt.toISOString(),
      });
    }

    saveCart();
    renderCart();
    openCart(button);

    const originalText = button.innerHTML;
    button.textContent = "Added to bag";
    window.setTimeout(() => {
      button.innerHTML = originalText;
    }, 1400);
  });
});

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

document.querySelector(".newsletter-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const email = document.querySelector("#email");
  document.querySelector(".form-message").textContent = `Thanks for joining us, ${email.value}!`;
  email.value = "";
});

const feedbackForm = document.querySelector(".feedback-form");
const feedbackMessage = document.querySelector(".feedback-message");
feedbackForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = feedbackForm.querySelector('button[type="submit"]');
  const formData = new FormData(feedbackForm);
  const name = formData.get("name").trim();
  const email = formData.get("email").trim();
  const feedback = {
    rating: Number(formData.get("rating")),
    comment: formData.get("comment").trim(),
    name: name || null,
    email: email || null,
  };

  submitButton.disabled = true;
  feedbackMessage.textContent = "Submitting your feedback...";
  try {
    await insertDatabaseRow("customer_feedback", feedback);
    feedbackForm.reset();
    feedbackMessage.textContent = "Thank you. Your feedback has been received.";
  } catch (error) {
    console.error("Could not submit customer feedback.", error);
    feedbackMessage.textContent = error.message.includes("not configured")
      ? error.message
      : "Your feedback could not be submitted. Please try again.";
  } finally {
    submitButton.disabled = false;
  }
});

const chatLauncher = document.querySelector(".chat-launcher");
const chatPanel = document.querySelector("#chat-panel");
const chatClose = document.querySelector(".chat-close");
const chatForm = document.querySelector(".chat-form");
const chatInput = document.querySelector("#chat-input");
const chatMessages = document.querySelector(".chat-messages");
const chatSuggestions = document.querySelector(".chat-suggestions");

function getAssistantReply(question) {
  const message = question.toLowerCase();

  if (/\b(hi|hello|hey)\b/.test(message)) {
    return "Hello! I can help with jewellery, our new collection, shipping, care, and contacting us. What would you like to know?";
  }
  if (/\b(track|tracking|order status|my order)\b/.test(message)) {
    return "Our team will contact you within 24 hours to confirm your order request and share an estimated delivery time. For help, call us at 54678909.";
  }
  if (/\b(gold|silver|market)\b/.test(message) && /\b(rate|rates|today)\b/.test(message)) {
    if (!liveRates) return "Live gold and silver rates are temporarily unavailable. Please try again shortly.";
    return `Current spot references: 24K gold ${preciseCurrencyFormatter.format(liveRates.gold24)}/g, 916 / 22K gold ${preciseCurrencyFormatter.format(liveRates.gold22)}/g, and silver ${preciseCurrencyFormatter.format(liveRates.silver)}/g. The silver conversion uses the INR/USD rate supplied with the India gold quote.`;
  }
  if (/\b(ship|shipping|delivery|deliver)\b/.test(message)) {
    return "Complimentary shipping is available on eligible orders. For eligibility, delivery-time, or order-specific questions, please call 54678909.";
  }
  if (/\b(price|prices|cost|how much|\$\d+)\b/.test(message)) {
    if (/\b(hoop|earring)\b/.test(message)) {
      return getProductPriceAnswer("The Sunday Hoops");
    }
    if (/\b(pendant)\b/.test(message)) {
      return getProductPriceAnswer("The Luna Pendant");
    }
    if (/\b(necklace|chain)\b/.test(message)) {
      return getProductPriceAnswer("The Heritage Necklace Set");
    }
    if (/\bring\b/.test(message)) {
      return getProductPriceAnswer("The Always Ring");
    }
    if (/\bbracelet\b/.test(message)) {
      return getProductPriceAnswer("The Golden Hour Bracelet");
    }
    return "Each featured piece shows a live INR estimate based on its net gold weight and the current gold rate. Estimates include 12% making charge and 18% GST; stone value is excluded. Maya Jewellers confirms the final price.";
  }
  if (/\b(collect|new|arriv|heirloom)\b/.test(message)) {
    return "Our new Heirloom Collection features timeless golden details and pieces made for everyday wear. Explore it in the New Collection section on this page.";
  }
  if (/\b(care|clean|store|tarnish)\b/.test(message)) {
    return "Let perfume and moisturiser dry before wearing your jewellery. Store pieces separately in a soft pouch, and gently wipe them with a soft cloth after wearing.";
  }
  if (/\b(material|gold|silver|vermeil|metal)\b/.test(message)) {
    return "The featured collection lists 916 / 22K gold pieces. Product weights are net gold weights; diamond and gemstone values are not included in the live estimates. Please check each product description for details.";
  }
  if (/\b(gift|present)\b/.test(message)) {
    return "Take a look at our Gifts to Keep collection for thoughtful jewellery gifts, or call us at 54678909 for a hand choosing a piece.";
  }
  if (/\b(product|jewellery|jewelry|pieces|shop|buy|available)\b/.test(message)) {
    return "Explore our six featured gold pieces on this page. Each product shows its net gold weight and an INR estimate that updates with the market rate.";
  }
  if (/\b(return|refund|exchange|cancel)\b/.test(message)) {
    return "I don't have confirmed returns or exchange details in this FAQ demo. Please call 54678909 and we'll point you in the right direction.";
  }
  if (/\b(contact|phone|call|human|person|agent|email|address)\b/.test(message)) {
    return "You can call Maya Jewellers at 54678909. Tap the Contact link on this page to see our contact details.";
  }

  function getProductPriceAnswer(productName) {
    const card = Array.from(document.querySelectorAll(".product-card"))
      .find((product) => {
        const button = product.querySelector("[data-product]");
        return button && button.dataset.product === productName;
      });
    if (!card || !liveRates) {
      return "Live prices are temporarily unavailable. Please try again shortly or call 54678909.";
    }

    const price = card.querySelector(".product-price").textContent;
    const weightInput = card.querySelector(".product-weight-input");
    const weight = weightInput ? weightInput.value : card.dataset.weight;
    return `${productName} is currently estimated at ${price} for ${weight} g net gold. Stone value is not included; Maya Jewellers confirms the final price.`;
  }

  return "I can help with our jewellery, prices, new collection, shipping, care, and contact details. For anything else, please call us at 54678909.";
}

function addChatMessage(message, sender) {
  const bubble = document.createElement("div");
  bubble.className = `chat-message ${sender}-message`;
  const text = document.createElement("p");
  text.textContent = message;
  bubble.appendChild(text);
  chatMessages.appendChild(bubble);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function sendChatQuestion(question) {
  const message = question.trim();
  if (!message) return;

  addChatMessage(message, "user");
  addChatMessage(getAssistantReply(message), "assistant");
  chatSuggestions.hidden = true;
}

function setChatOpen(isOpen) {
  chatPanel.hidden = !isOpen;
  chatLauncher.setAttribute("aria-expanded", String(isOpen));
  chatLauncher.setAttribute("aria-label", isOpen ? "Close shopping assistant" : "Open shopping assistant");
  if (isOpen) chatInput.focus();
}

chatLauncher.addEventListener("click", () => {
  setChatOpen(chatPanel.hidden);
});

chatClose.addEventListener("click", () => {
  setChatOpen(false);
  chatLauncher.focus();
});

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  sendChatQuestion(chatInput.value);
  chatInput.value = "";
  chatInput.focus();
});

chatSuggestions.querySelectorAll("[data-chat-prompt]").forEach((button) => {
  button.addEventListener("click", () => {
    sendChatQuestion(button.dataset.chatPrompt);
    chatInput.focus();
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (!cartOverlay.hidden) {
      closeCart();
      return;
    }
    if (!chatPanel.hidden) {
      setChatOpen(false);
      chatLauncher.focus();
      return;
    }
  }

  if (event.key === "Tab" && !cartOverlay.hidden) {
    const focusableElements = Array.from(cartDrawer.querySelectorAll(
      'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    )).filter((element) => !element.closest("[hidden]"));
    if (focusableElements.length === 0) {
      event.preventDefault();
      cartDrawer.focus();
      return;
    }

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];
    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
    } else if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault();
      firstElement.focus();
    }
  }
});
