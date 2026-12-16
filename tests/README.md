# 測試

這裡有兩種測試：

- `regress.js`：回歸測試，用真正的書確認清理結果沒有意外改變。
- `checks.js`：功能檢查，用自己編的小段文字確認「可疑殘留」和已知號碼的容錯比對，不需要書。

## 功能檢查

```bash
node tests/checks.js
```

每一項顯示 `PASS` 或 `FAIL`，全部通過時結束碼為 0。要測別的版本，加 `--page 網頁檔`。需要 Node 和 Playwright。

# 回歸測試

確認改了規則之後，已經測過的書清理結果沒有意外改變。

- `expected.json` 只存每本書的指紋（雜湊值），不含書的內容。書本身不放進這個 repo，要另外保留。
- 書本用檔案內容辨認，檔名可以隨意改。

## 執行

把書（`.txt`）放進同一個資料夾，然後：

```bash
node tests/regress.js 書本資料夾
```

每本書會顯示 `SAME`（和指紋相同）、`DIFF`（結果改變了）或 `NEW`（未測過的書）。需要 Node 和 Playwright。

## 結果改變時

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
