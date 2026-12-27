import { Link } from 'react-router-dom'
import type { CSSProperties } from 'react'
import { ArrowRight, Sparkles } from 'lucide-react'
import { M, MB } from '../components/ui/Math'
import InfoBox from '../components/ui/InfoBox'
import CodeBlock from '../components/ui/CodeBlock'
import AnimatedContent from '../components/motion/AnimatedContent'
import { PARTS } from '../data/catalog'
import './typepage.css'
import './about.css'

const CODE_MEMO = `
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

// n 个状态、m 条转移 u → v，转移的收益是 c，保证没有环。
// 可以从任意状态出发，求收益之和最大的一条路线。
const int N = 100005;
vector<pair<int, int>> pre[N];   // pre[v]：能一步走到 v 的 (状态 u, 收益 c)
long long f[N];                  // f[v]：以 v 结尾的路线，最大收益
bool vis[N];                     // f[v] 是否已经算好

long long dp(int v)
{
    if (vis[v]) return f[v];     // 算过就直接查表
    long long res = 0;           // 边界：从 v 出发，一步都没走
    for (auto &e : pre[v])       // 枚举最后一步是从哪里来的
        res = max(res, dp(e.first) + e.second);
    vis[v] = true;
    return f[v] = res;
}

int main()
{
    int n, m;
    cin >> n >> m;
    for (int i = 0; i < m; i++)
    {
        int u, v, c;
        cin >> u >> v >> c;
        pre[v].push_back({u, c});
    }

    long long ans = 0;
    for (int v = 1; v <= n; v++)
        ans = max(ans, dp(v));   // 终点不固定，所以对所有状态取最大
    cout << ans << endl;
    return 0;
}`

const CODE_ROLL = `
#include <iostream>
#include <algorithm>
using namespace std;

long long f[100005];             // f[j]：容量不超过 j 时的最大价值，初值全 0

int main()
{
    int n, m;
    cin >> n >> m;
    for (int i = 1; i <= n; i++)
    {
        int w, v;
        cin >> w >> v;
        for (int j = m; j >= w; j--)    // ★从大到小：f[j-w] 还是上一件的旧值
            f[j] = max(f[j], f[j - w] + v);
        // 完全背包把内层改成从小到大：for (int j = w; j <= m; j++)
    }
    cout << f[m] << endl;
    return 0;
}`

