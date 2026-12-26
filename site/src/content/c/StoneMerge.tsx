import { Link } from 'react-router-dom'
import { MousePointerClick, Gamepad2 } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import StoneMergeDemo from '../../components/demos/interval/StoneMergeDemo'
import StoneMinMaxDemo from '../../components/demos/interval/StoneMinMaxDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { MergeSetupFigure, IntervalSplitFigure, LengthOrderFigure } from './StoneMergeArt'

const CODE_P1880 = `
#include <algorithm>
#include <iostream>
using namespace std;

const int INF = 0x3f3f3f3f;
int pre[105];                 // 前缀和，sum(l..r) = pre[r] - pre[l-1]
int f[105][105];              // f[l][r]：最小合并代价，f[l][l] = 0
int g[105][105];              // g[l][r]：最大合并代价，g[l][l] = 0

int main()
{
    int n;
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        int a;
        cin >> a;
        pre[i] = pre[i - 1] + a;
    }

    for (int len = 2; len <= n; len++)          // 外层枚举区间长度，由短到长
    {
        for (int l = 1; l + len - 1 <= n; l++)
        {
            int r = l + len - 1;
            int s = pre[r] - pre[l - 1];        // 最后一次合并的代价（区间和）
            f[l][r] = INF;                      // 求最小，先设成极大
            g[l][r] = -INF;                     // 求最大，先设成极小
            for (int k = l; k <= r - 1; k++)    // 枚举分割点 k
            {
                f[l][r] = min(f[l][r], f[l][k] + f[k + 1][r] + s);
                g[l][r] = max(g[l][r], g[l][k] + g[k + 1][r] + s);
            }
        }
    }

    cout << f[1][n] << endl;                    // 第一行最小，第二行最大
    cout << g[1][n] << endl;
    return 0;
}`

const CODE_P5019 = `
#include <iostream>
using namespace std;

int main()
{
    int n;
    cin >> n;
    long long ans = 0;
    int prev = 0;                    // 上一段的深度，第 0 段看作 0
    for (int i = 1; i <= n; i++)
    {
        int d;
        cin >> d;
        if (d > prev)                // 只有比上一段更深时，才要新开 d - prev 次操作
        {
            ans += d - prev;
        }
        prev = d;
    }
    cout << ans << endl;
    return 0;
}`

