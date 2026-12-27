import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import TspDemo from '../../components/demos/bitmask/TspDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { BitLattice, TspStateFigure, TspTransFigure, OpenClosedFigure } from './BitArt'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'

const CODE_P10447 = `
#include <iostream>
#include <cstring>
#include <algorithm>
using namespace std;

const int INF = 0x3f3f3f3f;
int n;
int w[20][20];               // 两点间边权
int f[1 << 20][20];          // f[S][i]：走过的点恰为 S、停在 i 的最短路

int main()
{
    cin >> n;
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++)
            cin >> w[i][j];

    memset(f, 0x3f, sizeof f);
    f[1][0] = 0;                            // 只走过点 0、停在 0，路程 0

    for (int S = 1; S < (1 << n); S += 2)   // S 必含点 0，所以只看奇数
        for (int i = 0; i < n; i++)
        {
            if (f[S][i] == INF) continue;   // 到不了的状态，含 i 不在 S 里
            for (int j = 0; j < n; j++)
            {
                if (S >> j & 1) continue;   // ★j 必须还没走过
                int T = S | (1 << j);       // 把 j 加入集合，T > S
                f[T][j] = min(f[T][j], f[S][i] + w[i][j]);
            }
        }

    cout << f[(1 << n) - 1][n - 1] << endl; // 走遍全部、停在点 n-1
    return 0;
}`

const CODE_P1433 = `
#include <iostream>
#include <iomanip>
#include <cmath>
#include <algorithm>
using namespace std;

const double INF = 1e18;
int n;
double x[20], y[20];
double dist[20][20];
double f[1 << 16][16];       // 下标 0 代表原点 (0,0)，1..n 为奶酪

int main()
{
    cin >> n;
    x[0] = y[0] = 0;                        // 原点当作第 0 个点
    for (int i = 1; i <= n; i++)
        cin >> x[i] >> y[i];

    for (int i = 0; i <= n; i++)
        for (int j = 0; j <= n; j++)
            dist[i][j] = sqrt((x[i] - x[j]) * (x[i] - x[j])
                            + (y[i] - y[j]) * (y[i] - y[j]));

    int m = n + 1;                          // 连原点共 m 个点
    for (int S = 0; S < (1 << m); S++)
        for (int i = 0; i < m; i++)
            f[S][i] = INF;
    f[1][0] = 0;                            // 从原点出发

    for (int S = 1; S < (1 << m); S += 2)
        for (int i = 0; i < m; i++)
        {
            if (f[S][i] >= INF) continue;
            for (int j = 0; j < m; j++)
            {
                if (S >> j & 1) continue;
                int T = S | (1 << j);
                f[T][j] = min(f[T][j], f[S][i] + dist[i][j]);
            }
        }

    double ans = INF;
    for (int i = 0; i < m; i++)             // 吃完所有奶酪，停在哪都行
        ans = min(ans, f[(1 << m) - 1][i]);
    cout << fixed << setprecision(2) << ans << endl;
    return 0;
}`

const CODE_P1171 = `
#include <iostream>
#include <cstring>
#include <algorithm>
using namespace std;

const int INF = 0x3f3f3f3f;
int n;
int w[20][20];               // w[i][j]：从 i 到 j 的路程，和 w[j][i] 可以不同
int f[1 << 20][20];

int main()
{
    cin >> n;
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++)
            cin >> w[i][j];

    memset(f, 0x3f, sizeof f);
    f[1][0] = 0;                            // 从 1 号村庄（下标 0）出发

    for (int S = 1; S < (1 << n); S += 2)
        for (int i = 0; i < n; i++)
        {
            if (f[S][i] == INF) continue;
            for (int j = 0; j < n; j++)
            {
                if (S >> j & 1) continue;
                int T = S | (1 << j);
                f[T][j] = min(f[T][j], f[S][i] + w[i][j]);
            }
        }

    int ans = INF;
    for (int i = 0; i < n; i++)             // ★闭环：先加上回程，再比大小
        if (f[(1 << n) - 1][i] < INF)
            ans = min(ans, f[(1 << n) - 1][i] + w[i][0]);
    cout << ans << endl;
    return 0;
}`

