"use strict";

(function () {
  const THINKING_TEXT = "Sedang mencari referensi tepercaya...";
  const NO_RESPONSE_TEXT =
    "Maaf, belum ada jawaban yang valid. Coba ubah pertanyaannya lebih spesifik.";
  const REQUEST_FAILED_TEXT =
    "Permintaan gagal diproses. Coba lagi beberapa saat.";
  const REQUEST_TIMEOUT_TEXT =
    "Permintaan timeout. Silakan ulangi dengan pertanyaan lebih singkat.";
  const REQUEST_TIMEOUT_MS = 35000;
  const MAX_CONVERSATION_MEMORY = 12;
  const CONTEXT_TEXT_LIMIT = 1200;
  const THEME_STORAGE_KEY = "health-consultant-theme";

  const DEFAULT_PROMPTS = [
    "Apa tanda awal demam berdarah yang harus diwaspadai?",
    "Bagaimana membedakan flu, pilek, dan alergi?",
    "Pola makan apa yang baik untuk kolesterol tinggi?",
    "Apa tanda dehidrasi pada orang dewasa dan anak?",
    "Kapan batuk pilek perlu diperiksa langsung?",
    "Cara menjaga tekanan darah tetap stabil itu bagaimana?",
  ];
  const PUBLIC_SAFETY_MESSAGES = {
    emergency_symptom_detected:
      "Terdeteksi kemungkinan gejala darurat. Segera cari bantuan medis darurat setempat.",
    dangerous_request_blocked:
      "Permintaan berisiko terdeteksi. Jika ini situasi krisis, segera hubungi layanan darurat setempat.",
  };

  function init() {
    const form = document.getElementById("chat-form");
    const userInput = document.getElementById("user-input");
    const chatBox = document.getElementById("chat-box");
    const nextSuggestions = document.getElementById("next-suggestions");
    const quickPrompts = document.getElementById("quick-prompts");
    const themeToggle = document.getElementById("theme-toggle");
    const themeToggleLabel = document.getElementById("theme-toggle-label");
    const submitButton = form?.querySelector('button[type="submit"]');

    if (
      !form ||
      !userInput ||
      !chatBox ||
      !nextSuggestions ||
      !quickPrompts ||
      !themeToggle ||
      !themeToggleLabel
    ) {
      console.error("Required chat elements are missing from the page.");
      return;
    }

    let isSending = false;
    const conversation = [];

    function scrollToBottom() {
      chatBox.scrollTop = chatBox.scrollHeight;
    }

    function setFormDisabled(disabled) {
      userInput.disabled = disabled;
      if (submitButton) submitButton.disabled = disabled;
    }

    function escapeHtml(value) {
      return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
    }

    function safeHttpUrl(urlValue) {
      try {
        const parsed = new URL(urlValue);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") {
          return parsed.toString();
        }
        return "";
      } catch {
        return "";
      }
    }

    function formatInlineMarkdown(value) {
      return value
        .replace(
          /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gi,
          '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
        )
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/__(.+?)__/g, "<strong>$1</strong>")
        .replace(/\*(\S(?:.*?\S)?)\*/g, "<em>$1</em>")
        .replace(/_(\S(?:.*?\S)?)_/g, "<em>$1</em>");
    }

    function renderCodeBlock(codeBlock) {
      const langClass = codeBlock.lang
        ? ` language-${codeBlock.lang.toLowerCase()}`
        : "";
      return `<pre class="code-block${langClass}"><code>${codeBlock.code}</code></pre>`;
    }

    function formatBotMessage(rawText) {
      if (typeof rawText !== "string") return "";

      const normalized = escapeHtml(rawText.trim()).replace(/\r\n?/g, "\n");
      if (!normalized) return "";

      const codeBlocks = [];
      const textWithTokens = normalized.replace(
        /```([a-zA-Z0-9_-]+)?\n([\s\S]*?)```/g,
        (_match, lang = "", code = "") => {
          const token = `__CODE_BLOCK_${codeBlocks.length}__`;
          codeBlocks.push({
            lang,
            code: code.replace(/\n+$/, ""),
          });
          return token;
        }
      );

      const lines = textWithTokens.split("\n");
      const chunks = [];
      const paragraphBuffer = [];
      let listType = null;

      function flushParagraph() {
        if (paragraphBuffer.length === 0) return;
        const paragraphText = paragraphBuffer
          .map((line) => formatInlineMarkdown(line))
          .join("<br>");
        chunks.push(`<p>${paragraphText}</p>`);
        paragraphBuffer.length = 0;
      }

      function closeList() {
        if (!listType) return;
        chunks.push(`</${listType}>`);
        listType = null;
      }

      function openList(type) {
        if (listType === type) return;
        closeList();
        listType = type;
        chunks.push(`<${type}>`);
      }

      for (const line of lines) {
        const trimmed = line.trim();

        if (!trimmed) {
          flushParagraph();
          closeList();
          continue;
        }

        const codeBlockMatch = trimmed.match(/^__CODE_BLOCK_(\d+)__$/);
        if (codeBlockMatch) {
          flushParagraph();
          closeList();
          const codeBlock = codeBlocks[Number(codeBlockMatch[1])];
          if (codeBlock) {
            chunks.push(renderCodeBlock(codeBlock));
          }
          continue;
        }

        const headingMatch = trimmed.match(/^(#{1,6})\s*(.+)$/);
        if (headingMatch) {
          flushParagraph();
          closeList();
          const level = headingMatch[1].length;
          const headingText = formatInlineMarkdown(headingMatch[2]);
          chunks.push(`<h${level}>${headingText}</h${level}>`);
          continue;
        }

        const orderedListMatch = trimmed.match(/^\d+\.\s+(.+)$/);
        if (orderedListMatch) {
          flushParagraph();
          openList("ol");
          chunks.push(`<li>${formatInlineMarkdown(orderedListMatch[1])}</li>`);
          continue;
        }

        const bulletMatch = trimmed.match(/^[-*+]\s+(.+)$/);
        if (bulletMatch) {
          flushParagraph();
          openList("ul");
          chunks.push(`<li>${formatInlineMarkdown(bulletMatch[1])}</li>`);
          continue;
        }

        closeList();
        paragraphBuffer.push(trimmed);
      }

      flushParagraph();
      closeList();

      const html = chunks.join("");
      return html || `<p>${formatInlineMarkdown(normalized)}</p>`;
    }

    function setMessageContent(messageEl, text, options = {}) {
      if (options.html) {
        messageEl.innerHTML = text;
      } else {
        messageEl.textContent = text;
      }
    }

    function appendMessage(role, text, options = {}) {
      const messageEl = document.createElement("div");
      messageEl.className = `message ${role}`;
      if (options.pending) messageEl.classList.add("is-pending");
      if (options.error) messageEl.classList.add("is-error");
      messageEl.dataset.role = role;
      setMessageContent(messageEl, text, options);
      chatBox.appendChild(messageEl);
      scrollToBottom();
      return messageEl;
    }

    function updateMessage(messageEl, text, options = {}) {
      if (!messageEl) return;
      setMessageContent(messageEl, text, options);
      messageEl.classList.toggle("is-pending", Boolean(options.pending));
      messageEl.classList.toggle("is-error", Boolean(options.error));
      scrollToBottom();
    }

    function normalizeSuggestions(items) {
      const output = [];
      if (Array.isArray(items)) {
        for (const item of items) {
          if (typeof item !== "string") continue;
          const trimmed = item.trim();
          if (!trimmed) continue;
          if (output.includes(trimmed)) continue;
          output.push(trimmed);
          if (output.length === 3) break;
        }
      }

      if (output.length < 3) {
        for (const fallback of DEFAULT_PROMPTS) {
          if (!output.includes(fallback)) output.push(fallback);
          if (output.length === 3) break;
        }
      }
      return output;
    }

    function clipContextText(value) {
      if (typeof value !== "string") return "";
      const trimmed = value.trim();
      if (!trimmed) return "";
      if (trimmed.length <= CONTEXT_TEXT_LIMIT) return trimmed;
      return `${trimmed.slice(0, CONTEXT_TEXT_LIMIT)}...`;
    }

    function pushConversation(role, text) {
      const clipped = clipContextText(text);
      if (!clipped) return;
      conversation.push({ role, text: clipped });
      if (conversation.length > MAX_CONVERSATION_MEMORY) {
        conversation.splice(0, conversation.length - MAX_CONVERSATION_MEMORY);
      }
    }

    function renderSuggestionChips(containerEl, prompts) {
      containerEl.innerHTML = "";
      for (const prompt of prompts) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "chip";
        button.textContent = prompt;
        button.addEventListener("click", () => {
          if (isSending) return;
          userInput.value = prompt;
          form.requestSubmit();
        });
        containerEl.appendChild(button);
      }
    }

    function buildBotHtml(payload) {
      const cleanedAnswer = cleanupAnswerText(payload.answer || "");
      const answerHtml = formatBotMessage(cleanedAnswer);

      let safetyHtml = "";
      if (Array.isArray(payload.safetyFlags) && payload.safetyFlags.length > 0) {
        const userVisibleMessages = payload.safetyFlags
          .map((flag) => PUBLIC_SAFETY_MESSAGES[flag])
          .filter(Boolean);
        if (userVisibleMessages.length > 0) {
          const msg = escapeHtml(userVisibleMessages[0]);
          safetyHtml = `<div class="safety-alert"><strong>Peringatan:</strong> ${msg}</div>`;
        }
      }

      let sourcesHtml = "";
      if (Array.isArray(payload.sources) && payload.sources.length > 0) {
        const sourceItems = payload.sources
          .map((source) => {
            const url = safeHttpUrl(source?.url);
            if (!url) return "";
            const title = escapeHtml(source?.title || url);
            const domain = escapeHtml(source?.domain || "web");
            return `<li><a href="${url}" target="_blank" rel="noopener noreferrer">${title}</a> <span>(${domain})</span></li>`;
          })
          .filter(Boolean)
          .join("");

        if (sourceItems) {
          sourcesHtml = `<p><strong>Sumber pendukung:</strong></p><ul class="source-list">${sourceItems}</ul>`;
        }
      }

      const disclaimerText =
        typeof payload.disclaimer === "string" && payload.disclaimer.trim()
          ? escapeHtml(payload.disclaimer.trim())
          : "";
      const disclaimerHtml = disclaimerText
        ? `<p class="meta-note">${disclaimerText}</p>`
        : "";

      const metaHtml = safetyHtml || sourcesHtml || disclaimerHtml
        ? `<div class="bot-meta">${safetyHtml}${sourcesHtml}${disclaimerHtml}</div>`
        : "";

      return `${answerHtml}${metaHtml}`;
    }

    function cleanupAnswerText(value) {
      if (typeof value !== "string") return "";
      let cleaned = value.trim();
      if (!cleaned) return "";
      cleaned = cleaned.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();

      if (/^\{[\s\S]*"answer"\s*:/i.test(cleaned)) {
        const extracted = extractAnswerFromJsonishText(cleaned);
        if (extracted) return extracted;
      }

      const inlineJsonStart = cleaned.search(/(?:^|\n)\{\s*"answer"\s*:/i);
      if (inlineJsonStart > -1) {
        cleaned = cleaned.slice(0, inlineJsonStart).trim();
      }
      return cleaned;
    }

    function extractAnswerFromJsonishText(text) {
      if (typeof text !== "string") return "";
      const cleaned = text
        .trim()
        .replace(/^```json\s*/i, "")
        .replace(/```$/i, "")
        .trim();

      try {
        const parsed = JSON.parse(cleaned);
        if (typeof parsed?.answer === "string" && parsed.answer.trim()) {
          return parsed.answer.trim();
        }
      } catch {
        // Fallback handled below.
      }

      const answerKeyIndex = cleaned.search(/"answer"\s*:/i);
      if (answerKeyIndex < 0) return "";

      let tail = cleaned.slice(answerKeyIndex).replace(/^"answer"\s*:\s*/i, "").trim();
      if (!tail) return "";

      if (tail.startsWith("\"")) {
        let out = "";
        let escaped = false;
        for (let i = 1; i < tail.length; i += 1) {
          const ch = tail[i];
          if (escaped) {
            if (ch === "n") out += "\n";
            else if (ch === "r") out += "";
            else out += ch;
            escaped = false;
            continue;
          }
          if (ch === "\\") {
            escaped = true;
            continue;
          }
          if (ch === "\"") {
            break;
          }
          out += ch;
        }
        return out.trim();
      }

      const nextKeyPatterns = [
        /,\s*"safety_flags"\s*:/i,
        /,\s*"next_suggestions"\s*:/i,
        /,\s*"sources"\s*:/i,
        /,\s*"disclaimer"\s*:/i,
      ];

      let endIndex = tail.length;
      for (const pattern of nextKeyPatterns) {
        const match = pattern.exec(tail);
        if (match && typeof match.index === "number") {
          endIndex = Math.min(endIndex, match.index);
        }
      }

      tail = tail.slice(0, endIndex).trim();
      tail = tail.replace(/^["']/, "").replace(/["',}\s]+$/g, "").trim();
      return tail;
    }

    async function safeParseJson(response) {
      try {
        return await response.json();
      } catch {
        return null;
      }
    }

    async function requestBotReply(signal) {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          conversation: conversation.slice(-MAX_CONVERSATION_MEMORY),
        }),
        signal,
      });

      const data = await safeParseJson(res);

      if (!res.ok) {
        const message =
          (typeof data?.error === "string" && data.error.trim()) ||
          (typeof data?.message === "string" && data.message.trim()) ||
          `HTTP ${res.status}`;
        throw new Error(message);
      }

      const answerCandidate =
        (typeof data?.answer === "string" && data.answer.trim()) ||
        (typeof data?.result === "string" && data.result.trim()) ||
        (typeof data?.response === "string" && data.response.trim()) ||
        "";

      return {
        answer: answerCandidate,
        sources: Array.isArray(data?.sources) ? data.sources : [],
        safetyFlags: Array.isArray(data?.safetyFlags) ? data.safetyFlags : [],
        disclaimer: typeof data?.disclaimer === "string" ? data.disclaimer : "",
        nextSuggestions: normalizeSuggestions(data?.nextSuggestions),
      };
    }

    function applyTheme(theme) {
      const normalized = theme === "dark" ? "dark" : "light";
      document.documentElement.dataset.theme = normalized;
      localStorage.setItem(THEME_STORAGE_KEY, normalized);
      themeToggleLabel.textContent = normalized === "dark" ? "Light Mode" : "Dark Mode";
    }

    function initTheme() {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "dark" || saved === "light") {
        applyTheme(saved);
        return;
      }

      const prefersDark =
        window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      applyTheme(prefersDark ? "dark" : "light");
    }

    function addWelcomeMessage() {
      const welcome = {
        answer:
          "## Halo, saya SehatMate Consultant\nSaya bantu edukasi kesehatan berbasis sumber tepercaya. Tanyakan gejala, pencegahan, nutrisi, atau gaya hidup sehat.",
        sources: [],
        safetyFlags: [],
        disclaimer:
          "Gunakan informasi ini sebagai edukasi. Untuk diagnosis dan terapi personal, konsultasikan dengan tenaga medis.",
      };
      appendMessage("bot", buildBotHtml(welcome), { html: true });
    }

    themeToggle.addEventListener("click", () => {
      const current = document.documentElement.dataset.theme;
      applyTheme(current === "dark" ? "light" : "dark");
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (isSending) return;

      const userMessage = userInput.value.trim();
      if (!userMessage) return;

      pushConversation("user", userMessage);
      appendMessage("user", userMessage);
      userInput.value = "";

      const thinkingEl = appendMessage("bot", THINKING_TEXT, { pending: true });

      isSending = true;
      setFormDisabled(true);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      try {
        const payload = await requestBotReply(controller.signal);

        if (payload.answer) {
          updateMessage(thinkingEl, buildBotHtml(payload), { html: true });
          pushConversation("assistant", payload.answer);
        } else {
          updateMessage(thinkingEl, NO_RESPONSE_TEXT);
        }

        renderSuggestionChips(
          nextSuggestions,
          normalizeSuggestions(payload.nextSuggestions)
        );
      } catch (error) {
        console.error("Chat request failed:", error);
        const text =
          error?.name === "AbortError" ? REQUEST_TIMEOUT_TEXT : REQUEST_FAILED_TEXT;
        updateMessage(thinkingEl, text, { error: true });
      } finally {
        clearTimeout(timeoutId);
        isSending = false;
        setFormDisabled(false);
        userInput.focus();
      }
    });

    initTheme();
    renderSuggestionChips(quickPrompts, DEFAULT_PROMPTS);
    renderSuggestionChips(nextSuggestions, DEFAULT_PROMPTS.slice(0, 3));
    addWelcomeMessage();
    userInput.focus();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
