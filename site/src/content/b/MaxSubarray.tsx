import { Link } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import MaxSubarrayDemo from '../../components/demos/linear/MaxSubarrayDemo'
import MaxSegRingDemo from '../../components/demos/linear/MaxSegRingDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { SetupFigure, DecisionFigure, RingFigure } from './MaxSubarrayArt'

const CODE_P1115 = `
#include <algorithm>
#include <iostream>
using namespace std;

int n, a;
int dp, ans;                     // dp：以当前数结尾的最大子段和；ans：全局最大

int main()
{
    cin >> n;
    cin >> a;
    dp = a;                          // 第一个数：只能自成一段
    ans = a;                         // 初值设成 a[1]，不能设 0（全是负数时会错）
    for (int i = 2; i <= n; i++)
    {
        cin >> a;
        dp = max(dp + a, a);         // 接续 dp+a 还是另起 a，取较大
        ans = max(ans, dp);          // 子段可在任意位置结尾，随时刷新全局最大
    }

    cout << ans << endl;
    return 0;
}
// TAG: 线性DP 最大子段和 Kadane`

const CODE_P2642 = `
#include <algorithm>
#include <iostream>
using namespace std;

const int MX = 1000005;
long long a[MX];
long long pre[MX], suf[MX];      // pre[i]：以 i 结尾的最大子段；suf[i]：以 i 开头的最大子段
long long bp[MX], bs[MX];        // bp[i]：前缀 [1..i] 里的最大子段；bs[i]：后缀 [i..n] 里的最大子段

int main()
{
    ios::sync_with_stdio(false);     // n 可达 10^6，加快读入
    cin.tie(nullptr);

    int n;
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        cin >> a[i];
    }

    pre[1] = a[1];
    for (int i = 2; i <= n; i++)                 // 正向 Kadane：以 i 结尾
    {
        pre[i] = max(pre[i - 1] + a[i], a[i]);
    }
    bp[1] = pre[1];
    for (int i = 2; i <= n; i++)                 // 前缀最大子段（可结尾于 ≤ i 处）
    {
        bp[i] = max(bp[i - 1], pre[i]);
    }

    suf[n] = a[n];
    for (int i = n - 1; i >= 1; i--)             // 反向 Kadane：以 i 开头
    {
        suf[i] = max(suf[i + 1] + a[i], a[i]);
    }
    bs[n] = suf[n];
    for (int i = n - 1; i >= 1; i--)             // 后缀最大子段（可开头于 ≥ i 处）
    {
        bs[i] = max(bs[i + 1], suf[i]);
    }

    long long ans = -0x3f3f3f3f3f3f3f3f;
    for (int i = 2; i < n; i++)                  // 枚举两段之间的一个数 i，它不选
    {
        ans = max(ans, bp[i - 1] + bs[i + 1]);   // 左段在 [1..i-1]，右段在 [i+1..n]
    }

    cout << ans << endl;
    return 0;
}
// TAG: 线性DP 最大子段和 两段不相交 前后缀`

const CODE_P1121 = `
#include <algorithm>
#include <iostream>
using namespace std;

const int MX = 200005;
const long long INF = 0x3f3f3f3f3f3f3f3f;
int n;
long long a[MX], tot;

// 在 b[l..r] 里恰好选 K 段不相交的非空子段，求最大总和（两段可以相邻）。
// f[j]：已选 j 段的最大和；g[j]：已选 j 段，且第 j 段以当前数结尾的最大和。
long long kmax(long long b[], int l, int r, int K)
{
    long long f[3], g[3];
    for (int j = 0; j <= K; j++)
    {
        f[j] = -INF;                             // 还选不满 j 段，记成负无穷
        g[j] = -INF;
    }
    f[0] = 0;
    for (int i = l; i <= r; i++)
    {
        for (int j = K; j >= 1; j--)             // 逆序 j，保证 f[j-1] 还没用到 b[i]
        {
            g[j] = max(f[j - 1], g[j]) + b[i];   // 新开第 j 段，或延续它
            f[j] = max(f[j], g[j]);
        }
    }
    return f[K];
}

int main()
{
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        cin >> a[i];
        tot += a[i];
    }

    // 情况一：两段都不跨首尾，直接在 a[1..n] 上选最大两段。
    long long ans = kmax(a, 1, n, 2);

    // 情况二：有一段跨首尾。选中的和 = 总和 − 没选的两段之和，要让没选的两段最小。
    // 跨首尾说明 a[1] 和 a[n] 都被选中，所以没选的两段在 a[2..n-1] 里。
    // 最小两段 = −(在 −a 上的最大两段)，候选值 = tot + kmax(−a, 2, n−1, 2)。
    if (n >= 4)                                  // a[2..n-1] 至少要有 2 个数
    {
        for (int i = 1; i <= n; i++)
        {
            a[i] = -a[i];
        }
        ans = max(ans, tot + kmax(a, 2, n - 1, 2));
    }

    cout << ans << endl;
    return 0;
}
// TAG: 线性DP 环状最大两段子段和 K段DP 补集`

