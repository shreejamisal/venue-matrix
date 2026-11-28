// 1. One step of the chain (Student, Faculty or Admin)
function chainStep(label, state) {
  const colors = {
    done: theme.green,
    current: theme.lightPurple,
    waiting: "transparent"
  };
  return el("span", state === "done" ? label + " ✓" : label, {
    background: colors[state],
    border: state === "waiting" ? "1px solid " + theme.text : "1px solid transparent",
    padding: "4px 12px",
    borderRadius: "999px",
    fontSize: "14px"
  });
}

// 2. Which state each step is in, for a given stage
function chainStates(stage) {
  if (stage === "faculty")  return ["done", "current", "waiting"];
  if (stage === "admin")    return ["done", "done", "current"];
  if (stage === "approved") return ["done", "done", "done"];
  return ["done", "waiting", "waiting"]; // rejected
}

// 3. One request card
function requestCard(req, redraw) {
  const hall = halls.find(function (h) {
    return h.id === req.hallId;
  });

  const statusText = {
    faculty: "Pending Faculty Approval",
    admin: "Pending Admin Approval",
    approved: "Approved",
    rejected: "Rejected"
  };

  const box = card({ marginBottom: "20px" });

  // Top row: title on the left, chain on the right
  const topRow = el("div", "", {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "12px"
  });
  topRow.appendChild(el("div", '"' + req.event + '" by ' + req.by, {
    fontSize: "22px",
    fontWeight: "bold"
  }));

  const chain = el("div", "", { display: "flex", alignItems: "center", gap: "8px" });
  const states = chainStates(req.stage);
  chain.appendChild(chainStep("Student", states[0]));
  chain.appendChild(el("span", "→"));
  chain.appendChild(chainStep("Faculty", states[1]));
  chain.appendChild(el("span", "→"));
  chain.appendChild(chainStep("Admin", states[2]));
  chain.appendChild(el("span", "/ " + statusText[req.stage], { fontSize: "14px" }));
  topRow.appendChild(chain);

  box.appendChild(topRow);

  // Detail lines
  box.appendChild(el("div", "Venue: " + hall.name + " | " + req.date + " | " + req.start + " - " + req.end, {
    marginBottom: "6px"
  }));
  box.appendChild(el("div", "Specs Requested: " + req.specs, {
    color: theme.mutedText
  }));

  // Buttons (only while the request is still waiting)
  if (req.stage === "faculty" || req.stage === "admin") {
    const buttonRow = el("div", "", {
      display: "flex",
      justifyContent: "flex-end",
      gap: "12px",
      marginTop: "12px"
    });

    buttonRow.appendChild(button("Approve", "approve", function () {
      req.stage = req.stage === "faculty" ? "admin" : "approved";
      redraw();
    }));
    buttonRow.appendChild(button("Reject", "reject", function () {
      req.stage = "rejected";
      redraw();
    }));

    box.appendChild(buttonRow);
  }

  return box;
}

// 4. The whole Approvals page
function approvalsPage() {
  const page = el("div", "", { padding: "32px" });

  function draw() {
    page.innerHTML = "";

    // Header row: title + role dropdown
    const header = el("div", "", {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: "20px"
    });
    header.appendChild(el("h2", "Approval Dashboard (VIT Pune)", { margin: "0" }));

    const roleSelect = el("select", "", {
      padding: "10px 16px",
      fontSize: "16px",
      borderRadius: "8px",
      border: "1px solid " + theme.border,
      background: theme.card,
      fontFamily: theme.font
    });
    ["Student", "Faculty Coordinator", "Admin"].forEach(function (role) {
      roleSelect.appendChild(el("option", "Role: " + role));
    });
    roleSelect.value = "Role: Faculty Coordinator";
    header.appendChild(roleSelect);

    page.appendChild(header);

    // Pending counter
    const pendingCount = requests.filter(function (r) {
      return r.stage === "faculty" || r.stage === "admin";
    }).length;
    page.appendChild(el("div", "Active Pending Requests: " + pendingCount, {
      display: "inline-block",
      background: theme.lightPurple,
      padding: "8px 18px",
      borderRadius: "999px",
      marginBottom: "20px"
    }));

    // One card per request
    requests.forEach(function (req) {
      page.appendChild(requestCard(req, draw));
    });
  }

  draw();
  return page;
}