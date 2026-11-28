// 1. Turn "14:00" into "02:00 PM"
function formatTime(time24) {
  const parts = time24.split(":");
  let hour = Number(parts[0]);
  const minutes = parts[1];
  const suffix = hour >= 12 ? "PM" : "AM";
  hour = hour % 12;
  if (hour === 0) hour = 12;
  const hourText = hour < 10 ? "0" + hour : String(hour);
  return hourText + ":" + minutes + " " + suffix;
}

// 2. One time slot (time range + event name + badge)
function slotBox(booking) {
  const box = el("div", "", { minWidth: "200px" });
  box.appendChild(el("div", formatTime(booking.start) + " - " + formatTime(booking.end), {
    marginBottom: "6px"
  }));

  const line = el("div", "", { display: "flex", alignItems: "center", gap: "8px" });
  line.appendChild(el("span", booking.event + " —"));
  line.appendChild(badge(
    booking.status === "approved" ? "Approved" : "Pending Approval",
    booking.status === "approved" ? "approved" : "pending"
  ));
  box.appendChild(line);

  return box;
}

// 3. One hall row (hall info on the left, slots on the right)
function hallRow(hall, date) {
  const row = card({
    display: "flex",
    alignItems: "center",
    gap: "32px",
    marginBottom: "16px"
  });

  // Left: hall name + seating
  const info = el("div", "", { minWidth: "200px" });
  info.appendChild(el("div", hall.name, { fontSize: "22px", fontWeight: "bold" }));
  info.appendChild(el("div", hall.seats + " Seating", { color: theme.mutedText }));
  row.appendChild(info);

  // Right: this hall's bookings on the chosen date, earliest first
  const hallBookings = bookings
    .filter(function (b) {
      return b.hallId === hall.id && b.date === date;
    })
    .sort(function (a, b) {
      return a.start < b.start ? -1 : 1;
    });

  const slots = el("div", "", { display: "flex", gap: "32px", flexWrap: "wrap" });

  if (hallBookings.length === 0) {
    slots.appendChild(badge("Available all day", "available"));
  } else {
    hallBookings.forEach(function (b) {
      slots.appendChild(slotBox(b));
    });
  }

  row.appendChild(slots);
  return row;
}

// 4. The whole Live Schedule page
function schedulePage() {
  const page = el("div", "", { padding: "32px" });

  // The two controls keep their values here
  let selectedDate = "2026-11-16";
  let selectedHall = "all";

  function draw() {
    page.innerHTML = "";

    // Header row: title + date picker + venue filter
    const header = el("div", "", {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: "20px"
    });
    header.appendChild(el("h2", "Live Schedule (VIT Pune)", { margin: "0" }));

    const controls = el("div", "", { display: "flex", gap: "12px" });

    const controlStyle = {
      padding: "10px 16px",
      fontSize: "16px",
      borderRadius: "8px",
      border: "1px solid " + theme.border,
      background: theme.card,
      fontFamily: theme.font
    };

    // Date picker
    const dateInput = el("input", "", controlStyle);
    dateInput.type = "date";
    dateInput.value = selectedDate;
    dateInput.addEventListener("change", function () {
      selectedDate = dateInput.value;
      draw();
    });
    controls.appendChild(dateInput);

    // Venue filter
    const hallSelect = el("select", "", controlStyle);
    const allOption = el("option", "All Venues");
    allOption.value = "all";
    hallSelect.appendChild(allOption);
    halls.forEach(function (h) {
      const option = el("option", h.name);
      option.value = String(h.id);
      hallSelect.appendChild(option);
    });
    hallSelect.value = selectedHall;
    hallSelect.addEventListener("change", function () {
      selectedHall = hallSelect.value;
      draw();
    });
    controls.appendChild(hallSelect);

    header.appendChild(controls);
    page.appendChild(header);

    // One row per hall (or just the chosen one)
    halls.forEach(function (h) {
      if (selectedHall === "all" || selectedHall === String(h.id)) {
        page.appendChild(hallRow(h, selectedDate));
      }
    });
  }

  draw();
  return page;
}