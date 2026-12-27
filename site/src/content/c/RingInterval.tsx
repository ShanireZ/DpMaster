import { Link } from 'react-router-dom'
import { MousePointerClick, Gamepad2 } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import RingIntervalDemo from '../../components/demos/interval/RingIntervalDemo'
import RingChainDemo from '../../components/demos/interval/RingChainDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { RingSetupFigure, BreakRingFigure, WindowScanFigure } from './RingIntervalArt'

const CODE_P1880 = `
#include <algorithm>
#include <iostream>
using namespace std;

const int INF = 0x3f3f3f3f;
int a[205];                      // 断环为链：a[i] 与 a[i+n] 同值，链长 2n
int pre[205];                    // 前缀和，sum(l..r) = pre[r] - pre[l-1]
int f[205][205];                 // 最小合并代价
int g[205][205];                 // 最大合并代价

int main()
{
    int n;
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        cin >> a[i];
        a[i + n] = a[i];         // 复制一倍，接成长度 2n 的链
    }
    for (int i = 1; i <= 2 * n; i++)
    {
        pre[i] = pre[i - 1] + a[i];
    }

    for (int len = 2; len <= n; len++)          // 长度只算到 n（一整圈）
    {
        for (int l = 1; l + len - 1 <= 2 * n; l++)
        {
            int r = l + len - 1;
            int s = pre[r] - pre[l - 1];        // 最后一次合并的代价
            f[l][r] = INF;
            g[l][r] = -INF;
            for (int k = l; k <= r - 1; k++)    // 枚举分割点 k
            {
                f[l][r] = min(f[l][r], f[l][k] + f[k + 1][r] + s);
                g[l][r] = max(g[l][r], g[l][k] + g[k + 1][r] + s);
            }
        }
    }

    int mn = INF, mx = -INF;
    for (int i = 1; i <= n; i++)                // 枚举 n 个长度为 n 的窗口
    {
        mn = min(mn, f[i][i + n - 1]);
        mx = max(mx, g[i][i + n - 1]);
    }
    cout << mn << endl;                         // 第一行最小，第二行最大
    cout << mx << endl;
    return 0;
}`

const CODE_P1063 = `
#include <algorithm>
#include <iostream>
using namespace std;

int e[205];                      // 珠子的头标记，断环为链后共 2n 个
long long f[205][205];           // f[i][j]：把标记 i 与 j 之间的 j-i 颗珠合成一颗的最大能量

int main()
{
    int n;
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        cin >> e[i];
        e[i + n] = e[i];         // 复制一倍
    }

    long long ans = 0;
    for (int len = 2; len <= n; len++)          // len = 区间里的珠子数；一颗珠时 f 为 0
    {
        for (int i = 1; i + len <= 2 * n; i++)
        {
            int j = i + len;                    // 合成后新珠的头、尾标记是 e[i]、e[j]
            for (int k = i + 1; k < j; k++)     // 枚举最后一次合并处的中间标记 k
            {
                long long v = f[i][k] + f[k][j] + (long long)e[i] * e[k] * e[j];
                f[i][j] = max(f[i][j], v);
            }
            if (len == n)                       // 恰好一整圈，更新答案
            {
                ans = max(ans, f[i][j]);
            }
        }
    }

    cout << ans << endl;
    return 0;
}`