export default function MethodPage() {
  return (
    <article className="typepage">
      <AnimatedContent>
        <header className="typehead">
        <span className="typehead__eyebrow">
          <span className="typehead__code">
            <Sparkles size={14} />
          </span>
          DP大师 · 总纲
        </span>
        <div className="typehead__titleline">
          <h1>通用方法论</h1>
        </div>
        <p className="typehead__blurb">
          先弄懂怎样定状态、写转移、排顺序，再进七大家族。
        </p>
        </header>
      </AnimatedContent>

      <section className="lesson">
        <h2 className="section-title">动态规划在做什么</h2>
        <div className="prose">
          <p>
            先看斐波那契数：<M>{'F(n)=F(n-1)+F(n-2)'}</M>。直接写成递归，算 <M>{'F(5)'}</M> 时 <M>{'F(3)'}</M> 会算 2 次、<M>{'F(2)'}</M> 会算 3 次，<M>{'n'}</M> 越大重复越多，总次数按指数增长。把算过的 <M>{'F(i)'}</M> 记下来，每个只算一次，<M>{'n'}</M> 步就够了。
          </p>
          <p>
            动态规划（DP）就是这个想法：把大问题拆成<strong>会重复出现的子问题</strong>，每个子问题只算一次，记下答案，之后直接查表。<strong>暴力搜索</strong>把所有方案都试一遍，一定正确，但常是 <M>{'2^n'}</M> 或 <M>{'n!'}</M> 级。
            <strong>贪心</strong>每步只留一个选择，很快，但要先证明这样选不会错。DP 居中：保留每个状态的最优结果，再从中比较。
          </p>
          <p>
            后面会反复用到两个词。每个子问题叫一个<strong>状态</strong>，例如「求 <M>{'F(5)'}</M>」；由更小的状态算出当前状态的规则叫<strong>转移</strong>，<M>{'F(n)=F(n-1)+F(n-2)'}</M> 就是一条转移。
          </p>
          <p>
            DP 的工作量 = <strong>状态数 × 每个状态的转移数</strong>。它常把指数降成多项式，但不总是如此：状压 DP 的状态数仍是 <M>{'2^n'}</M>，只是比 <M>{'n!'}</M> 小得多。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">能用 DP 的三个前提</h2>
        <div className="prose">
          <p>前两条关系到<strong>对不对</strong>，缺一条答案就可能错；第三条只关系到<strong>快不快</strong>。</p>
        </div>
        <InfoBox kind="key" title="① 最优子结构">
          固定最后一步的决策之后，大问题的最优解里，剩下的部分必须是对应子问题的<strong>最优解</strong>。通常用替换来证明：如果剩下的部分不是最优，把它换成更优的，整体会更好，与「整体已是最优」矛盾。
          例如前 <M>{'i'}</M> 件物品、容量 <M>{'j'}</M> 的背包，若最优方案取了第 <M>{'i'}</M> 件，其余物品必是「前 <M>{'i-1'}</M> 件、容量 <M>{'j-w_i'}</M>」的最优方案。替换要成立，有一个条件：<strong>换进来的子解不会和其余部分冲突</strong>。
        </InfoBox>
        <InfoBox kind="key" title="② 无后效性">
          状态一旦确定，<strong>以后能做哪些决策、各有多少收益，都只由这个状态决定</strong>，与经过哪条路到达它无关。所以只需记住每个状态的最优值，不必记历史。如果「怎么来的」会影响以后，就把那部分信息<strong>补进状态</strong>。
        </InfoBox>
        <InfoBox kind="key" title="③ 重叠子问题">
          同一个子问题会被<strong>多次用到</strong>，记下答案才省时间。没有重叠，算法照样正确，只是记忆没有用处，就成了普通的分治，例如归并排序：左右两半互不相同。
        </InfoBox>
        <div className="prose">
          <p>
            <strong>反例：最长简单路。</strong>四个点连成正方形 <M>{'A-B-C-D-A'}</M>，每条边长 1，要求每个点最多经过一次。从 <M>{'A'}</M> 到 <M>{'C'}</M> 的最长路是 <M>{'A\\to B\\to C'}</M>，长 2。它的前半段 <M>{'A\\to B'}</M> 长 1，却<strong>不是</strong> <M>{'A'}</M> 到 <M>{'B'}</M> 的最长路：<M>{'A\\to D\\to C\\to B'}</M> 长 3。把长的那条换进来，再走到 <M>{'C'}</M>，<M>{'C'}</M> 就经过了两次，不合法。
          </p>
          <p>
            问题出在状态「现在在哪个点」漏了信息：以后能去哪里，还取决于<strong>哪些点已经走过</strong>。把走过的集合加进状态，前提重新成立，就是状压 DP 里的 <Link to="/part/g/tsp" style={{ color: 'var(--accent-2)' }}>集合状压 / TSP</Link>，代价是状态数变成 <M>{'2^n\\cdot n'}</M>。求<strong>最短</strong>路就没有这个麻烦：边权非负时，最短路里绕圈没有好处，换进更短的一段不会变差。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">解一道 DP，就这五步</h2>
        <div className="prose">
          <p>先把下面五件事写清楚，再动手写循环：</p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>定状态。</b>用一句话写出 <M>{'dp[\\cdots]'}</M> 的含义，写明范围，也写明是「恰好」还是「不超过」。例：<M>{'dp[i]'}</M> 是<strong>以第 <M>{'i'}</M> 个数结尾</strong>的最长上升子序列的长度。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>写转移。</b>盯住<strong>最后一步决策</strong>：有哪几种可能？每一种去掉最后一步，剩下的是哪个更小的状态？求最优时要<strong>不漏</strong>，计数时还要<strong>不重</strong>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>定边界与初值。</b>最小的子问题直接写出答案。到不了的状态，求最大填 <M>{'-\\infty'}</M>，求最小填 <M>{'+\\infty'}</M>，计数填 <M>{'0'}</M>。计数的起点通常填 <M>{'1'}</M>：什么都不做也是一种方案。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>定递推顺序。</b>算 <M>{'dp[x]'}</M> 之前，它依赖的状态<strong>都要先算好</strong>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">5</span>
            <div className="step__b">
              <b>取答案。</b>答案未必在最后一格。最长上升子序列可以在任何位置结尾，所以答案是 <M>{'\\max_i dp[i]'}</M>。
            </div>
          </div>
        </div>
        <div className="prose">
          <p>
            <strong>写代码前先估算。</strong>粗略按每秒 <M>{'10^8'}</M> 次简单运算，看「状态数 × 转移数」是否承受得住：<M>{'n\\le 20'}</M> 可以有 <M>{'2^n'}</M> 级的状态；<M>{'n\\le 500'}</M> 时 <M>{'O(n^3)'}</M> 约 <M>{'1.25\\times10^8'}</M>；<M>{'n\\le 5000'}</M> 时 <M>{'O(n^2)'}</M> 约 <M>{'2.5\\times10^7'}</M>；到了 <M>{'n\\le 10^5'}</M> 以上，只能用 <M>{'O(n)'}</M> 或 <M>{'O(n\\log n)'}</M>。
            内存也要算：<M>{'5000\\times5000'}</M> 的 <code>int</code> 数组约 95 MB，换成 <code>long long</code> 就要翻倍。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态：DP 的核心</h2>
        <div className="prose">
          <p>
            先问：做到一半时，<strong>有哪几样东西在变</strong>，而且会影响以后？每样就是一维。
            背包是「考虑到第几件」和「容量上限」，所以是 <M>{'f[i][j]'}</M>；区间 DP 是「左端点」和「右端点」，所以是 <M>{'f[l][r]'}</M>；
            树形 DP 是「以谁为根的子树」和「根选没选」，所以是 <M>{'f[u][0/1]'}</M>。
          </p>
          <p>
            状态要<strong>刚好够用</strong>。少一维，会漏掉影响以后的信息，结果出错；多一维，结果仍然正确，但更慢、更占内存。检查的办法是：找两种不同的历史，让它们落到同一个状态，看以后的选择和收益是否<strong>完全相同</strong>。若不同，就把造成差别的信息加进去，例如上一步选了什么，或用一个整数表示的集合。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">转移：从子问题推当前</h2>
        <div className="prose">
          <p>求最优时，枚举<strong>最后一步</strong>的所有可能，在对应的更小状态上加上这一步的代价，再取最好的（<M>{'\\text{opt}'}</M> 是 <M>{'\\max'}</M> 或 <M>{'\\min'}</M>）：</p>
          <MB>{'dp[s]=\\operatorname*{opt}_{s\'\\to s}\\big(\\,dp[s\']+cost(s\'\\to s)\\,\\big)'}</MB>
          <p>计数时，没有代价可加，把各种来路的方案数相加：</p>
          <MB>{'cnt[s]=\\sum_{s\'\\to s} cnt[s\']'}</MB>
          <p>
            两者形状相同，要求不同。求最优时，同一个方案被考虑两次没有影响；计数时，每个方案必须<strong>恰好对应一条来路</strong>，否则会重复。例如用面值 1 和 2 凑 3，按「最后一枚是几」来数，会把 <M>{'1+2'}</M> 和 <M>{'2+1'}</M> 算成两种；若不计次序，就要按面值一种一种地处理。
          </p>
          <p>
            上面的式子里，每个决策只剩下一个更小的状态。有的决策会把问题<strong>拆成几份</strong>：区间 DP 在分割点拆成左右两段，树形 DP 要合并所有孩子。这时把几个子状态合在一起，再比较各个决策。求最优时通常把它们相加：
          </p>
          <MB>{'dp[s]=\\operatorname*{opt}_{d}\\Big(\\,cost(s,d)+\\sum_{t\\in sub(s,d)}dp[t]\\,\\Big)'}</MB>
          <p>
            <M>{'d'}</M> 是一种决策，<M>{'sub(s,d)'}</M> 是它拆出来的子状态。计数时，几份互不影响，方案数就<strong>相乘</strong>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">递推顺序：先算谁</h2>
        <div className="prose">
          <p>
            把每个状态看成一个点，每条转移 <M>{'s\'\\to s'}</M> 看成一条有向边。DP 要算得出来，这张图就<strong>不能有环</strong>；没有环的有向图叫 DAG。正确的递推顺序就是它的一个<strong>拓扑序</strong>：每条边都从先算的点指向后算的点。如果有环，比如最短路问题里可以来回走，就不能直接填表，要改用最短路算法，或者加一维（例如「走了几步」）把环拆开。
          </p>
          <p>
            证明 DP 正确，也沿着这个顺序：先说明边界正确，再假设 <M>{'s'}</M> 依赖的状态都正确，由「转移不漏」和「最优子结构」推出 <M>{'dp[s]'}</M> 正确。这就是<strong>数学归纳法</strong>。常见的顺序有三种：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">→</span>
            <div className="step__b">
              <b>按维度递推。</b>线性 DP 按下标从小到大；区间 DP 按<strong>区间长度</strong>从短到长，因为长区间由更短的区间拼成。
            </div>
          </div>
          <div className="step">
            <span className="step__n">↑</span>
            <div className="step__b">
              <b>后序遍历。</b>树形 DP 自底向上，先算完所有孩子，再合并到父亲。
            </div>
          </div>
          <div className="step">
            <span className="step__n">↺</span>
            <div className="step__b">
              <b>记忆化搜索。</b>写成递归，算过就存起来。需要哪个状态就先去算哪个，拓扑序由递归自动得到。
            </div>
          </div>
        </div>
        <div className="prose">
          <p>
            下面的程序直接在一张 DAG 上做 DP：每个点是一个状态，每条边是一条转移，边上的数是收益，求收益之和最大的一条路线。
          </p>
        </div>
        <CodeBlock title="记忆化搜索 · DAG 上的最长路" code={CODE_MEMO} />
        <InfoBox kind="key" title="递推还是记忆化">
          两种写法的状态含义和转移完全相同。<strong>递推</strong>要自己安排顺序，会算到所有状态，但没有递归开销，也便于压缩空间。<strong>记忆化</strong>只算真正用到的状态，顺序难安排、或很多状态到不了时更好写；代价是函数调用较慢，层数太深时可能<strong>爆栈</strong>，也很难压缩空间。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">空间优化：把一维滚掉</h2>
        <div className="prose">
          <p>
            如果 <M>{'dp[i][\\cdot]'}</M> 只依赖 <M>{'dp[i-1][\\cdot]'}</M>，更早的行就不必保留。留两行轮流用叫<strong>滚动数组</strong>；有时一行就够，<strong>直接在原处更新</strong>。空间从 <M>{'O(nm)'}</M> 降到 <M>{'O(m)'}</M>，时间不变。
          </p>
          <p>
            代价是中间的行没有了，<strong>不能再从终点往回还原方案</strong>。需要输出方案时，保留完整的表，或者另外记下每个状态的决策。
          </p>
        </div>
        <CodeBlock title="一维数组 · 01 背包" code={CODE_ROLL} />
        <InfoBox kind="warn" title="循环方向决定读到新值还是旧值">
          只留一行时，<M>{'f[j-w]'}</M> 可能是上一件物品留下的旧值，也可能是本件刚写入的新值。01 背包每件最多取一次，必须读旧值，所以容量<strong>从大到小</strong>。
          完全背包每件可以取多次，正好要读新值，所以<strong>从小到大</strong>。方向写反不会报错，只会悄悄变成另一道题。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">调试与常见陷阱</h2>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>先手算一个小例子。</b>取 <M>{'n=3'}</M> 左右的数据，把整张表打印出来逐格对照。找到<strong>第一个出错的格子</strong>：它依赖的格子都对，错的就是这一格的转移或边界。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>对拍。</b>另写一个一定正确的暴力程序，用大量随机的小数据比较两边的输出。数据小，才容易碰到边界，也便于手算。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>检查初值与边界。</b>「恰好装满」却把所有格子都填 <M>{'0'}</M>，会把没装满的方案也算进来；计数漏了起点的 <M>{'1'}</M>，结果全是 0。还要试 <M>{'n=1'}</M>、容量为 0、答案不存在这些情形。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>检查溢出与越界。</b>方案数和代价之和容易超出 <code>int</code>，改用 <code>long long</code>。要取模就每次相加后都取。从 <M>{'+\\infty'}</M> 转移前先判断，避免「无穷大加一个数」溢出。下标 <M>{'j-w'}</M> 要保证不小于 0。
            </div>
          </div>
        </div>
      </section>

      <AnimatedContent>
        <section className="lesson">
          <h2 className="section-title">七大家族速览</h2>
          <div className="prose">
            <p>每个家族对应一种<strong>常见的状态设计</strong>。先认出题目属于哪一类，再用那一类的状态作起点：</p>
          </div>
          <div className="about-parts" style={{ marginTop: 'var(--sp-5)' }}>
            {PARTS.map((p) => (
              <Link
                to={`/part/${p.id}`}
                key={p.id}
                className="about-part"
                style={{ ['--pg']: `var(--grad-${p.id})` } as CSSProperties}
              >
                <span className="about-part__code">{p.code}</span>
                <span className="about-part__title">{p.title}</span>
                <span className="about-part__n">{p.types.length}</span>
              </Link>
            ))}
          </div>
        </section>
      </AnimatedContent>

      <nav className="type-nav type-nav--single">
        <Link to="/part/a/01" className="next">
          <span className="dir">从第一课开始</span>
          <span className="nm">
            01 背包 <ArrowRight size={22} aria-hidden="true" />
          </span>
        </Link>
      </nav>
    </article>
  )
}
