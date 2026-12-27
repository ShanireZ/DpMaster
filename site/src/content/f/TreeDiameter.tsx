import { Link } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import DiameterDemo from '../../components/demos/treedp/DiameterDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { DiameterFigure, PostorderFigure, CentroidFigure } from './TreeArt'

const CODE_P1099 = `
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

const int N = 305;
struct E
{
    int to, w;
};
int n, s;
vector<E> g[N];
int dep[N];                   // 到根的距离
int down[N], son[N];          // 向下最长链的长度、它走向哪个孩子
int diam = -1, peak, side; // 直径长度、它的最高点、次长链走向的孩子
bool onPath[N];

void dfs(int u, int fa)
{
    int best1 = 0, best2 = 0, to2 = 0;
    for (E e : g[u])
    {
        if (e.to == fa) continue;
        dep[e.to] = dep[u] + e.w;
        dfs(e.to, u);
        int chain = down[e.to] + e.w;        // 孩子链 + 连它的边
        if (chain > best1)
        {
            best2 = best1;                   // 原来的最长退为次长
            to2 = son[u];
            best1 = chain;
            son[u] = e.to;
        }
        else if (chain > best2)
        {
            best2 = chain;
            to2 = e.to;
        }
    }
    down[u] = best1;
    if (best1 + best2 > diam)                // ★以 u 为最高点的最长路径
    {
        diam = best1 + best2;
        peak = u;
        side = to2;
    }
}

int reach(int u, int fa)      // 从 u 出发、不经过直径上的点，最远能走多远
{
    int far = 0;
    for (E e : g[u])
    {
        if (e.to == fa || onPath[e.to]) continue;
        far = max(far, reach(e.to, u) + e.w);
    }
    return far;
}

int main()
{
    cin >> n >> s;
    for (int i = 1; i < n; i++)
    {
        int a, b, w;
        cin >> a >> b >> w;
        g[a].push_back({b, w});
        g[b].push_back({a, w});
    }
    dfs(1, 0);

    // 沿 son 还原直径：次长链（倒过来）+ 最高点 + 最长链
    vector<int> path;
    for (int x = side; x != 0; x = son[x]) path.push_back(x);
    reverse(path.begin(), path.end());
    for (int x = peak; x != 0; x = son[x]) path.push_back(x);

    int m = path.size(), branch = 0;
    vector<int> d(m);                        // d[i]：path[i] 到左端点的距离
    for (int i = 1; i < m; i++)
        d[i] = d[i - 1] + abs(dep[path[i]] - dep[path[i - 1]]);
    for (int x : path) onPath[x] = true;
    for (int x : path) branch = max(branch, reach(x, 0));    // 直径外最长的分支

    int ans = diam;
    for (int i = 0, j = 0; i < m; i++)       // 核是 path[i..j]，尽量取长
    {
        while (j + 1 < m && d[j + 1] - d[i] <= s) j++;
        ans = min(ans, max(branch, max(d[i], diam - d[j])));
    }
    cout << ans << endl;
    return 0;
}`

const CODE_P1122 = `
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

const int N = 16005;
vector<int> g[N];
int w[N];                     // 点权（可正可负）
int f[N];                     // f[u]：以 u 为最高点的连通块的最大权值和
int ans;

void dfs(int u, int fa)
{
    f[u] = w[u];              // u 必须在块里
    for (int v : g[u])
    {
        if (v == fa) continue;
        dfs(v, u);
        if (f[v] > 0) f[u] += f[v];      // ★孩子块为正才接上
    }
    ans = max(ans, f[u]);
}

int main()
{
    int n;
    cin >> n;
    for (int i = 1; i <= n; i++)
        cin >> w[i];
    for (int i = 1; i < n; i++)
    {
        int a, b;
        cin >> a >> b;
        g[a].push_back(b);
        g[b].push_back(a);
    }

    ans = w[1];               // 至少保留一个点，初值不能是 0
    dfs(1, 0);
    cout << ans << endl;
    return 0;
}`

