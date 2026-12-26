import { Link } from 'react-router-dom'
import { MousePointerClick, Gamepad2 } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import ScoreTreeDemo from '../../components/demos/interval/ScoreTreeDemo'
import ScoreTreeBuildDemo from '../../components/demos/interval/ScoreTreeBuildDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { InorderRootFigure, IntervalSubtreeFigure, ScoreTransFigure } from './ScoreTreeArt'

const CODE_P1040 = `
#include <iostream>
using namespace std;

int n;
long long score[35];             // 每个节点的分数，按中序 1..n 编号
long long dp[35][35];            // dp[i][j]：区间 [i,j] 建成一棵子树的最大加分
int root[35][35];                // root[i][j]：取到最大加分时编号最小的根

// 前序遍历：根 → 左子树 → 右子树
void preorder(int i, int j)
{
    if (i > j)
    {
        return;                  // 空子树，不输出
    }
    int k = root[i][j];
    cout << k << " ";
    preorder(i, k - 1);
    preorder(k + 1, j);
}

int main()
{
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        cin >> score[i];
        dp[i][i] = score[i];     // 叶子的加分就是自己的分数
        root[i][i] = i;
    }

    for (int len = 2; len <= n; len++)              // 外层枚举区间长度，由短到长
    {
        for (int i = 1; i + len - 1 <= n; i++)
        {
            int j = i + len - 1;
            dp[i][j] = -1;                          // 任何一棵树的加分都大于 -1
            for (int k = i; k <= j; k++)            // 从小到大枚举根 k
            {
                long long lft = (k > i) ? dp[i][k - 1] : 1;    // 空子树记 1
                long long rgt = (k < j) ? dp[k + 1][j] : 1;
                long long cur = lft * rgt + score[k];
                if (cur > dp[i][j])                 // 严格更大才更新，相等时保留较小的根
                {
                    dp[i][j] = cur;
                    root[i][j] = k;
                }
            }
        }
    }

    cout << dp[1][n] << endl;    // 第一行：最大加分
    preorder(1, n);              // 第二行：前序遍历
    cout << endl;
    return 0;
}`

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

