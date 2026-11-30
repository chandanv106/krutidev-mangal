const $ = (id) => document.getElementById(id);

chrome.storage.local.get({ provider: "gemini", apiKey: "", model: "" }, (s) => {
  $("provider").value = s.provider;
  $("apiKey").value = s.apiKey;
  $("model").value = s.model;
});

$("save").addEventListener("click", async () => {
  const msg = $("msg");
  await chrome.storage.local.set({
    provider: $("provider").value,
    apiKey: $("apiKey").value.trim(),
    model: $("model").value.trim(),
  });
  msg.className = "msg";
  msg.textContent = "सेव हो गया, AI जाँच रहे हैं…";
  const res = await chrome.runtime.sendMessage({ type: "ai-test" });
  if (res.error) {
    msg.className = "msg err";
    msg.textContent = "✗ " + res.error;
  } else {
    msg.className = "msg ok";
    msg.textContent = `✓ AI काम कर रहा है${res.model ? ` (model: ${res.model})` : ""}\nजवाब: ${res.text}`;
  }
});