export default function TreeDiameter() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">树里最长的那条路，怎么一遍找出来</h2>
        <div className="prose">
          <p>
            树的<strong>直径</strong>是任意两点之间最长的那条路径。枚举所有点对，至少要 <M>{'O(n^2)'}</M>，<M>{'n=10^5'}</M> 时太慢。
            最长路径不一定经过根，也不知道会在哪里拐弯，所以要找一个办法把所有路径分类。
          </p>
          <p>
            先任选一个点当根。<strong>每条路径都恰好有一个「最高点」</strong>，也就是路径上深度最小的点：从一端先往上走，到最高点后再往下走。
          </p>
          <p>
            于是按最高点 <M>{'u'}</M> 分类：以 <M>{'u'}</M> 为最高点的最长路径，由通向<strong>两个不同孩子</strong>的两条最长向下链拼成。
            对所有 <M>{'u'}</M> 取最大值，就是直径。每条路径只属于一个最高点，所以没有遗漏。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="f/diameter/ridge" label="过 u 的最长路径由两条最深的孩子链拼成"><DiameterFigure /></Diagram>
          <figcaption className="figure__cap">
            以 u 为最高点的最长路径 = <strong>最深孩子链 + 次深孩子链</strong>。
          </figcaption>
        </figure>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态：向下最长链 down[u]</h2>
        <div className="prose">
          <p>
            <M>{'down[u]'}</M> 表示从 u 出发、一路向下走的最长链的长度，允许停在 u，长度为 0。它由孩子推出：
          </p>
          <MB>{'down[u]=\\max\\Big(0,\\ \\max_{c\\in son(u)}\\big(down[c]+w_{u,c}\\big)\\Big)'}</MB>
          <p>
            遍历孩子时，顺手记下 <M>{'down[c]+w_{u,c}'}</M> 的<strong>最大值 <M>{'best_1'}</M> 与次大值 <M>{'best_2'}</M></strong>，没有就记 0：
          </p>
          <MB>{'down[u]=best_1,\\qquad through[u]=best_1+best_2,\\qquad diam=\\max_u\\, through[u]'}</MB>
          <p>
            两条链必须来自<strong>不同的孩子</strong>。如果来自同一个孩子，就要把连它的边走两遍，不再是一条路径。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="f/diameter/best" label="孩子的链先算好，父亲留最大和次大两条"><PostorderFigure /></Diagram>
          <figcaption className="figure__cap">
            后序遍历：孩子的链先算好，父亲在合并时留下最大和次大两条，当场更新全局答案。
          </figcaption>
        </figure>
        <InfoBox kind="key" title="本质">
          按最高点分类，每个点只在合并孩子时结算一次，一遍后序 DFS 就得到直径，时间、空间都是 <M>{'O(n)'}</M>。
          注意两个量的分工：<M>{'down'}</M> 只含一条链，因为它还要被父亲往上接；<M>{'through'}</M> 含两条链，只用来更新答案，不能传给父亲。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            这里换成<strong>点权</strong>版本：路径长度是经过的点权之和。做法相同，只是 u 自己的权要算一次：
            <M>{'down[u]=w_u+best_1'}</M>，<M>{'through[u]=w_u+best_1+best_2'}</M>，其中 <M>{'best_1,best_2'}</M> 是孩子 <M>{'down'}</M> 值的最大与次大。
          </p>
          <p>
            根 <M>{'1'}</M> 带 <M>{'2,3'}</M>；<M>{'2'}</M> 带 <M>{'4,5'}</M>；<M>{'3'}</M> 带 <M>{'6'}</M>。点权 <M>{'w=[2,3,4,5,1,6]'}</M>：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>叶子 4、5、6。</b> <M>{'down[4]=5,\\ down[5]=1,\\ down[6]=6'}</M>，叶子的链就是它自己。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>节点 2</b>（权 3）。孩子链 <M>{'5,1'}</M>：<M>{'down[2]=3+5=8'}</M>，<M>{'through[2]=3+5+1=9'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>节点 3</b>（权 4）。只有一条孩子链 <M>{'6'}</M>：<M>{'down[3]=through[3]=4+6=10'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>根 1</b>（权 2）。孩子链 <M>{'8,10'}</M>：<M>{'down[1]=2+10=12'}</M>，<M>{'through[1]=2+10+8=20'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">✓</span>
            <div className="step__b">
              <b>直径</b>是所有 <M>{'through'}</M> 的最大值 <M>{'20'}</M>，最高点是根 1，路径为 4→2→1→3→6。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示逐点算出 <M>{'down[u]'}</M>，最后标出整条直径和它的拐弯点。改点权，看直径与拐弯点怎样移动。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看直径在哪拐弯</h2>
        <DiameterDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">另一种求法：两遍 BFS，为什么要求边权非负</h2>
        <div className="prose">
          <p>
            还有一种常见做法：从任意点 <M>{'s'}</M> 出发找到最远点 <M>{'a'}</M>，再从 <M>{'a'}</M> 出发找到最远点 <M>{'b'}</M>，<M>{'a,b'}</M> 之间就是直径。
            边权非负时它是对的，关键是一条<strong>四点关系</strong>。
          </p>
          <p>
            任取四个点，把它们两两配对，有三种配法，每种算出两段距离之和。树上连接四个点的路径像字母 H，其中两种配法都要经过中间那一横两次，第三种不经过。
            所以边权非负时，<strong>三个和里最大的两个一定相等</strong>，任何一个都不会单独最大。
          </p>
          <p>
            设 <M>{'p,q'}</M> 是一条直径的两端。由四点关系，不妨设 <M>{'\\mathrm{dis}(s,a)+\\mathrm{dis}(p,q)\\le\\mathrm{dis}(s,p)+\\mathrm{dis}(a,q)'}</M>。
            <M>{'a'}</M> 离 <M>{'s'}</M> 最远，所以 <M>{'\\mathrm{dis}(s,p)\\le\\mathrm{dis}(s,a)'}</M>，两边消去便得 <M>{'\\mathrm{dis}(p,q)\\le\\mathrm{dis}(a,q)'}</M>。
            因此 <M>{'a'}</M> 也是某条直径的端点，第二遍找到的就是直径。用同样的办法还能证明：<strong>任何点的最远点，都可以取直径两端之一</strong>。
          </p>
          <p>
            <strong>有负边就会出错。</strong>设边 <M>{'1\\text{-}2'}</M> 长 2，<M>{'1\\text{-}3'}</M> 长 <M>{'-3'}</M>，<M>{'3\\text{-}4'}</M> 与 <M>{'3\\text{-}5'}</M> 都长 4。
            从 1 出发，最远的是 2（距离 2）；从 2 出发，最远只有 <M>{'2-3+4=3'}</M>。真正的直径是 4 到 5，长 8。
            树形 DP 按最高点逐一枚举，没有用到非负，仍能得到 <M>{'through[3]=4+4=8'}</M>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">把「链」换成「块」：最大子树和</h2>
        <div className="prose">
          <p>
            树上点权有正有负，求<strong>一个连通块</strong>，使权值和最大。连通块也恰好有一个最高点，同样可以按它分类。
            设 <M>{'f[u]'}</M> 是<strong>以 u 为最高点的连通块</strong>的最大权值和：
          </p>
          <MB>{'f[u]=w_u+\\sum_{c\\in son(u)}\\max\\big(0,\\ f[c]\\big)'}</MB>
          <p>
            每个孩子那一块，和为正就接上，否则不要。答案是 <M>{'\\max_u f[u]'}</M>。链在一个点至多接两个方向，所以只取最大的两条；连通块可以接任意多个方向，所以正的都要。
          </p>
        </div>
        <InfoBox kind="warn" title="易错点：负权不能一律截到 0">
          <M>{'f[u]'}</M> 必须含 <M>{'w_u'}</M>，哪怕它是负数；只有<strong>孩子的块</strong>才用 <M>{'\\max(0,\\cdot)'}</M> 决定接不接。
          题目要求至少保留一个点时，答案的初值也不能是 0，否则全是负权的树会错误地输出 0。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">重心：每一块都不超过一半</h2>
        <div className="prose">
          <p>
            删去点 <M>{'u'}</M>，树会散成几块：每个孩子的子树各一块，父亲方向一块，有 <M>{'n-sz[u]'}</M> 个点。使<strong>最大的一块最小</strong>的点叫<strong>重心</strong>。
            一遍 DFS 求出子树大小 <M>{'sz'}</M>，就能算出每个点的最大一块：
          </p>
          <MB>{'worst[u]=\\max\\Big(n-sz[u],\\ \\max_{c\\in son(u)}sz[c]\\Big)'}</MB>
        </div>
        <figure className="figure">
          <Diagram id="f/diameter/centroid" label="树的重心：删去后最大的一块最小"><CentroidFigure /></Diagram>
          <figcaption className="figure__cap">
            删去重心后，剩下的每一块都不超过总点数的一半。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>一定有点满足每块 ≤ n/2。</strong>从任意点出发，若某一块超过 <M>{'n/2'}</M>，就走进那一块。走过去之后，身后那一块不到 <M>{'n/2'}</M>，所以不会再走回来。
            点数有限，总会停下，停下的点就满足条件。
          </p>
          <p>
            <strong>重心至多两个，而且相邻。</strong>设 <M>{'u,v'}</M> 都满足条件。删去 <M>{'u'}</M> 后含 <M>{'v'}</M> 的一块记作 <M>{'B'}</M>，删去 <M>{'v'}</M> 后含 <M>{'u'}</M> 的一块记作 <M>{'A'}</M>。
            每个点至少属于其中一块，<M>{'u,v'}</M> 之间的点两块都属于，所以 <M>{'|A|+|B|\\ge n'}</M>。两块又都不超过 <M>{'n/2'}</M>，只能恰好各占一半，且 <M>{'u,v'}</M> 之间没有别的点。因此 <M>{'n'}</M> 为奇数时，重心只有一个。
          </p>
          <p>
            <strong>重心使距离和最小。</strong>从 <M>{'u'}</M> 走到相邻的 <M>{'v'}</M>，距离和变化 <M>{'n-2s'}</M>，<M>{'s'}</M> 是 <M>{'v'}</M> 那一侧的点数。
            从重心往外走，前方始终不超过 <M>{'n/2'}</M>，每一步都不会变小。推导见 <Link to="/part/e/basic" style={{ color: 'var(--accent-2)' }}>E 部分·换根基础模型</Link>。
          </p>
          <p>
            别把<strong>重心</strong>和<strong>中心</strong>弄混：中心使最远距离最小，落在直径的中间，与点数的分布无关。
            每个点的最远距离要用换根来求，见 <Link to="/part/e/center" style={{ color: 'var(--accent-2)' }}>E 部分·中心 / 偏心距</Link>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1099" name="[NOIP 2007 提高组] 树网的核" src="NOIP 2007 提高组" diff="提高">
          <Field k="题意">
            在带权树的某条<strong>直径</strong>上取一段长度不超过 <M>{'s'}</M> 的路径（「核」，可以只有一个点），使全树各点到它的<strong>最大距离最小</strong>，输出这个最小值。
          </Field>
          <Field k="还原直径">
            只求长度不够，还要知道直径经过哪些点。DFS 时记下最长链走向的孩子 <M>{'son[u]'}</M>、最高点，以及最高点处次长链走向的孩子，沿 <M>{'son'}</M> 往下走就能还原整条路径。
          </Field>
          <Field k="一段核的最大距离">
            它等于三项中最大的：核左端到直径左端的距离、核右端到直径右端的距离、直径外最长的分支。
            挂在核两侧的分支不会长于它的挂点到同侧端点的距离，否则直径还能更长，所以不必单独处理。
          </Field>
          <Field k="有好几条直径，用哪一条？">
            任选一条都行。两条直径总有公共部分，至少有同一个中点。设它们在点 <M>{'p'}</M> 分开，各自走到端点 <M>{'a'}</M> 和 <M>{'a\''}</M>，这两段一样长。
            核如果越过 <M>{'p'}</M> 伸向 <M>{'a'}</M>，点 <M>{'a\''}</M> 到核的距离仍然不小于 <M>{'\\mathrm{dis}(p,a\')'}</M>；把越过的部分剪掉，这一侧各点到 <M>{'p'}</M> 也不会更远。所以最优的核总能取在公共部分里，答案与选哪条直径无关。
          </Field>
          <Field k="转移 · 复杂度">
            求直径、求分支、滑动窗口各扫一遍，<M>{'O(n)'}</M>。
          </Field>
          <Field k="参考代码（一遍 DFS 还原直径 + 滑动窗口）">
            <CodeBlock code={CODE_P1099} luogu="P1099" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1122" name="最大子树和" src="洛谷原生" diff="普及">
          <Field k="题意">
            树上每点有一个「美丽值」（可负）。剪去一些枝后留下一个<strong>非空连通块</strong>，求块内美丽值之和的最大值。
          </Field>
          <Field k="为什么选它">
            同样按最高点分类，却没有第二维，也不用记前两名。与直径对照，能看清「链」与「块」在合并时的差别。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[u]=w_u+\\sum_c\\max(0,f[c])'}</M>，答案 <M>{'\\max_u f[u]'}</M>；<M>{'O(n)'}</M>。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P1122} luogu="P1122" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise pid="P1131" name="[ZJOI2007] 时态同步" hint="只能增加边长，使根到所有叶子的距离相等，求最小总增量。f[u] 是 u 到子树叶子的最长距离；每条孩子边补到与最长的一样长，把差值累加。" />
        <Exercise pid="P1364" name="医院设置" hint="带权重心：找一个点，使「人数 × 距离」之和最小。用子树人数判断哪一侧超过一半，再与 O(n²) 暴力对拍。" />
        <Exercise pid="P1122" name="最大子树和" hint="独立写一遍：f[u] 从 w[u] 开始（可以为负），孩子块为正才接，答案初值不能是 0。" />
      </section>

    </>
  )
}
