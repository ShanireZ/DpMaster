---
type: Reference
title: Translation Glossary
description: Local terms and tone for the seven translated languages.
tags: [engineering, i18n, glossary]
status: stable
generated: { by: anthropic/claude-code, at: 2026-12-26T08:00:00.000Z }
sources:
  - resource: ../../site/src/i18n/locales.ts
---

# Translation glossary

Use the term programmers in that country say and write. When a community uses the English word, keep the English word. State names in code and formulas (`dp`, `f[i][j]`) never change.

## Tone

| Language | Address and register |
|---|---|
| Traditional Chinese (Taiwan) | 你. Taiwanese wording and 「」 quotes; not converted mainland phrasing |
| Japanese | です・ます, short sentences. Omit あなた. Avoid ～するものとする, ～において, ～することが可能です |
| Korean | 해요체 (~해요, ~예요) in prose; short noun phrases on labels and buttons. Avoid 당신 and translationese such as ~에 의해, ~되어진다 |
| English | "you", contractions are fine, active verbs. No "Let us", "one may", "it should be noted" |
| French | vous, direct phrasing; "on" for walking through steps. Non-breaking space before : ; ? ! |
| German | du, short main clauses. No nominal style, no Sie |
| Spanish | tú, neutral vocabulary understood in Spain and Latin America |

## Terms