export default function StoneMerge() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">把相邻的石子并成一堆</h2>
        <div className="prose">
          <p>
            一排摆着 <strong>4 堆</strong>石子，从左到右依次是 <M>{'7,\\ 6,\\ 5,\\ 4'}</M> 颗。
            每次挑<strong>相邻的两堆</strong>并成一堆，代价是<strong>这两堆的石子数之和</strong>。一直并到只剩一堆，累计代价就是总代价。合并顺序不同，总代价也不同，问<strong>最小总代价</strong>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="c/setup" label="一排石子，相邻两堆合并"><MergeSetupFigure /></Diagram>
          <figcaption className="figure__cap">4 堆石子排成一排，只能合并相邻两堆。先并第 2、3 堆（6 与 5），付出代价 11。</figcaption>
        </figure>
        <div className="prose">
          <p>
            能不能<strong>贪心</strong>，每次都并当前和最小的相邻两堆？看 <M>{'6,4,4,6'}</M>：
          </p>
          <p><strong>贪心：</strong>先并中间两个 4，代价 8，剩 <M>{'6,8,6'}</M>；再并 6 和 8，代价 14；最后代价 20。合计 <M>{'8+14+20=42'}</M>。</p>
          <p><strong>更好的做法：</strong>先并左边两堆，再并右边两堆，最后合起来：合计 <M>{'10+10+20=40'}</M>。</p>
          <p>
            原因是并好的一堆还会<strong>参与后面的合并</strong>，它的石子会被再次计入代价。第一步便宜，不代表后面也便宜。
          </p>
          <p>
            把所有顺序都试一遍呢？第一步有 <M>{'n-1'}</M> 对可选，第二步有 <M>{'n-2'}</M> 对，一共 <M>{'(n-1)!'}</M> 种顺序，<M>{'n=20'}</M> 时已超过 <M>{'10^{17}'}</M>。
            但不管用什么顺序，每一堆石子始终来自原来的<strong>一段连续区间</strong>，而连续区间只有 <M>{'n(n+1)/2'}</M> 个。以区间为状态，就是<strong>区间 DP</strong>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：枚举最后一次合并的分割点</h2>
        <div className="prose">
          <p>
            <strong>状态。</strong>设 <M>{'dp[l][r]'}</M> 表示把第 <M>{'l'}</M> 堆到第 <M>{'r'}</M> 堆<strong>恰好合并成一堆</strong>的最小总代价，堆从 1 开始编号。
          </p>
          <p>
            <strong>转移。</strong>倒着想：并成一堆之前的那一刻，区间里恰好剩两堆。左边那堆来自 <M>{'[l,k]'}</M>，右边那堆来自 <M>{'[k+1,r]'}</M>，其中 <M>{'k'}</M> 叫<strong>分割点</strong>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="c/split" label="区间在分割点 k 处断成两个子区间"><IntervalSplitFigure /></Diagram>
          <figcaption className="figure__cap">dp[l][r] 枚举分割点 k：左半与右半各自先并成一堆，代价是 dp[l][k] 与 dp[k+1][r]；最后一次合并再付出整段的区间和 sum(l..r)。</figcaption>
        </figure>
        <div className="prose">
          <p>
            最后一次合并把整段的石子全部搬了一次，所以代价是<strong>整段的石子总和</strong> <M>{'\\mathrm{sum}(l,r)'}</M>，与 <M>{'k'}</M> 无关。每个 <M>{'k'}</M> 都试一遍，取最小：
          </p>
          <MB>{'dp[l][r]=\\min_{l\\le k\\le r-1}\\big(dp[l][k]+dp[k+1][r]\\big)+\\mathrm{sum}(l,r)\\qquad(l<r)'}</MB>
          <p>
            边界是 <M>{'dp[l][l]=0'}</M>，单独一堆不用合并。答案是 <M>{'dp[1][n]'}</M>。
            区间和用<strong>前缀和</strong>取：<M>{'\\mathrm{sum}(l,r)=pre[r]-pre[l-1]'}</M>，每次 <M>{'O(1)'}</M>。
          </p>
          <p><strong>为什么这样就算对了？</strong>分三步看：</p>
          <p>
            <strong>一、不漏也不重。</strong>任何一种合并过程都有最后一次合并，它的两堆在唯一的位置 <M>{'k'}</M> 分界。所以全部过程按 <M>{'k'}</M> 分成 <M>{'r-l'}</M> 类，每个过程恰好属于一类。
          </p>
          <p>
            <strong>二、两半互不影响。</strong>在最后一次合并之前，<M>{'k'}</M> 与 <M>{'k+1'}</M> 之间没有发生过合并，所以左半的操作和右半的操作各管各的，前后怎么穿插都不改变代价。
          </p>
          <p>
            <strong>三、两半都要取最优。</strong>固定 <M>{'k'}</M> 时，总代价 = 左半代价 + 右半代价 + 常数。如果左半没有取到 <M>{'dp[l][k]'}</M>，换成最优的做法总代价只会更小。右半同理。
          </p>
          <p>
            对区间长度做归纳：更短的区间都算对了，<M>{'dp[l][r]'}</M> 就取遍了所有可能中的最小值，因此也对。
          </p>
        </div>
        <InfoBox kind="key" title="本质">
          区间 DP 不去枚举「先并哪两堆」，而是枚举<strong>「最后并的是哪两半」</strong>。最后一步把区间切成两个更短、互不影响的区间，<M>{'(n-1)!'}</M> 种顺序就压缩成了 <M>{'O(n^2)'}</M> 个状态。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            石子 <M>{'a=[7,6,5,4]'}</M>，下标 <M>{'1..4'}</M>，前缀和 <M>{'pre=[0,7,13,18,22]'}</M>（<M>{'pre[0]=0'}</M>）。按<strong>长度由短到长</strong>计算：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>长度 1。</b>每堆单独一堆，<M>{'dp[l][l]=0'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>长度 2。</b>只有一种分法：<M>{'dp[1][2]=0+0+13=13'}</M>，<M>{'dp[2][3]=11'}</M>，<M>{'dp[3][4]=9'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>长度 3。</b><M>{'[1,3]'}</M> 的区间和是 18。<M>{'k=1'}</M> 时两半合计 <M>{'0+11=11'}</M>，<M>{'k=2'}</M> 时 <M>{'13+0=13'}</M>。取 11，<M>{'dp[1][3]=11+18=29'}</M>。同理 <M>{'dp[2][4]=9+15=24'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>长度 4。</b><M>{'[1,4]'}</M> 的区间和是 22。<M>{'k=1'}</M> 时 <M>{'0+24=24'}</M>，<M>{'k=2'}</M> 时 <M>{'13+9=22'}</M>，<M>{'k=3'}</M> 时 <M>{'29+0=29'}</M>。取 22，<M>{'dp[1][4]=22+22=44'}</M>，这就是最小总代价。
            </div>
          </div>
        </div>
        <div className="prose">
          <p>
            <strong>想知道具体怎么并，</strong>就在取到最小值时顺手记下分割点 <M>{'split[l][r]=k'}</M>。从 <M>{'[1,n]'}</M> 出发，先递归处理 <M>{'[l,k]'}</M> 和 <M>{'[k+1,r]'}</M>，再输出「把这两半并起来」。
            这里 <M>{'split[1][4]=2'}</M>：先并 7、6，再并 5、4，最后并 13、9，代价 <M>{'13+9+22=44'}</M>。
          </p>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示按长度一层层填满三角表，并标出每个 <M>{'dp[l][r]'}</M> 选中的分割点和它的两个来源。改动石子数，整张表会重新计算。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看三角表一层一层填满</h2>
        <StoneMergeDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">填表顺序与复杂度</h2>
        <div className="prose">
          <p>
            只有 <M>{'l\\le r'}</M> 才是合法区间，所以表是一个<strong>上三角</strong>。<M>{'dp[l][r]'}</M> 用到的 <M>{'[l,k]'}</M> 和 <M>{'[k+1,r]'}</M> 都比 <M>{'[l,r]'}</M> <strong>短</strong>。
            外层枚举长度 <M>{'\\mathrm{len}=2\\ldots n'}</M>，内层枚举左端点 <M>{'l'}</M>，轮到一个区间时，它要用的短区间必定已经算好。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="c/length" label="三角表按区间长度由对角线向右上填充"><LengthOrderFigure /></Diagram>
          <figcaption className="figure__cap">三角表沿对角线成层：主对角线是长度 1，代价为 0；每往右上移一层，长度加 1。最后填到右上角的 dp[1][n]。</figcaption>
        </figure>
        <pre
          className="mono"
          style={{
            margin: 'var(--sp-4) 0',
            padding: 'var(--sp-4)',
            borderRadius: 'var(--r-2)',
            background: 'var(--surface-2)',
            border: '1px solid var(--border)',
            fontSize: '13.5px',
            lineHeight: 1.7,
            color: 'var(--text-1)',
            overflowX: 'auto',
            whiteSpace: 'pre',
          }}
        >
{`for len = 2 … n:
  for l = 1 … n-len+1:
    r = l + len - 1
    dp[l][r] = ∞
    for k = l … r-1:
      dp[l][r] = min(dp[l][r], dp[l][k] + dp[k+1][r] + sum(l,r))`}
        </pre>
        <div className="prose">
          <p>
            按长度走不是唯一的顺序。让 <M>{'l'}</M> <strong>从大到小</strong>、<M>{'r'}</M> 从小到大也可以，因为 <M>{'dp[k+1][r]'}</M> 的左端点更大，<M>{'dp[l][k]'}</M> 的右端点更小。
            错的写法是让 <M>{'l'}</M> 从小到大：算 <M>{'dp[1][4]'}</M> 时，<M>{'dp[2][4]'}</M> 还没有算出来。
          </p>
          <p>
            <strong>时间。</strong>长度为 <M>{'\\mathrm{len}'}</M> 的区间有 <M>{'n-\\mathrm{len}+1'}</M> 个，每个试 <M>{'\\mathrm{len}-1'}</M> 个分割点，总数恰好是 <M>{'(n^3-n)/6'}</M>，即 <M>{'O(n^3)'}</M>。
            <M>{'n=500'}</M> 时约 <M>{'2\\times10^7'}</M> 次，很快；<M>{'n=2000'}</M> 时约 <M>{'1.3\\times10^9'}</M> 次，一般会超时。
            <strong>空间</strong>是 <M>{'O(n^2)'}</M>。
          </p>
          <p>
            <strong><M>{'n'}</M> 到几千怎么办？</strong>求<strong>最小</strong>代价、且石子数非负时，可以用 <strong>Knuth 优化</strong>。记 <M>{'s[l][r]'}</M> 为取到最小值的最大分割点，规定 <M>{'s[l][l]=l'}</M>，那么它夹在两个更短区间的分割点之间：
          </p>
          <MB>{'s[l][r-1]\\le s[l][r]\\le s[l+1][r]'}</MB>
          <p>
            只枚举这个范围里的 <M>{'k'}</M>，同一长度的枚举次数前后相消，合计 <M>{'O(n)'}</M>，总时间降到 <M>{'O(n^2)'}</M>。它要求代价 <M>{'w(l,r)'}</M> 满足两个条件，对任意 <M>{'a\\le b\\le c\\le d'}</M>：
          </p>
          <p><strong>四边形不等式</strong>：<M>{'w(a,c)+w(b,d)\\le w(a,d)+w(b,c)'}</M>。区间和让它恰好取等号。</p>
          <p><strong>包含单调</strong>：<M>{'w(b,c)\\le w(a,d)'}</M>。石子数非负时成立。</p>
          <p>
            求<strong>最大</strong>代价时不能这样缩小范围，下文会给出反例。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">一题双问：把 min 换成 max</h2>
        <div className="prose">
          <p>
            经典题 P1880 同时问最小和最大代价。上面三步论证没有用到「最小」的特殊之处，所以求最大时状态和分割点都不变，只把 <M>{'\\min'}</M> 换成 <M>{'\\max'}</M>：
          </p>
          <MB>{'g[l][r]=\\max_{l\\le k\\le r-1}\\big(g[l][k]+g[k+1][r]\\big)+\\mathrm{sum}(l,r)'}</MB>
          <p>
            用两张表 <M>{'f'}</M>（最小）和 <M>{'g'}</M>（最大）在同一套循环里一起填。要注意初值：求最小时先设成极大，求最大时先设成极小。
            下面左边求最小，右边求最大，默认的 <M>{'[7,6,5,4]'}</M> 得到 44 和 53。
          </p>
        </div>
        <StoneMinMaxDemo />
        <div className="prose">
          <p>
            求最大时，最好的分割点总能取在<strong>两端</strong>，即 <M>{'k=l'}</M> 或 <M>{'k=r-1'}</M>。理由如下：设最后合并的两半是 <M>{'A'}</M> 和 <M>{'B'}</M>，石子和 <M>{'A\\ge B'}</M>，而 <M>{'B'}</M> 又由 <M>{'B_1,B_2'}</M> 并成。
            改成先并 <M>{'A'}</M> 与 <M>{'B_1'}</M>，再并 <M>{'B_2'}</M>，那一步的代价从 <M>{'B_1+B_2'}</M> 变成 <M>{'A+B_1'}</M>，不会变小。反复这样改，右边就只剩一堆。<M>{'A<B'}</M> 时对称。
            所以最大代价只需比较两个分割点，也是 <M>{'O(n^2)'}</M>。
          </p>
          <p>
            Knuth 优化对最大值不成立：<M>{'[2,4,1,5]'}</M> 中 <M>{'[1,3]'}</M> 与 <M>{'[2,4]'}</M> 的最优分割点都是 2，但 <M>{'[1,4]'}</M> 的最优分割点是 1（总代价 28），取 2 只有 24。
          </p>
        </div>
        <InfoBox kind="warn" title="P1880 的石子摆成一圈">
          原题里第 <M>{'n'}</M> 堆与第 <M>{'1'}</M> 堆也相邻。本页解决的是<strong>一排</strong>石子，直接交到 P1880 会答错。下一节 <Link to="/part/c/ring" style={{ color: 'var(--accent-2)' }}>环形区间 DP</Link> 会把数组复制一倍，再取所有长度为 <M>{'n'}</M> 的窗口中的最优值。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1880" name="[NOI1995] 石子合并" src="NOI1995" diff="提高+/省选-">
          <Field k="题意">
            <M>{'n'}</M> 堆石子摆成一<strong>圈</strong>（<M>{'n\\le100'}</M>），每次合并相邻两堆，代价为两堆之和，直到剩下一堆。分别求<strong>最小</strong>与<strong>最大</strong>总代价。
          </Field>
          <Field k="对应关系">
            <M>{'f[l][r]'}</M> 与 <M>{'g[l][r]'}</M> 分别是把 <M>{'[l,r]'}</M> 并成一堆的最小、最大代价。枚举最后一次合并的分割点，追加区间和。
          </Field>
          <Field k="环的处理（下一节展开）">
            把石子数组<strong>复制一倍</strong>，得到长度 <M>{'2n'}</M> 的链，区间长度仍然只算到 <M>{'n'}</M>，答案取所有 <M>{'[i,i+n-1]'}</M> 里的最优值。下面的代码只处理一排石子，用来看清骨架；能通过原题的环形版本在下一节。
          </Field>
          <Field k="复杂度">
            链形时间 <M>{'O(n^3)'}</M>、空间 <M>{'O(n^2)'}</M>。
          </Field>
          <Field k="参考代码（链形版本，同时求最小与最大）">
            <CodeBlock code={CODE_P1880} luogu="P1880" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P5019" name="[NOIP2018 提高组] 铺设道路" src="NOIP2018 提高组" diff="普及/提高-">
          <Field k="题意">
            一排 <M>{'n'}</M> 段道路（<M>{'n\\le10^5'}</M>），第 <M>{'i'}</M> 段深 <M>{'d_i'}</M>。每天选一段<strong>连续区间</strong>，要求其中每段深度都大于 0，把它们的深度都减 1。求全部填平的最少天数。
          </Field>
          <Field k="为什么放在这里">
            它也在连续区间上操作，却<strong>不需要</strong>区间 DP。看到「区间」先想一想有没有更简单的结构，<M>{'n\\le10^5'}</M> 也说明 <M>{'O(n^3)'}</M> 行不通。
          </Field>
          <Field k="结论与证明">
            令 <M>{'d_0=0'}</M>，答案是 <M>{'\\sum_{i=1}^{n}\\max(0,\\ d_i-d_{i-1})'}</M>。
            <br />
            <strong>至少要这么多：</strong>第 <M>{'i'}</M> 段被覆盖 <M>{'d_i'}</M> 天，其中同时覆盖第 <M>{'i-1'}</M> 段的至多 <M>{'d_{i-1}'}</M> 天，所以至少有 <M>{'d_i-d_{i-1}'}</M> 天的区间从 <M>{'i'}</M> 开始。每天的区间只有一个起点，对 <M>{'i'}</M> 求和即得下界。
            <br />
            <strong>这么多就够：</strong>从左到右扫描，更深时新开 <M>{'d_i-d_{i-1}'}</M> 个区间，更浅时结束多出的区间，恰好用这么多天。
          </Field>
          <Field k="复杂度">
            时间 <M>{'O(n)'}</M>，额外空间 <M>{'O(1)'}</M>。
          </Field>
          <Field k="参考代码（差分累加）">
            <CodeBlock code={CODE_P5019} luogu="P5019" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P1775"
          name="石子合并（弱化版）"
          hint="一排石子，n 不超过 300，只求最小代价，正是本页的模板。先不看代码写出三层循环，再检查三处：长度从 2 开始、每个区间先设成极大、答案是 dp[1][n]。"
        />
        <Exercise
          pid="P1043"
          name="[NOIP2003 普及组] 数字游戏"
          hint="把环上的数分成 m 段，每段的和对 10 取模后相乘，求最大值与最小值。先把环复制一倍成链，再设 dp[l][r][k] 为区间 [l,r] 分成 k 段的最优乘积，枚举最后一段从哪里开始。题目规定取模结果是 0 到 9，而 C++ 对负数取模会得到负数，要写成 ((x % 10) + 10) % 10。这样所有因子都不小于 0，最大与最小可以各自独立计算。"
        />
      </section>

      <div className="pointer-cue">
        <Gamepad2 size={18} />
        想自己试试不同的合并顺序？到 <Link to="/part/c" style={{ color: 'var(--accent-1)', fontWeight: 600 }}>C 部分页</Link>的互动里亲手合并一次，再与 DP 给出的最优代价比较。
      </div>

    </>
  )
}
