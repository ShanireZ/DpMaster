import { Link } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import LISDemo from '../../components/demos/lis/LISDemo'
import LISPatienceDemo from '../../components/demos/lis/LISPatienceDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { SetupFigure, DecisionFigure, PatienceFigure } from './LISArt'

const CODE_B3637 = `
#include <algorithm>
#include <iostream>
using namespace std;

int n, ans, a[5005], dp[5005];

int main()
{
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        cin >> a[i];
    }

    for (int i = 1; i <= n; i++)
    {
        dp[i] = 1;                      // 每个数单独成一条，长度 1
        for (int j = 1; j < i; j++)     // 向左看能接在谁后面
        {
            if (a[j] < a[i])            // 严格上升才能接
            {
                dp[i] = max(dp[i], dp[j] + 1);
            }
        }
        ans = max(ans, dp[i]);          // LIS 可在任意位置结尾，取全局最大
    }

    cout << ans << endl;
    return 0;
}
// TAG: 线性DP LIS 最长上升子序列`

const CODE_P1020 = `
#include <algorithm>
#include <functional>
#include <iostream>
using namespace std;

int g1[100005], len1;            // g1[k]：长度为 k 的不升子序列，结尾最大能是多少（单调不升）
int g2[100005], len2;            // g2[k]：长度为 k 的上升子序列，结尾最小能是多少（严格递增）

int main()
{
    int x;
    while (cin >> x)                 // 没有给出 n，读到文件尾为止
    {
        // 第一问：在不升的 g1 里找第一个 < x 的位置，换成 x；没有就接在末尾
        int p = upper_bound(g1 + 1, g1 + len1 + 1, x, greater<int>()) - g1;
        g1[p] = x;
        len1 = max(len1, p);

        // 第二问：在递增的 g2 里找第一个 >= x 的位置，换成 x；没有就接在末尾
        int q = lower_bound(g2 + 1, g2 + len2 + 1, x) - g2;
        g2[q] = x;
        len2 = max(len2, q);
    }

    cout << len1 << endl << len2 << endl;
    return 0;
}
// TAG: LIS 最长不升 Dilworth 二分 O(nlogn)`

const CODE_P1091 = `
#include <algorithm>
#include <iostream>
using namespace std;

int n, ans, a[105];
int up[105], down[105];          // up[i]：以 i 结尾的最长上升；down[i]：从 i 起的最长下降

int main()
{
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        cin >> a[i];
    }

    for (int i = 1; i <= n; i++)         // 正向：每人左侧的最长上升
    {
        up[i] = 1;
        for (int j = 1; j < i; j++)
        {
            if (a[j] < a[i])
            {
                up[i] = max(up[i], up[j] + 1);
            }
        }
    }

    for (int i = n; i >= 1; i--)         // 反向：每人右侧的最长下降
    {
        down[i] = 1;
        for (int j = n; j > i; j--)
        {
            if (a[j] < a[i])
            {
                down[i] = max(down[i], down[j] + 1);
            }
        }
    }

    for (int i = 1; i <= n; i++)         // 枚举峰顶 i，合唱队形长 up[i]+down[i]-1
    {
        ans = max(ans, up[i] + down[i] - 1);
    }

    cout << n - ans << endl;             // 最少出列 = 总人数 − 最长合唱队形
    return 0;
}
// TAG: 线性DP 双向LIS 枚举峰顶`