| 中文 | 繁體（台灣） | 日本語 | 한국어 | English | Français | Deutsch | Español |
|---|---|---|---|---|---|---|---|
| 动态规划 | 動態規劃 | 動的計画法（DP） | 다이나믹 프로그래밍（DP） | dynamic programming (DP) | programmation dynamique (DP) | dynamische Programmierung (DP) | programación dinámica (DP) |
| 状态 | 狀態 | 状態 | 상태 | state | état | Zustand | estado |
| 转移 / 转移方程 | 轉移 / 轉移式 | 遷移 / 遷移式（漸化式） | 전이 / 점화식 | transition / recurrence | transition / relation de récurrence | Übergang / Rekurrenz | transición / recurrencia |
| 初始化 / 边界 | 初始化 / 邊界條件 | 初期化 / 初期条件 | 초기화 / 초기 조건 | initialization / base case | initialisation / cas de base | Initialisierung / Basisfall | inicialización / caso base |
| 背包 | 背包 | ナップサック | 배낭（냅색） | knapsack | sac à dos | Rucksack | mochila |
| 01 / 完全 / 多重 / 分组背包 | 01 / 無限 / 多重 / 分組背包 | 0-1 / 個数制限なし / 個数制限付き / グループナップサック | 0-1 / 무한 / 개수 제한 / 그룹 배낭 | 0/1, unbounded, bounded, grouped knapsack | sac à dos 0/1, illimité, borné, par groupes | 0/1-, unbeschränkter, beschränkter, gruppierter Rucksack | mochila 0/1, ilimitada, acotada, por grupos |
| 线性 / 区间 / 树形 DP | 線性 / 區間 / 樹形 DP | 線形 / 区間 / 木 DP | 선형 / 구간 / 트리 DP | linear / interval / tree DP | DP linéaire / sur intervalles / sur arbres | lineare / Intervall- / Baum-DP | DP lineal / de intervalos / en árboles |
| 换根 DP | 換根 DP | 全方位木 DP | 리루팅（루트 바꾸기） | rerooting DP | DP par changement de racine | Rerooting-DP | DP con cambio de raíz (rerooting) |
| 状压 DP | 位元 DP（狀態壓縮） | ビット DP | 비트마스크 DP | bitmask DP | DP sur masques de bits | Bitmasken-DP | DP con máscaras de bits |
| 插头 DP / 轮廓线 | 插頭 DP / 輪廓線 | 連結性 DP（フロンティア法）/ フロンティア | 커넥션 프로파일 DP / 경계선 | broken-profile (plug) DP / frontier | DP à profil brisé / frontière | Broken-Profile-DP / Frontlinie | DP de perfil roto / frontera |
| 插头（轮廓线上的） | 插頭 | プラグ | 플러그 | plug | plug | Plug | conector |
| 数组 / 下标 | 陣列 / 索引 | 配列 / 添字 | 배열 / 인덱스 | array / index | tableau / indice | Array / Index | arreglo / índice |
| 代码 / 循环 | 程式碼 / 迴圈 | コード / ループ | 코드 / 반복문 | code / loop | code / boucle | Code / Schleife | código / bucle |
| 滚动数组 | 滾動陣列 | 配列の使い回し | 배열 재사용（슬라이딩 배열） | rolling array | tableau glissant | rollendes Array | arreglo rodante |
| 复杂度 / 内存 | 複雜度 / 記憶體 | 計算量 / メモリ | 복잡도 / 메모리 | complexity / memory | complexité / mémoire | Komplexität / Speicher | complejidad / memoria |
| 单调队列 / 二分 | 單調佇列 / 二分搜尋 | 単調キュー（スライド最小値）/ 二分探索 | 모노톤 큐 / 이분 탐색 | monotonic queue / binary search | file monotone / dichotomie | monotone Queue / binäre Suche | cola monótona / búsqueda binaria |
| 贪心 / 暴力 | 貪心 / 暴力解 | 貪欲法 / 全探索 | 그리디 / 완전 탐색 | greedy / brute force | glouton / force brute | Greedy / Brute Force | voraz (greedy) / fuerza bruta |
| 记忆化搜索 | 記憶化搜尋 | メモ化再帰 | 메모이제이션 | memoization | mémoïsation | Memoisierung | memoización |
| 子序列 / 子串 | 子序列 / 子字串 | 部分列 / 部分文字列 | 부분 수열 / 부분 문자열 | subsequence / substring | sous-suite / sous-chaîne | Teilfolge / Teilstring | subsecuencia / subcadena |
| 取模 / 溢出 | 取模 / 溢位 | 余りを取る / オーバーフロー | 나머지 연산 / 오버플로 | take modulo / overflow | modulo / dépassement | modulo rechnen / Überlauf | módulo / desbordamiento |
| 节点 / 子树 / 叶子 | 節點 / 子樹 / 葉節點 | 頂点 / 部分木 / 葉 | 정점 / 서브트리 / 리프 | node / subtree / leaf | nœud / sous-arbre / feuille | Knoten / Teilbaum / Blatt | nodo / subárbol / hoja |
| 重心 / 直径 | 重心 / 直徑 | 重心 / 直径 | 센트로이드 / 지름 | centroid / diameter | centroïde / diamètre | Zentroid / Durchmesser | centroide / diámetro |
| 例题 / 练习 / 题解 | 例題 / 練習 / 題解 | 例題 / 練習問題 / 解説 | 예제 / 연습 문제 / 풀이 | worked example / practice / editorial | exemple / exercice / corrigé | Beispiel / Übung / Lösung | ejemplo / ejercicio / solución |
| 物品 / 容量 / 价值 / 重量 | 物品 / 容量 / 價值 / 重量 | 品物 / 容量 / 価値 / 重さ | 물건 / 용량 / 가치 / 무게 | item / capacity / value / weight | objet / capacité / valeur / poids | Gegenstand / Kapazität / Wert / Gewicht | objeto / capacidad / valor / peso |
| 逆推 / 正推（循环方向） | 由大到小 / 由小到大 | 降順に回す / 昇順に回す | 큰 쪽부터 / 작은 쪽부터 | backward / forward | en décroissant / en croissant | absteigend / aufsteigend | de mayor a menor / de menor a mayor |
| 恰好 / 至多 / 方案数 | 剛好 / 至多 / 方法數 | ちょうど / 以下 / 場合の数（～通り） | 정확히 / 최대 / 경우의 수 | exactly / at most / number of ways | exactement / au plus / nombre de façons | genau / höchstens / Anzahl der Möglichkeiten | exactamente / como máximo / número de formas |
| 二进制拆分 | 二進位拆分 | 2冪に分ける（二進分割） | 2의 거듭제곱으로 묶기 | binary splitting | décomposition binaire | Binärzerlegung | descomposición binaria |
| 主件 / 附件 | 主件 / 附件 | 主品 / 付属品 | 주 물건 / 부속품 | main item / accessory | objet principal / accessoire | Hauptgegenstand / Zubehör | objeto principal / accesorio |
| 最大子段和 | 最大子陣列和 | 最大部分配列和（連続部分列） | 최대 연속 부분합 | maximum subarray sum | somme maximale d'un sous-tableau | maximale Teilarray-Summe | suma máxima de un subarreglo |
| 最长上升 / 公共子序列 | 最長遞增 / 共同子序列 | 最長増加部分列 / 最長共通部分列 | 최장 증가 부분 수열 / 최장 공통 부분 수열 | longest increasing / common subsequence | plus longue sous-suite croissante / commune | längste steigende / gemeinsame Teilfolge | subsecuencia creciente / común más larga |
| 编辑距离 / 状态机 | 編輯距離 / 狀態機 | 編集距離 / 状態機械 | 편집 거리 / 상태 머신 | edit distance / state machine | distance d'édition / automate à états | Editierdistanz / Zustandsautomat | distancia de edición / máquina de estados |
| 石子合并 / 断环为链 | 石子合併 / 斷環成鏈 | 石の山の併合 / 円環を切って列にする | 돌 합치기 / 원형을 끊어 펼치기 | stone merging / cut the ring into a line | fusion de tas de pierres / couper l'anneau | Steinhaufen zusammenlegen / den Ring aufschneiden | fusión de montones de piedras / cortar el anillo |
| 回文 / 括号 | 迴文 / 括號 | 回文 / 括弧 | 팰린드롬 / 괄호 | palindrome / brackets | palindrome / parenthèses | Palindrom / Klammern | palíndromo / paréntesis |
| 矩阵快速幂 / 友矩阵 | 矩陣快速冪 / 友矩陣 | 行列累乗（繰り返し二乗法）/ コンパニオン行列 | 행렬 거듭제곱 / 동반 행렬 | matrix exponentiation / companion matrix | exponentiation rapide de matrice / matrice compagnon | Matrixpotenzierung / Begleitmatrix | exponenciación rápida de matrices / matriz compañera |
| 二次扫描 / 距离和 | 兩次走訪 / 距離和 | 2回のDFS / 距離の総和 | 두 번의 DFS / 거리의 합 | two passes / sum of distances | deux parcours / somme des distances | zwei Durchläufe / Distanzsumme | dos recorridos / suma de distancias |
| 中心 / 偏心距 | 中心 / 離心距 | 中心 / 離心数 | 중심 / 이심률（가장 먼 거리） | center / eccentricity | centre / excentricité | Zentrum / Exzentrizität | centro / excentricidad |
| 最大独立集 / 点覆盖 / 支配集 | 最大獨立集 / 點覆蓋 / 支配集 | 最大独立集合 / 頂点被覆 / 支配集合 | 최대 독립 집합 / 버텍스 커버 / 지배 집합 | maximum independent set / vertex cover / dominating set | ensemble indépendant maximum / couverture par sommets / ensemble dominant | größte unabhängige Menge / Knotenüberdeckung / dominierende Menge | conjunto independiente máximo / cobertura de vértices / conjunto dominante |
| 枚举子集 / 高维前缀和 | 列舉子集 / 高維前綴和 | 部分集合の列挙 / 高速ゼータ変換 | 부분집합 순회 / SOS DP | subset enumeration / SOS DP | énumération des sous-ensembles / SOS DP | Teilmengen durchlaufen / SOS-DP | enumerar subconjuntos / SOS DP |
| 无后效性 | 無後效性 | それまでの選び方に左右されない | 과거 선택이 이후에 영향을 주지 않음 | only the state matters, not how you got there | seul l'état compte, pas le chemin suivi | nur der Zustand zählt, nicht der Weg dorthin | solo importa el estado, no cómo llegaste |
| 朴素 / 对拍 | 最直接的寫法 / 對拍 | 愚直 / 愚直解との突き合わせ（ストレステスト） | 단순한 방법 / 스트레스 테스트 | naive / stress test | naïf / test aléatoire contre la force brute | naiv / Stresstest | directo / prueba de estrés |
| 家族（一类课程） | 家族 | 分野 | 유형 | family | famille | Familie | familia |
| A 部分 | A 部分 | 分野 A | A 파트 | Part A | partie A | Teil A | parte A |
| 双线程（网格 DP） | 雙路徑 | 2 経路同時 | 두 경로 동시에 | two paths at once | deux chemins à la fois | zwei Wege gleichzeitig | dos caminos a la vez |
| 高精度 | 大數運算 | 多倍長整数 | 큰 수 연산 | big integers | grands entiers | große Zahlen (BigInteger) | enteros grandes |
| 参考代码 / 模板题 | 參考程式碼 / 基本題 | 実装例 / 典型問題 | 참고 코드 / 기본 문제 | reference code / template problem | code de référence / problème type | Beispielcode / Standardaufgabe | código de referencia / problema tipo |
| 常见陷阱 | 常見錯誤 | よくあるミス | 자주 하는 실수 | common mistakes | erreurs fréquentes | typische Fehler | errores comunes |
| 普及组 / 提高组（NOIP） | 普及組 / 提高組 | Junior / Senior | Junior / Senior | Junior / Senior | Junior / Senior | Junior / Senior | Junior / Senior |
| 洛谷 | 洛谷 | Luogu | Luogu | Luogu | Luogu | Luogu | Luogu |
| DP大师 | DP大師 | DP Master | DP Master | DP Master | DP Master | DP Master | DP Master |

