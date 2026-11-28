// 1. el(): creates any HTML element, with optional text and styles
function el(tag, text, styles) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (styles) Object.assign(element.style, styles);
  return element;
}

// 2. card(): the rounded, shadowed box
function card(extraStyles) {
  const base = {
    background: theme.card,
    border: "1px solid " + theme.border,
    borderRadius: theme.radius,
    boxShadow: theme.shadow,
    padding: "20px"
  };
  return el("div", "", Object.assign(base, extraStyles));
}

// 3. badge(): the small colored tag
function badge(text, kind) {
  const colors = {
    available: theme.green,
    approved: theme.green,
    pending: theme.yellow,
    booked: theme.red,
    neutral: theme.grey
  };
  return el("span", text, {
    background: colors[kind] || theme.grey,
    padding: "4px 12px",
    borderRadius: "999px",
    fontSize: "14px"
  });
}

// 4. button(): the pill button
function button(text, kind, onClick) {
  const colors = {
    primary: theme.purple,
    approve: theme.green,
    reject: theme.red,
    disabled: theme.grey
  };
  const btn = el("button", text, {
    background: colors[kind] || theme.purple,
    border: "none",
    borderRadius: "999px",
    padding: "10px 22px",
    fontSize: "16px",
    fontFamily: theme.font,
    cursor: kind === "disabled" ? "not-allowed" : "pointer"
  });
  if (onClick && kind !== "disabled") {
    btn.addEventListener("click", onClick);
  }
  return btn;
}