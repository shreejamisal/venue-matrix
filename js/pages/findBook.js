// 1. Decide the state of ONE hall for the event's needs
function checkHall(hall, need) {
  const reasons = [];

  if (hall.seats < need.crowd) {
    reasons.push("Needs " + need.crowd + " seats (has " + hall.seats + ")");
  }
  if (need.projector && !hall.projector) reasons.push("No projector");
  if (need.mics && !hall.mics) reasons.push("No mics");
  if (need.stageLights && !hall.stageLights) reasons.push("No stage lights");

  if (reasons.length > 0) {
    return { state: "nofit", reasons: reasons };
  }

  const clash = bookings.find(function (b) {
    return b.hallId === hall.id &&
           b.date === need.date &&
           b.start < need.end &&
           b.end > need.start;
  });

  if (clash) {
    return { state: "conflict", reasons: ["Clashes with " + clash.event] };
  }
  return { state: "available", reasons: [] };
}

// 2. One hall card on the right side
function hallCard(hall, result, onBook) {
  const box = card({
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "16px",
    opacity: result.state === "nofit" ? "0.55" : "1"
  });

  const info = el("div");

  // Name + badge
  const titleRow = el("div", "", { display: "flex", alignItems: "center", gap: "12px", marginBottom: "6px" });
  titleRow.appendChild(el("span", hall.name, { fontSize: "22px", fontWeight: "bold" }));
  if (result.state === "available") titleRow.appendChild(badge("Available", "available"));
  if (result.state === "conflict")  titleRow.appendChild(badge("Booked / Conflict", "booked"));
  if (result.state === "nofit")     titleRow.appendChild(badge("Doesn't fit", "neutral"));
  info.appendChild(titleRow);

  // Seats
  info.appendChild(el("div", hall.seats + " Seating", { marginBottom: "4px" }));

  // Equipment
  const features = [];
  if (hall.projector)   features.push("Projector");
  if (hall.mics)        features.push("Mics");
  if (hall.stageLights) features.push("Stage Lights");
  info.appendChild(el("div", features.length > 0 ? features.join(", ") : "No equipment", {
    color: theme.mutedText
  }));

  // Reason (only for conflict / doesn't fit)
  if (result.reasons.length > 0) {
    info.appendChild(el("div", result.reasons.join(" · "), {
      color: theme.text,
      fontSize: "14px",
      marginTop: "6px"
    }));
  }

  box.appendChild(info);

  // Button
  if (result.state === "available") {
    box.appendChild(button("Book Now", "primary", onBook));
  } else {
    box.appendChild(button("View Schedule", "disabled"));
  }

  return box;
}

// 3. The whole Find & Book page
function findBookPage() {
  const page = el("div", "", {
    padding: "32px",
    display: "grid",
    gridTemplateColumns: "1fr 1.3fr",
    gap: "32px",
    alignItems: "start"
  });

  const inputStyle = {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 14px",
    fontSize: "16px",
    borderRadius: "8px",
    border: "1px solid " + theme.border,
    background: theme.card,
    fontFamily: theme.font
  };

  // Small helper: a label with an input under it
  function field(labelText, input) {
    const wrap = el("div", "", { marginBottom: "16px" });
    wrap.appendChild(el("div", labelText, { fontWeight: "bold", marginBottom: "6px" }));
    wrap.appendChild(input);
    return wrap;
  }

  // ---------- LEFT: the form (built once) ----------
  const form = card({ background: theme.lightPurple, padding: "28px" });
  form.appendChild(el("h2", "Event Requirements", { marginTop: "0" }));

  const nameInput = el("input", "", inputStyle);
  nameInput.placeholder = "e.g., EDI Project Exhibition";
  form.appendChild(field("Event Name", nameInput));

  const dateInput = el("input", "", inputStyle);
  dateInput.type = "date";
  dateInput.value = "2026-11-16";
  form.appendChild(field("Date", dateInput));

  const startInput = el("input", "", inputStyle);
  startInput.type = "time";
  const endInput = el("input", "", inputStyle);
  endInput.type = "time";
  const timeRow = el("div", "", { display: "flex", gap: "12px" });
  timeRow.appendChild(field("Start Time", startInput));
  timeRow.appendChild(field("End Time", endInput));
  form.appendChild(timeRow);

  const crowdInput = el("input", "", inputStyle);
  crowdInput.type = "number";
  crowdInput.min = "1";
  crowdInput.placeholder = "Expected number of people";
  form.appendChild(field("Crowd Size", crowdInput));

  // Checkboxes
  function checkbox(labelText) {
    const label = el("label", "", { display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" });
    const box = el("input");
    box.type = "checkbox";
    label.appendChild(box);
    label.appendChild(el("span", labelText));
    return { label: label, box: box };
  }
  const projectorCb = checkbox("Projector");
  const micsCb = checkbox("Mics");
  const lightsCb = checkbox("Stage Lights");

  const checkRow = el("div", "", { display: "flex", gap: "20px", flexWrap: "wrap" });
  checkRow.appendChild(projectorCb.label);
  checkRow.appendChild(micsCb.label);
  checkRow.appendChild(lightsCb.label);
  form.appendChild(field("Requirements", checkRow));

  // ---------- RIGHT: the results area ----------
  const right = el("div");
  right.appendChild(el("h2", "Recommended Halls (VIT Pune)", { marginTop: "0" }));
  const results = el("div");
  right.appendChild(results);

  function message(text) {
    results.innerHTML = "";
    results.appendChild(el("div", text, { color: theme.mutedText, padding: "20px 0" }));
  }

  message("Fill in your event details and click Find Available Halls.");

  // ---------- The search ----------
  function search() {
    const need = {
      name: nameInput.value.trim() || "Untitled Event",
      date: dateInput.value,
      start: startInput.value,
      end: endInput.value,
      crowd: Number(crowdInput.value),
      projector: projectorCb.box.checked,
      mics: micsCb.box.checked,
      stageLights: lightsCb.box.checked
    };

    // Check the form first
    if (!need.date || !need.start || !need.end || !need.crowd) {
      message("Please fill in the date, start time, end time and crowd size.");
      return;
    }
    if (need.end <= need.start) {
      message("End time must be after start time.");
      return;
    }

    // Check every hall
    const checked = halls.map(function (h) {
      return { hall: h, result: checkHall(h, need) };
    });

    // Rank: available, then conflict, then doesn't fit. Smaller halls first.
    const rank = { available: 0, conflict: 1, nofit: 2 };
    checked.sort(function (a, b) {
      if (rank[a.result.state] !== rank[b.result.state]) {
        return rank[a.result.state] - rank[b.result.state];
      }
      return a.hall.seats - b.hall.seats;
    });

    // Draw
    results.innerHTML = "";
    checked.forEach(function (item) {
      results.appendChild(hallCard(item.hall, item.result, function () {
        // Book Now: add a pending booking + an approval request
        bookings.push({
          hallId: item.hall.id, event: need.name, date: need.date,
          start: need.start, end: need.end, status: "pending"
        });
        requests.push({
          event: need.name, by: "You", hallId: item.hall.id, date: need.date,
          start: need.start, end: need.end,
          specs: need.crowd + " Seats", stage: "faculty"
        });
        search(); // run again so this hall now shows as a conflict
      }));
    });
  }

  form.appendChild(el("div", "", { textAlign: "center", marginTop: "8px" }))
      .appendChild(button("Find Available Halls", "primary", search));

  page.appendChild(form);
  page.appendChild(right);
  return page;
}