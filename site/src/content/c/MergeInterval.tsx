import { Link } from 'react-router-dom'
import { MousePointerClick, Gamepad2 } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import MergeIntervalDemo from '../../components/demos/interval/MergeIntervalDemo'
import TwoFourEightDemo from '../../components/demos/interval/TwoFourEightDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { TakeEndsSetupFigure, ShrinkTransitionFigure, Merge248Figure } from './MergeIntervalArt'

const CODE_ENDS = `
#include <algorithm>
#include <iostream>
using namespace std;

int a[2005];
int dp[2005][2005];               // dp[l][r]：只剩 [l,r] 时，先行动的人净胜多少分

int main()
{
    int n, sum = 0;
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        cin >> a[i];
        sum += a[i];
        dp[i][i] = a[i];          // 只剩一个数，拿走它
    }

    for (int len = 2; len <= n; len++)
        for (int l = 1; l + len - 1 <= n; l++)
        {
            int r = l + len - 1;
            dp[l][r] = max(a[l] - dp[l + 1][r], a[r] - dp[l][r - 1]);   // ★取左或取右
        }

    int first = (sum + dp[1][n]) / 2;           // 先手得分
    cout << first << " " << sum - first << endl;
    return 0;
}`

const CODE_P3146 = `
#include <algorithm>
#include <iostream>
using namespace std;

int dp[300][300];               // dp[l][r]：区间 [l,r] 能合成的那个数，0 表示合不成一个数

int main()
{
    int n;
    cin >> n;
    int ans = 0;
    for (int i = 1; i <= n; i++)
    {
        cin >> dp[i][i];        // 单个数本身就是一个数
        ans = max(ans, dp[i][i]);
    }

    for (int len = 2; len <= n; len++)          // 外层枚举区间长度，由短到长
    {
        for (int l = 1; l + len - 1 <= n; l++)
        {
            int r = l + len - 1;
            for (int k = l; k <= r - 1; k++)    // 两段都能合成，而且合成同一个数
            {
                if (dp[l][k] > 0 && dp[l][k] == dp[k + 1][r])
                {
                    dp[l][r] = dp[l][k] + 1;
                }
            }
            ans = max(ans, dp[l][r]);           // 答案是所有区间里的最大值
        }
    }

    cout << ans << endl;
    return 0;
}
// TAG: 区间DP 合并 248`

const CODE_P1436 = `
#include <algorithm>
#include <cstring>
#include <iostream>
using namespace std;

const int INF = 0x3f3f3f3f;
int s[9][9];                    // 二维前缀和：左上角 (1,1) 到 (i,j) 的总分
int f[16][9][9][9][9];          // f[k][x1][y1][x2][y2]：把该矩形切成 k 块的最小平方和，-1 表示还没算

// 矩形 (x1,y1)-(x2,y2) 总分的平方
int sq(int x1, int y1, int x2, int y2)
{
    int v = s[x2][y2] - s[x1 - 1][y2] - s[x2][y1 - 1] + s[x1 - 1][y1 - 1];
    return v * v;
}

int dfs(int k, int x1, int y1, int x2, int y2)
{
    int &cur = f[k][x1][y1][x2][y2];
    if (cur != -1)
    {
        return cur;
    }
    if (k == 1)                                 // 不再切，整块贡献一份平方
    {
        return cur = sq(x1, y1, x2, y2);
    }
    cur = INF;                                  // 切不出 k 块时保持 INF
    for (int x = x1; x < x2; x++)               // 横切：一块定下来，另一块继续切成 k-1 块
    {
        cur = min(cur, sq(x1, y1, x, y2) + dfs(k - 1, x + 1, y1, x2, y2));
        cur = min(cur, dfs(k - 1, x1, y1, x, y2) + sq(x + 1, y1, x2, y2));
    }
    for (int y = y1; y < y2; y++)               // 竖切：同理
    {
        cur = min(cur, sq(x1, y1, x2, y) + dfs(k - 1, x1, y + 1, x2, y2));
        cur = min(cur, dfs(k - 1, x1, y1, x2, y) + sq(x1, y + 1, x2, y2));
    }
    return cur;
}

int main()
{
    int n;
    cin >> n;
    for (int i = 1; i <= 8; i++)
    {
        for (int j = 1; j <= 8; j++)
        {
            cin >> s[i][j];
            s[i][j] += s[i - 1][j] + s[i][j - 1] - s[i - 1][j - 1];
        }
    }

    memset(f, -1, sizeof(f));
    cout << dfs(n, 1, 1, 8, 8) << endl;
    return 0;
}
// TAG: 区间DP 二维 记忆化 棋盘分割`

