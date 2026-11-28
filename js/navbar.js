function navbar(activePage, onNavigate) {
  // 1. The bar itself
  const bar = el("div", "", {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    background: theme.card,
    borderBottom: "1px solid " + theme.border,
    padding: "0 32px",
    height: "70px"
  });

  // 2. The logo text on the left
  const logo = el("div", "VenueMatrix", {
    fontSize: "28px",
    fontWeight: "bold",
    color: theme.text
  });

  // 3. The row that holds the tabs
  const tabs = el("div", "", {
    display: "flex",
    height: "100%"
  });

  // 4. The list of tabs
  const pages = [
    { key: "findBook",  label: "Find & Book" },
    { key: "schedule",  label: "Live Schedule" },
    { key: "approvals", label: "Approvals" }
  ];

  // 5. Make one tab for each item in the list
  pages.forEach(function (page) {
    const isActive = page.key === activePage;

    const tab = el("div", page.label, {
      display: "flex",
      alignItems: "center",
      padding: "0 24px",
      fontSize: "18px",
      cursor: "pointer",
      color: theme.text,
      background: isActive ? theme.lightPurple : "transparent",
      borderBottom: isActive ? "4px solid " + theme.purple : "4px solid transparent"
    });

    tab.addEventListener("click", function () {
      onNavigate(page.key);
    });

    tabs.appendChild(tab);
  });

  // 6. Put the logo and tabs inside the bar
  bar.appendChild(logo);
  bar.appendChild(tabs);

  return bar;
}