export default function LIS() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">什么是「上升子序列」</h2>
        <div className="prose">
          <p>
            给一串数 <M>{'a_1,a_2,\\dots,a_n'}</M>，<strong>子序列</strong>是从中挑出若干个数、<strong>保持原来的先后次序</strong>得到的序列，挑出的数不必相邻。
            若挑出的这串数<strong>严格递增</strong>，就是一条<strong>上升子序列</strong>。其中<strong>最长</strong>的一条叫最长上升子序列，简称 LIS
            （Longest Increasing Subsequence）。这一节求它的长度，再把它本身找出来。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/lis/setup" label="一条序列与其中一条最长上升子序列"><SetupFigure /></Diagram>
          <figcaption className="figure__cap">
            序列 2 1 5 3 6 4 8 9 7：柱高即数值。高亮的 1→3→6→8→9 是一条长度 5 的上升子序列，下标递增、数值也递增。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            图中 <M>{'1,3,6,8,9'}</M> 这五个数的<strong>下标</strong>是 <M>{'2<4<5<7<8'}</M>（从 1 数起），说明保持了原次序；
            <strong>数值</strong> <M>{'1<3<6<8<9'}</M> 也递增。两个条件都满足，所以它合法。这串数里没有更长的上升子序列，LIS 长度就是 <strong>5</strong>。
          </p>
          <p>
            能不能<strong>贪心</strong>，从左到右「能接就接」？在序列 <M>{'1,100,2,3,4'}</M> 上，贪心从 1 接了 100 就再也接不下去，只得长度 2；
            而正解是 <M>{'1,2,3,4'}</M>，长度 4。<strong>此刻接哪个数最好，取决于后面还有什么</strong>，这正是需要 DP 的信号。
          </p>
          <p>
            枚举所有子序列则有 <M>{'2^n'}</M> 种挑法，<M>{'n=50'}</M> 就已经做不完。下面先用 DP 做到 <M>{'O(n^2)'}</M>，再进一步做到 <M>{'O(n\\log n)'}</M>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：以某个数「结尾」</h2>
        <div className="prose">
          <p>
            如果只记「前 <M>{'i'}</M> 个数的 LIS 长度」，下一个数来了却不知道能不能接，因为我们没有记住那条子序列的结尾是多少。
            所以换一种状态：设 <M>{'dp[i]'}</M> 表示<strong>以 <M>{'a_i'}</M> 为最后一个元素</strong>的最长上升子序列的长度，<M>{'a_i'}</M> 必须被选中。
            每条上升子序列都有唯一的结尾，因此按结尾分类<strong>不重不漏</strong>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/lis/decision" label="O(n²) 转移：dp[i] 取左侧可接的 dp 最大值加一"><DecisionFigure /></Diagram>
          <figcaption className="figure__cap">
            设 9 的左边依次是 3、6、4，它们的 dp 是 2、3、3。算以 9 结尾的 dp：向左看每个比 9 小的数，谁的 dp 最大就接在谁后面，再加 1。6 和 4 并列最大，任选一个，得到 3+1=4。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            <M>{'a_i'}</M> 前面那个数 <M>{'a_j'}</M> 必须满足两件事：下标更靠前（<M>{'j<i'}</M>），数值更小（<M>{'a_j<a_i'}</M>）。
            在所有这样的 <M>{'j'}</M> 里挑 <M>{'dp[j]'}</M> 最大的，把 <M>{'a_i'}</M> 接到它后面：
          </p>
          <MB>{'dp[i]=1+\\max_{\\,j<i,\\ a_j<a_i}dp[j]'}</MB>
          <p>
            如果左边没有更小的数，<M>{'\\max'}</M> 的范围为空，规定它是 0，于是 <M>{'dp[i]=1'}</M>，即 <M>{'a_i'}</M> 单独成一条。
            LIS 可以在任何位置收尾，所以答案是<strong>整个 dp 数组的最大值</strong>，而不是 <M>{'dp[n]'}</M>：
          </p>
          <MB>{'\\text{LIS}=\\max_{1\\le i\\le n}dp[i]'}</MB>
          <p>
            <strong>为什么这个转移是对的？</strong>对 <M>{'i'}</M> 归纳，假设左边的 <M>{'dp[j]'}</M> 都正确。
            一方面，把 <M>{'a_i'}</M> 接在以 <M>{'a_j'}</M> 结尾的最长一条后面，得到的仍是上升子序列，所以 <M>{'dp[i]'}</M> 至少有右边那么大。
            另一方面，取一条以 <M>{'a_i'}</M> 结尾的最长上升子序列，去掉 <M>{'a_i'}</M>。若还有剩余，它以某个满足条件的 <M>{'a_j'}</M> 结尾，长度不超过 <M>{'dp[j]'}</M>，所以 <M>{'dp[i]'}</M> 至多有右边那么大。两边合起来就是等号。
          </p>
          <p>
            <M>{'dp[i]'}</M> 只依赖左边的格子，所以 <M>{'i'}</M> 从小到大计算。每格向左扫一遍，时间 <M>{'O(n^2)'}</M>，空间 <M>{'O(n)'}</M>，<M>{'n=5000'}</M> 时约比较 1250 万次。
          </p>
        </div>
        <InfoBox kind="key" title="想要序列本身：记住接在谁后面">
          更新 <M>{'dp[i]'}</M> 时，把被选中的 <M>{'j'}</M> 记进 <M>{'pre[i]'}</M>，没有就记 0。算完后从 <M>{'dp'}</M> 最大的位置出发，沿 <M>{'pre'}</M> 一路往回走到 0，再把走过的数倒过来，就是一条 LIS。
          最长的可能不止一条，这样得到的是其中一条。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>用序列 <M>{'a=[2,1,5,3,6]'}</M> 走几步，下标从 1 数起：</p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>前两个数。</b> <M>{'dp[1]=1'}</M>（2 单独成一条）。到 1 时，左边只有 2，而 <M>{'2<1'}</M> 不成立，接不上 → <M>{'dp[2]=1'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>第 3 个数 5。</b> 左边 <M>{'2<5'}</M>、<M>{'1<5'}</M> 都能接，<M>{'\\max(dp[1],dp[2])+1=\\max(1,1)+1=2'}</M> → <M>{'dp[3]=2'}</M>（如 2,5）。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>第 4 个数 3。</b> 能接的是 2 和 1，5 不行，<M>{'\\max(dp[1],dp[2])+1=2'}</M> → <M>{'dp[4]=2'}</M>（如 2,3）。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>第 5 个数 6。</b> 左边全比它小，其中 <M>{'dp[3]=2'}</M>（结尾 5）与 <M>{'dp[4]=2'}</M>（结尾 3）最大，<M>{'2+1=3'}</M> → <M>{'dp[5]=3'}</M>。
              全行最大是 <strong>3</strong>，对应 2,5,6 或 2,3,6 等几条。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示把 <M>{'dp'}</M> 逐格填出来，并标出每个 <M>{'dp[i]'}</M> 向左扫描时哪些数能接、哪些跳过、最后采纳了谁。可以改数组、加删元素，或换一个例子。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">动手看 O(n²) 的填表过程</h2>
        <LISDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">深化：O(n log n) 贪心 + 二分</h2>
        <div className="prose">
          <p>
            <M>{'n=10^5'}</M> 时 <M>{'O(n^2)'}</M> 会超时，瓶颈在「向左扫所有 <M>{'j'}</M>」。能不能不扫？
            关键的观察是：<strong>长度相同的上升子序列，结尾越小越好</strong>，因为能接在大结尾后面的数，也一定能接在小结尾后面。所以每种长度只需记住最小的结尾。
          </p>
          <p>
            设 <M>{'tails[k]'}</M> 表示：在已经处理过的数里，<strong>所有长度为 <M>{'k'}</M> 的上升子序列中最小的那个结尾</strong>（<M>{'k'}</M> 从 1 数起）。逐个处理 <M>{'a_i'}</M>，只有两种动作：
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/lis/patience" label="tails 维护的两种动作：追加与替换"><PatienceFigure /></Diagram>
          <figcaption className="figure__cap">
            两种动作：① 当前数比 tails 末尾大，追加到末尾，长度加 1；② 否则二分找第一个 ≥ 它的位置并替换，长度不变，那一格的结尾不会变大。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>追加。</strong>若 <M>{'a_i'}</M> 比 <M>{'tails'}</M> 的末尾还大，它能接在<strong>最长</strong>的那条后面，长度增长 1。
          </p>
          <p>
            <strong>替换。</strong>否则二分找<strong>第一个 <M>{'\\ge a_i'}</M> 的位置</strong>，也就是 <M>{'\\texttt{lower\\_bound}'}</M> 返回的位置，把那一格换成 <M>{'a_i'}</M>。
          </p>
          <p>
            以 <M>{'[2,1,5,3,6]'}</M> 为例，<M>{'tails'}</M> 依次是 <M>{'[2]\\to[1]\\to[1,5]\\to[1,3]\\to[1,3,6]'}</M>，最终长度 3，和前面手算的答案一致。
          </p>
          <p>
            <strong>为什么能二分？</strong>因为 <M>{'tails'}</M> <strong>严格递增</strong>。取一条长度为 <M>{'k+1'}</M>、以 <M>{'tails[k+1]'}</M> 结尾的上升子序列，去掉最后一个数，剩下长度为 <M>{'k'}</M> 的一条，它的结尾小于 <M>{'tails[k+1]'}</M>。
            而 <M>{'tails[k]'}</M> 是长度 <M>{'k'}</M> 的最小结尾，不会比它更大，所以 <M>{'tails[k]<tails[k+1]'}</M>。
          </p>
          <p>
            <strong>为什么只改一格就够？</strong>设二分找到的位置是 <M>{'p'}</M>，新来的数是 <M>{'x'}</M>。
            对 <M>{'k<p'}</M>，已有 <M>{'tails[k]<x'}</M>，用 <M>{'x'}</M> 结尾不会更好。
            对 <M>{'k=p'}</M>，把 <M>{'x'}</M> 接在长度 <M>{'p-1'}</M> 的那条后面，就得到一个不更大的结尾（<M>{'p=1'}</M> 时 <M>{'x'}</M> 单独成一条）。
            对 <M>{'k>p'}</M>，要让 <M>{'x'}</M> 当长度 <M>{'k'}</M> 的结尾，前面必须有长度 <M>{'k-1'}</M>、结尾小于 <M>{'x'}</M> 的一条，可是 <M>{'tails[k-1]\\ge tails[p]\\ge x'}</M>，做不到。
            所以改完第 <M>{'p'}</M> 格，<M>{'tails'}</M> 的含义仍然成立。
          </p>
          <p>
            由含义可知，<M>{'tails'}</M> 有第 <M>{'k'}</M> 格，当且仅当存在长度为 <M>{'k'}</M> 的上升子序列，因此<strong><M>{'tails'}</M> 的长度就是 LIS 的长度</strong>。每个数二分一次，时间 <strong><M>{'O(n\\log n)'}</M></strong>，空间 <M>{'O(n)'}</M>。
          </p>
          <p>
            <strong><M>{'tails'}</M> 的内容不一定是一条真实的子序列。</strong>例如 <M>{'[2,3,1]'}</M> 处理完后 <M>{'tails=[1,3]'}</M>，但原序列里 1 在 3 的后面。
            想还原序列，就让每格同时记下结尾的<strong>下标</strong>：处理 <M>{'a_i'}</M> 落在第 <M>{'p'}</M> 格时，令 <M>{'pre[i]'}</M> 等于此刻第 <M>{'p-1'}</M> 格的下标，最后从末格的下标沿 <M>{'pre'}</M> 往回走。
          </p>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面逐个数演示二分落在 <M>{'tails'}</M> 的哪一格，是追加还是替换。默认的例子最终长度是 <strong>5</strong>，和上面 <M>{'O(n^2)'}</M> 的答案一致。
        </div>
        <LISPatienceDemo />
        <InfoBox kind="warn" title="常见陷阱 · 严格上升与不降">
          求<strong>严格</strong>上升，二分用 <M>{'\\texttt{lower\\_bound}'}</M>，找第一个 <M>{'\\ge a_i'}</M> 的位置，相等也替换；求<strong>不降</strong>，用 <M>{'\\texttt{upper\\_bound}'}</M>，找第一个 <M>{'> a_i'}</M> 的位置，相等可以接上。
          拿 <M>{'[3,3]'}</M> 检验：严格上升的答案是 1，不降的答案是 2。求下降或不升时，把所有数取相反数，就回到这两种情形。
        </InfoBox>
        <InfoBox kind="key" title="什么时候不能用 tails">
          「结尾越小越好」只对<strong>求长度</strong>成立。若每个数带权、要求总和最大，同样长度的两条就不能只比结尾，得回到 <M>{'dp[i]'}</M> 的写法，再用树状数组维护「结尾小于 <M>{'a_i'}</M> 的最大 dp」，也能做到 <M>{'O(n\\log n)'}</M>。
          两个排列的最长公共子序列可以转成 LIS，见<Link to="/part/b/lcs" style={{ color: 'var(--accent-2)' }}>最长公共子序列</Link>一课。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="B3637" name="最长上升子序列" src="洛谷原生" diff="普及-">
          <Field k="题意">
            给定长度 <M>{'n'}</M> 的序列，求其最长<strong>严格上升</strong>子序列的长度。
          </Field>
          <Field k="为什么选它">
            LIS 的模板题，<M>{'n\\le 5000'}</M> 正好让 <M>{'O(n^2)'}</M> 双层循环通过，适合把「以 <M>{'a_i'}</M> 结尾，最后取全行最大」这套状态写熟。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'dp[i]=1+\\max_{j<i,\\,a_j<a_i}dp[j]'}</M>，答案 <M>{'\\max_i dp[i]'}</M>；时间 <M>{'O(n^2)'}</M>，空间 <M>{'O(n)'}</M>。
          </Field>
          <Field k="参考代码（O(n²) 模板）">
            <CodeBlock code={CODE_B3637} luogu="B3637" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1020" name="[NOIP 1999 提高组] 导弹拦截" src="NOIP1999 提高" diff="普及+/提高-">
          <Field k="题意">
            一套拦截系统首发不限高度，此后每发不能高于前一发。给出依次飞来的导弹高度，求：① 一套系统最多拦几发；② 最少几套系统才能全拦。
          </Field>
          <Field k="对应关系">
            ① 是最长<strong>不升</strong>子序列的长度。② 是「把整个序列分成最少条不升子序列」，它等于最长<strong>严格上升</strong>子序列的长度。
          </Field>
          <Field k="为什么 ② 成立">
            设 LIS 长度为 <M>{'L'}</M>。<strong>至少要 <M>{'L'}</M> 套</strong>：一条上升子序列里任意两发都是后面的更高，不能由同一套系统拦下。
            <strong><M>{'L'}</M> 套就够</strong>：把每发导弹按「以它结尾的 LIS 长度」<M>{'dp[i]'}</M> 分组，共 <M>{'L'}</M> 组。同组的两发 <M>{'i<j'}</M> 若有 <M>{'a_i<a_j'}</M>，就能推出 <M>{'dp[j]\\ge dp[i]+1'}</M>，矛盾，所以每组都是不升的，一组交给一套系统。
          </Field>
          <Field k="它与 Dilworth 定理">
            <strong>Dilworth 定理</strong>：有限偏序集划分成链的最少条数，等于最大反链的大小。链里的元素两两可比，反链里的元素两两不可比。
            本题规定 <M>{'i\\prec j'}</M> 当且仅当 <M>{'i<j'}</M> 且 <M>{'a_i\\ge a_j'}</M>，它满足传递性，是严格偏序。这时链就是不升子序列，反链就是严格上升子序列，套用定理即得 ②。
            用错偏序会得到错的结论，所以每次都要写清楚「谁和谁可比」。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'n'}</M> 可达十万级，要用二分。数组 <M>{'g1'}</M> 记不升子序列各长度的<strong>最大</strong>结尾，<M>{'g2'}</M> 记上升子序列各长度的<strong>最小</strong>结尾，每发导弹各更新一格；时间 <M>{'O(n\\log n)'}</M>，空间 <M>{'O(n)'}</M>。
          </Field>
          <Field k="参考代码（O(n log n) 二分）">
            <CodeBlock code={CODE_P1020} luogu="P1020" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1091" name="[NOIP 2004 提高组] 合唱队形" src="NOIP2004 提高" diff="普及-">
          <Field k="题意">
            <M>{'n'}</M> 名同学各有身高，要求出列若干人后，剩下的队形<strong>先严格升、后严格降</strong>。峰顶也可以在队首或队尾。求最少出列多少人。
          </Field>
          <Field k="为什么选它">
            它要跑<strong>两个方向的 LIS</strong>：正着求「以 <M>{'i'}</M> 结尾的最长上升」<M>{'up[i]'}</M>，反着求「从 <M>{'i'}</M> 起的最长下降」<M>{'down[i]'}</M>，
            再<strong>枚举峰顶</strong> <M>{'i'}</M>。峰顶一旦固定，左右两半互不影响，可以各取最长再拼起来。
          </Field>
          <Field k="转移 · 复杂度">
            峰顶在 <M>{'i'}</M> 的队形长 <M>{'up[i]+down[i]-1'}</M>，减 1 是因为峰顶被数了两次。答案 <M>{'n-\\max_i(up[i]+down[i]-1)'}</M>；时间 <M>{'O(n^2)'}</M>，<M>{'n\\le 100'}</M> 足够。
          </Field>
          <Field k="参考代码（双向 LIS + 枚举峰顶）">
            <CodeBlock code={CODE_P1091} luogu="P1091" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P2782"
          name="友好城市"
          hint="把每对城市看成 (南岸坐标, 北岸坐标)。两座桥不相交，等价于两个坐标的大小关系一致。按南岸坐标排序后，答案就是北岸坐标的最长上升子序列，数据较大，要用二分。"
        />
        <Exercise
          pid="P1439"
          name="两个排列的最长公共子序列"
          hint="两个排列的最长公共子序列：先记下每个值在 a 里的位置，再把 b 的每个值换成这个位置，新序列的 LIS 长度就是答案，用 O(n log n) 二分。证明见最长公共子序列一课。"
        />
        <Exercise
          pid="P1725"
          name="琪露诺"
          hint="同样是向左找最好的来源，但来源被限制在一段窗口里：dp[i] 从区间 [i−r, i−l] 取最大值再加上自己。窗口随 i 向右滑动，用单调队列把每次取最大值降到均摊 O(1)。到不了的位置要记成负无穷。"
        />
      </section>

    </>
  )
}
