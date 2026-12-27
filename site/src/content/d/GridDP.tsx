import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import MaxSquareDemo from '../../components/demos/grid/MaxSquareDemo'
import TwoPathDemo from '../../components/demos/grid/TwoPathDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { GridSetupFigure, SquareTransitionFigure, TwoPathFigure } from './GridDPArt'

const preMono: CSSProperties = {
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
}

const CODE_P1387 = `
#include <iostream>
#include <algorithm>
using namespace std;

int n, m;
int g[105][105];                 // 原始 0/1 矩阵
int f[105][105];                 // f[i][j]：以 (i,j) 为右下角的最大全 1 正方形边长

int main()
{
    cin >> n >> m;
    for (int i = 1; i <= n; i++)
    {
        for (int j = 1; j <= m; j++)
        {
            cin >> g[i][j];
        }
    }

    int ans = 0;
    for (int i = 1; i <= n; i++)
    {
        for (int j = 1; j <= m; j++)
        {
            if (g[i][j] == 1)                       // 0 格不能当右下角，f 保持 0
            {
                // 上、左、左上三格取最小值，再加 1
                f[i][j] = min(min(f[i - 1][j], f[i][j - 1]), f[i - 1][j - 1]) + 1;
            }
            ans = max(ans, f[i][j]);                // 右下角可能在任何位置
        }
    }

    cout << ans << endl;                            // 题目要边长，不是面积
    return 0;
}
// TAG: 矩阵DP 最大正方形 二维状态`

const CODE_P1006 = `
#include <iostream>
#include <algorithm>
using namespace std;

int m, n;                        // m 行 n 列
int a[55][55];
int f[105][55][55];              // f[k][x1][x2]：两条路都走到 x+y=k，行号分别为 x1、x2

int main()
{
    cin >> m >> n;
    for (int i = 1; i <= m; i++)
    {
        for (int j = 1; j <= n; j++)
        {
            cin >> a[i][j];
        }
    }

    f[2][1][1] = a[1][1];        // 下标从 1 开始，起点 (1,1) 满足 x+y=2
    for (int k = 3; k <= m + n; k++)                 // 逐条反对角线推进
    {
        for (int x1 = 1; x1 <= m; x1++)
        {
            int y1 = k - x1;
            if (y1 < 1 || y1 > n)
            {
                continue;                            // 列号越界，这个状态不存在
            }
            for (int x2 = 1; x2 <= m; x2++)
            {
                int y2 = k - x2;
                if (y2 < 1 || y2 > n)
                {
                    continue;
                }
                // 每条路来自上方（行号减 1）或左方（行号不变），共四种组合
                int best = max(max(f[k - 1][x1 - 1][x2 - 1], f[k - 1][x1 - 1][x2]),
                               max(f[k - 1][x1][x2 - 1], f[k - 1][x1][x2]));
                int add = a[x1][y1];
                if (x1 != x2)
                {
                    add += a[x2][y2];                // 不在同一格，才加第二份
                }
                f[k][x1][x2] = best + add;
            }
        }
    }

    cout << f[m + n][m][m] << endl;                  // 两条路都到达 (m,n)
    return 0;
}
// TAG: 矩阵DP 双线程 传纸条 按步压维`

const CODE_P1719 = `
#include <iostream>
#include <algorithm>
using namespace std;

int n;
int s[130][130];                 // s[i][j]：第 j 列前 i 行的和

int main()
{
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        for (int j = 1; j <= n; j++)
        {
            int x;
            cin >> x;
            s[i][j] = s[i - 1][j] + x;              // 只沿列方向累加
        }
    }

    int ans = -0x3f3f3f3f;                          // 可能全是负数，不能从 0 开始
    for (int top = 1; top <= n; top++)              // 枚举上边界
    {
        for (int bot = top; bot <= n; bot++)        // 枚举下边界
        {
            int cur = 0;                            // 以当前列结尾的最大子段和
            for (int j = 1; j <= n; j++)
            {
                int col = s[bot][j] - s[top - 1][j];    // 第 j 列在 top..bot 行的和
                cur = max(col, cur + col);          // 从这一列重新开始，或接在前面后面
                ans = max(ans, cur);
            }
        }
    }

    cout << ans << endl;
    return 0;
}
// TAG: 矩阵DP 二维子矩阵 前缀和 最大子段和升维`