export default function ScoreTree() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">加分二叉树：中序固定，怎样建树分数最高</h2>
        <div className="prose">
          <p>
            有 <strong>5 个节点</strong>，编号 1 到 5，分数依次是 <M>{'5,\\ 7,\\ 1,\\ 2,\\ 10'}</M>。要把它们建成一棵二叉树，唯一的限制是<strong>中序遍历</strong>（先左子树，再根，最后右子树）必须恰好是 <M>{'1,2,3,4,5'}</M>。每棵子树有一个<strong>加分</strong>，规则如下：
          </p>
          <p>
            <strong>叶子</strong>的加分就是它自己的分数。其他子树，设左子树加分为 <M>{'L'}</M>，右子树加分为 <M>{'R'}</M>，根的分数为 <M>{'s'}</M>，则
          </p>
          <MB>{'\\text{加分}=L\\times R+s'}</MB>
          <p>
            如果只有一侧有子树，<strong>空的那一侧按 1 计算</strong>。求整棵树的<strong>最大加分</strong>，并输出这棵树的<strong>前序遍历</strong>（先根，再左子树，最后右子树）。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="c/tree/root" label="中序序列固定，选一个节点作根，序列劈成左右两半"><InorderRootFigure /></Diagram>
          <figcaption className="figure__cap">选节点 3 作根，排在它前面的 1、2 都进左子树，排在它后面的 4、5 都进右子树。</figcaption>
        </figure>
        <div className="prose">
          <p>
            中序是「左、根、右」。节点 <M>{'k'}</M> 作根之后，中序里<strong>在它前面</strong>的节点只能在左子树，<strong>在它后面</strong>的只能在右子树。
            所以选定根，就把一段编号 <M>{'[i,j]'}</M> 分成 <M>{'[i,k-1]'}</M> 与 <M>{'[k+1,j]'}</M>。继续往下分，得到一个重要事实：<strong>树中每一棵子树的节点，在中序里都是一段连续区间</strong>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="c/tree/interval" label="一段连续的中序区间恰好对应二叉树的一棵子树"><IntervalSubtreeFigure /></Diagram>
          <figcaption className="figure__cap">区间 [2, 4] 可以建成一棵以 3 为根的子树，2 在左，4 在右。同一段区间也可以换别的根，建成别的形状。</figcaption>
        </figure>
        <div className="prose">
          <p>
            反过来要小心：任何一段区间都<strong>可以</strong>建成一棵子树，但在一棵已经确定的树里，并不是每段区间都是子树。例如根是 3 时，<M>{'[2,4]'}</M> 就不会是左子树或右子树。
          </p>
          <p>
            <M>{'n'}</M> 个节点的二叉树有 <M>{'\\tfrac{1}{n+1}\\tbinom{2n}{n}'}</M> 种形状（<strong>卡特兰数</strong>），<M>{'n=30'}</M> 时约 <M>{'3.8\\times10^{15}'}</M> 种，不能逐棵比较。而区间只有 <M>{'n(n+1)/2'}</M> 段，适合用区间 DP。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：枚举根，左右子树相乘</h2>
        <div className="prose">
          <p>
            <strong>状态。</strong>设 <M>{'dp[i][j]'}</M> 表示用中序编号 <M>{'i'}</M> 到 <M>{'j'}</M> 的全部节点建成<strong>一棵</strong>子树，能得到的最大加分。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="c/tree/transition" label="枚举根的转移：左子树乘右子树加根分数，空子树记 1"><ScoreTransFigure /></Diagram>
          <figcaption className="figure__cap">枚举根 k：左子树取 dp[i][k−1]，右子树取 dp[k+1][j]，空的一侧记 1。两者相乘，再加根的分数 score[k]。</figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>转移。</strong>每棵树恰好有一个根，按根 <M>{'k'}</M> 分类不重不漏。把每个 <M>{'k'}</M> 试一遍，取最大：
          </p>
          <MB>{'dp[i][j]=\\max_{i\\le k\\le j}\\big(dp[i][k-1]\\times dp[k+1][j]+\\mathrm{score}[k]\\big)\\qquad(i<j)'}</MB>
          <p>
            <M>{'\\mathrm{score}[k]'}</M> 随 <M>{'k'}</M> 变化，必须写在 <M>{'\\max'}</M> <strong>里面</strong>。这与石子合并不同，那里追加的区间和与 <M>{'k'}</M> 无关，才能提到外面。
          </p>
          <p>
            <strong>边界。</strong><M>{'dp[i][i]=\\mathrm{score}[i]'}</M>，不能用上面的式子算，否则会得到 <M>{'1\\times1+\\mathrm{score}[i]'}</M>，多出 1。空区间（<M>{'i>j'}</M>）记 1。<strong>答案</strong>是 <M>{'dp[1][n]'}</M>。
          </p>
          <p>
            <strong>为什么两侧都取最大就对？</strong>根固定时，左右子树的形状互不影响，加分是 <M>{'L\\times R+\\mathrm{score}[k]'}</M>。所有分数都是正数，所以 <M>{'L,R>0'}</M>，把 <M>{'L'}</M> 或 <M>{'R'}</M> 换得更大，乘积也更大，两侧必须都取最大。
            如果分数可以为负，两个很小的负数相乘反而很大，只存最大值就不够了，还要同时保存最小值。
          </p>
          <p>
            <strong>顺序。</strong>两侧的区间都更短，按长度由短到长计算即可。
          </p>
        </div>
        <InfoBox kind="key" title="分割点变成了根">
          石子合并的分割点落在两堆<strong>之间</strong>，两半合起来是整个区间。加分二叉树的根是区间里的<strong>一个节点</strong>，它自己不属于任何一侧，所以右边从 <M>{'k+1'}</M> 开始，左边到 <M>{'k-1'}</M> 为止，两侧还可能为空。写循环时，这里的边界最容易出错。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            分数 <M>{'\\mathrm{score}=[5,7,1,2,10]'}</M>，编号 <M>{'1..5'}</M>，按长度由短到长：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>长度 1。</b><M>{'dp[i][i]'}</M> 依次是 <M>{'5,7,1,2,10'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>长度 2。</b><M>{'[1,2]'}</M>：根取 1，左边为空，<M>{'1\\times7+5=12'}</M>；根取 2，右边为空，<M>{'5\\times1+7=12'}</M>。所以 <M>{'dp[1][2]=12'}</M>。同理 <M>{'dp[2][3]=8'}</M>，<M>{'dp[3][4]=3'}</M>，<M>{'dp[4][5]=12'}</M>。长度 2 时，两种根的结果总是两个分数之和。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>长度 3，看 <M>{'[1,3]'}</M>。</b>根取 1：<M>{'1\\times dp[2][3]+5=13'}</M>。根取 2：<M>{'5\\times1+7=12'}</M>。根取 3：<M>{'dp[1][2]\\times1+1=13'}</M>。最大是 13，根 1 与根 3 并列，记较小的 1。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>长度 5，整段 <M>{'[1,5]'}</M>。</b>长度 4 的区间算法相同。根取 3 时 <M>{'dp[1][2]\\times dp[4][5]+1=12\\times12+1=145'}</M>，比其他根都大。节点 3 的分数最低，但让它作根，两侧的乘积最大。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示按长度填满三角表，标出每个 <M>{'dp[i][j]'}</M> 选中的根和左右子树的来源。改动分数，看最优的根会不会变。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看三角表填满：枚举根，左右相乘</h2>
        <ScoreTreeDemo />
        <div className="prose">
          <p>
            外层枚举长度，中间枚举左端点，内层枚举根。共 <M>{'O(n^2)'}</M> 个区间，每个试 <M>{'O(n)'}</M> 个根，<strong>时间 <M>{'O(n^3)'}</M>，空间 <M>{'O(n^2)'}</M></strong>。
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
{`for i = 1 … n:  dp[i][i] = score[i],  root[i][i] = i
for len = 2 … n:
  for i = 1 … n-len+1:
    j = i + len - 1
    dp[i][j] = -1
    for k = i … j:
      L = (k > i) ? dp[i][k-1] : 1
      R = (k < j) ? dp[k+1][j] : 1
      if L*R + score[k] > dp[i][j]:
        dp[i][j] = L*R + score[k]
        root[i][j] = k`}
          </pre>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">从 root 表还原整棵树</h2>
        <div className="prose">
          <p>
            填表时把取到最大值的根存进 <M>{'\\mathrm{root}[i][j]'}</M>。表填完后，从整段 <M>{'[1,n]'}</M> 开始递归：
          </p>
          <p>
            先输出 <M>{'k=\\mathrm{root}[i][j]'}</M>，再处理左边的 <M>{'[i,k-1]'}</M>，最后处理右边的 <M>{'[k+1,j]'}</M>。遇到 <M>{'i>j'}</M> 就返回。输出的顺序是根、左、右，正好是<strong>前序遍历</strong>。每个节点只输出一次，共 <M>{'O(n)'}</M> 步。
          </p>
          <p>
            上面的例子中，<M>{'\\mathrm{root}[1][5]=3'}</M>，左边 <M>{'\\mathrm{root}[1][2]=1'}</M>，右边 <M>{'\\mathrm{root}[4][5]=4'}</M>，得到前序 <M>{'3,1,2,4,5'}</M>。
          </p>
          <p>
            <strong>几棵树并列最优时，怎样得到字典序最小的前序？</strong>每个区间都记<strong>编号最小</strong>的最优根。前序的第一个数就是根，根越小，字典序越小。根相同时，左子树的节点数固定是 <M>{'k-i'}</M>，它的前序占据接下来的 <M>{'k-i'}</M> 个位置，所以先让左边最小，再让右边最小，两边互不影响。对长度归纳，整个序列就是最小的。
          </p>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面画出还原的最优树。<strong>点任意节点</strong>，它的子树和中序里对应的那一段会一起亮起来。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">建树演示：每棵子树对应一段区间</h2>
        <ScoreTreeBuildDemo />
        <InfoBox kind="warn" title="两个常见错误">
          <strong>空子树记成 0。</strong>它要参与乘法，记 0 会让根在端点时只剩下根的分数，答案偏小。
          <br />
          <strong>并列时记错了根。</strong>从小到大枚举 <M>{'k'}</M>，并且只在<strong>严格大于</strong>时更新，才会留下最小的根。写成大于等于，留下的就是最大的根，加分不变，但前序不同。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1040" name="[NOIP2003 提高组] 加分二叉树" src="NOIP2003 提高组" diff="普及+/提高">
          <Field k="题意">
            <M>{'n'}</M> 个节点（<M>{'n<30'}</M>）的中序是 <M>{'1..n'}</M>，每个节点有不超过 100 的正整数分数。按本页的规则计算加分，求<strong>最大加分</strong>，并输出<strong>前序遍历</strong>。有多棵最优树时，参考代码输出字典序最小的前序。
          </Field>
          <Field k="对应关系">
            就是本页的模型：<M>{'dp[i][j]=\\max_k\\big(dp[i][k-1]\\cdot dp[k+1][j]+\\mathrm{score}[k]\\big)'}</M>，同时用 <M>{'\\mathrm{root}[i][j]'}</M> 记下根。
          </Field>
          <Field k="数据类型">
            加分由乘法累积，增长很快。题目保证答案不超过 <M>{'4\\times10^9'}</M>，这已经超过 32 位有符号整数的上限，要用 <M>{'\\texttt{long long}'}</M>。
          </Field>
          <Field k="复杂度">
            时间 <M>{'O(n^3)'}</M>，空间 <M>{'O(n^2)'}</M>。
          </Field>
          <Field k="参考代码（最大加分与前序遍历）">
            <CodeBlock code={CODE_P1040} luogu="P1040" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1880" name="[NOI1995] 石子合并" src="NOI1995" diff="提高+/省选-">
          <Field k="题意">
            <M>{'n'}</M> 堆石子摆成一<strong>环</strong>（<M>{'n\\le100'}</M>），每次合并相邻两堆，代价为两堆之和，直到剩下一堆。分别求<strong>最小</strong>与<strong>最大</strong>总代价。
          </Field>
          <Field k="与加分二叉树对照">
            合并过程也能画成一棵二叉树：原来的石堆是叶子，每次合并是一个内部节点，最后一次合并是根。加分二叉树的节点就是序列里的元素，石子合并的内部节点则落在两堆之间。
          </Field>
          <Field k="另一种算法">
            每堆石子每参与一次合并，就计入代价一次，所以总代价等于 <M>{'\\sum a_i\\times d_i'}</M>，其中 <M>{'d_i'}</M> 是第 <M>{'i'}</M> 堆在合并树里的深度。求最小代价，就是让石子多的堆深度小。
          </Field>
          <Field k="转移与复杂度">
            枚举分割点，两段相加，再加区间和；断环为链后取所有长度 <M>{'n'}</M> 的窗口，时间 <M>{'O(n^3)'}</M>。推导见<Link to="/part/c/stone" style={{ color: 'var(--accent-2)' }}>石子合并</Link>与<Link to="/part/c/ring" style={{ color: 'var(--accent-2)' }}>环形区间 DP</Link>。
          </Field>
          <Field k="参考代码（断环为链，同时求最小与最大）">
            <CodeBlock code={CODE_P1880} luogu="P1880" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P1436"
          name="棋盘分割"
          hint="把区间换成矩形：每次沿一条横线或竖线切成两块，留下一块，另一块继续切，共得到 n 块，求各块总分平方和的最小值。状态记录切成几块和矩形的四个坐标，枚举第一刀的位置，再枚举留下哪一块。用记忆化搜索最好写。"
        />
        <Exercise
          pid="P1043"
          name="[NOIP2003 普及组] 数字游戏"
          hint="先断环为链，再设 dp[l][r][k] 为区间 [l,r] 分成 k 段的最优乘积，枚举最后一段从哪里开始。每段的和按题意取模后在 0 到 9 之间，C++ 要写成 ((x % 10) + 10) % 10。和加分二叉树一样，因子都不为负，两侧各取最优才正确。"
        />
      </section>

      <div className="pointer-cue">
        <Gamepad2 size={18} />
        想换一种方式体会分割的顺序？到 <Link to="/part/c" style={{ color: 'var(--accent-1)', fontWeight: 600 }}>C 部分页</Link>的互动里亲手合并石子，再与 DP 给出的最优代价比较。
      </div>

    </>
  )
}
