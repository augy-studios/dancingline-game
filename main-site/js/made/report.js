// The window for reporting a made level.

import { closeModal, openModal } from "../ui.js";
import { report, REASONS } from "./cloud.js";
import { MOST_NOTE } from "./shared.js";

const $ = (id) => document.getElementById(id);
let level = null;
let ticket = 0;

export function openReport(id) {
  level = id;
  ticket += 1;
  $("reportForm").reset();
  $("reportForm").hidden = false;
  $("reportSend").disabled = false;
  say("");
  openModal("reportModal");
}

function say(text, tone = "") {
  $("reportMsg").textContent = text;
  $("reportMsg").className = `run-status ${tone}`;
}

async function onSend(event) {
  event.preventDefault();
  const reason = new FormData(event.target).get("reason");
  if (!reason) return say("Pick a reason.", "error");
  const mine = ticket;
  $("reportSend").disabled = true;
  say("Sending.");
  try {
    await report(level, reason, $("reportNote").value.trim());
  } catch (err) {
    if (mine !== ticket) return;
    $("reportSend").disabled = false;
    return say(err.message, "error");
  }
  if (mine !== ticket) return;
  $("reportForm").hidden = true;
  say("Thank you. Your report was sent.", "ok");
  $("reportClose").focus({ preventScroll: true });
}

export function initReport() {
  $("reportReasons").append(...REASONS.map((r) => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "reason";
    input.value = r.id;
    label.append(input, r.text);
    return label;
  }));
  $("reportNote").maxLength = MOST_NOTE;
  $("reportForm").addEventListener("submit", onSend);
  $("reportClose").addEventListener("click", () => closeModal("reportModal"));
}