export default function MergeInterval() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">从两端取数：另一种拆区间的方式</h2>
        <div className="prose">
          <p>
            石子合并靠<strong>枚举中间的分割点</strong>，把区间拆成两半。另一类题的操作只发生在<strong>区间的两端</strong>：拿走最左或最右的一个，区间就短一格。
          </p>
          <p>
            桌上有一排 <strong>4</strong> 个数 <M>{'a=[3,\\ 9,\\ 1,\\ 2]'}</M>，两名玩家<strong>轮流</strong>行动，每回合从<strong>最左</strong>或<strong>最右</strong>端拿走一个数，计入自己的得分。两人都想让自己的总分尽量高，而且都不出错。先手最多能领先对手多少分？
          </p>
        </div>
        <figure className="figure">
          <Diagram id="c/merge/ends" label="一排数字，只能从两端取走"><TakeEndsSetupFigure /></Diagram>
          <figcaption className="figure__cap">每回合只能从最左或最右端拿走一个数，剩下的始终是一段连续区间。</figcaption>
        </figure>
        <div className="prose">
          <p>
            先试<strong>贪心</strong>：每次拿两端中较大的。先手拿 3，剩下 <M>{'[9,1,2]'}</M>，对手拿走 9；先手再拿 2，对手拿 1。先手 5 分，对手 10 分，反而<strong>落后 5 分</strong>。
            如果先手第一步拿右端的 2，剩下 <M>{'[3,9,1]'}</M>，对手不管拿 3 还是 1，都会把 9 露出来。先手最后得 11 分，对手 4 分，<strong>领先 7 分</strong>。
          </p>
          <p>
            所以每一步都要考虑「剩下的那段，对手能拿多少」。好在剩下的总是连续区间 <M>{'[l+1,r]'}</M> 或 <M>{'[l,r-1]'}</M>，仍然可以用区间作状态。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：用净胜差表示双方都最优</h2>
        <div className="prose">
          <p>
            <strong>状态。</strong>设 <M>{'dp[l][r]'}</M> 表示：只剩区间 <M>{'[l,r]'}</M>、双方都采取最优策略时，<strong>现在要行动的人</strong>在这一段里的得分减去另一人的得分，简称<strong>净胜差</strong>。不管轮到谁，用的都是同一张表。
          </p>
          <p>
            <strong>为什么记差值？</strong>区间里的数总和固定，自己多拿一分，对方就少拿一分。所以「让自己得分最高」和「让净胜差最大」是同一个目标，对手也按同样的方式选择。
          </p>
          <p>
            <strong>转移。</strong>拿走左端，得到 <M>{'a[l]'}</M> 分，接着轮到对手面对 <M>{'[l+1,r]'}</M>。对手在那一段净胜 <M>{'dp[l+1][r]'}</M>，对我来说就是<strong>净负</strong>这么多，所以我的净胜差是 <M>{'a[l]-dp[l+1][r]'}</M>。拿右端同理。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="c/merge/shrink" label="两端取数的转移：取左或取右，子区间收缩一格"><ShrinkTransitionFigure /></Diagram>
          <figcaption className="figure__cap">dp[l][r] 只有两种选择：取左端后对手面对 [l+1, r]，取右端后对手面对 [l, r-1]。子区间的净胜差属于对手，所以要减去，最后取较大的。</figcaption>
        </figure>
        <MB>{'dp[l][r]=\\max\\big(a[l]-dp[l+1][r],\\ a[r]-dp[l][r-1]\\big)\\qquad(l<r)'}</MB>
        <div className="prose">
          <p>
            边界是 <M>{'dp[l][l]=a[l]'}</M>：只剩一个数，拿走它。答案是 <M>{'dp[1][n]'}</M>。设总和为 <M>{'S'}</M>，先手得分加后手得分等于 <M>{'S'}</M>，相减等于 <M>{'dp[1][n]'}</M>，所以<strong>先手得分</strong>是 <M>{'\\tfrac{S+dp[1][n]}{2}'}</M>。
          </p>
          <p>
            <strong>正确性。</strong>每回合恰好有「取左」「取右」两种走法，没有遗漏。对长度归纳：如果更短的区间都算对了，对手在剩下那段的最优净胜就是已知的，两种走法的结果都准确，取较大者就是最优。
          </p>
          <p>
            <strong>顺序与复杂度。</strong><M>{'dp[l][r]'}</M> 只用到短一格的两个区间，按长度从短到长算即可；让 <M>{'l'}</M> 从大到小、<M>{'r'}</M> 从小到大也可以。
            一共 <M>{'O(n^2)'}</M> 个状态，每个只比较两次，<strong>时间 <M>{'O(n^2)'}</M></strong>，<M>{'n'}</M> 可以到几千。只求分数时，长度 <M>{'\\mathrm{len}'}</M> 只依赖长度 <M>{'\\mathrm{len}-1'}</M>，空间可以压到 <M>{'O(n)'}</M>。
          </p>
          <p>
            要知道<strong>怎么拿</strong>，从 <M>{'[1,n]'}</M> 开始看哪一端取到了最大值，拿走它，再到剩下的区间里重复。
          </p>
        </div>
        <CodeBlock title="两端取数 · 先手与后手的得分" code={CODE_ENDS} />
        <InfoBox kind="key" title="两类拆法">
          <strong>枚举分割点：</strong>最后一步把两段合起来，每个状态试 <M>{'O(n)'}</M> 个位置，总共 <M>{'O(n^3)'}</M>。
          <br />
          <strong>收缩两端：</strong>每一步只动一端，每个状态试 <M>{'O(1)'}</M> 种选择，总共 <M>{'O(n^2)'}</M>。
          <br />
          先看一次操作会把区间变成什么样，再决定用哪一种。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            <M>{'a=[3,9,1,2]'}</M>，下标 <M>{'1..4'}</M>，按长度由短到长计算：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>长度 1。</b><M>{'dp[1][1]=3,\\ dp[2][2]=9,\\ dp[3][3]=1,\\ dp[4][4]=2'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>长度 2。</b><M>{'dp[1][2]=\\max(3-9,\\ 9-3)=6'}</M>；<M>{'dp[2][3]=\\max(9-1,\\ 1-9)=8'}</M>；<M>{'dp[3][4]=\\max(1-2,\\ 2-1)=1'}</M>。只剩两个数时，拿大的一定更好。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>长度 3。</b><M>{'dp[1][3]=\\max(3-dp[2][3],\\ 1-dp[1][2])=\\max(3-8,\\ 1-6)=-5'}</M>，负数表示轮到行动的人反而落后。<M>{'dp[2][4]=\\max(9-1,\\ 2-8)=8'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>长度 4。</b><M>{'dp[1][4]=\\max(3-dp[2][4],\\ 2-dp[1][3])=\\max(3-8,\\ 2-(-5))=7'}</M>。先手取<strong>右端的 2</strong>，把落后 5 分的 <M>{'[1,3]'}</M> 留给对手。总和 15，先手得 <M>{'(15+7)/2=11'}</M>，后手得 4。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示按长度填满三角表，每一格标出取左还是取右，以及剩下的子区间。改动数值，看先手的第一步会怎样变。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看三角表填满：每一格选左还是选右</h2>
        <MergeIntervalDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">合并相等的邻居：248</h2>
        <div className="prose">
          <p>
            再看一种合并。一排正整数，<strong>相邻且相等</strong>的两个 <M>{'v'}</M> 可以并成一个 <M>{'v+1'}</M>，次数不限。问能得到的<strong>最大的数</strong>是多少。它来自游戏 2048，题名叫 248。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="c/merge/pair" label="248 玩法：相邻相等的两数并成加一"><Merge248Figure /></Diagram>
          <figcaption className="figure__cap">相邻且相等的两个 2 并成一个 3；1 与 3 不相等，不能再并。要合出更大的数，左右两段必须先各自合成同一个数。</figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>不是每段区间都能合成一个数，</strong>所以状态要能表示「不可达」。设 <M>{'dp[l][r]'}</M> 为区间 <M>{'[l,r]'}</M> <strong>恰好合成一个数</strong>时那个数的值，合不成则记 <M>{'0'}</M>。原数都是正整数，<M>{'0'}</M> 不会与真实的值混淆。
          </p>
          <p>
            <strong>这个值是唯一的。</strong>把每个数 <M>{'v'}</M> 看成重量 <M>{'2^v'}</M>，合并时 <M>{'2^v+2^v=2^{v+1}'}</M>，总重量不变。所以 <M>{'[l,r]'}</M> 如果能合成一个数 <M>{'v'}</M>，必有 <M>{'2^v=\\sum_{i=l}^{r}2^{a_i}'}</M>，合并顺序不影响它。每个区间只存一个数就够了。
          </p>
          <p>
            <strong>转移。</strong>长度大于 1 的区间合成一个数，最后一次合并的两个数一定<strong>相等</strong>，并且分别来自 <M>{'[l,k]'}</M> 和 <M>{'[k+1,r]'}</M>。反过来，只要某个 <M>{'k'}</M> 两侧能合成同一个数，再并一次就行：
          </p>
          <MB>{'dp[l][r]=\\begin{cases}dp[l][k]+1 & \\text{存在 }k\\text{ 使 }dp[l][k]=dp[k+1][r]>0\\\\ 0 & \\text{没有这样的 }k\\end{cases}'}</MB>
          <p>
            由唯一性，满足条件的 <M>{'k'}</M> 不管有几个，算出的值都一样，找到一个就可以停。
          </p>
          <p>
            <strong>答案是所有 <M>{'dp[l][r]'}</M> 的最大值。</strong>操作结束后，场上每个数都来自一段连续区间，它的值就是那段区间的 <M>{'dp'}</M> 值；而任何一段能合成的区间，也可以单独把它合好、其余不动。时间 <M>{'O(n^3)'}</M>，空间 <M>{'O(n^2)'}</M>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看哪些区间能合成一个数</h2>
        <div className="prose">
          <p>
            默认 <M>{'a=[1,1,2,2]'}</M>。<M>{'[1,2]'}</M> 合成 2，再与第 3 个数 2 合成 3，所以 <M>{'dp[1][3]=3'}</M>；<M>{'[3,4]'}</M> 也合成 3。
            整段的重量是 <M>{'2+2+4+4=12'}</M>，不是 2 的幂，所以 <M>{'dp[1][4]=0'}</M>。答案是 <strong>3</strong>。
          </p>
        </div>
        <TwoFourEightDemo />
        <InfoBox kind="warn" title="易错点：答案不一定在右上角">
          两端取数要拿完整排，答案在 <M>{'dp[1][n]'}</M>。248 不要求整排合成一个数，直接输出 <M>{'dp[1][n]'}</M> 常常得到 0。填表时要用一个变量记录所有区间的最大值，长度为 1 的区间也要算进去。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">升到二维：切棋盘</h2>
        <div className="prose">
          <p>
            一维区间由两个端点确定，二维<strong>矩形</strong>由四个坐标确定。如果操作是「沿一条直线把矩形切成两块」，状态就写成 <M>{'f[x_1][y_1][x_2][y_2]'}</M>，转移枚举<strong>第一刀切在哪里</strong>，两块都是更小的矩形。
          </p>
          <p>
            按面积从小到大循环不好写，常用<strong>记忆化搜索</strong>：递归计算，算过的状态直接返回。因为子矩形总是更小，递归一定会结束，每个状态也只算一次。
            下面的例题 P1436 就是这样做的。D 部分的 <Link to="/part/d/grid" style={{ color: 'var(--accent-2)' }}>网格 / 矩阵上的 DP</Link> 会继续讨论以格子为状态的问题。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P3146" name="[USACO16OPEN] 248 G" src="USACO2016" diff="普及+/提高-">
          <Field k="题意">
            一排 <M>{'n'}</M> 个数（<M>{'2\\le n\\le248'}</M>，<M>{'1\\le a_i\\le 40'}</M>）。每次可把<strong>相邻且相等</strong>的两个数并成一个比原来大 1 的数。求能得到的<strong>最大的数</strong>。
          </Field>
          <Field k="对应关系">
            <M>{'dp[l][r]'}</M> 是区间合成的那个数，<M>{'0'}</M> 表示合不成。枚举分割点时要同时检查两件事：两段都能合成，而且合成的数相等。漏掉「大于 0」的检查，会把两个不可达的 0 并成 1。
          </Field>
          <Field k="答案有多大">
            由重量不变，<M>{'2^v\\le248\\times2^{40}<2^{48}'}</M>，所以答案不超过 47，<M>{'\\texttt{int}'}</M> 足够。
          </Field>
          <Field k="复杂度">
            时间 <M>{'O(n^3)'}</M>，<M>{'n=248'}</M> 时约 <M>{'2.5\\times10^6'}</M> 次比较；空间 <M>{'O(n^2)'}</M>。
          </Field>
          <Field k="参考代码（取所有区间的最大值）">
            <CodeBlock code={CODE_P3146} luogu="P3146" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1436" name="棋盘分割" src="NOI1999" diff="普及+/提高-">
          <Field k="题意">
            <M>{'8\\times8'}</M> 棋盘的每格有分值。每次沿格线把当前矩形切成两块，<strong>留下一块，只对另一块继续切</strong>。切 <M>{'n-1'}</M> 刀得到 <M>{'n'}</M> 块矩形。设各块总分为 <M>{'x_1,\\ldots,x_n'}</M>，求 <M>{'\\sum x_i^2'}</M> 的最小值。
          </Field>
          <Field k="状态">
            <M>{'f[k][R]'}</M> 表示把矩形 <M>{'R'}</M> 切成 <M>{'k'}</M> 块的最小平方和，<M>{'R'}</M> 由四个坐标确定。<M>{'f[1][R]'}</M> 就是 <M>{'R'}</M> 总分的平方；切不出 <M>{'k'}</M> 块时为 <M>{'\\infty'}</M>。
          </Field>
          <Field k="转移">
            第一刀把 <M>{'R'}</M> 切成 <M>{'R_1'}</M> 与 <M>{'R_2'}</M>，其中一块定下来，另一块要切成 <M>{'k-1'}</M> 块。记 <M>{'S(R)'}</M> 为矩形总分：
            <M>{'f[k][R]=\\min\\big(S(R_1)^2+f[k-1][R_2],\\ f[k-1][R_1]+S(R_2)^2\\big)'}</M>，对每一条横线和竖线取最小。
          </Field>
          <Field k="容易写错的地方">
            不能把 <M>{'k'}</M> 任意分给两块。例如先切成左右两半，再把两半各切一刀，得到四块，就违反了「只对另一块继续切」，会算出偏小的答案。
          </Field>
          <Field k="与方差的关系">
            有的版本要求方差最小。平均值 <M>{'\\bar x'}</M> 固定，等于全盘总分除以 <M>{'n'}</M>，而 <M>{'\\tfrac1n\\sum(x_i-\\bar x)^2=\\tfrac1n\\sum x_i^2-\\bar x^2'}</M>，所以两个目标的最优切法相同，只是输出不同。
          </Field>
          <Field k="复杂度">
            <M>{'8\\times8'}</M> 棋盘有 <M>{'36^2=1296'}</M> 个矩形，每个状态至多 14 条切线、每条 2 种留法。<M>{'n<15'}</M> 时总共不到 <M>{'6\\times10^5'}</M> 次计算。矩形总分用二维前缀和 <M>{'O(1)'}</M> 取得。
          </Field>
          <Field k="参考代码（二维前缀和与记忆化搜索）">
            <CodeBlock code={CODE_P1436} luogu="P1436" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P2858"
          name="[USACO06FEB] Treats for the Cows G/S"
          hint="每天从两端取一个，第 t 天取出的价值乘以 t。设 dp[l][r] 为区间 [l,r] 还没取时，从现在到取完的最大收入。此时已经取走 n-(r-l+1) 个，所以今天是第 t = n-(r-l) 天，天数由区间长度决定，不用另开一维。取左得 a[l]×t + dp[l+1][r]，取右同理。这里没有对手，用加号。"
        />
        <Exercise
          pid="P2426"
          name="删数"
          hint="每次从左端或右端删去连续的一段：删一个数得到它本身，删第 i 到第 k 个数得到两端之差的绝对值乘以个数。设 dp[l][r] 为删完区间 [l,r] 的最大得分，要么一次删完整段，要么枚举 k，取 dp[l][k] + dp[k+1][r]。"
        />
        <Exercise
          pid="P2196"
          name="[NOIP 1996 提高组] 挖地雷"
          hint="这题不是区间 DP，放在这里作对比：能走到哪里由通道决定，不要求连续。通道只从编号小的通向编号大的，设 dp[i] 为以第 i 个地窖结尾的最多地雷数，等于能走到 i 的 dp[j] 的最大值加 a[i]，没有前驱就是 a[i]。记下前驱，最后倒推出路线。"
        />
      </section>

      <div className="pointer-cue">
        <Gamepad2 size={18} />
        想亲手体验操作顺序怎样影响结果？到 <Link to="/part/c" style={{ color: 'var(--accent-1)', fontWeight: 600 }}>C 部分页</Link>的互动里自己合并一次，再与 DP 给出的最优代价比较。
      </div>

    </>
  )
}
