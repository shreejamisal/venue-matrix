document.body.style.background = theme.background;
document.body.style.fontFamily = theme.font;
document.body.style.margin = "0";

function showPage(pageKey) {
  document.body.innerHTML = "";
  document.body.appendChild(navbar(pageKey, showPage));

  if (pageKey === "findBook") {
    document.body.appendChild(findBookPage());
  } else if (pageKey === "schedule") {
    document.body.appendChild(schedulePage());
  } else {
    document.body.appendChild(approvalsPage());
  }
}

showPage("findBook");