export default function GridDP() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">状态是一个格子：最大正方形</h2>
        <div className="prose">
          <p>
            <Link to="/part/b/path" style={{ color: 'var(--accent-2)' }}>B 部分的路径型</Link>已经在网格上走过：从一格走到相邻的一格，数路径或求最优路径。
            这一节讲另外两种网格 DP。第一种的状态不是路径，而是<strong>以某一格为角的图形</strong>；第二种要让<strong>两条路径一起决策</strong>。
          </p>
          <p>
            先看第一种。给一张 0/1 矩阵，1 是可用的格子，0 是空洞，求<strong>全由 1 组成的最大正方形</strong>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="d/setup" label="0/1 矩阵中最大的全 1 正方形"><GridSetupFigure /></Diagram>
          <figcaption className="figure__cap">
            这张 4 行 5 列的矩阵里，最大的全 1 正方形占第 2 到 4 行、第 2 到 4 列，边长 3，面积 9。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            设矩阵有 <M>{'n'}</M> 行 <M>{'m'}</M> 列。直接枚举左上角和边长，再逐格检查，共有 <M>{'O(nm\\cdot\\min(n,m))'}</M> 个正方形，每个最多检查 <M>{'\\min(n,m)^2'}</M> 格，最坏 <M>{'O(nm\\cdot\\min(n,m)^3)'}</M>。<M>{'n=m=100'}</M> 时上界是 <M>{'10^{10}'}</M>。
            这些正方形大量重叠，同一格被反复检查。只要给每一格记住一个数，就能一次扫完。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">转移：三格取最小，再加一</h2>
        <div className="prose">
          <p>
            <strong>状态。</strong>设 <M>{'dp[i][j]'}</M> 为<strong>以第 <M>{'i'}</M> 行第 <M>{'j'}</M> 列为右下角</strong>的最大全 1 正方形的边长，<M>{'g[i][j]'}</M> 是矩阵里的数，行列都从 1 编号。
          </p>
          <p>
            <M>{'g[i][j]=0'}</M> 时，这一格不能属于全 1 正方形，<M>{'dp[i][j]=0'}</M>。<M>{'g[i][j]=1'}</M> 时，看上、左、左上三个邻居：
          </p>
        </div>
        <figure className="figure">
          <Diagram id="d/square" label="以 (i,j) 为右下角的正方形由上、左、左上三格取 min 加一"><SquareTransitionFigure /></Diagram>
          <figcaption className="figure__cap">
            上、左、左上三格的边长里，最小的那个决定当前格能撑多大，再加上当前格所在的一行一列，边长多 1。
          </figcaption>
        </figure>
        <div className="prose">
          <MB>{'dp[i][j]=\\begin{cases}\\min\\big(dp[i-1][j],\\ dp[i][j-1],\\ dp[i-1][j-1]\\big)+1, & g[i][j]=1\\\\[4pt] 0, & g[i][j]=0\\end{cases}'}</MB>
          <p>
            <strong>证明。</strong>设 <M>{'g[i][j]=1'}</M>，三个邻居的最小值为 <M>{'t'}</M>，要证 <M>{'dp[i][j]=t+1'}</M>。
          </p>
          <p>
            <strong>不会更大。</strong>如果以 <M>{'(i,j)'}</M> 为右下角有一个边长 <M>{'s'}</M> 的全 1 正方形，那么在它里面，以上、左、左上三格为右下角，都能取出边长 <M>{'s-1'}</M> 的全 1 正方形。所以三个邻居的值都至少是 <M>{'s-1'}</M>，即 <M>{'s\\le t+1'}</M>。
          </p>
          <p>
            <strong>一定能达到。</strong>三个邻居各有一个边长 <M>{'t'}</M> 的全 1 正方形。它们加上 <M>{'(i,j)'}</M> 这一格，恰好盖满以 <M>{'(i,j)'}</M> 为右下角、边长 <M>{'t+1'}</M> 的正方形，所以里面全是 1。
          </p>
          <p>
            <strong>左上不能省。</strong>大正方形的左上角 <M>{'(i-t,\\,j-t)'}</M> 只有左上邻居的正方形能盖到。例如 <M>{'2\\times2'}</M> 的矩阵只有左上角是 0，右下角的上、左邻居都是 1，如果只看这两个，就会误算成 2。
          </p>
          <p>
            <strong>边界。</strong>第 1 行和第 1 列没有完整的三个邻居，边长最多是 1，所以 <M>{'dp[i][j]=g[i][j]'}</M>。在外面补一圈 0，就能和其他格用同一个式子。
          </p>
          <p>
            <strong>顺序与答案。</strong>三个来源都在上一行或同一行的左边，从上到下、从左到右计算即可。最大正方形的右下角可能在任何位置，所以答案是<strong>整张表的最大值</strong>，不是 <M>{'dp[n][m]'}</M>。
          </p>
          <p>
            <strong>代价。</strong>时间 <M>{'O(nm)'}</M>，空间 <M>{'O(nm)'}</M>。每行只用到上一行，只保留两行就能把空间降到 <M>{'O(m)'}</M>。
          </p>
          <p>
            <strong>顺便能数出全 1 正方形的总数。</strong>以某一格为右下角的全 1 正方形，边长可以是 <M>{'1,2,\\dots,dp[i][j]'}</M>，恰好 <M>{'dp[i][j]'}</M> 个，所以总数就是整张表的和。
          </p>
        </div>
        <InfoBox kind="warn" title="换成矩形就不能这样做">
          正方形只需要一个数，就能说清以某格为右下角的全部可行形状：边长不超过它的都可行。矩形的长和宽可以各自变化，高而窄与矮而宽互相不能代替，一个数记不下来。求最大全 1 矩形要换算法，常用每一格向上连续 1 的个数，再配合单调栈。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            用开头那张矩阵，行列从 1 编号。
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>第 1 行照抄。</b>矩阵第 1 行是 <M>{'1,0,1,1,0'}</M>，<M>{'dp'}</M> 的第 1 行也是 <M>{'1,0,1,1,0'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>算 <M>{'dp[2][2]'}</M>。</b>上 <M>{'dp[1][2]=0'}</M>，左 <M>{'dp[2][1]=1'}</M>，左上 <M>{'dp[1][1]=1'}</M>，最小是 0，所以 <M>{'dp[2][2]=0+1=1'}</M>。上方的空洞限制了它。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>算 <M>{'dp[2][4]'}</M>。</b>上 <M>{'dp[1][4]=1'}</M>，左 <M>{'dp[2][3]=1'}</M>，左上 <M>{'dp[1][3]=1'}</M>，最小是 1，所以 <M>{'dp[2][4]=1+1=2'}</M>，这里有一个 <M>{'2\\times2'}</M> 的全 1 正方形。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>算到 <M>{'dp[4][4]'}</M>。</b>上、左、左上都是 2，所以 <M>{'dp[4][4]=2+1=3'}</M>。这是整张表的最大值，边长 3，面积 9。右下角和边长都知道了，正方形的位置也就确定了。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示逐格填表，并标出每一格的三个来源和其中最小的一个。<strong>点矩阵里的格子可以翻转 0 和 1</strong>，看看结果怎样变化。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看正方形一格一格长出来</h2>
        <MaxSquareDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">两条路一起走：双线程 DP</h2>
        <div className="prose">
          <p>
            第二种问题：网格每格有一个<strong>不为负</strong>的权值，两条路都从左上角走到右下角，每步只能向右或向下。同一格被两条路经过，权值<strong>只算一次</strong>。求两条路合计能得到的最大权值。
          </p>
          <p>
            <strong>先走一条最优的，再走第二条，行不行？</strong>不行。看这张 3 行 3 列的网格：第 1 行 <M>{'0,0,1'}</M>，第 2 行 <M>{'1,1,2'}</M>，第 3 行 <M>{'0,1,0'}</M>。最好的一条路是走第 2 行，得 <M>{'1+1+2=4'}</M>，剩下的 1 分在右上角和下边中间，第二条路只能拿到一个，合计 5。
            如果一条路走上边再向下，得 <M>{'1+2=3'}</M>；另一条走 <M>{'1,1,1'}</M>，也得 3，合计 6。单独最优的一条，不一定属于最优的一对。
          </p>
          <p>
            所以要让两条路<strong>同时走</strong>，状态里记住两个位置。直接记录是四维的 <M>{'dp[x_1][y_1][x_2][y_2]'}</M>。让两条路<strong>步数相同</strong>，就能少记一维。
          </p>
          <p>
            这一节把左上角记作 <M>{'(0,0)'}</M>。每走一步，行号与列号之和加 1，所以走了 <M>{'k'}</M> 步，一定有 <M>{'x+y=k'}</M>，两条路落在同一条<strong>反对角线</strong>上。列号由 <M>{'y=k-x'}</M> 算出，不用存。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="d/paths" label="两条路径同步推进，走 k 步都落在反对角线上"><TwoPathFigure /></Diagram>
          <figcaption className="figure__cap">
            两条路各走 3 步，都停在反对角线 x+y=3 上。只记两个行号 x1、x2，列号由步数算出。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>状态。</strong><M>{'dp[k][x_1][x_2]'}</M>：两条路都走了 <M>{'k'}</M> 步，分别停在第 <M>{'x_1'}</M>、<M>{'x_2'}</M> 行，此时合计的最大权值。
          </p>
          <p>
            <strong>转移。</strong>每条路的上一步来自上方（行号减 1）或左方（行号不变），两条路共 <M>{'2\\times2=4'}</M> 种组合，不重不漏：
          </p>
          <MB>{'dp[k][x_1][x_2]=\\max_{\\substack{p\\in\\{x_1-1,\\,x_1\\}\\\\ q\\in\\{x_2-1,\\,x_2\\}}}dp[k-1][p][q]+w'}</MB>
          <MB>{'w=\\begin{cases}a[x_1][y_1], & x_1=x_2\\\\[4pt] a[x_1][y_1]+a[x_2][y_2], & x_1\\ne x_2\\end{cases}'}</MB>
          <p>
            <strong>为什么只比较同一步的位置就能去重？</strong>一格 <M>{'(x,y)'}</M> 只能在第 <M>{'x+y'}</M> 步到达。两条路如果都经过它，一定是在同一步，也就是 <M>{'x_1=x_2'}</M> 的时候。所以不会漏掉先后经过同一格的情况。
          </p>
          <p>
            <strong>边界与答案。</strong><M>{'dp[0][0][0]=a[0][0]'}</M>，越界的位置跳过。共 <M>{'R'}</M> 行 <M>{'C'}</M> 列时，答案是 <M>{'dp[R+C-2][R-1][R-1]'}</M>。
          </p>
          <pre className="mono" style={preMono}>
{`dp[0][0][0] = a[0][0]
for k = 1 … R+C-2:
  for x1 = 0 … R-1:
    for x2 = 0 … R-1:
      y1 = k - x1,  y2 = k - x2
      if y1 或 y2 不在 0 … C-1:  跳过
      best = 四个来源 dp[k-1][x1-1 或 x1][x2-1 或 x2] 的最大值
      w = a[x1][y1]
      if x1 != x2:  w = w + a[x2][y2]
      dp[k][x1][x2] = best + w`}
          </pre>
          <p>
            <strong>代价。</strong>时间 <M>{'O((R+C)R^2)'}</M>。每层只用到上一层，滚动后空间是 <M>{'O(R^2)'}</M>。四维写法的时间和空间都是 <M>{'O(R^2C^2)'}</M>。
          </p>
          <p>
            <strong>路更多时。</strong>三条路就记三个行号，每多一条，状态数乘 <M>{'R'}</M>，来源的组合数乘 2。条数再多就算不动了，要改用最小费用流。
          </p>
        </div>
        <InfoBox kind="warn" title="权值可以为负时">
          题目权值不为负，所以把不存在的状态留成 0 也不会出错：真实状态的值都不小于 0。如果权值可以为负，不存在的状态必须设成负无穷，否则取最大值时会从不可能的位置转移过来。
        </InfoBox>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示逐层画出 <M>{'dp[k][x_1][x_2]'}</M>，<strong>行是路径 1 的行号，列是路径 2 的行号</strong>。主对角线上 <M>{'x_1=x_2'}</M>，两条路在同一格，权值只加一次。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看两条路同步推进</h2>
        <TwoPathDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1387" name="最大正方形" src="洛谷原生" diff="普及-">
          <Field k="题意">
            给一个 <M>{'n\\times m'}</M> 的 0/1 矩阵（<M>{'n,m\\le100'}</M>），求只含 1 的最大正方形的<strong>边长</strong>。
          </Field>
          <Field k="对应关系">
            就是本页的模型。代码用数组 <M>{'f'}</M> 表示正文的 <M>{'dp'}</M>，下标从 1 开始，第 0 行和第 0 列默认是 0，不用单独处理边界。
          </Field>
          <Field k="复杂度">
            时间和空间都是 <M>{'O(nm)'}</M>。
          </Field>
          <Field k="参考代码（三格取最小）">
            <CodeBlock code={CODE_P1387} luogu="P1387" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1006" name="[NOIP 2008 提高组] 传纸条" src="NOIP2008 提高组" diff="普及+/提高-">
          <Field k="题意">
            <M>{'m'}</M> 行 <M>{'n'}</M> 列的网格（<M>{'2\\le m,n\\le50'}</M>），每格有一个 0 到 100 的好感度。一张纸条从左上角传到右下角，另一张传回来，除起点和终点外，同一格<strong>不能用两次</strong>。求好感度之和的最大值。
          </Field>
          <Field k="对应关系">
            传回来的路线倒过来看，也是从左上角走到右下角，所以就是两条路同时走。代码的下标从 1 开始，起点满足 <M>{'x+y=2'}</M>，因此代码里的 <M>{'k'}</M> 等于步数加 2。
          </Field>
          <Field k="题目禁止重复，为什么可以允许重合？">
            因为重合时只算一次，而好感度不为负，允许重合不会让答案变大。假设两条路在中间某一格重合，一条从上方进、向右出，另一条从左方进、向下出。让第一条改走这一格<strong>右上方</strong>的格子，它仍然连通，不再重合，而重合的格子还在第二条路上，总和只会不变或增加。如果两条路在这一格交叉，一条从上方进、向下出，另一条从左方进、向右出，就先交换它们后面的部分：总和不变，又回到前一种情形。连续重合好几格时，把整段一起向右上平移；重合段连着起点或终点时，因为行列都不少于 2，也总能让一条路错开。所以最大值一定能由两条不重合的路取到。
          </Field>
          <Field k="复杂度">
            时间 <M>{'O((m+n)m^2)'}</M>，不到 30 万次；空间同阶，可以滚动到 <M>{'O(m^2)'}</M>。
          </Field>
          <Field k="参考代码（按步数压成三维）">
            <CodeBlock code={CODE_P1006} luogu="P1006" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1719" name="最大加权矩形" src="洛谷原生" diff="普及">
          <Field k="题意">
            给一个 <M>{'n\\times n'}</M> 的整数矩阵（<M>{'n\\le120'}</M>，元素可正可负），求元素和最大的<strong>非空</strong>子矩形，输出这个和。
          </Field>
          <Field k="降成一维">
            固定上边界 <M>{'top'}</M> 和下边界 <M>{'bot'}</M>，把这几行的每一列压成一个数。选左右边界，就变成在一维数组里选一段连续的数，求<strong>最大子段和</strong>。每个子矩形恰好对应一组上下边界和一段列，所以不会漏。
          </Field>
          <Field k="转移">
            <M>{'s[i][j]'}</M> 是第 <M>{'j'}</M> 列前 <M>{'i'}</M> 行的和，第 <M>{'j'}</M> 列在这几行的和是 <M>{'v_j=s[bot][j]-s[top-1][j]'}</M>。设 <M>{'cur_j'}</M> 为以第 <M>{'j'}</M> 列结尾的最大子段和，则 <M>{'cur_j=\\max(v_j,\\ cur_{j-1}+v_j)'}</M>：要么从这一列重新开始，要么接上前面。
          </Field>
          <Field k="复杂度">
            <M>{'O(n^2)'}</M> 对上下边界，每对扫 <M>{'O(n)'}</M> 列，时间 <M>{'O(n^3)'}</M>，空间 <M>{'O(n^2)'}</M>。
          </Field>
          <Field k="参考代码（列前缀和与最大子段和）">
            <CodeBlock code={CODE_P1719} luogu="P1719" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P1736"
          name="创意吃鱼法"
          hint="最大正方形的变体：正方形的一条对角线全是 1，其余格子全是 0，求对角线最长多少。设 f[i][j] 为以 (i,j) 为右下角、对角线从左上到右下的最大边长。g[i][j]=1 时，f[i][j]=min(f[i-1][j-1], 左边连续 0 的个数, 上边连续 0 的个数)+1。另一个方向的对角线，把矩阵左右翻转后再算一遍。"
        />
        <Exercise
          pid="P2701"
          name="[USACO5.3] 巨大的牛棚 Big Barn"
          hint="在有若干棵树的方形农场里，求不含树的最大正方形边长。把有树的格子当 0，空地当 1，就是最大正方形。"
        />
      </section>

    </>
  )
}
