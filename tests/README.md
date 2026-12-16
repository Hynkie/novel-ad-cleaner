# 測試

這裡有三種測試：

- `regress.js`：回歸測試，用真正的書確認清理結果沒有意外改變。
- `checks.js`：功能檢查，用自己編的小段文字確認「可疑殘留」、已知號碼的容錯比對和幾條容易壞掉的掃描規則，不需要書。
- `removed.js`：刪除內容檢查，列出會被刪掉、又含有作者的話常見字眼的片段，避免誤刪作者的話。

## 功能檢查

```bash
node tests/checks.js
```

每一項顯示 `PASS` 或 `FAIL`，全部通過時結束碼為 0。要測別的版本，加 `--page 網頁檔`。需要 Node 和 Playwright。

## 刪除內容檢查

```bash
node tests/removed.js 書本資料夾
```

每本書裡會被刪掉、又含有「珠、加更、求收藏、作者、番外」等字眼的片段都會列出來，附上前後文。這些字眼廣告也會用，所以列出來不代表刪錯，要人看過才知道。

- 看過、確定該刪的片段記在 `reviewed.json`，之後不再列出。只存雜湊值，不含書的內容；只差在數字（日期、號碼）的片段算同一個。
- 有未看過的片段時結束碼為 1。
- 全部看過、確定都該刪之後，記為已看過：

```bash
node tests/removed.js 書本資料夾 --approve
```

加 `--all` 連已看過的也列出；加 `--page 網頁檔` 測別的版本。

## 回歸測試

確認改了規則之後，已經測過的書清理結果沒有意外改變。

- `expected.json` 只存每本書的指紋（雜湊值），不含書的內容。書本身不放進這個 repo，要另外保留。
- 書本用檔案內容辨認，檔名可以隨意改。

### 執行

把書（`.txt`）放進同一個資料夾，然後：

```bash
node tests/regress.js 書本資料夾
```

每本書會顯示 `SAME`（和指紋相同）、`DIFF`（結果改變了）或 `NEW`（未測過的書）。需要 Node 和 Playwright。

### 結果改變時

用上一個版本和目前版本各跑一次，再比較兩份輸出：

```bash
git show HEAD:index.html > /tmp/old.html
node tests/regress.js 書本資料夾 --page /tmp/old.html --out /tmp/old
node tests/regress.js 書本資料夾 --out /tmp/new
diff -r /tmp/old /tmp/new
```

確認改變都是改善之後，更新指紋：

```bash
node tests/regress.js 書本資料夾 --update
```

新書也用 `--update` 加入，會自動編號。
