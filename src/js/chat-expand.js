// Full-screen chat toggle. On phones the chat lives inside a tab panel and
// long LLM answers (tables, code, lists) get cramped; expanding pins the
// chat to the whole viewport, like a messaging app. Esc or the button exits.
const btn = document.getElementById("chat-expand");

function setExpanded(on) {
  document.body.classList.toggle("chat-expanded", on);
  btn.setAttribute("aria-pressed", String(on));
  const label = on ? "Exit full-screen chat" : "Expand chat to full screen";
  btn.setAttribute("aria-label", label);
  btn.title = on ? "Exit full screen" : "Expand chat";
  const msgs = document.getElementById("ns-msgs");
  if (msgs) requestAnimationFrame(() => { msgs.scrollTop = msgs.scrollHeight; });
}

if (btn) {
  btn.addEventListener("click", () =>
    setExpanded(!document.body.classList.contains("chat-expanded")));
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && document.body.classList.contains("chat-expanded")) setExpanded(false);
  });
}
