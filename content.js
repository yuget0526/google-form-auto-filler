chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "fill_form") {
    console.log("Received fill_form request", request);
    try {
      const result = fillForm(request.data, request.accuracy);
      sendResponse({ status: "success", result: result });
    } catch (e) {
      console.error(e);
      sendResponse({ status: "error", message: e.toString() });
    }
  }
  return true;
});

function fillForm(data, accuracy) {
  console.log("Starting fillForm", data, accuracy);

  const logs = [];
  const questions = document.querySelectorAll('div[role="listitem"]');
  logs.push(`Found ${questions.length} question containers.`);

  let matchedCount = 0;
  let filledCount = 0;

  questions.forEach((qContainer, index) => {
    // 1. 質問文の取得
    // Googleフォームの質問文は通常 div[role="heading"] 内にある
    const questionTextEl = qContainer.querySelector('div[role="heading"]');
    if (!questionTextEl) {
      logs.push(`[Q${index}] No heading found.`);
      return;
    }

    // spanが含まれている場合があるので、テキスト取得を少し丁寧に
    const questionText = questionTextEl.textContent.trim();
    // logs.push(`[Q${index}] Text: "${questionText.substring(0, 20)}..."`);

    // 2. JSONデータとのマッチング
    let targetAnswer = null;
    let matchedKey = null;
    let maxMatchLength = -1;

    for (const key in data) {
      // 改行コードや余分な空白を削除して比較
      const normalizedQuestion = questionText.replace(/\s+/g, "");
      const normalizedKey = key.replace(/\s+/g, "");

      if (normalizedQuestion.includes(normalizedKey)) {
        // 最長一致ロジック: より長いキーがマッチしたらそちらを優先する
        // 例: "問1" と "問11" がある場合、"問11" の質問文には両方マッチするが、
        // "問11" の方が長いため優先される。
        if (normalizedKey.length > maxMatchLength) {
          targetAnswer = data[key];
          matchedKey = key;
          maxMatchLength = normalizedKey.length;
        }
      }
    }

    if (!targetAnswer) {
      // logs.push(`[Q${index}] No match for "${questionText.substring(0, 10)}..."`);
      return;
    }

    matchedCount++;
    logs.push(`[Q${index}] Matched with "${matchedKey}"`);

    // 3. 正答率判定
    const isCorrect = Math.random() * 100 < accuracy;

    // 4. 入力タイプ別の処理
    const radios = qContainer.querySelectorAll('div[role="radio"]');
    const checkboxes = qContainer.querySelectorAll('div[role="checkbox"]');
    const textInputs = qContainer.querySelectorAll(
      'input[type="text"], textarea'
    );
    const listboxes = qContainer.querySelectorAll('div[role="listbox"]');

    let filled = false;
    if (radios.length > 0) {
      filled = handleSelection(radios, targetAnswer, isCorrect);
    } else if (checkboxes.length > 0) {
      filled = handleSelection(checkboxes, targetAnswer, isCorrect);
    } else if (listboxes.length > 0) {
      logs.push(`[Q${index}] Dropdown skipped.`);
    } else if (textInputs.length > 0) {
      filled = handleText(textInputs, targetAnswer, isCorrect);
    }

    if (filled) filledCount++;
  });

  return {
    questionsFound: questions.length,
    matched: matchedCount,
    filled: filledCount,
    logs: logs,
  };
}

function handleSelection(elements, targetAnswer, isCorrect) {
  const options = Array.from(elements);
  let targetOption = null;

  const answerMap = options.map((el) => {
    const label =
      el.getAttribute("aria-label") || el.dataset.value || el.textContent || "";
    return { element: el, label: label };
  });

  // ターゲットの回答を含む選択肢を探す
  const correctOption = answerMap.find((item) =>
    item.label.includes(targetAnswer)
  );

  if (isCorrect) {
    if (correctOption) {
      targetOption = correctOption.element;
    }
  } else {
    const wrongOptions = answerMap.filter((item) => item !== correctOption);
    if (wrongOptions.length > 0) {
      const randomIdx = Math.floor(Math.random() * wrongOptions.length);
      targetOption = wrongOptions[randomIdx].element;
    }
  }

  if (targetOption) {
    const isChecked = targetOption.getAttribute("aria-checked") === "true";
    if (!isChecked) {
      targetOption.click();
      return true;
    }
  }
  return false;
}

function handleText(elements, targetAnswer, isCorrect) {
  let filled = false;
  elements.forEach((input) => {
    const valueToSet = isCorrect ? targetAnswer : "";
    input.value = valueToSet;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    filled = true;
  });
  return filled;
}
