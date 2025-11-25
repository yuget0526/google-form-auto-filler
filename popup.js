document.addEventListener("DOMContentLoaded", () => {
  const jsonInput = document.getElementById("jsonInput");
  const accuracyInput = document.getElementById("accuracy");
  const accuracyValue = document.getElementById("accuracyValue");
  const executeBtn = document.getElementById("executeBtn");
  const statusDiv = document.getElementById("status");

  // 保存された設定を読み込む
  chrome.storage.local.get(["json", "accuracy"], (result) => {
    if (result.json) {
      jsonInput.value = result.json;
    }
    if (result.accuracy) {
      accuracyInput.value = result.accuracy;
      accuracyValue.textContent = result.accuracy;
    }
  });

  // 正答率スライダーの変更イベント
  accuracyInput.addEventListener("input", () => {
    accuracyValue.textContent = accuracyInput.value;
  });

  // 実行ボタンのクリックイベント
  executeBtn.addEventListener("click", () => {
    const jsonStr = jsonInput.value;
    const accuracy = parseInt(accuracyInput.value, 10);

    try {
      const jsonData = JSON.parse(jsonStr);

      // 設定を保存
      chrome.storage.local.set({ json: jsonStr, accuracy: accuracy });

      statusDiv.textContent = "実行中...";

      // アクティブなタブにメッセージを送信
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs.length === 0) {
          statusDiv.textContent = "エラー: タブが見つかりません";
          return;
        }

        chrome.tabs.sendMessage(
          tabs[0].id,
          { action: "fill_form", data: jsonData, accuracy: accuracy },
          (response) => {
            if (chrome.runtime.lastError) {
              console.error(chrome.runtime.lastError);
              statusDiv.innerHTML = `エラー: ページをリロードしてください。<br><small>${chrome.runtime.lastError.message}</small>`;
            } else if (response && response.status === "success") {
              const res = response.result;
              statusDiv.innerHTML = `完了!<br>質問検出: ${res.questionsFound}<br>マッチ: ${res.matched}<br>入力: ${res.filled}`;
              if (res.questionsFound === 0) {
                statusDiv.innerHTML +=
                  '<br><span style="color:red">質問が見つかりませんでした。Googleフォームを開いていますか？</span>';
              }
            } else {
              statusDiv.textContent = `エラー: ${
                response ? response.message : "不明なエラー"
              }`;
            }
          }
        );
      });
    } catch (e) {
      statusDiv.textContent = "JSONの形式が正しくありません";
    }
  });
});
