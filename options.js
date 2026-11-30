const $ = (id) => document.getElementById(id);

chrome.storage.local.get({ provider: "gemini", apiKey: "", model: "" }, (s) => {
  $("provider").value = s.provider;
  $("apiKey").value = s.apiKey;
  $("model").value = s.model;
});

$("show").addEventListener("click", () => {
  const input = $("apiKey");
  const hidden = input.type === "password";
  input.type = hidden ? "text" : "password";
  $("show").textContent = hidden ? "छिपाएँ" : "दिखाएँ";
});

function show(text, kind) {
  $("msg").textContent = text;
  $("msg").className = "result " + kind;
}

$("save").addEventListener("click", async () => {
  const key = $("apiKey").value.trim();
  if (!key) return show("पहले key पेस्ट करें", "err");
  await chrome.storage.local.set({ provider: $("provider").value, apiKey: key, model: $("model").value.trim() });
  $("save").disabled = true;
  show("सेव हो गया, AI जाँच रहे हैं…", "wait");
  const res = await chrome.runtime.sendMessage({ type: "ai-test" });
  $("save").disabled = false;
  if (res.error) show("✗ " + res.error, "err");
  else show(`✓ AI काम कर रहा है${res.model ? `  (${res.model})` : ""}\nजवाब: ${res.text}`, "ok");
});
