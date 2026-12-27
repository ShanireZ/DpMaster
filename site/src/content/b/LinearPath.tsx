import { Link } from 'react-router-dom'
import { MousePointerClick, Gamepad2 } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import PathTriangleDemo from '../../components/demos/grid/PathTriangleDemo'
import PathGridCountDemo from '../../components/demos/grid/PathGridCountDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { TrianglePathFigure, TriangleDecisionFigure, GridCountFigure } from './LinearPathArt'

const CODE_P1216 = `
#include <algorithm>
#include <iostream>
using namespace std;
#define MX 1005
int n, a[MX][MX], f[MX][MX];

int main()
{
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        for (int j = 1; j <= i; j++)
        {
            cin >> a[i][j];
        }
    }

    for (int j = 1; j <= n; j++)         // 边界：最底行就是自己的数字
    {
        f[n][j] = a[n][j];
    }

    for (int i = n - 1; i >= 1; i--)     // 自底向上，从倒数第二行推到塔顶
    {
        for (int j = 1; j <= i; j++)
        {
            f[i][j] = a[i][j] + max(f[i + 1][j], f[i + 1][j + 1]); // 正下方、右下方取大
        }
    }

    cout << f[1][1] << endl;             // 答案在塔顶
    return 0;
}
// TAG: 线性DP 数字三角形 递推`

const CODE_P1002 = `
#include <iostream>
using namespace std;
#define MX 25
long long f[MX][MX];                 // 路径数会超过 int，用 long long
bool block[MX][MX];                  // 马的控制点（障碍）
int dx[9] = {0, 1, 1, 2, 2, -1, -1, -2, -2};
int dy[9] = {0, 2, -2, 1, -1, 2, -2, 1, -1};

int main()
{
    int bx, by, hx, hy;
    cin >> bx >> by >> hx >> hy;
    bx++, by++, hx++, hy++;                      // 坐标从 0 起，整体加 1，改成从 1 起

    for (int k = 0; k < 9; k++)                  // 马本身和 8 个控制点设为障碍
    {
        int x = hx + dx[k], y = hy + dy[k];
        if (x >= 1 && y >= 1)
        {
            block[x][y] = true;
        }
    }

    f[1][1] = 1;                                 // 起点：站着不动，算 1 条路
    for (int i = 1; i <= bx; i++)
    {
        for (int j = 1; j <= by; j++)
        {
            if (i == 1 && j == 1)
            {
                continue;
            }
            if (block[i][j])                     // 障碍格走不到，方案数是 0
            {
                f[i][j] = 0;
            }
            else
            {
                f[i][j] = f[i - 1][j] + f[i][j - 1]; // 从上方来 + 从左方来
            }
        }
    }

    cout << f[bx][by] << endl;
    return 0;
}
// TAG: 线性DP 网格路径 计数 障碍`

const CODE_P1004 = `
#include <algorithm>
#include <iostream>
using namespace std;
#define MX 12
int n, a[MX][MX];
int f[MX][MX][MX][MX];               // 两条路同时走，分别到 (i,j) 与 (k,l) 的最大和

int main()
{
    cin >> n;
    int x, y, w;
    while (cin >> x >> y >> w && (x || y || w))
    {
        a[x][y] = w;
    }

    for (int i = 1; i <= n; i++)
    {
        for (int j = 1; j <= n; j++)
        {
            for (int k = 1; k <= n; k++)
            {
                for (int l = 1; l <= n; l++)
                {
                    if (i + j != k + l)          // 两条路走的步数必须相同
                    {
                        continue;
                    }
                    int best = max(max(f[i - 1][j][k - 1][l], f[i - 1][j][k][l - 1]),
                                   max(f[i][j - 1][k - 1][l], f[i][j - 1][k][l - 1]));
                    f[i][j][k][l] = best + a[i][j];
                    if (i != k)                  // 不在同一格，第二条路的数字才另算
                    {
                        f[i][j][k][l] += a[k][l];
                    }
                }
            }
        }
    }

    cout << f[n][n][n][n] << endl;
    return 0;
}
// TAG: 线性DP 网格路径 双线程 方格取数`