## Game titles

| 中文 | 繁體（台灣） | 日本語 | 한국어 | English | Français | Deutsch | Español |
|---|---|---|---|---|---|---|---|
| 装包大师 | 裝包大師 | パッキング名人 | 배낭 마스터 | Pack Master | Maître du sac | Packmeister | Maestro de la mochila |
| LIS 接龙 | LIS 接龍 | LIS つなぎ | LIS 잇기 | LIS Chain | Chaîne LIS | LIS-Kette | Cadena LIS |
| 合并石子 | 合併石子 | 石をまとめよう | 돌 합치기 | Merge the Stones | Fusionner les pierres | Steine zusammenlegen | Fusiona las piedras |
| 幂次加速器 | 冪次加速器 | 累乗アクセル | 거듭제곱 가속기 | Power Accelerator | Accélérateur de puissances | Potenz-Beschleuniger | Acelerador de potencias |
| 换根巡礼 | 換根巡禮 | 根めぐり | 루트 여행 | Rerooting Tour | Le tour des racines | Wurzel-Tour | Tour de raíces |
| 舞会邀请 | 舞會邀請 | パーティーの招待状 | 파티 초대장 | Party Invitations | Invitations au bal | Party-Einladungen | Invitaciones a la fiesta |
| 棋盘布阵 | 棋盤佈陣 | 盤上のキング | 체스판 배치 | Kings on the Board | Rois sur l'échiquier | Könige auf dem Brett | Reyes en el tablero |
