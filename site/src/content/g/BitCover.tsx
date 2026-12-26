import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import CoverDemo from '../../components/demos/bitmask/CoverDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { BitLattice, CoverMaskFigure } from './BitArt'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'

const CODE_P2831 = `
#include <iostream>
#include <cstring>
#include <cmath>
#include <algorithm>
using namespace std;

int T, n, m;                    // m 是题面给的提示，不影响答案
long long X[20], Y[20];         // 坐标放大 100 倍，变成整数
int line[20][20];               // line[i][j]：过猪 i、j 的抛物线打掉的猪；0 表示没有
int f[1 << 18];

// 抛物线 y = ax² + bx 除以 x 得 y/x = ax + b，是一条直线。
// diff(i, j) 与 y_i/x_i - y_j/x_j 同号，只差一个正的公分母 x_i·x_j。
long long diff(int i, int j)
{
    return Y[i] * X[j] - Y[j] * X[i];
}

int main()
{
    cin >> T;
    while (T--)
    {
        cin >> n >> m;
        for (int i = 0; i < n; i++)
        {
            double x, y;
            cin >> x >> y;
            X[i] = llround(x * 100);
            Y[i] = llround(y * 100);
        }

        memset(line, 0, sizeof line);
        for (int i = 0; i < n; i++)
            for (int j = 0; j < n; j++)
            {
                // a 与 diff(i,j)·(X[i]-X[j]) 同号：必须 a < 0，横坐标相同时乘积为 0
                if (diff(i, j) * (X[i] - X[j]) >= 0) continue;
                for (int k = 0; k < n; k++)     // ★斜率相等，猪 k 就在线上
                    if (diff(i, j) * X[k] * (X[i] - X[k])
                        == diff(i, k) * X[j] * (X[i] - X[j]))
                        line[i][j] |= (1 << k);
            }

        memset(f, 0x3f, sizeof f);
        f[0] = 0;
        int full = (1 << n) - 1;
        for (int S = 0; S < full; S++)
        {
            if (f[S] == 0x3f3f3f3f) continue;
            int p = 0;
            while (S >> p & 1) p++;                 // ★编号最小的、还没打掉的猪
            f[S | (1 << p)] = min(f[S | (1 << p)], f[S] + 1);   // 只打它一只
            for (int j = 0; j < n; j++)             // 或选一条过 p 的抛物线
                if (line[p][j])
                    f[S | line[p][j]] = min(f[S | line[p][j]], f[S] + 1);
        }
        cout << f[full] << endl;
    }
    return 0;
}`

const CODE_P3959 = `
#include <iostream>
#include <cstring>
#include <algorithm>
using namespace std;

const int INF = 0x3f3f3f3f;
int n, m;
int road[12][12];               // 两点间最短的一条路（没有路为 INF）
int cost[1 << 12][12];          // cost[S][j]：把 S 外的点 j 接到 S 上，最短的边
int f[13][1 << 12];             // f[dep][S]：点集 S 已连成树、接了 dep 层的最小代价

int main()
{
    memset(road, 0x3f, sizeof road);
    cin >> n >> m;
    for (int i = 0; i < m; i++)
    {
        int a, b, c;
        cin >> a >> b >> c;
        a--;
        b--;
        road[a][b] = road[b][a] = min(road[a][b], c);   // 重边留最短的
    }

    memset(cost, 0x3f, sizeof cost);
    for (int S = 1; S < (1 << n); S++)
        for (int j = 0; j < n; j++)
        {
            if (S >> j & 1) continue;
            for (int i = 0; i < n; i++)
                if (S >> i & 1) cost[S][j] = min(cost[S][j], road[i][j]);
        }

    memset(f, 0x3f, sizeof f);
    for (int i = 0; i < n; i++) f[1][1 << i] = 0;   // 任选一点作根，它是第 1 层

    for (int dep = 2; dep <= n; dep++)
        for (int S = 1; S < (1 << n); S++)
        {
            if (f[dep - 1][S] == INF) continue;
            int rest = ((1 << n) - 1) ^ S;          // 还没连上的点
            // ★枚举 rest 的非空子集 sub，作为第 dep 层一次接上
            for (int sub = rest; sub; sub = (sub - 1) & rest)
            {
                int w = 0;
                bool ok = true;
                for (int j = 0; j < n && ok; j++)
                    if (sub >> j & 1)
                    {
                        if (cost[S][j] == INF) ok = false;
                        else w += cost[S][j];
                    }
                if (!ok) continue;
                f[dep][S | sub] = min(f[dep][S | sub],
                                      f[dep - 1][S] + w * (dep - 1));
            }
        }

    int ans = INF;
    for (int dep = 1; dep <= n; dep++)
        ans = min(ans, f[dep][(1 << n) - 1]);
    cout << ans << endl;
    return 0;
}`