export default function LinearPath() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">从「一步一步往下走」说起</h2>
        <div className="prose">
          <p>
            先看<strong>数字三角形</strong>：从<strong>塔顶</strong>出发往下走，每一步只能走到<strong>正下方</strong>或<strong>右下方</strong>那一格，
            直到<strong>塔底</strong>。把经过的数字加起来，怎么走能让<strong>总和最大</strong>？
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/path/setup" label="数字三角形与一条最优下行路径"><TrianglePathFigure /></Diagram>
          <figcaption className="figure__cap">
            数字塔：从顶走到底，每步只能去正下方或右下方。图中高亮的路 3→6→8 总和是 17。它是最大的吗？
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            先试<strong>贪心</strong>：每一步都走向眼前较大的数。在图里，<M>{'6'}</M> 比 <M>{'5'}</M> 大，<M>{'8'}</M> 比 <M>{'3'}</M> 大，得到 <M>{'3+6+8=17'}</M>，确实是最大的。
            但换一座塔就错了：三行分别是 <M>{'1'}</M>；<M>{'5,2'}</M>；<M>{'1,1,9'}</M>。贪心走 <M>{'1+5+1=7'}</M>，而走右边是 <M>{'1+2+9=12'}</M>。
            <strong>此刻怎么走最好，要看后面还能拿到多少</strong>，贪心看不到这一点。
          </p>
          <p>
            枚举每条路又太慢：塔有 <M>{'n'}</M> 层，每步二选一，共 <M>{'2^{n-1}'}</M> 条路，<M>{'n=100'}</M> 时已经是 30 位数。
            不过很多路会在同一格相遇，之后的走法完全一样。<strong>DP 不逐条数路，而是给每一格算一个值</strong>：从这一格走到塔底，最多能拿到多少。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：每格只看下面两格</h2>
        <div className="prose">
          <p>
            <strong>定状态。</strong>设 <M>{'f[i][j]'}</M> 表示<strong>从第 <M>{'i'}</M> 行第 <M>{'j'}</M> 列出发、走到塔底，经过的数字之和的最大值</strong>，包含出发这一格。行、列都从 1 数起，要求的答案是塔顶的 <M>{'f[1][1]'}</M>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/path/decision" label="数字三角形单格的自底向上转移"><TriangleDecisionFigure /></Diagram>
          <figcaption className="figure__cap">
            f[i][j] 由下面两格得到：正下方 f[i+1][j] 与右下方 f[i+1][j+1]，取较大的，再加上自己这格的数字。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            从 <M>{'(i,j)'}</M> 出发，下一步只有两种：走到<strong>正下方</strong> <M>{'(i+1,j)'}</M>，或走到<strong>右下方</strong> <M>{'(i+1,j+1)'}</M>。
            不论走哪边，自己的数字 <M>{'a[i][j]'}</M> 都要加上，后面的部分取两边中较大的，于是得到<strong>转移方程</strong>：
          </p>
          <MB>{'f[i][j]=a[i][j]+\\max\\big(\\,f[i+1][j],\\ f[i+1][j+1]\\,\\big)'}</MB>
          <p>
            <strong>边界</strong>在最底行：没有下一步可走，所以 <M>{'f[n][j]=a[n][j]'}</M>。每格依赖下一行，所以从倒数第二行开始<strong>自底向上</strong>逐行计算。
          </p>
          <p>
            <strong>为什么后面的部分可以直接用 <M>{'f'}</M>？</strong>从 <M>{'(i+1,j)'}</M> 往下能拿多少，与之前怎么走到这一格无关，这叫<strong>无后效性</strong>。
            如果最优路后面的那段不是最大的，把它换成最大的一段，总和就会更大，矛盾；所以最优路的后半段本身也最优，这叫<strong>最优子结构</strong>。
          </p>
        </div>
        <InfoBox kind="key" title="复杂度、省空间与还原路径">
          共 <M>{'n(n+1)/2'}</M> 格，每格 <M>{'O(1)'}</M>，时间和空间都是 <M>{'O(n^2)'}</M>。
          只要最大值时可以只留一行：<M>{'f[j]=a[i][j]+\\max(f[j],f[j+1])'}</M>，<M>{'j'}</M> 从小到大更新，用到的两个数都还是下一行的旧值，空间 <M>{'O(n)'}</M>。
          想知道怎么走，就保留整张表，从 <M>{'(1,1)'}</M> 出发，每步走向下面两格中 <M>{'f'}</M> 较大的一格。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            用图中的三行小塔（第 1 行 <M>{'3'}</M>；第 2 行 <M>{'6,5'}</M>；第 3 行 <M>{'3,8,2'}</M>），<strong>从最底行往上</strong>算：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>最底行。</b> 没有下一步，值就是自己：<M>{'f[3][1]=3,\\ f[3][2]=8,\\ f[3][3]=2'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>算第 2 行左格</b> <M>{'f[2][1]'}</M>（本身 <M>{'a=6'}</M>）。它的两个下方是 <M>{'f[3][1]=3'}</M> 与 <M>{'f[3][2]=8'}</M>，取大者 <M>{'8'}</M>，
              于是 <M>{'f[2][1]=6+8=14'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>算第 2 行右格</b> <M>{'f[2][2]'}</M>（本身 <M>{'a=5'}</M>）。两个下方是 <M>{'f[3][2]=8'}</M> 与 <M>{'f[3][3]=2'}</M>，取大者 <M>{'8'}</M>，
              于是 <M>{'f[2][2]=5+8=13'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>算塔顶</b> <M>{'f[1][1]'}</M>（本身 <M>{'a=3'}</M>）。两个下方是 <M>{'f[2][1]=14'}</M> 与 <M>{'f[2][2]=13'}</M>，取大者 <M>{'14'}</M>，
              于是 <M>{'f[1][1]=3+14=17'}</M>，这就是最大和，对应 <M>{'3\\to 6\\to 8'}</M> 这条路。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示从底往上逐格填表，并标出每格的两个下方来源。可以改数字或行数，也可以选「只看眼前会选错」这个例子。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">动手看自底向上的填表过程</h2>
        <PathTriangleDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">从求最大到数方案</h2>
        <div className="prose">
          <p>
            再看<strong>过河卒</strong>：一枚卒从网格的<strong>左上角</strong>出发，每步只能<strong>向右</strong>或<strong>向下</strong>，
            走到<strong>右下角</strong>。这次问的是<strong>一共有多少条不同的路</strong>。
          </p>
          <p>
            设 <M>{'f[i][j]'}</M> 为从起点走到第 <M>{'i'}</M> 行第 <M>{'j'}</M> 列的路数。看走到这一格的<strong>最后一步</strong>：要么从<strong>上方</strong> <M>{'(i-1,j)'}</M> 来，要么从<strong>左方</strong> <M>{'(i,j-1)'}</M> 来。
            每条路的最后一步只有一种，所以两类<strong>不重复、不遗漏</strong>，路数直接相加：
          </p>
          <MB>{'f[i][j]=f[i-1][j]+f[i][j-1]'}</MB>
          <p>
            边界是起点 <M>{'f[1][1]=1'}</M>，站着不动算 1 条路；网格外的格子都当作 0。按行从上到下、每行从左到右计算，时间 <M>{'O(nm)'}</M>。
            求最大值时，几类情况有重叠也没有关系；<strong>计数时必须不重不漏</strong>，这是两种问题最重要的区别。
          </p>
          <p>
            过河卒还有一个限制：棋盘上有一匹<strong>马</strong>，马所在的格和它一步能跳到的 8 个格都不能经过。处理办法是把这些<strong>障碍格的路数设为 0</strong>：没有路能走到它，它也就不会给右边和下面增加任何路数。障碍格必须<strong>主动写成 0</strong>，不能照常相加，否则它仍会把上方和左方的路数传下去。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/path/grid" label="带障碍的网格路径计数表"><GridCountFigure /></Diagram>
          <figcaption className="figure__cap">
            网格计数：每格等于上方加左方。把中间的 (2,2) 设成障碍（×，路数为 0）后，右下角的路数从 6 变成 2。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            用 <M>{'3\\times 3'}</M> 的网格验证。没有障碍时，第一行、第一列都是 <M>{'1'}</M>，其余各格由上方加左方得到，右下角是 <M>{'6'}</M>。
            它也等于组合数 <M>{'\\binom{4}{2}'}</M>：共走 4 步，选其中 2 步向下。把 <M>{'(2,2)'}</M> 设为障碍后，经过中心的 4 条路都断了，只剩沿边走的 <M>{'2'}</M> 条。
          </p>
          <p>
            如果障碍落在第一行，它右边的格子也都走不到，路数同样是 0。所以有障碍时，<strong>不能把第一行、第一列直接全填成 1</strong>，要和其他格一样用转移计算。
          </p>
          <p>
            没有障碍时，直接用组合数更快：<M>{'n'}</M> 行 <M>{'m'}</M> 列的网格要走 <M>{'n+m-2'}</M> 步，选 <M>{'n-1'}</M> 步向下，共 <M>{'\\binom{n+m-2}{n-1}'}</M> 条路。有了障碍，这个公式就不能直接用，而 DP 只需多一次判断。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">动手看障碍怎样影响路数</h2>
        <div className="prose">
          <p>
            下面默认是 <M>{'4\\times 4'}</M> 的网格，<M>{'(2,2)'}</M> 是障碍。<strong>点任意格子可以放上或搬走石头</strong>，标着「起」和「终」的两格不能改。
            演示逐格计算上方加左方，下方会显示还剩几条路、被挡掉几条。可以试着把石头放在第一行，看它右边一整排的变化。
          </p>
        </div>
        <PathGridCountDemo />
        <InfoBox kind="key" title="两种状态方向：从起点来，还是到终点去">
          数字三角形的 <M>{'f'}</M> 是「从这一格<strong>到终点</strong>」，看的是下一步；过河卒的 <M>{'f'}</M> 是「从<strong>起点到</strong>这一格」，看的是上一步。两种都可以，只要定义、转移、计算次序和答案的位置互相一致。
          数字三角形若改成「从塔顶到这一格」，答案就不再是一格，而是最底行的最大值，每行两端也要单独处理，所以自底向上更简单。
        </InfoBox>
        <InfoBox kind="key" title="走不到的状态该填什么">
          填一个<strong>不会影响结果</strong>的值：求<strong>最大值</strong>填 <M>{'-\\infty'}</M>，求<strong>最小值</strong>填 <M>{'+\\infty'}</M>，求<strong>方案数</strong>填 <M>{'0'}</M>。这样转移就不必逐处判断来源是否合法。
          求最大值时填 0 可能出错：如果路上的数可以是负数，0 会比真正合法的来源还大。
        </InfoBox>
        <InfoBox kind="warn" title="这套做法什么时候不能用">
          计算次序依赖「只能往右、往下」，这样格子之间有明确的先后。若四个方向都能走，路可能绕圈，就没有合适的计算次序：最短路要改用 BFS 或 Dijkstra；如果数值严格递增才能走，次序又回来了，可以用记忆化搜索。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1216" name="[IOI 1994 / USACO1.5] 数字三角形 Number Triangles" src="IOI1994" diff="普及-">
          <Field k="题意">
            给一座 <M>{'n'}</M> 行的数字三角形，从顶到底、每步走向正下方或右下方，求路径上数字之和的最大值。
          </Field>
          <Field k="对应关系">
            本节的模板题。状态 <M>{'f[i][j]'}</M> 是从 <M>{'(i,j)'}</M> 到塔底的最大和，自底向上推到塔顶 <M>{'f[1][1]'}</M>。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[i][j]=a[i][j]+\\max(f[i+1][j],\\ f[i+1][j+1])'}</M>，边界 <M>{'f[n][j]=a[n][j]'}</M>；时间、空间 <M>{'O(n^2)'}</M>，<M>{'n=1000'}</M> 时约 50 万格。
          </Field>
          <Field k="参考代码（自底向上）">
            <CodeBlock code={CODE_P1216} luogu="P1216" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1002" name="[NOIP 2002 普及组] 过河卒" src="NOIP2002 普及组" diff="普及-">
          <Field k="题意">
            卒从 <M>{'(0,0)'}</M> 只走右 / 下到达 <M>{'(n,m)'}</M>，棋盘上一匹马的<strong>所在点与 8 个可跳到的点</strong>都不能经过，求不同路径条数。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[i][j]=f[i-1][j]+f[i][j-1]'}</M>，障碍格为 0；时间 <M>{'O(nm)'}</M>。
          </Field>
          <Field k="为什么选它">
            练习<strong>计数型转移</strong>和<strong>障碍的处理</strong>。<M>{'n,m\\le 20'}</M>，没有障碍时路数可达 <M>{'\\binom{40}{20}\\approx1.4\\times10^{11}'}</M>，超过 <M>{'\\texttt{int}'}</M> 的范围，<strong>必须用 <M>{'\\texttt{long long}'}</M></strong>。
            坐标从 <M>{'0'}</M> 起，整体加 1 后，<M>{'i-1'}</M> 和 <M>{'j-1'}</M> 就不会变成负下标。
          </Field>
          <Field k="参考代码（long long + 障碍清零）">
            <CodeBlock code={CODE_P1002} luogu="P1002" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1004" name="[NOIP 2000 提高组] 方格取数" src="NOIP2000 提高组" diff="普及+/提高-">
          <Field k="题意">
            <M>{'n\\times n'}</M> 方格中部分格有数字，从左上角走到右下角（只走右 / 下）<strong>两次</strong>，取走沿途数字（同一格数字只算一次），求两条路径数字和的最大值。
          </Field>
          <Field k="为什么不能走两次单独的最优路">
            先取一条最优路、清空它，再取一条最优路，这种贪心不一定最好。看三行 <M>{'0,0,0'}</M>；<M>{'0,2,1'}</M>；<M>{'1,2,0'}</M>：单独一条路最多拿两个 2，得 4，剩下的两个 1 不在同一条路上，第二次只能再拿 1，共 5。
            而一条路拿中间行的 2 和 1，另一条路拿最后一行的 1 和 2，共 6。所以两条路要<strong>一起决定</strong>。
          </Field>
          <Field k="状态设计">
            让两条路<strong>同时出发、每次各走一步</strong>，<M>{'f[i][j][k][l]'}</M> 是两条路分别到达 <M>{'(i,j)'}</M> 与 <M>{'(k,l)'}</M> 时的最大和，要求 <M>{'i+j=k+l'}</M>。
            上一步各有「从上方来」「从左方来」两种，共 <M>{'4'}</M> 种组合取最大。
          </Field>
          <Field k="同一格怎么算一次">
            走到一格所需的步数由 <M>{'i+j'}</M> 决定，所以两条路若都经过某一格，一定是<strong>同时</strong>到达。只要在 <M>{'i=k'}</M>（此时必有 <M>{'j=l'}</M>）时只加一次数字，就不会重复。
          </Field>
          <Field k="复杂度">
            <M>{'n\\le 9'}</M>，四维共 <M>{'9^4=6561'}</M> 个状态。因为 <M>{'l=i+j-k'}</M>，可以省去一维，做到 <M>{'O(n^3)'}</M>。题中数字都不为负，越界位置保持 0 不会超过合法来源。
          </Field>
          <Field k="参考代码（四维双线程）">
            <CodeBlock code={CODE_P1004} luogu="P1004" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P1508"
          name="Likecloud-吃、吃、吃"
          hint="从矩阵下方正中间出发往上走，每步可以去左前、正前、右前三格，数值可正可负，求走到最上一行的最大和。做法与数字三角形相同，只是来源有三格。左右边界外要填负无穷，不能填 0。"
        />
        <Exercise
          pid="P1057"
          name="[NOIP 2008 普及组] 传球游戏"
          hint="f[i][j] 表示传了 i 次之后，球在第 j 人手里的方案数。球只能来自左右两个邻居，所以 f[i][j] = f[i−1][左边的人] + f[i−1][右边的人]，注意围成一圈时第 1 人和第 n 人相邻。边界 f[0][1]=1，答案 f[m][1]。"
        />
      </section>

      <div className="pointer-cue">
        <Gamepad2 size={18} />
        想换个方式练习「每一步都要为后面留余地」，可以到<Link to="/part/b" style={{ color: 'var(--accent-1)', fontWeight: 600 }}>线性 DP 的首页</Link>玩一局「LIS 接龙」。
      </div>

    </>
  )
}