export default function RingInterval() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">当石子摆成一个环</h2>
        <div className="prose">
          <p>
            <Link to="/part/c/stone" style={{ color: 'var(--accent-2)' }}>上一节</Link>的石子排成一排，叫<strong>链</strong>，最左和最右两堆不相邻。
            现在把石子摆成一个<strong>环</strong>：第 <M>{'n'}</M> 堆与第 <M>{'1'}</M> 堆<strong>也相邻</strong>，也能合并。其他规则不变，每次并相邻两堆，代价为两堆之和，求并成一堆的最小（或最大）总代价。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="c/ring/setup" label="n 堆石子摆成一个环，首尾相邻"><RingSetupFigure /></Diagram>
          <figcaption className="figure__cap">四堆石子围成一圈。与排成一排相比，只多了第 4 堆与第 1 堆之间的这条相邻边。</figcaption>
        </figure>
        <div className="prose">
          <p>
            多出一条边，答案就可能不同。<M>{'a=[3,9,3,4]'}</M> 当成一排来算，最小代价是 <M>{'38'}</M>。
            在环上可以先并第 4 堆与第 1 堆（<M>{'4+3=7'}</M>），剩下 <M>{'7,9,3'}</M> 围成一圈；再并 3 与 7 得 10，最后并 10 与 9 得 19，合计 <M>{'7+10+19=36'}</M>，更省。
          </p>
          <p>
            <strong>关键观察：总有一条相邻边没有用到。</strong>环上 <M>{'n'}</M> 堆之间有 <M>{'n'}</M> 条相邻边，每次合并消掉一条，而并成一堆恰好合并 <M>{'n-1'}</M> 次，所以<strong>恰好剩下一条边从未被合并</strong>。
          </p>
          <p>
            从这条边把环剪开，整个过程就是一条链上的合法合并。反过来，任选一条边剪开，链上的每种合并在环上也都合法。
            因此，环的答案等于 <M>{'n'}</M> 种剪法得到的 <M>{'n'}</M> 条链的答案中最好的一个。
          </p>
          <p>
            直接照做，要跑 <M>{'n'}</M> 遍 <M>{'O(n^3)'}</M> 的链形 DP，一共 <M>{'O(n^4)'}</M>。这 <M>{'n'}</M> 条链有大量相同的区间，下面把它们放进同一张表，只算一遍。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">断环为链：把数组复制一倍</h2>
        <div className="prose">
          <p>
            把石子数组<strong>复制一倍</strong>接在后面，得到长度 <M>{'2n'}</M> 的链 <M>{'a2'}</M>：对 <M>{'1\\le i\\le n'}</M>，<M>{'a2[i]=a2[i+n]=a[i]'}</M>。
            从第 <M>{'i'}</M> 堆开始绕一整圈的 <M>{'n'}</M> 堆，正好是链上的<strong>连续区间</strong> <M>{'[i,\\ i+n-1]'}</M>，这样的区间叫一个<strong>窗口</strong>。它对应「在第 <M>{'i'}</M> 堆前面剪开」。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="c/ring/unroll" label="把环剪开复制一倍拼成长度 2n 的链"><BreakRingFigure /></Diagram>
          <figcaption className="figure__cap">把 4 堆石子抄两遍，接成长度 8 的链。环上「从第 2 堆起绕一圈」就是链上的连续区间 [2,5]，第 4 堆与第 1 堆在这里成了普通的邻居。</figcaption>
        </figure>
        <div className="prose">
          <p>
            设 <M>{'dp[l][r]'}</M> 为把链 <M>{'a2'}</M> 上第 <M>{'l'}</M> 到第 <M>{'r'}</M> 堆并成一堆的最小代价。转移与上一节完全相同，边界仍是 <M>{'dp[l][l]=0'}</M>：
          </p>
          <MB>{'dp[l][r]=\\min_{l\\le k\\le r-1}\\big(dp[l][k]+dp[k+1][r]\\big)+\\mathrm{sum}(l,r)'}</MB>
          <p>
            填完表后，答案不是右上角那一格，而是 <M>{'n'}</M> 个窗口中的最小值：
          </p>
          <MB>{'\\mathrm{ans}=\\min_{1\\le i\\le n} dp[i][i+n-1]'}</MB>
          <p>
            <strong>区间长度只算到 <M>{'n'}</M>。</strong>一整圈恰好 <M>{'n'}</M> 堆；更长的区间会把同一堆算两次，不对应环上的任何方案，而且窗口的转移只用到更短的区间，也不需要它们。
            求最大代价时把 <M>{'\\min'}</M> 都换成 <M>{'\\max'}</M>，上面关于「剩下一条边」的论证照样成立。
          </p>
        </div>
        <InfoBox kind="key" title="本质">
          在环上做区间 DP，等于在链上做区间 DP，再枚举<strong>从哪里剪开</strong>。复制一倍之后，<M>{'n'}</M> 种剪法都成了同一条链上的窗口，它们共用的短区间只算一次。内层一共约 <M>{'\\tfrac{2}{3}n^3'}</M> 步，大约是单条链的 4 倍，仍是 <M>{'O(n^3)'}</M>。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍：a = [3,9,3,4] 中更省的窗口</h2>
        <div className="prose">
          <p>
            复制一倍得 <M>{'a2=[3,9,3,4,\\ 3,9,3,4]'}</M>，下标 <M>{'1\\ldots8'}</M>，前缀和 <M>{'pre=[0,3,12,15,19,22,31,34,38]'}</M>。
            下面计算<strong>窗口 <M>{'[2,5]'}</M></strong>，它对应 <M>{'9,3,4,3'}</M>，即从第 2 堆起绕一圈。
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>长度 1。</b>对角线全是 0。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>长度 2。</b><M>{'dp[2][3]=9+3=12'}</M>，<M>{'dp[3][4]=3+4=7'}</M>，<M>{'dp[4][5]=4+3=7'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>长度 3。</b><M>{'[2,4]'}</M> 的区间和是 16，<M>{'k=2'}</M> 得 <M>{'0+7=7'}</M>，<M>{'k=3'}</M> 得 <M>{'12+0=12'}</M>，所以 <M>{'dp[2][4]=7+16=23'}</M>。
              <M>{'[3,5]'}</M> 的区间和是 10，两种分法都得 7，所以 <M>{'dp[3][5]=7+10=17'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>长度 4。</b><M>{'[2,5]'}</M> 的区间和是 19，<M>{'k=2'}</M> 得 <M>{'0+17=17'}</M>，<M>{'k=3'}</M> 得 <M>{'12+7=19'}</M>，<M>{'k=4'}</M> 得 <M>{'23+0=23'}</M>。取 17，<M>{'dp[2][5]=17+19=36'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">5</span>
            <div className="step__b">
              <b>比较四个窗口。</b><M>{'dp[1][4]=38'}</M>，<M>{'dp[2][5]=36'}</M>，<M>{'dp[3][6]=36'}</M>，<M>{'dp[4][7]=38'}</M>，最小是 <strong>36</strong>。只看 <M>{'dp[1][4]'}</M> 会多付 2。
            </div>
          </div>
        </div>
        <div className="prose">
          <p>
            <strong>如果要输出方案，</strong>先记下取到最小值的窗口起点 <M>{'i'}</M>，再像上一节那样沿分割点递归。链上的位置 <M>{'p>n'}</M> 对应环上的第 <M>{'p-n'}</M> 堆。
          </p>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示把 <M>{'2n'}</M> 链的三角表按长度一层层填满，最后一步标出 <M>{'n'}</M> 个窗口和其中最省的一个。改动石子数，看最省的起点会不会变。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看 2n 链的三角表填满</h2>
        <RingIntervalDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">窗口平移：n 种剪法都在同一条链上</h2>
        <div className="prose">
          <p>
            <M>{'n'}</M> 个窗口 <M>{'[1,n],\\ [2,n+1],\\ \\ldots,\\ [n,2n-1]'}</M> 在链上<strong>逐格右移</strong>。它们装的是同一圈石子，区间和都一样，只是剪开的位置不同，所以代价可能不同，必须全部比较。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="c/ring/windows" label="在 2n 链上枚举所有长度为 n 的窗口"><WindowScanFigure /></Diagram>
          <figcaption className="figure__cap">长度 8 的链上有 4 个长度为 4 的窗口，起点从 1 到 4。环形答案是这 4 个窗口值中最好的一个。</figcaption>
        </figure>
        <div className="prose">
          <p>
            写成骨架，与链形相比只多了两处：开头复制一倍，结尾扫描窗口。
          </p>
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
{`for i = 1 … n:  a2[i] = a2[i+n] = a[i]
for len = 2 … n:
  for l = 1 … 2n-len+1:
    r = l + len - 1
    dp[l][r] = ∞
    for k = l … r-1:
      dp[l][r] = min(dp[l][r], dp[l][k] + dp[k+1][r] + sum(l,r))
ans = min(dp[i][i+n-1])  for i = 1 … n`}
          </pre>
          <p>
            <strong>空间</strong>按 <M>{'2n\\times2n'}</M> 开表，即 <M>{'O(n^2)'}</M>。数组下标会用到 <M>{'2n'}</M>，前缀和也要算到 <M>{'2n'}</M>，按 <M>{'n'}</M> 开数组会越界。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">换个地方剪开</h2>
        <div className="prose">
          <p>
            下面的互动让你<strong>自己选从哪一堆开始</strong>。环从那一堆前面剪开，长度 <M>{'n'}</M> 的窗口随之在链上平移，表里列出每个起点的最小代价。
          </p>
        </div>
        <RingChainDemo />
        <InfoBox kind="warn" title="什么时候不能这样做">
          <strong>先确认「总有一处没有用到」。</strong>断环为链成立，是因为合并只发生 <M>{'n-1'}</M> 次，必有一条边可以剪开。
          如果题目的代价把每一对相邻元素都算进去，例如给环上的点染色、要求<strong>所有</strong>相邻点颜色不同，就没有哪条边可以随便剪掉。那种题通常改为枚举第一个元素的状态，再在末尾检查首尾是否相容。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1880" name="[NOI1995] 石子合并" src="NOI1995" diff="普及+/提高-">
          <Field k="题意">
            <M>{'n'}</M> 堆石子摆成一<strong>环</strong>（<M>{'n\\le100'}</M>），每次合并相邻两堆，代价为两堆之和，直到剩下一堆。分别求<strong>最小</strong>与<strong>最大</strong>总代价。
          </Field>
          <Field k="对应关系">
            复制一倍成 <M>{'2n'}</M> 链，用 <M>{'f'}</M>（最小）和 <M>{'g'}</M>（最大）两张表跑同一套循环，最后各自扫描 <M>{'n'}</M> 个窗口。取到最小和最大的窗口不一定是同一个，要分开比较。
          </Field>
          <Field k="边界">
            <M>{'n=1'}</M> 时不需要合并，两个答案都是 0，此时长度循环不执行，<M>{'f[1][1]=g[1][1]=0'}</M>，结果正确。
          </Field>
          <Field k="复杂度">
            时间 <M>{'O(n^3)'}</M>，<M>{'n=100'}</M> 时约 <M>{'7\\times10^5'}</M> 步；空间 <M>{'O(n^2)'}</M>。
          </Field>
          <Field k="参考代码（断环为链，同时求最小与最大）">
            <CodeBlock code={CODE_P1880} luogu="P1880" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1063" name="[NOIP 2006 提高组] 能量项链" src="NOIP2006 提高组" diff="普及+/提高-">
          <Field k="题意">
            <M>{'n'}</M> 颗珠子串成一<strong>环</strong>（<M>{'4\\le n\\le100'}</M>），每颗珠有头、尾两个正整数标记，前一颗的尾标记等于后一颗的头标记。把头尾为 <M>{'(x,y)'}</M> 与 <M>{'(y,z)'}</M> 的相邻两颗合成 <M>{'(x,z)'}</M>，释放能量 <M>{'x\\cdot y\\cdot z'}</M>。求合成一颗时释放的<strong>最大总能量</strong>。
          </Field>
          <Field k="状态：下标是标记，不是珠子">
            设 <M>{'e_i'}</M> 是第 <M>{'i'}</M> 颗珠的头标记，它的尾标记就是 <M>{'e_{i+1}'}</M>。<M>{'f[i][j]'}</M> 表示把标记 <M>{'i'}</M> 与标记 <M>{'j'}</M> 之间的 <M>{'j-i'}</M> 颗珠合成一颗的最大能量，合成后的珠子是 <M>{'(e_i,e_j)'}</M>。只有一颗珠时 <M>{'f[i][i+1]=0'}</M>。
          </Field>
          <Field k="转移">
            最后一次合并把 <M>{'(e_i,e_k)'}</M> 与 <M>{'(e_k,e_j)'}</M> 合成一颗：
            <M>{'f[i][j]=\\max_{i<k<j}\\big(f[i][k]+f[k][j]+e_i e_k e_j\\big)'}</M>。
            注意两半<strong>共用标记 <M>{'k'}</M></strong>，右半写 <M>{'f[k][j]'}</M>，不是石子合并里的 <M>{'k+1'}</M>。这里的代价与 <M>{'k'}</M> 有关，要放在 <M>{'\\max'}</M> 里面。
          </Field>
          <Field k="手算一个小例子">
            <M>{'e=[2,3,4]'}</M> 围成一圈，三颗珠是 <M>{'(2,3),(3,4),(4,2)'}</M>。从标记 4 剪开，标记依次是 <M>{'4,2,3,4'}</M>：先合成 <M>{'(4,3)'}</M>，释放 <M>{'4\\cdot2\\cdot3=24'}</M>；再合成 <M>{'(4,4)'}</M>，释放 <M>{'4\\cdot3\\cdot4=48'}</M>。合计 72，是所有剪法中最大的。
          </Field>
          <Field k="复杂度">
            标记链长 <M>{'2n'}</M>，答案取 <M>{'\\max_{1\\le i\\le n} f[i][i+n]'}</M>。时间 <M>{'O(n^3)'}</M>，空间 <M>{'O(n^2)'}</M>。三个标记的乘积可达 <M>{'10^9'}</M>，用 <M>{'\\texttt{long long}'}</M> 累加。
          </Field>
          <Field k="参考代码（断环为链，三个标记相乘）">
            <CodeBlock code={CODE_P1063} luogu="P1063" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P1043"
          name="[NOIP 2003 普及组] 数字游戏"
          hint="环上的数分成 m 段时有 m 处断开，任选其中一处剪开就成了链。复制一倍后，设 dp[l][r][t] 为区间 [l,r] 分成 t 段的最优乘积，枚举最后一段从哪里开始，再对 n 个窗口取最优。每段的和要写成 ((x % 10) + 10) % 10，因为题目规定取模结果不为负，而 C++ 的 % 会给出负数。这样所有因子都不小于 0，最大与最小两张表互不干扰。"
        />
        <Exercise
          pid="P2426"
          name="删数"
          hint="每次从左端或右端删去连续的一段：删一个数得到它本身，删第 i 到第 k 个数得到两端之差的绝对值乘以个数。设 dp[l][r] 为删完区间 [l,r] 的最大得分，要么一次删完整段，要么枚举 k，取 dp[l][k] + dp[k+1][r]。它是链形题，正好用来分辨什么时候不需要断环。"
        />
      </section>

      <div className="pointer-cue">
        <Gamepad2 size={18} />
        想自己试试合并顺序对代价的影响？回 <Link to="/part/c" style={{ color: 'var(--accent-1)', fontWeight: 600 }}>C 部分页</Link>的互动里亲手合并一次，再与 DP 给出的最优代价比较。
      </div>

    </>
  )
}