export default function MaxSubarray() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">什么是「最大子段和」</h2>
        <div className="prose">
          <p>
            给一串数 <M>{'a_1,a_2,\\dots,a_n'}</M>，可正可负。<strong>子段</strong>是原序列里<strong>连续的一段</strong> <M>{'a_l,a_{l+1},\\dots,a_r'}</M>，
            和「子序列」不同，中间不能跳过任何数。要找的是所有<strong>非空</strong>子段里<strong>和最大</strong>的那一段，即至少要选一个数。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/maxseg/setup" label="一排正负数与其中一段连续子段"><SetupFigure /></Diagram>
          <figcaption className="figure__cap">
            序列 −2, 11, −4, 13, −5, −2：柱高即数值，正数向上、负数向下。高亮的一段 11, −4, 13 和为 20，是最大子段。中间的 −4 虽是负数，却连起了两侧的大正数。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            图中 <M>{'11,-4,13'}</M> 跨过了一个负数，总和 <M>{'11-4+13=20'}</M> 仍是最优。
            <strong>要不要把当前这个数接到前面去，取决于前面攒下的和是正是负</strong>：攒了正数（如 <M>{'11-4=7'}</M>），接上去会变大；攒了负数，就该丢掉它，从当前数重新开始。
          </p>
          <p>
            直接枚举左右端点 <M>{'l,r'}</M> 再累加是 <M>{'O(n^3)'}</M>，用前缀和也要 <M>{'O(n^2)'}</M>。
            当 <M>{'n=2\\times10^5'}</M> 时约有 200 亿对端点，会超时。下面用只扫一遍的 DP 做到 <M>{'O(n)'}</M>，它通常叫 <strong>Kadane 算法</strong>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：接续，还是另起</h2>
        <div className="prose">
          <p>
            最优段落在哪里事先不知道，就先<strong>固定它的结尾</strong>，下一课的 <Link to="/part/b/lis" style={{ color: 'var(--accent-2)' }}>LIS</Link> 也这样做。
            设 <M>{'dp[i]'}</M> 表示<strong>以 <M>{'a_i'}</M> 为最后一个元素</strong>的最大子段和，<M>{'a_i'}</M> 必须选。每个子段都有唯一的结尾，所以按结尾分成 <M>{'n'}</M> 类，不重不漏。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/maxseg/decision" label="dp[i] 接续前一段或另起一段的决策分叉"><DecisionFigure /></Diagram>
          <figcaption className="figure__cap">
            每个 dp[i] 只有两条路：把 a[i] 接在前一段后面（dp[i−1]+a[i]），或让它自己另起一段（a[i]）。谁大取谁。
          </figcaption>
        </figure>
        <div className="prose">
          <p>以 <M>{'a_i'}</M> 结尾的子段，按「是否还包含 <M>{'a_{i-1}'}</M>」恰好分成两种：</p>
          <p>
            <strong>接续</strong>：包含 <M>{'a_{i-1}'}</M>。去掉 <M>{'a_i'}</M> 后是一条以 <M>{'a_{i-1}'}</M> 结尾的子段，它的和最大是 <M>{'dp[i-1]'}</M>，所以这一种最好得 <M>{'dp[i-1]+a_i'}</M>。
          </p>
          <p>
            <strong>另起</strong>：不包含 <M>{'a_{i-1}'}</M>。子段必须连续，于是只剩 <M>{'a_i'}</M> <strong>自己</strong>，得 <M>{'a_i'}</M>。
          </p>
          <p>两种都算到了，取较大者就是<strong>转移方程</strong>：</p>
          <MB>{'dp[i]=\\max\\big(dp[i-1]+a_i,\\ a_i\\big)'}</MB>
          <p>
            两者相差 <M>{'dp[i-1]'}</M>，所以 <M>{'dp[i-1]>0'}</M> 时接续更好，<M>{'dp[i-1]<0'}</M> 时另起更好，等于 0 时一样。这就是「前面是负数就丢掉」的依据。注意判断的是<strong>攒下的和 <M>{'dp[i-1]'}</M></strong>，不是 <M>{'a_{i-1}'}</M> 本身：上图的 <M>{'-4'}</M> 是负数，但攒下的和是 <M>{'7'}</M>，所以不丢。
          </p>
          <p>
            边界是 <M>{'dp[1]=a_1'}</M>，按 <M>{'i'}</M> 从小到大计算。最大子段可以在任何位置收尾，所以答案不是 <M>{'dp[n]'}</M>，而是<strong>整个 <M>{'dp'}</M> 数组的最大值</strong>：
          </p>
          <MB>{'\\text{ans}=\\max_{1\\le i\\le n}dp[i]'}</MB>
        </div>
        <InfoBox kind="key" title="空间与端点">
          转移只看前一格，所以数组可以省成一个变量，时间 <M>{'O(n)'}</M>、空间 <M>{'O(1)'}</M>。
          想知道是哪一段，就记住当前段的起点：另起时把起点改成 <M>{'i'}</M>；每次刷新答案，把起点和 <M>{'i'}</M> 一起存下来。
        </InfoBox>
        <InfoBox kind="key" title="从前缀和看同一件事">
          设前缀和 <M>{'S_i=a_1+\\dots+a_i'}</M>，<M>{'S_0=0'}</M>。子段 <M>{'a_l,\\dots,a_i'}</M> 的和是 <M>{'S_i-S_{l-1}'}</M>，要让它最大，就要让 <M>{'S_{l-1}'}</M> 最小，所以 <M>{'dp[i]=S_i-\\min_{0\\le k<i}S_k'}</M>。
          从左到右维护前缀和的最小值，也是 <M>{'O(n)'}</M>。遇到「长度至少为 <M>{'L'}</M>」这样的限制时，只要把 <M>{'k'}</M> 的范围改成 <M>{'k\\le i-L'}</M>，比 Kadane 更容易修改。
        </InfoBox>
        <InfoBox kind="warn" title="常见陷阱 · 全是负数">
          <M>{'\\text{ans}'}</M> 的初值要设成 <M>{'a_1'}</M>，不能设成 0。数组全是负数时，非空子段的最大和是其中最大的那个负数；从 0 开始会错误地输出 0。只有题目允许<strong>选空段</strong>时，答案才至少是 0。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>用序列 <M>{'a=[-2,11,-4,13,-5,-2]'}</M> 走几步，下标从 1 数起：</p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>起点。</b> <M>{'dp[1]=a_1=-2'}</M>（第一个数只能自成一段）。当前全局最大 <M>{'\\text{ans}=-2'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>到 11。</b> 接续 <M>{'dp[1]+11=-2+11=9'}</M>，另起得 <M>{'11'}</M>。前面攒下的是负数，<strong>另起更大</strong> → <M>{'dp[2]=11'}</M>，<M>{'\\text{ans}=11'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>到 −4。</b> 接续 <M>{'11+(-4)=7'}</M>，另起得 <M>{'-4'}</M>。接续更大 → <M>{'dp[3]=7'}</M>。<M>{'\\text{ans}'}</M> 仍是 <M>{'11'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>到 13。</b> 接续 <M>{'7+13=20'}</M>，另起得 <M>{'13'}</M>。接续更大 → <M>{'dp[4]=20'}</M>，刷新 <M>{'\\text{ans}=20'}</M>，正是 <M>{'11,-4,13'}</M> 这一段。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>剩下 −5、−2。</b> <M>{'dp[5]=\\max(20-5,-5)=15'}</M>，<M>{'dp[6]=\\max(15-2,-2)=13'}</M>，都没超过 <M>{'20'}</M>，所以<strong>答案是 20</strong>。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示把 <M>{'dp[]'}</M> 逐格填出来，并标出每一步是接续还是另起。可以改数组、加删元素，或换一个例子。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">动手看 dp 的填表过程</h2>
        <MaxSubarrayDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">深化：首尾相接的环</h2>
        <div className="prose">
          <p>
            现在让这串数<strong>首尾相接成一个环</strong>，子段可以<strong>从末尾绕回开头</strong>，例如 <M>{'a_{n-1},a_n,a_1,a_2'}</M> 也是一段，但每个数至多用一次。最大子段和怎么求？
          </p>
          <p>
            分两种情况。<strong>一、最优段不跨首尾</strong>：它就是普通的一段，用上面的 Kadane 求出 <M>{'\\text{maxSeg}'}</M>。
            <strong>二、最优段跨过首尾</strong>：它由「结尾的一截」和「开头的一截」拼成，<strong>没选的数恰好是中间连续的一段</strong>。选中的和等于总和减去没选的和。
            记 <M>{'\\text{total}=\\sum a_i'}</M>，要让选中的最大，就要让没选的那段最小：
          </p>
          <MB>{'\\text{wrap}=\\text{total}-\\text{minSeg}'}</MB>
          <p>
            最小子段和 <M>{'\\text{minSeg}'}</M> 的求法与 Kadane 相同，只是把 <M>{'\\max'}</M> 换成 <M>{'\\min'}</M>。只要 <M>{'\\text{maxSeg}\\ge0'}</M>，答案就是两种情况的较大者：
          </p>
          <MB>{'\\text{ans}=\\max\\big(\\text{maxSeg},\\ \\text{total}-\\text{minSeg}\\big)'}</MB>
        </div>
        <figure className="figure">
          <Diagram id="b/maxseg/ring" label="环形数列：绕首尾的最优段等于总和减去最小子段"><RingFigure /></Diagram>
          <figcaption className="figure__cap">
            环形 2, −1, 2, −1, 2：不跨首尾时，最好是全取，得 4。去掉中间最小的一段 −1，剩下的部分跨过首尾，和为 4 − (−1) = 5，更大。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            再算一个例子：环形 <M>{'8,-4,-3,-4,8'}</M>。不跨首尾时，<M>{'\\text{maxSeg}=8'}</M>。总和是 <M>{'5'}</M>，最小子段是中间三个数，<M>{'\\text{minSeg}=-11'}</M>，于是跨首尾得 <M>{'5-(-11)=16'}</M>，正是把首尾两个 8 连在一起。答案是 <strong>16</strong>。
          </p>
          <p>
            另一种想法是把数组复制一份接在后面，在长 <M>{'2n'}</M> 的序列里找<strong>长度不超过 <M>{'n'}</M></strong> 的最大子段。但有了长度限制，Kadane 就不适用了：以 <M>{'a_{i-1}'}</M> 结尾的最优段可能已经满 <M>{'n'}</M> 个数，不能再接。
            这时要改用前缀和加单调队列，同样是 <M>{'O(n)'}</M>，写起来比补集长。
          </p>
        </div>
        <InfoBox kind="warn" title="常见陷阱 · 环上全是负数">
          数组<strong>全是负数</strong>时，最小子段就是整个数组，<M>{'\\text{total}-\\text{minSeg}=0'}</M> 对应「一个数都不选」，不合题意。这时 <M>{'\\text{maxSeg}<0'}</M>，应直接输出 <M>{'\\text{maxSeg}'}</M>。
          其他情况可以放心取较大者：存在非负数时 <M>{'\\text{maxSeg}\\ge0'}</M>，即使补集算出 0 也不会让答案变错。<strong>全是正数</strong>时，补集只会去掉最小的一个数，比全取更小，同样不用特判。
        </InfoBox>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面并排演示两种情况：左边求不跨首尾的最大子段，右边求最小子段，再用 <M>{'\\text{total}-\\text{minSeg}'}</M> 得到跨首尾的结果。改动数值，看哪一边更大。
        </div>
        <MaxSegRingDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1115" name="最大子段和" src="洛谷原生" diff="普及-">
          <Field k="题意">
            给定长度 <M>{'n'}</M> 的整数序列（含负数），求<strong>最大子段和</strong>（连续、非空的一段）。
          </Field>
          <Field k="为什么选它">
            Kadane 的模板题。<M>{'n\\le 2\\times10^5'}</M>，<M>{'O(n^2)'}</M> 会超时，适合把「接续还是另起」写熟。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'dp=\\max(dp+a_i,\\ a_i)'}</M>，每步用 <M>{'dp'}</M> 刷新 <M>{'\\text{ans}'}</M>；时间 <M>{'O(n)'}</M>，空间 <M>{'O(1)'}</M>。
            和的绝对值不超过 <M>{'2\\times10^5\\times10^4=2\\times10^9'}</M>，<M>{'\\texttt{int}'}</M> 刚好放得下；数据再大就要用 <M>{'\\texttt{long long}'}</M>。
          </Field>
          <Field k="参考代码（滚动变量 Kadane）">
            <CodeBlock code={CODE_P1115} luogu="P1115" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P2642" name="最大双子段和" src="洛谷原生" diff="普及">
          <Field k="题意">
            在序列中选<strong>两段非空</strong>的子段，两段之间<strong>至少隔一个数</strong>，使两段和最大，输出这个最大值。
          </Field>
          <Field k="为什么选它">
            练习<strong>前后缀拼接</strong>。两段之间必有一个没选的数 <M>{'i'}</M>，枚举它，左段就在 <M>{'[1,i-1]'}</M> 里、右段就在 <M>{'[i+1,n]'}</M> 里，互不影响，各取最大即可。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'bp[i]'}</M> 是前缀 <M>{'[1,i]'}</M> 内的最大子段和，<M>{'bs[i]'}</M> 是后缀 <M>{'[i,n]'}</M> 内的最大子段和，都由 Kadane 的结果再取一次前后缀最大得到。
            答案 <M>{'\\max_{2\\le i<n}(bp[i{-}1]+bs[i{+}1])'}</M>；时间、空间都是 <M>{'O(n)'}</M>。若题目允许两段相邻，改成 <M>{'bp[i]+bs[i{+}1]'}</M>。
          </Field>
          <Field k="参考代码（前后缀最优拼接）">
            <CodeBlock code={CODE_P2642} luogu="P2642" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1121" name="环状最大两段子段和" src="洛谷原生" diff="普及+/提高-">
          <Field k="题意">
            序列<strong>首尾相接成环</strong>，选<strong>两段不重叠、非空</strong>的子段（可以跨首尾），求两段和的最大值。
          </Field>
          <Field k="为什么选它">
            它同时有<strong>环形</strong>和<strong>两段</strong>两个变化。<strong>情况一</strong>，两段都不跨首尾，直接在 <M>{'a'}</M> 上求最大两段。
            <strong>情况二</strong>，有一段跨首尾，那么 <M>{'a_1'}</M> 和 <M>{'a_n'}</M> 都被选中，没选的是 <M>{'a[2..n-1]'}</M> 里的两段，要让它们的和最小。最小两段等于在 <M>{'-a'}</M> 上求最大两段再取负。
          </Field>
          <Field k="两种情况为什么够">
            若跨首尾的那段与另一段<strong>相邻</strong>，没选的就只剩一段或没有。但此时两段连成一条弧，可以改在 <M>{'a_n'}</M> 和 <M>{'a_1'}</M> 之间切开，和不变，归入情况一。
            反过来，情况二去掉的两段若相邻，剩下的虽是一条弧，但它至少含 <M>{'a_n,a_1'}</M> 两个数，仍能切成两段，所以候选值都合法。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[j]'}</M> 是已选 <M>{'j'}</M> 段的最大和，<M>{'g[j]'}</M> 要求第 <M>{'j'}</M> 段以当前数结尾：<M>{'g[j]=\\max(f[j-1],g[j])+b_i'}</M>，<M>{'f[j]=\\max(f[j],g[j])'}</M>。
            <M>{'j'}</M> 要<strong>逆序</strong>更新，否则 <M>{'f[j-1]'}</M> 已经用过 <M>{'b_i'}</M>，同一个数会被两段各取一次。两种情况各算一次，时间 <M>{'O(nK)'}</M>，这里 <M>{'K=2'}</M>。
          </Field>
          <Field k="参考代码（恰好 K 段 DP + 补集）">
            <CodeBlock code={CODE_P1121} luogu="P1121" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P1719"
          name="最大加权矩形"
          hint="枚举上、下边界两行，把这两行之间每一列的和压成一个数，问题就变成在这一维上求最大子段和。n×n 的矩阵有 O(n²) 对边界，每对用 Kadane 扫一遍 O(n)，总共 O(n³)。列和要随下边界逐行累加，不能每次重算。"
        />
        <div className="prose" style={{ marginTop: 'var(--sp-4)' }}>
          <p style={{ fontSize: '13.5px', color: 'var(--text-3)' }}>
            例题 <strong>P1121</strong> 也适合隔几天重写一遍，重点检查全是负数、以及 n 等于 2 和 3 的情况。
          </p>
        </div>
      </section>

    </>
  )
}