export default function BitCover() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">当「一步」能盖住一批元素</h2>
        <div className="prose">
          <p>
            TSP 里，走一步只到达<strong>一个</strong>新点。另一些问题里，一次选择能<strong>盖住一批元素</strong>：一条抛物线打掉好几只猪，一个基站覆盖好几个村庄。目标也不再是排好次序，而是「<strong>用最小的总代价，把全部元素盖住</strong>」。
          </p>
          <p>
            看一个小例子：全集是 5 个元素 <M>{'\\{0,1,2,3,4\\}'}</M>，每个选择盖住其中一部分，各有代价。挑出若干个选择，让它们盖住的元素<strong>并起来等于全集</strong>，总代价最小。这就是<strong>集合覆盖</strong>问题。它是 NP 难的，目前没有已知的多项式算法；但元素只有 20 个左右时，可以用状压求出最优解。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="g/cover/masks" label="每个选择是一个 mask，A 与 C 按位或填满全集"><CoverMaskFigure /></Diagram>
          <figcaption className="figure__cap">A = 00111 盖住元素 0、1、2，B = 01110 盖住 1、2、3，C = 11000 盖住 3、4。A | C = 11111，已经盖满，用不上 B。</figcaption>
        </figure>
        <div className="prose">
          <p>
            把每个选择盖住的元素压成一个 mask，第 <M>{'i'}</M> 位是 1 表示盖得到元素 <M>{'i'}</M>。已经盖住的集合记作 <M>{'S'}</M>，再用一个选择，就是把 <M>{'S'}</M> 和它的 mask 做<strong>按位或</strong>：同一位上只要有一个 1，结果就是 1。盖住的元素不会再丢掉，<M>{'S'}</M> 只增不减。盖满就是 <M>{'S=2^n-1'}</M>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：dp[S] = 盖住 S 的最小代价</h2>
        <div className="prose">
          <p>
            <strong>定状态。</strong>设 <M>{'dp[S]'}</M> 为：选出一些选择，它们盖住的元素并起来<strong>恰好</strong>是 <M>{'S'}</M> 时的最小总代价。它只有<strong>一维</strong>，不像 TSP 还要记停在哪个点，因为按位或的结果与次序无关，后面能用的选择也与次序无关。
          </p>
          <p>
            <strong>写转移。</strong>第 <M>{'k'}</M> 个选择的 mask 是 <M>{'c_k'}</M>、代价是 <M>{'w_k\\ge 0'}</M>。从 <M>{'S'}</M> 出发用它，到达 <M>{'S\\ |\\ c_k'}</M>：
          </p>
          <MB>{'dp[\\,S\\ |\\ c_k\\,]\\leftarrow\\min\\big(dp[\\,S\\ |\\ c_k\\,],\\ dp[S]+w_k\\big)'}</MB>
          <p>
            <strong>边界、顺序、答案。</strong><M>{'dp[0]=0'}</M>，其余 <M>{'+\\infty'}</M>。<M>{'S\\ |\\ c_k\\ge S'}</M>，相等时没有盖到新元素，只会多花代价，可以跳过；所以按 <M>{'S'}</M> 从小到大枚举，轮到 <M>{'S'}</M> 时它的值已经确定。答案是 <M>{'dp[2^n-1]'}</M>，仍为 <M>{'+\\infty'}</M> 就说明盖不满。
          </p>
          <p>
            <strong>为什么正确？</strong>任取一个最优方案，按任意次序逐个用上，每一步的并集都是一个状态，每一步都是一条转移，所以 <M>{'dp'}</M> 不会大于最优值。反过来，<M>{'dp'}</M> 的每个值都来自一组真实的选择，所以也不会小于最优值。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="g/cover/full" label="从空集按两次位或，走到全集 11111"><BitLattice bits={[1, 1, 1, 1, 1]} labels={['0', '1', '2', '3', '4']} showBinary={false} /></Diagram>
          <figcaption className="figure__cap">从 00000 出发，或上 A 得到 00111，再或上 C 得到 11111。到达全集时的最小代价就是答案。</figcaption>
        </figure>
        <div className="prose">
          <p>
            上面是<strong>往前推</strong>的写法：由已知的 <M>{'S'}</M> 去更新更大的集合。也可以<strong>往回拉</strong>：设 <M>{'g[S]'}</M> 为「<strong>至少</strong>盖住 <M>{'S'}</M>」的最小代价，最后用的选择负责掉 <M>{'c_k'}</M> 那部分，剩下的 <M>{'S\\setminus c_k'}</M> 交给前面：
          </p>
          <MB>{'g[S]=\\min_{k:\\ c_k\\cap S\\ne\\varnothing}\\big(g[\\,S\\setminus c_k\\,]+w_k\\big),\\qquad g[\\varnothing]=0'}</MB>
          <p>
            「至少」和「恰好」在中间的格子上可能不同：只有一个选择 <M>{'c=11'}</M> 时，<M>{'g[01]=w'}</M>，而 <M>{'dp[01]=+\\infty'}</M>。到了全集，两者含义一致，答案相同。往回拉时要写 <M>{'S\\setminus c_k'}</M>（代码是 <code>S &amp; ~c</code>），不能写成减法或异或，因为 <M>{'c_k'}</M> 可能含有 <M>{'S'}</M> 以外的元素。
          </p>
        </div>
        <InfoBox kind="key" title="优化：每次只处理编号最小的空缺">
          有 <M>{'m'}</M> 个选择时，时间 <M>{'O(2^n\\cdot m)'}</M>，空间 <M>{'O(2^n)'}</M>。选择很多时可以减少枚举：设 <M>{'p'}</M> 是不在 <M>{'S'}</M> 里、编号最小的元素，<strong>只枚举盖得到 <M>{'p'}</M> 的选择</strong>。这不会漏掉最优解：<M>{'p'}</M> 迟早要被盖住，最优方案里必有一个选择盖得到它；按位或与次序无关，把这个选择提到现在用，总代价不变。这样做之后，有些中间状态不再经过，但 <M>{'dp[2^n-1]'}</M> 仍然正确。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>换一组 4 个元素的例子：A 盖 <M>{'\\{0,1\\}'}</M>，代价 2；B 盖 <M>{'\\{2,3\\}'}</M>，代价 2；C 盖全部 <M>{'\\{0,1,2,3\\}'}</M>，代价 5。</p>
        </div>
        <figure className="figure">
          <Diagram id="g/cover/choice" label="选择 A 盖住元素 0、1，对应 mask 0011"><BitLattice bits={[1, 1, 0, 0]} labels={['0', '1', '2', '3']} showBinary={false} /></Diagram>
          <figcaption className="figure__cap">选择 A 盖住元素 0、1，mask 是 0011。B 是 1100，C 是 1111。</figcaption>
        </figure>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>起点。</b><M>{'dp[0000]=0'}</M>，其余 <M>{'+\\infty'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>S = 0000。</b>用 A 得 <M>{'dp[0011]=2'}</M>，用 B 得 <M>{'dp[1100]=2'}</M>，用 C 得 <M>{'dp[1111]=5'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>S = 0011。</b>用 A 没有盖到新元素，跳过。用 B：<M>{'0011\\ |\\ 1100=1111'}</M>，<M>{'dp[1111]=\\min(5,\\ 2+2)=4'}</M>。用 C：候选是 <M>{'2+5=7'}</M>，不更新。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>S = 1100。</b>用 A 又得到候选 <M>{'2+2=4'}</M>，和已有的一样。它与上一步是<strong>同一组选择、不同次序</strong>。求最小值时重复不要紧。若要数「有几组选择能盖满」，这样就会多算，得把选择当作物品，一个一个决定用不用。
            </div>
          </div>
          <div className="step">
            <span className="step__n">✓</span>
            <div className="step__b">
              <b>答案。</b><M>{'dp[1111]=4'}</M>，用 A 和 B，比单用 C 省 1。要还原方案，给每个 <M>{'S'}</M> 记下它由哪个 <M>{'S'}</M>、哪个选择更新而来，从全集往回走。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示把 16 个 <M>{'dp[S]'}</M> 排成 4×4 的方格，行看高两位，列看低两位。改动每个选择盖住的元素和代价，看答案怎么变。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看覆盖一步步填满全集</h2>
        <CoverDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">从覆盖到逐层长出的生成树</h2>
        <div className="prose">
          <p>
            <M>{'S'}</M> 可以是任何「一批东西的完成情况」。「宝藏」（P3959）里，<M>{'S'}</M> 是已经连通的点。题目要选一个根，修出一棵生成树；一条边的代价是<strong>长度乘以它离根的层数</strong>，与根直接相连的边算第 1 层。
          </p>
          <p>
            代价与层数有关，所以要多记一维：<M>{'f[dep][S]'}</M> 表示点集 <M>{'S'}</M> 已连成一棵树、共接了 <M>{'dep'}</M> 层点（根是第 1 层点）的最小代价。转移时从 <M>{'S'}</M> 外选一批点 <M>{'T'}</M>，作为下一层<strong>一次接上</strong>：
          </p>
          <MB>{'f[dep][S\\cup T]=\\min_{S,\\,T}\\Big(f[dep-1][S]+(dep-1)\\sum_{j\\in T}\\min_{i\\in S}road(i,j)\\Big)'}</MB>
          <p>
            <strong>有一处看起来不严谨：</strong><M>{'j'}</M> 可能接在比较浅的点上，却按 <M>{'dep-1'}</M> 层计费。这样算出的值<strong>只会偏大，不会偏小</strong>：每条转移都对应一棵真实的树，那棵树的实际代价不超过算出的值。另一方面，把最优的树按真实层数一层一层接上，每一步的费用不超过它的真实费用。两边合起来，最小值正好是答案。
          </p>
          <p>
            枚举 <M>{'S'}</M> 外的一批点，就是枚举补集的子集。所有 <M>{'(S,T)'}</M> 合起来不超过 <M>{'3^n'}</M> 对，原因见下一课。
          </p>
        </div>
        <InfoBox kind="warn" title="常见陷阱：选择的 mask 算错，后面全错">
          「愤怒的小鸟」里，两只猪能定出一条过原点的抛物线 <M>{'y=ax^2+bx'}</M>，条件是横坐标不同，且算出的 <M>{'a<0'}</M>。用浮点数配合误差 <M>{'\\varepsilon'}</M> 判断很难稳妥：猪在 <M>{'(9.99,9.97)'}</M> 和 <M>{'(5,4.99)'}</M> 时，<M>{'a\\approx-4\\times10^{-7}'}</M>，取 <M>{'\\varepsilon=10^{-6}'}</M> 就会误判成画不出。坐标只有两位小数，放大 100 倍变成整数后，可以完全用整数判断。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P2831" name="[NOIP2016 提高组] 愤怒的小鸟" src="NOIP2016" diff="提高+/省选-">
          <Field k="题意">
            平面上有 <M>{'n'}</M> 只猪（<M>{'n\\le 18'}</M>），每只小鸟沿一条过原点、开口朝下的抛物线飞行，打掉线上所有的猪，求最少要几只小鸟。
          </Field>
          <Field k="为什么选它">
            题目没有直接给出「选择」，要自己找：过原点的抛物线由两只猪确定，所以有用的选择只有「过猪 <M>{'i'}</M>、<M>{'j'}</M> 的线」和「只打一只猪的线」。
          </Field>
          <Field k="怎样避开误差">
            两边除以 <M>{'x'}</M>，得 <M>{'y/x=ax+b'}</M>，抛物线变成直线。令 <M>{'D_{ij}=y_ix_j-y_jx_i'}</M>，则 <M>{'a=\\dfrac{D_{ij}}{x_ix_j(x_i-x_j)}'}</M>。坐标都是正数，所以 <M>{'a<0'}</M> 等价于 <M>{'D_{ij}(x_i-x_j)<0'}</M>。猪 <M>{'k'}</M> 在线上，等价于由 <M>{'i,k'}</M> 算出的斜率也是 <M>{'a'}</M>，通分后是 <M>{'D_{ij}\\,x_k(x_i-x_k)=D_{ik}\\,x_j(x_i-x_j)'}</M>。放大后两边不超过 <M>{'10^{12}'}</M>，<code>long long</code> 放得下。
          </Field>
          <Field k="状态 · 转移 · 复杂度">
            <M>{'dp[S]'}</M> 是恰好打掉 <M>{'S'}</M> 的最少只数；固定编号最小的、还没打掉的猪 <M>{'p'}</M>，枚举过 <M>{'p'}</M> 的线。每组数据预处理 <M>{'O(n^3)'}</M>，DP 是 <M>{'O(2^n\\cdot n)'}</M>。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P2831} luogu="P2831" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P3959" name="[NOIP2017 提高组] 宝藏" src="NOIP2017" diff="提高+/省选-">
          <Field k="题意">
            <M>{'n'}</M> 个点、<M>{'m'}</M> 条带权边（<M>{'n\\le 12'}</M>），选一点为根建生成树，一条边的代价 = 边长 × 它的<strong>层数</strong>，求最小总代价。
          </Field>
          <Field k="换个视角">
            「选择」变成「下一层接上哪些点」，由补集的子集枚举得到。预处理 <code>cost[S][j]</code>，把「<M>{'j'}</M> 接到 <M>{'S'}</M> 的最短边」变成查表。时间 <M>{'O(3^n\\cdot n^2)'}</M>，<M>{'3^{12}'}</M> 约 53 万，乘上 <M>{'144'}</M> 也只有约 7700 万。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P3959} luogu="P3959" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise pid="P2622" name="关灯问题 II" hint="灯的开关状态压成 mask。每个按钮对一盏灯是「关掉」「打开」或「不变」，所以集合可能变大也可能变小，不能像覆盖那样按 S 从小到大递推。把每个 mask 看成图上的点，按一次按钮走一条边，用 BFS 求最少次数。" />
        <Exercise pid="P3694" name="邦邦的大合唱站队" hint="S = 已经从队首排好的乐队。f[S] = 最少出列的人数。S 里的总人数决定下一个乐队占哪一段，用前缀和算出这一段里有多少人本来就属于它，其余的人要出列。" />
      </section>

    </>
  )
}