export default function BitTSP() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">走遍所有点，暴力为何不行</h2>
        <div className="prose">
          <p>
            旅行商问题（TSP）：从起点出发，每个点<strong>恰好走一次</strong>，走遍 <M>{'n'}</M> 个点，让总路程最短。最直接的想法是枚举先后次序。起点固定后，其余的点有 <M>{'(n-1)!'}</M> 种次序：<M>{'n=13'}</M> 是 <M>{'12!\\approx 4.8\\times10^8'}</M>，<M>{'n=16'}</M> 是 <M>{'15!\\approx 1.3\\times10^{12}'}</M>，跑不完。
          </p>
          <p>
            枚举里有大量重复。假设已经走过点 0、1、2、3，现在停在 3。先走 1 再走 2，还是先走 2 再走 1，都不影响接下来能去哪些点、每段路多长。<strong>以后怎么走，只取决于两件事</strong>：「<strong>已经走过哪些点</strong>」这个集合，和「<strong>现在停在哪个点</strong>」。集合和位置都相同的走法，只留最短的一条就够了。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="g/tsp/state" label="状态要记两件事：走过哪些点，现在停在哪里"><TspStateFigure /></Diagram>
          <figcaption className="figure__cap">S = 1011 表示走过点 0、1、3，i = 3 表示现在停在点 3。先后次序不用记。</figcaption>
        </figure>
        <div className="prose">
          <p>
            两件事缺一不可。只记集合，不知道下一段路从哪里量起；只记位置，不知道哪些点已经去过，会重复走。
          </p>
          <p>
            集合用上一课的<strong>状态压缩</strong>表示：<M>{'n'}</M> 位二进制数 <M>{'S'}</M> 的第 <M>{'i'}</M> 位是 <M>{'1'}</M>，表示点 <M>{'i'}</M> 走过了（点和位都从 0 编号）。集合有 <M>{'2^n'}</M> 个，位置有 <M>{'n'}</M> 个，状态数不超过 <M>{'2^n\\cdot n'}</M>。<M>{'n=18'}</M> 时约 <M>{'4.72\\times10^6'}</M> 个，可以承受。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：dp[S][i]</h2>
        <div className="prose">
          <p>
            <strong>定状态。</strong>设 <M>{'dp[S][i]'}</M> 为：从点 0 出发，走过的点<strong>恰好</strong>是集合 <M>{'S'}</M>、现在停在点 <M>{'i'}</M> 的最短路程。这里要求 <M>{'0\\in S'}</M> 且 <M>{'i\\in S'}</M>，不满足的状态到不了，值是 <M>{'+\\infty'}</M>。
          </p>
          <p>
            <strong>写转移。</strong>从 <M>{'dp[S][i]'}</M> 出发，走向一个<strong>还没走过</strong>的点 <M>{'j'}</M>（<M>{'S'}</M> 的第 <M>{'j'}</M> 位是 <M>{'0'}</M>）。集合多亮一位，位置换成 <M>{'j'}</M>，路程加上 <M>{'dist(i,j)'}</M>：
          </p>
        </div>
        <figure className="figure">
          <Diagram id="g/tsp/move" label="从点 1 走向没去过的点 2，集合多亮一位"><TspTransFigure /></Diagram>
          <figcaption className="figure__cap">从 dp[0011][1] 走向点 2：第 2 位由 0 变 1，用新的路程去更新 dp[0111][2]。</figcaption>
        </figure>
        <div className="prose">
          <MB>{'dp[S\\cup\\{j\\}][j]\\leftarrow\\min\\big(dp[S\\cup\\{j\\}][j],\\ dp[S][i]+dist(i,j)\\big)'}</MB>
          <p>
            <strong>边界与答案。</strong><M>{'dp[\\{0\\}][0]=0'}</M>，其余先设 <M>{'+\\infty'}</M>。走遍全部点时，集合是 <M>{'2^n-1'}</M>，写成代码是 <code>(1 &lt;&lt; n) - 1</code>。指定终点 <M>{'t'}</M>，答案是 <M>{'dp[2^n-1][t]'}</M>；终点随意，就对所有 <M>{'t'}</M> 取最小。
          </p>
          <p>
            <strong>计算顺序。</strong>加入新点后 <M>{'S\\cup\\{j\\}'}</M> 作为整数一定比 <M>{'S'}</M> 大，所以按整数从小到大枚举 <M>{'S'}</M>。轮到 <M>{'S'}</M> 时，能走到它的状态都已处理完，<M>{'dp[S][i]'}</M> 不会再变。
          </p>
          <p>
            <strong>为什么正确？</strong>对 <M>{'S'}</M> 里的点数归纳。取一条走完 <M>{'S'}</M>、停在 <M>{'j'}</M> 的最短路线，设它的倒数第二个点是 <M>{'i'}</M>。去掉最后一段，剩下的路线恰好走完 <M>{'S\\setminus\\{j\\}'}</M>、停在 <M>{'i'}</M>。它必须是这个状态里最短的，否则换成更短的那条再接上 <M>{'j'}</M>，总路程会更短，矛盾。能换，是因为两条路线走过的点集相同，接上 <M>{'j'}</M> 都不会重复。转移枚举了所有可能的 <M>{'i'}</M>，所以取到的就是最小值。
          </p>
        </div>
        <InfoBox kind="key" title="时间 O(2ⁿ·n²)，空间 O(2ⁿ·n)">
          每个状态枚举 <M>{'O(n)'}</M> 个去向，时间 <M>{'O(2^n\\cdot n^2)'}</M>。<M>{'n=20'}</M> 时这个上界约 4.2 亿，但 <M>{'S'}</M> 必含点 0、<M>{'i'}</M> 必在 <M>{'S'}</M> 里、<M>{'j'}</M> 必在 <M>{'S'}</M> 外，真正的转移只有约 4480 万次。内存往往先成为瓶颈：<code>int f[1 &lt;&lt; 20][20]</code> 占 80 MB。<M>{'n'}</M> 再大 1，时间和内存都要翻倍以上，所以这个做法适合 <M>{'n\\le 20'}</M> 左右。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            取 <M>{'4'}</M> 个点：点 0 在 <M>{'(1,1)'}</M>，点 1 在 <M>{'(5,2)'}</M>，点 2 在 <M>{'(4,6)'}</M>，点 3 在 <M>{'(1,5)'}</M>。距离取曼哈顿距离，也就是横向差加纵向差，方便心算：
          </p>
          <MB>{'d_{01}=5,\\ \\ d_{02}=8,\\ \\ d_{03}=4,\\ \\ d_{12}=5,\\ \\ d_{13}=7,\\ \\ d_{23}=4'}</MB>
        </div>
        <figure className="figure">
          <Diagram id="g/tsp/mask" label="集合 0011：点 0、1 走过，点 2、3 还没去"><BitLattice bits={[1, 1, 0, 0]} labels={['0', '1', '2', '3']} showBinary={false} /></Diagram>
          <figcaption className="figure__cap">集合 S = 0011：点 0、1 走过了，点 2、3 还没去。点 0 在最低位，写在最右边。</figcaption>
        </figure>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>起点。</b><M>{'dp[0001][0]=0'}</M>，其余都是 <M>{'+\\infty'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>走过 2 个点。</b>从点 0 走一步：<M>{'dp[0011][1]=5'}</M>，<M>{'dp[0101][2]=8'}</M>，<M>{'dp[1001][3]=4'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>走过 3 个点。</b>去点 2 的一条是 <M>{'dp[0111][2]=dp[0011][1]+d_{12}=5+5=10'}</M>。其余同理：<M>{'dp[0111][1]=13'}</M>，<M>{'dp[1011][1]=11'}</M>，<M>{'dp[1011][3]=12'}</M>，<M>{'dp[1101][2]=8'}</M>，<M>{'dp[1101][3]=12'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>走过 4 个点，开始有竞争。</b>停在点 1 有两种来路：<M>{'dp[1111][1]=\\min(dp[1101][2]+5,\\ dp[1101][3]+7)=\\min(13,19)=13'}</M>。同理 <M>{'dp[1111][2]=\\min(16,16)=16'}</M>，<M>{'dp[1111][3]=\\min(20,14)=14'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">✓</span>
            <div className="step__b">
              <b>答案与路线。</b>终点随意时取最小值 <M>{'13'}</M>，停在点 1。要还原路线，就反着问「这个值从哪里来」：13 来自 <M>{'dp[1101][2]'}</M>，它又来自 <M>{'dp[1001][3]'}</M>，所以路线是 <M>{'0\\to3\\to2\\to1'}</M>。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面演示的第一个例子就是这四个点。表格的行是集合（一定含起点），列是当前点，旁边的地图画出走到那里的路。改动点的位置或增删点，看整张表怎么填满。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">dp[S][i] 就是一张表</h2>
        <div className="prose">
          <p>
            把集合当作行、当前点当作列，<M>{'dp[S][i]'}</M> 就是一张<strong>二维表</strong>。不含点 0 的集合到不了，表里只列出 <M>{'2^{n-1}'}</M> 个含点 0 的集合。每次转移都指向更靠下的一行。
          </p>
        </div>
        <TspDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">开环还是闭环：一个 +dist(i,0) 的差别</h2>
        <div className="prose">
          <p>
            上面求的是<strong>Hamilton 路径</strong>：每个点恰好走一次，走完就停，也叫<strong>开环</strong>。终点随意时答案是 <M>{'\\min_i dp[2^n-1][i]'}</M>；题目指定终点时，直接读那一格。
          </p>
          <p>
            如果走完还要<strong>回到出发点</strong>，就是<strong>闭环</strong>，也叫 Hamilton 回路。状态和转移都不变，只在收尾时补上回程：
          </p>
          <MB>{'\\min_i\\big(dp[2^n-1][i]+dist(i,0)\\big)'}</MB>
          <p>
            必须<strong>先给每个终点加上回程，再取最小</strong>。用上面的数据：停在 1 是 <M>{'13+5=18'}</M>，停在 2 是 <M>{'16+8=24'}</M>，停在 3 是 <M>{'14+4=18'}</M>，闭环答案是 18。开环的最优终点，加上回程后不一定还是最优。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="g/tsp/loop" label="开环走完就停，闭环还要加上回到起点的一段"><OpenClosedFigure /></Diagram>
          <figcaption className="figure__cap">开环走完最后一个点就停；闭环还要加上从终点回到点 0 的一段。</figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>起点能不能固定？</strong>闭环可以：回路是一个圈，从圈上哪个点开始数，总长都一样，所以固定点 0 不会漏解。开环则要看题意。如果起点也随意，就把每个 <M>{'dp[\\{i\\}][i]'}</M> 都设为 0，再做同样的转移。这时不含点 0 的集合也有用，代码里的循环要从 <M>{'S=1'}</M> 起每次加 1，不能再每次加 2。
          </p>
        </div>
        <InfoBox kind="warn" title="常见陷阱：回程、方向、能否重复经过">
          闭环漏加 <M>{'dist(i,0)'}</M>，算出的是开环。「售货员的难题」里来回的路程<strong>可以不同</strong>，<M>{'dist(i,j)'}</M> 与 <M>{'dist(j,i)'}</M> 不能写反。还要看清「恰好经过一次」还是「至少经过一次」：允许重复经过时，绕路可能更短，先用 Floyd 求出两两之间的最短路当作 <M>{'dist'}</M>，再做同样的 DP。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P10447" name="最短 Hamilton 路径" src="洛谷原生" diff="普及+/提高-">
          <Field k="题意">
            给定 <M>{'n'}</M> 个点的带权无向图（<M>{'n\\le 20'}</M>），求从点 <M>{'0'}</M> 到点 <M>{'n-1'}</M>、恰好经过每个点各一次的最短路径长。
          </Field>
          <Field k="为什么选它">
            输入直接给出距离矩阵，没有别的干扰，可以专心写对状态和转移。它的起点和终点都指定好了，答案只读一格。
          </Field>
          <Field k="状态 · 转移 · 复杂度">
            <M>{'dp[S][i]'}</M> 是走完 <M>{'S'}</M>、停在 <M>{'i'}</M> 的最短路；枚举 <M>{'S'}</M> 外的 <M>{'j'}</M> 更新 <M>{'dp[S\\cup\\{j\\}][j]'}</M>；时间 <M>{'O(2^n n^2)'}</M>，空间 <M>{'O(2^n n)'}</M>。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P10447} luogu="P10447" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1433" name="吃奶酪" src="洛谷原生" diff="普及+/提高-">
          <Field k="题意">
            平面上有 <M>{'n'}</M> 块奶酪（<M>{'n\\le 15'}</M>），老鼠从原点 <M>{'(0,0)'}</M> 出发，求吃完所有奶酪最少要走多远。
          </Field>
          <Field k="换个视角">
            把<strong>原点当作点 0</strong>，奶酪是点 1 到 <M>{'n'}</M>，就是共 <M>{'n+1'}</M> 个点、终点随意的开环。距离是欧氏距离，用 <code>double</code>。正无穷要用浮点数自己的大数，不能沿用 <code>0x3f3f3f3f</code> 配 <code>memset</code> 的写法。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P1433} luogu="P1433" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1171" name="售货员的难题" src="洛谷原生" diff="普及+/提高-">
          <Field k="题意">
            <M>{'n'}</M> 个村庄（<M>{'n\\le 20'}</M>），售货员从 1 号村庄出发，走遍所有村庄再<strong>回到 1 号</strong>。两村之间往返的路程可以不同，求最短总路程。
          </Field>
          <Field k="换个视角">
            与前两题的差别在收尾：这是<strong>闭环</strong>，每个终点先加 <M>{'dist(i,0)'}</M> 再比较。读入时 <code>w[i][j]</code> 是从 <M>{'i'}</M> 到 <M>{'j'}</M>，转移和回程都要用对方向。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P1171} luogu="P1171" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise pid="P2831" name="[NOIP 2016 提高组] 愤怒的小鸟" hint="换个集合含义：S = 已打掉的猪。先算出每条抛物线能打掉哪些猪（压成 mask），转移时选一条线，一次加入一批猪。出手次序不影响结果，所以不需要「停在哪」这一维。见下一课。" />
        <Exercise pid="P2915" name="[USACO08NOV] Mixed Up Cows G" hint="与 TSP 状态相同：f[S][i] = 用完集合 S、末位是 i 的合法排列数，转移要求相邻编号差大于 K。把「取最小」换成「求和」，每头牛都可以当第一头，所以 f[{i}][i] = 1。方案数会超过 int，用 long long。" />
      </section>

    </>
  )
}
