# 騎樓格鬥誌（`pg-streetclash`）— 遊戲規劃文檔

> **用途：** 本 repo 的遊戲權威規格——coding agent 改動前必讀：這個遊戲是什麼、規則、設計限制、優化方向。
> **整理方式：** 從本 repo 實作反向整理（2026-08-23）。**改玩法先改此檔再改碼**；本檔與程式碼衝突時，以「規則（§3）」描述的設計意圖為準回報差異。
> **上游契約：** [PG-GAME-AGENT-GUIDE.md](https://github.com/sampot/playgrounds/blob/main/docs/PG-GAME-AGENT-GUIDE.md)（唯一必讀；本檔不重複其全文）· 型錄條目 `playgrounds/catalog/entries/pg-streetclash.yaml`

## 1. 一句話

霓虹騎樓擂台上的 1v1 即時格鬥：三名拳手各有拳／踢／耗氣絕招／防禦，街機三連戰、對戰三戰兩勝、修練無限重置；致敬格鬥遊戲類型，非任一商業作品復刻。

## 2. 定案速覽（待上架驗收）

| 項 | 值 |
| --- | --- |
| catalog id / kind / series | `pg-streetclash` / `game` / `街機` |
| status | `unlisted` |
| 模式 | 街機闖關 **3 關**（小梅→阿傑→阿強，AI 由 rookie 到 boss）；versus 對戰；training 修練 |
| 角色 | 阿傑「均衡」HP100／小梅「迅捷」HP85／阿強「剛猛」HP115（速度與招表互逆） |
| 賽制 | 每關一勝晉級（街機）／三戰兩勝（versus）；回合時限 **99** 秒、時間到比血量 |
| 系統 | startup/active/recovery 幀架構、防禦減傷至 22%、氣條絕招、seed 決定性 AI |
| 戰績 | `PG.kv` key `"progress"`（**無前綴**，見 §5）；記 plays/best/arcadeClear |
| 素材 | Kenney Toon Characters 立繪＋Kenney 音效＋Not Jam 配樂（CC0）；場景程序繪製 |
| 交付形 | 純 HTML＋CSS＋ESM JS；無 build；`npx vitest run` 測試 |

## 3. 完整規則（現行實作）

### 3.1 場地與賽制

- 舞台寬 800、地面 y=380、活動範圍 x∈[40+半寬, 760−半寬]；重力 0.72/幀。兩人體距 <18px 自動互推分離。
- 回合 60Hz、99 秒倒數（training 不倒數）。KO＝擊倒者勝；時間到血多者勝（平手無人得分、直接下一局）。
- versus／街機每場 `wins≥2` 結束（三戰兩勝）；**街機特例：玩家先取一勝且未失一局即「關卡突破」**進下一關（實質單局過關），第三關贏下＝制霸。
- training：KO 或時間到自動滿血復位並顯示提示，永不出結果。

### 3.2 角色招式表（startup/active/recovery 幀｜傷害｜射程｜擊退）

| 角色 | 拳 | 踢 | 絕招（氣費） |
| --- | --- | --- | --- |
| 阿傑 | 5/4/10｜9｜58｜kb3 | 7/5/12｜15｜72｜kb5 | 10/8/20｜**30**｜95｜kb9（50 氣） |
| 小梅 | **3**/3/**8**｜7｜52 | 5/4/**10**｜12｜66 | **6**/6/**16**｜22｜88（45 氣） |
| 阿強 | 7/4/12｜**12**｜62 | 9/5/14｜**18**｜78 | 12/10/24｜**38**｜100｜kb12（55 氣） |

- 氣條 0–100：拳踢命中得 energyGain（阿傑 10/14、小梅 12/16、阿強 8/12）、成功防禦 +6；絕招命中不回氣。氣不足放絕招直接失敗（`startMove` 回 false）。
- 出招收招期間不可再出招（recovery 內可被確反）；攻擊框僅 active 幀存在（高 36、固定於 y−70 高度），每次出手至多命中一次（`hitThisMove`）。
- 受擊：hitstun 幀數 8（被防）或 `12+floor(傷害/4)`；受創後 4 幀無敵；防禦需面向攻擊者才成立，減傷至 `ceil(22%)`。

### 3.3 AI 行為（決定性 seed）

- 三段難度參數：反應率 react＝boss 0.78／standard 0.55／rookie 0.35；攻擊慾 aggro＝0.72/0.58/0.42。
- 決策序（每幀以 seed 派生亂數）：玩家攻擊中且距離 <120 → 以 react 機率舉防（冷卻 10 幀）；氣滿且距 <100 → aggro×0.45 放絕招（冷卻 24）；距 <85 → aggro 近身出招（55% 拳／45% 踢，冷卻 16）；距 >130 → 前進逼近（4% 隨機跳）；距 <55 → 25% 後撤拉距。`aiCooldown` 歸零前完全靜止。
- RNG 為 seed 鏈式派生（`roll(seed++)`），同 seed 完全可重現——測試以此斷言決定性。

### 3.4 邊界處理

- `tick` 為純函式（structuredClone 整場複製後改動），phase 非 fighting 時只跑 intro 倒數或 roundEnd 停拍（120 幀）。
- 輸入邊緣化：攻擊鍵只在按下那一幀生效（edge trigger），按住不會連發；搖桿死區 0.15。
- 頁面隱藏即 suspend（輸入歸零＋音樂暫停），回來 resume，不會鍵卡住或音樂漏播。

## 4. 操作與畫面

| 輸入 | 動作 |
| --- | --- |
| `←→` / `A D` | 移動（類比搖桿支援半速） |
| `↑` / `W` | 跳躍 |
| `J` | 拳 |
| `K` | 踢 |
| `L` | 絕招（需氣） |
| `I` | 防禦（按住） |
| 觸控 | 左下虛擬搖桿＋右下招式鍵（input.js `mountTouchControls`） |

- HUD 一列：回合數、比分（如 `1–0`）、氣條、雙方 HP；訊息列顯示開場詞／局間訊息／勝敗。
- 大廳選模式（arcade/versus/training）＋角色；結束面板依 outcome 顯示「關卡突破！」（附下一關鈕）、「擂台制霸！」或敗北（附再來一次）。
- 渲染 Canvas 2D：Kenney Toon 立繪逐 pose 切換（idle/walk0/walk1/jump/punch/kick/hurt/down）、受擊閃白 flash、背景程序繪製騎樓霓虹。Mobile-first；禁 `alert`／`confirm`／`prompt`。

## 5. 持久化（KV 權威）

| key | 內容 | 讀寫時機 |
| --- | --- | --- |
| `"progress"`（經 `PG.kv`） | `{ plays, best, arcadeClear }` JSON；best＝`勝局×100＋街機(關卡+1)×50` 的歷史最高 | 大廳載入讀取；matchEnd 時 `mergeProgress` 後 PUT |

- **異常（如實記錄）：key 為裸字串 `"progress"`、無 `streetclash:` 前綴**。宿主 KV 無 per-SAM 命名空間，與其他同樣用裸 key 的 SAM 會互相覆蓋——建議改為 `streetclash:progress:v1` 並做舊值遷移讀取。
- KV 失敗一律靜默降級（toast「進度同步失敗，仍可繼續玩」），不例外炸出。
- 音效開關僅記憶體，未持久化；本 repo 無 localStorage、無 functions.js（純前端，KV 全走宿主）。

## 6. 美術／音效／署名

- `assets/sprites/{jie,mei,qiang}/`：Kenney **Toon Characters 1**（CC0）pose 圖（阿傑=Male person、小梅=Female person、阿強=Robot）；授權副本在 `assets/licenses/kenney-toon*.txt`。
- `assets/audio/`：音效取樣 Kenney Impact Sounds/UI Audio/Digital Audio（hit/light/heavy/block=soft/coin/click/ok）；配樂 Not Jam **Critical Theme (Loopable)**（music.ogg 迴圈）。皆 CC0，仍照慣例署名——見 `ATTRIBUTION.md`。
- **異常（如實記錄）**：repo 內殘留上一版（射擊遊戲？）素材——`assets/images/{plane,enemy-plane,npc,hero-attack,...}.png`、根層 `hero.png`/`rival.png`/重複 ogg 與 `blippy-bits` 授權檔——現行程式碼完全未引用，卻仍列在 `sam-manifest.json` files。建議清理素材＋manifest 同步瘦身。
- 新增素材：拷進 `assets/`、更新 `ATTRIBUTION.md`、同步 `sam-manifest.json`。

## 7. 測試（`npx vitest run`）

現有覆蓋（`game.test.js`，約 20 例）：角色資料齊全與差異化（速度/HP/招表排序不變式）、versus/arcade 開局映射與 resetRound、碰撞幾何（boxesOverlap、active 幀才有 hitbox、movePhase 三段）、傷害與防禦（applyHit 扣血＋特效、block 大幅減傷、special 耗氣與不足拒絕）、物理（落地、hitstun 歸零轉 knockdown）、模擬迴圈（seed 決定性、移動輸入收距、training KO 自動復位不出結果、simulate helper 收斂）、outcome 與 progress（summarize 欄位、stageClear 推進、mergeProgress best/plays/arcadeClear、roll 穩定）、input（搖桿死區正規化、攻擊 edge 一幀觸發）。

改動招表/AI 參數必補對應斷言；`render.js`/`app.js` DOM 不在測試範圍。

## 8. 硬約束（不可違反）

1. 僅 HTML＋CSS＋JS（ESM）；**無 build**、不入庫 `node_modules`、不安套件；工具一律 `npx <pkg>` 臨時執行（封面 `python3 scripts/thumbnail.py` 為一次性本機工具）。
2. 禁瀏覽器原生 `alert`／`confirm`／`prompt`；訊息一律 toast／頁內面板。
3. Mobile-first：觸控搖桿＋招式鍵可用即玩，主操作不可 hover-only。
4. 分數/進度以 `PG.kv` 為權威；**新 key 必須帶 `streetclash:` 前綴**（現行裸 `"progress"` 為已知缺陷，見 §5）；禁止裸 localStorage。
5. 不自行載入 `sdk.js`；宿主注入 `window.PG`（app 直接 `await window.PG.ready`）。
6. 改動可執行邏輯前先寫失敗測試（TDD）。
7. 檔案清單變動須同步 `sam-manifest.json`（清理遺留素材時一併處理）。
8. `game.js` 維持純模擬：無 DOM/canvas/audio 依賴、tick 純函式、AI 決定性（seed 可重現）不得破壞。

## 9. 優化建議（可玩性與樂趣）

依優先級；實作前先在此登記並補測試。原則：強化格鬥的讀招深度與重玩誘因，不改變「三角色拳腳加絕招」的核心認同。

**高優先**

1. **KV key 前綴化＋清理遺留素材**：`"progress"` 改 `streetclash:progress:v1`（含舊值遷移），刪除 §6 所列未引用圖檔並同步 manifest——這是上架驗收前的衛生項，避免與其他 SAM 互相覆蓋戰績。
2. **必殺技視覺與判定差異化**：三人絕招現在只是大號近身一擊；給小梅突進型、阿強震地範圍、阿傑飛行道具（各自獨立 hitbox 生成器），讓角色選擇真正影響對局策略。
3. **連段系統**：combo 欄位已存在但只計數不結算；命中後短窗內接招給傷害遞增或氣條加成，把「拳→拳→踢」從隨機連打變成有意的套路。

**中優先**

4. **AI 難度自選（versus）**：現在 versus 固定 standard；開放 rookie/standard/boss 三檔下拉，練習與挑戰分流。
5. **修練模式升級**：training 已能無限重置；加上招式幀資料顯示（startup/advantage）與 AI 行為錄影重放一格一格看——對學習讀招極有效，成本主要是 HUD 呈現。
6. **戰績細化**：mergeProgress 只存 plays/best；加入角色使用統計與對各 AI 的勝率（單一 JSON key 即可），大廳顯示「你最常打贏阿強」這類生涯摘要。

**低優先**

7. **回合節奏音效**：roundEnd/intro 目前無聲；復用既有 ok/click 取樣做「ROUND 1」提示音，強化擂台儀式感。
8. **場景互動**：騎樓背景程序繪製已有基礎；加擊飛撞柱的火花粒子與鏡頭微震（flash 機制已備），力度不改規則只加手感。
