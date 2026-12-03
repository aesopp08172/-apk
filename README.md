# Vindictus Pocket · 瑪英掌機單機重建

第一個可玩戰役係北方廢墟「決戰」嘅頭目戰。玩家操控菲歐娜，以劍盾迎戰赤怒酋長。專案以 Retroid Pocket 6 嘅橫向畫面同實體手掣為目標。模型網格、裝備、角色動作、場景圖形同音效全部由程式生成。專案屬非官方研究試作。

## v0.3 ·「不變的羈絆」菲歐娜

依照台服 2021 年「不變的羈絆」宣傳圖重建同一個造型。兩幅圖用相近嘅正面角度同裁切，方便對照面部、肩甲、腰線、劍柄同鷹紋盾。[Nexon 活動頁](https://tw.nexon.com/mh/zh/211012kizuna/)

| 官方參考 | 由 GLB 渲染 |
| --- | --- |
| <img src="https://nxtw.dn.nexoncdn.co.kr/mh/event/2021/1008_vtqezwik8y/page01/con01/fiona.png" width="330" alt="Nexon 台服活動原圖"> | <img src="docs/fiona-front.jpg" width="330" alt="程式重建模型正面"> |

新造型連裝備有 14,109 個三角面。淺金短髮、藍眼、白頸巾、胸前黑色交叉繫帶、銀藍色束腰甲、白色裙襬同深藍金鷹盾都係立體網格。兩邊肩甲形狀不同，右手握住劍柄、劍尖向下。面貌係以單張圖近似重建；後腦、盾背、靴同埋被盾擋住嘅身體按可見輪廓推定。對比正面圖，現版髮束較粗，兩頰同腰部線條較直；呢幾處仍有調整空間。

[下載完整菲歐娜 GLB](https://github.com/aesopp08172/-apk/raw/refs/tags/v0.3.0/assets/models/fiona-reference.glb) · [離線模型檢視器](https://github.com/aesopp08172/-apk/raw/refs/tags/v0.3.0/downloads/Model-Viewer.html) · [全套模型及生成源碼 ZIP](https://github.com/aesopp08172/-apk/raw/refs/tags/v0.3.0/downloads/Models.zip) · [另一角度同全身圖](docs/fiona-reference.jpg)

檢視器預設展示活動造型。「面部」掣可以切換近鏡，拖動畫面可以檢查側面同背面。銀腰甲連裙、長劍同鷹盾另有獨立 GLB。[三件裝備及其他模型](assets/models/)

用 `blender -b -t 4 --python-exit-code 1 --python tools/reference-preview.py` 可由已匯出嘅 GLB 重製上面嘅模型對照圖。遊戲同檢視器均可離線使用。

## v0.2 · 傭兵造型同赤怒酋長

![菲歐娜、赤怒酋長同四件裝備嘅多角度模型圖](docs/model-sheet.jpg)

菲歐娜連裝備共 3,120 個三角面，赤怒酋長連鐵錘共 5,244 個。兩個角色同四件裝備都由遊戲用緊嘅幾何源碼生成。可以下載離線檢視器轉動同放大模型，或者將 GLB 拖入 Blender、Godot 或其他支援 glTF 2.0 嘅編輯器。[下載離線模型檢視器](https://github.com/aesopp08172/-apk/raw/refs/heads/main/downloads/Model-Viewer.html) · [下載模型包](https://github.com/aesopp08172/-apk/raw/refs/heads/main/downloads/Models.zip)

| 角色 | 獨立裝備 |
| --- | --- |
| [菲歐娜](assets/models/fiona.glb) | [傭兵長劍](assets/models/crimson-blade-longsword.glb)、[木盾](assets/models/wooden-shield.glb)、[卡布蘭傭兵束腰服](assets/models/crimson-blade-tunic.glb) |
| [赤怒酋長](assets/models/gnoll-chieftain.glb) | [酋長鐵錘](assets/models/chieftain-hammer.glb) |

角色 GLB 係分件靜態模型。可喺編輯器獨立選取頭、四肢同裝備，擺姿勢或更換武器。遊戲內斬擊、盾反同揮槌由 JavaScript 即時計算；匯出檔暫未附蒙皮骨架或動畫片段。面形、色澤同身高比例按早期劍盾造型近似重建。菲歐娜喺官方版本亦曾更換面部模型。[官方面模改版說明](https://vindictus.nexon.net/news/96329/developer-s-note-renewal-to-fiona-s-appearance)

用以下指令，從 [models.js](models.js) 重新生成 GLB，並核對裝備掛點、材質同網格。

```sh
node tools/export-models.cjs
node tests/models.cjs
python3 tools/standalone.py --source model-viewer.html downloads/Model-Viewer.html
```

## 戰鬥原型

![菲歐娜面對赤怒酋長迴旋巨槌嘅實際遊戲畫面](docs/decisive-battle.png)

## 安裝同操作

喺 GitHub Releases 下載 Pocket-Duel.apk，放入 Android 掌機安裝，橫向開啟 Pocket Duel。電腦可下載同一版本嘅 Pocket-Duel.html，用瀏覽器開檔，即可離線遊玩。戰績儲喺本機。 [下載 APK](https://github.com/aesopp08172/-apk/raw/refs/heads/main/downloads/Pocket-Duel.apk) · [下載離線 HTML](https://github.com/aesopp08172/-apk/raw/refs/heads/main/downloads/Pocket-Duel.html)

| 動作 | 掌機掣位 | 鍵盤 |
| --- | --- | --- |
| 出戰、再戰 | Start 或南面按鍵 | Enter |
| 移動 | 左搖桿、方向鍵 | WASD、方向鍵 |
| 普攻、重擊 | 西面、北面按鍵 | J、K |
| 閃避、舉盾 | 南面按鍵、LB | 空白鍵、L |
| 切換鎖定、暫停 | R3、Start | Q、Esc |

睇酋長抬槌判斷避法。迴旋槌可以打到背後，直劈就可以向側邊閃。用菲歐娜喺受擊前一刻舉盾，成功後撳重擊可以反擊。兩下普攻接重擊傷害較高，亦需要更長空檔。

## 還原範圍同依據

| 對象 | 第一版重建 | 參考 |
| --- | --- | --- |
| 菲歐娜 | 劍盾角色輪廓、戰鬥姿勢、擋格後反擊。採用英語版更新資料作機制參照，唔同年代補丁有差異。 | [Nexon 劍盾更新](https://vindictus.nexon.net/news/2310/fiona-revamp-update) · [防守反擊更新](https://vindictus.nexon.net/news/8264/bow-and-blade-balance-and-bug-fixes) |
| 裝備 | 傭兵長劍、木盾、卡布蘭傭兵束腰服嘅簡化外形。 | [長劍](https://heroes.fws.tw/items/equip_items/info/longsword_swordwind) · [木盾](https://heroes.fws.tw/items/equip_items/info/shield_wooden) · [束腰服](https://heroes.fws.tw/items/equip_items/info/swordwind_upper_2017) |
| 北方廢墟「決戰」 | 最後頭目戰嘅石造場景。完整副本路線、沿途敵群同物件互動仍待重建。 | [戰役資料同圖片](https://heroes.fws.tw/quests/quests/info/quest_gnoll_chieftain) |
| 赤怒酋長 | 紅毛獸人輪廓、護甲同巨槌。頭目用全周迴旋同正面下砸兩招，判定範圍跟畫面預警一致。 | [頭目資料](https://vindictus.fandom.com/wiki/Gnoll_Chieftain_%28Decisive_Battle%29) · [招式記錄](https://vindictus.fandom.com/wiki/Boss_Fight_Strategies) |

模型比例、顏色、鏡頭、攻擊距離、傷害同幀窗係今版近似值。角色捏面、通用換裝、部位破壞同其他戰役仍待開發。之後嘅還原工作會逐項記錄參考版本、畫面特徵、實作差異同驗證結果。

## 開發同驗證

用瀏覽器開 index.html，或者執行以下指令。JavaScript 遊戲核心無第三方 runtime 依賴。

```sh
node tests/combat.cjs
node tests/decisive-battle.cjs
node tests/duel-benchmark.cjs
python3 tools/standalone.py dist/Pocket-Duel.html
```

若已安裝 Python Playwright 同 Chromium，可以用 `python3 tests/offline_browser.py dist/Pocket-Duel.html` 測試離線啟動、控制器輸入同戰績重讀。

Android 使用系統 WebView，APK 包含遊戲檔案，無需網絡權限。裝有 JDK 17、Android SDK Platform 35 同 Build Tools 35.0.0 嘅 Linux 環境，可設定 ANDROID_HOME，再執行以下指令。打包工具會驗證 APK 簽章及對齊。

```sh
bash android/build.sh
```

APK 輸出到 android/build/pocket-duel.apk，以本機 Android 開發金鑰簽署。自行重建時，要沿用同一把金鑰先可覆蓋安裝並保留戰績。

## RP6 真機驗收

| 項目 | 驗收方法 |
| --- | --- |
| 離線 | 開飛行模式，完全退出遊戲，再由主畫面開啟，打一場再重試。 |
| 操控 | 只用內置手掣由開始畫面打到勝負再重試。記低搖桿死區、實體掣位同有冇漏按。 |
| 存檔 | 贏一場，記低戰績，再退出重開比較。 |
| 休眠 | Boss 起手時鎖屏，解鎖後檢查暫停狀態同輸入。 |
| 效能 | 記低系統 WebView 版本、螢幕更新率同裝置模式，連打 20 分鐘量度幀時間同發熱。 |

桌面測試只覆蓋戰鬥模擬、渲染、瀏覽器輸入同存檔流程。真機幀率、續航、手掣延遲同喇叭音效仲要喺 RP6 量度。
