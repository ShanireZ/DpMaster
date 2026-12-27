import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import TreeKnapsackDemo from '../../components/demos/treedp/TreeKnapsackDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { TreeKnapDepFigure, PostorderFigure, VirtualRootFigure } from './TreeArt'

const CODE_P2015 = `
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

const int N = 105;
struct E
{
    int to, w;
};
vector<E> g[N];               // 带边权（苹果数）的邻接表
int f[N][N];                  // f[u][j]：u 子树里恰好保留 j 条边的最大苹果数
int sz[N];                    // sz[u]：u 子树里已经并入的边数
int Q;

void dfs(int u, int fa)
{
    for (E e : g[u])
    {
        int v = e.to;
        if (v == fa) continue;
        dfs(v, u);
        int most = sz[v] + 1;                        // 这一组最多：连边 + v 子树里的边
        for (int j = min(sz[u] + most, Q); j >= 1; j--)          // ★容量倒序
        {
            // 给 v 分 t 条，其余 j-t 条不能超过之前已有的 sz[u] 条
            for (int t = max(1, j - sz[u]); t <= min(j, most); t++)
                f[u][j] = max(f[u][j], f[u][j - t] + f[v][t - 1] + e.w);
        }
        sz[u] += most;
    }
}

int main()
{
    int n;
    cin >> n >> Q;
    for (int i = 1; i < n; i++)
    {
        int a, b, w;
        cin >> a >> b >> w;
        g[a].push_back({b, w});
        g[b].push_back({a, w});
    }

    dfs(1, 0);
    cout << f[1][Q] << endl;
    return 0;
}`

const CODE_P2014 = `
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

const int N = 305;
vector<int> g[N];             // g[u]：以 u 为先修课的那些课
int s[N];                     // s[i]：第 i 门课的学分
int f[N][N];                  // f[u][j]：在 u 子树里选 j 门（必含 u）的最大学分
int sz[N];                    // sz[u]：u 子树里已经并入的点数
int m;

void dfs(int u)
{
    sz[u] = 1;
    f[u][1] = s[u];           // 要选 u 子树里的课，必须先选 u
    for (int v : g[u])
    {
        dfs(v);
        for (int j = min(m + 1, sz[u] + sz[v]); j >= 2; j--)     // ★容量倒序
        {
            // 给 v 分 k 门；u 至少留 1 门给自己，所以 k 不超过 j-1
            for (int k = max(1, j - sz[u]); k <= min(sz[v], j - 1); k++)
                f[u][j] = max(f[u][j], f[u][j - k] + f[v][k]);
        }
        sz[u] += sz[v];
    }
}

int main()
{
    int n;
    cin >> n >> m;
    for (int i = 1; i <= n; i++)
    {
        int fa;
        cin >> fa >> s[i];
        g[fa].push_back(i);   // fa 为 0 表示没有先修课，直接挂到虚根 0 下
    }

    dfs(0);
    cout << f[0][m + 1] << endl;   // m 门真课，加上虚根占的 1 个名额
    return 0;
}`

export default function TreeKnapsack() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">当「选子必先选父」遇上容量限制</h2>
        <div className="prose">
          <p>
            上一课只问每个点选不选。很多问题还带一个<strong>预算</strong>：一棵苹果树，每条树枝上有若干苹果，
            只能<strong>保留 <M>{'Q'}</M> 条树枝</strong>。而且要留一条枝，从树根通向它的每一条枝都必须留下，否则它就掉下来了。问最多能保留多少苹果？
          </p>
          <p>
            预算有限、有取有舍，这是背包；「留下面的枝必须先留上面的枝」是<strong>依赖</strong>。两者合起来叫<strong>树上背包</strong>。
          </p>
          <p>
            状态要在节点之外再加一维容量：<M>{'f[u][j]'}</M> 表示在 <M>{'u'}</M> 的子树里<strong>恰好保留 <M>{'j'}</M> 条边</strong>、
            且这些边都与 <M>{'u'}</M> 连通时的最大苹果数。<M>{'f[u][0]=0'}</M>，答案是 <M>{'f[root][Q]'}</M>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="f/knapsack/tables" label="每个节点一张小背包表，从下往上并"><PostorderFigure /></Diagram>
          <figcaption className="figure__cap">
            仍按后序：先算好每个孩子的整张表 <M>{'f[c][\\cdot]'}</M>，父亲再把孩子一个一个并进来。
          </figcaption>
        </figure>
      </section>

      <section className="lesson">
        <h2 className="section-title">把每个孩子当成一「组」物品</h2>
        <div className="prose">
          <p>
            合并的办法是<strong>把每个孩子看成分组背包里的一「组」</strong>：给孩子 <M>{'c'}</M> 分 <M>{'t'}</M> 条边，<M>{'t'}</M> 取不同的值，就是组里不同的物品，每组至多选一件。
          </p>
          <p>
            给孩子 <M>{'c'}</M> 分到 <M>{'t\\ge1'}</M> 条边时，第 <strong>1 条</strong>必须用来接通「u 到 c 的边」，得到边权 <M>{'w_{u,c}'}</M>；
            剩下 <M>{'t-1'}</M> 条留在 c 的子树内部，最优值是 <M>{'f[c][t-1]'}</M>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="f/knapsack/bridge" label="选孩子的子树，先花一条枝接通它"><TreeKnapDepFigure /></Diagram>
          <figcaption className="figure__cap">
            想用孩子 c 子树里的任何一条枝，都要先花 1 条容量接通它。依赖就体现在这一条上。
          </figcaption>
        </figure>
        <div className="prose">
          <p>父亲逐个并入孩子，<M>{'j'}</M> 从大到小更新：</p>
          <MB>{'f[u][j]=\\max\\Big(f[u][j],\\ \\max_{1\\le t\\le j}\\big(f[u][j-t]+w_{u,c}+f[c][t-1]\\big)\\Big)'}</MB>
          <p>
            括号里第一项表示一条也不分给 c。<M>{'j'}</M> 从大到小，右边的 <M>{'f[u][j-t]'}</M> 就还是<strong>并入 c 之前</strong>的旧值，同一个孩子不会被取两次。
          </p>
          <p>
            <strong>为什么正确。</strong>一种保留方案在 u 处被唯一地拆开：每个孩子分到多少条边是确定的。各孩子的子树互不相干，所以在条数固定时，每棵子树各取最优，总和就最优。
            <M>{'t'}</M> 取遍所有可能，方案没有遗漏；<M>{'t'}</M> 从 1 起步，也不会出现「没接通就用了下面的枝」的非法方案。
          </p>
        </div>
        <InfoBox kind="key" title="本质">
          树上背包 = 每个节点一次<strong>分组背包</strong>，每个孩子是一组，组内的物品是「分给它多少容量」。
          依赖不用额外判断，它已经写进了 <M>{'t\\ge1'}</M> 时必付的那条连边。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            根 <M>{'1'}</M> 有两个孩子 <M>{'2'}</M>（连边 2 个苹果）、<M>{'3'}</M>（连边 5 个）；<M>{'2'}</M> 再带两片叶 <M>{'4'}</M>（连边 3 个）、<M>{'5'}</M>（连边 4 个）。保留 <M>{'Q=3'}</M> 条边：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>叶子 4、5、3</b> 的子树里没有边，表里只有一格：<M>{'f[\\cdot][0]=0'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>节点 2。</b>并入 4：<M>{'f[2][1]=3+f[4][0]=3'}</M>。再并入 5：<M>{'f[2][2]=f[2][1]+4+f[5][0]=7'}</M>，<M>{'f[2][1]=\\max(3,\\,4)=4'}</M>。得 <M>{'f[2]=[0,4,7]'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>根 1 并入 2。</b>分给它 <M>{'t'}</M> 条，得 <M>{'2+f[2][t-1]'}</M>，所以 <M>{'f[1]=[0,2,6,9]'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>根 1 并入 3。</b>孩子 3 是叶子，只能给 1 条，得 5。<M>{'f[1][3]=\\max(9,\\,6+5)=11'}</M>，<M>{'f[1][2]=\\max(6,\\,2+5)=7'}</M>，<M>{'f[1][1]=\\max(2,\\,5)=5'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">✓</span>
            <div className="step__b">
              <b>答案</b> <M>{'f[1][3]=11'}</M>。留下的是 1–3（5 个）、1–2（2 个）、2–5（4 个），共 3 条边，<M>{'5+2+4=11'}</M>。
            </div>
          </div>
        </div>
        <div className="prose">
          <p>
            <strong>怎样找回留了哪些枝？</strong>并入孩子 <M>{'c'}</M> 时，另外记下 <M>{'\\mathrm{pick}[c][j]'}</M>：<M>{'f[u][j]'}</M> 取到最大时，分给 <M>{'c'}</M> 几条。
            最后从根和 <M>{'j=Q'}</M> 开始，按<strong>与并入相反的次序</strong>看每个孩子：<M>{'t=\\mathrm{pick}[c][j]'}</M>，若 <M>{'t\\ge1'}</M>，就留下通向 <M>{'c'}</M> 的枝，带着 <M>{'t-1'}</M> 进入 <M>{'c'}</M>；然后 <M>{'j'}</M> 减去 <M>{'t'}</M>，再看前一个孩子。
            上例从 <M>{'j=3'}</M> 开始：先看孩子 3，<M>{'t=1'}</M>，剩 2 条；再看孩子 2，<M>{'t=2'}</M>，留下 1–2，带着 1 条进入节点 2，那里留下的是 2–5。
          </p>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示画出这棵苹果树，点任意节点看它的<strong>小背包表 <M>{'f[u][j]'}</M></strong>。改每条枝上的苹果，或改保留的枝数 <M>{'Q'}</M>，所有表都会重算。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">每个节点一张小背包表</h2>
        <TreeKnapsackDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">为什么总复杂度是平方，而不是立方</h2>
        <div className="prose">
          <p>
            每次合并有 <M>{'j'}</M>、<M>{'t'}</M> 两层循环，节点又有 <M>{'n'}</M> 个，看上去是 <M>{'O(n^3)'}</M>。
            但只要<strong>两层循环都卡在实际大小之内</strong>，总和就是 <M>{'O(n^2)'}</M>。
          </p>
          <p>
            设合并时左边已有 <M>{'a'}</M> 个点（u 和先前并入的子树），新孩子的子树有 <M>{'b'}</M> 个点，合并的代价与 <M>{'a\\cdot b'}</M> 同阶。
            <M>{'a\\cdot b'}</M> 正好是「左边取一个点、右边取一个点」的点对数。
            任意一对点只在它们的<strong>最近公共祖先</strong>处被分在两边一次，所以所有合并的代价加起来，不超过全树的点对数 <M>{'n(n-1)/2'}</M>。
          </p>
          <p>
            容量上限为 <M>{'k'}</M> 时还能更小，是 <M>{'O(nk)'}</M>。把点按 DFS 进入的次序编号，左边的点恰好是紧挨在右边之前的一段。
            这时合并的代价是 <M>{'\\min(a,k)\\cdot\\min(b,k)'}</M>，相当于只配对左边的最后至多 <M>{'k'}</M> 个点与右边的最前至多 <M>{'k'}</M> 个点。
            每对的编号相差小于 <M>{'2k'}</M>，每对点又只配一次，所以总数小于 <M>{'2nk'}</M>。
          </p>
          <p>
            下界也不能省。若 <M>{'t'}</M> 总是从 1 开始，<M>{'j-t'}</M> 会超过左边已有的边数，白算许多不存在的格子；在一条链上，总代价会退化成 <M>{'O(n^3)'}</M>。
            空间上，每个点一张表，共 <M>{'O(nk)'}</M>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">依赖成森林：接一个虚根</h2>
        <div className="prose">
          <p>
            再看「选课」：<M>{'n'}</M> 门课，有的课要<strong>先修另一门</strong>才能选，没有先修课的可以直接选。选 <M>{'m'}</M> 门，使学分最大。
            先修关系画出来是一片<strong>森林</strong>，没有统一的根。
          </p>
          <p>
            办法是<strong>造一个虚根 <M>{'0'}</M></strong>，学分为 0，把每棵树的根都挂到它下面，森林就成了一棵树。
            这里学分在点上，所以 <M>{'f[u][j]'}</M> 改为在 u 的子树里选 <M>{'j'}</M> 个<strong>点</strong>且必选 u，初值 <M>{'f[u][1]=s_u'}</M>。
            虚根也占一个名额，选 <M>{'m'}</M> 门真课等于选 <M>{'m+1'}</M> 个点，答案读 <M>{'f[0][m+1]'}</M>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="f/knapsack/forest" label="三棵树挂到同一个虚根 0 下"><VirtualRootFigure /></Diagram>
          <figcaption className="figure__cap">
            三棵依赖树的根都挂到<strong>虚根 0</strong> 下面，森林就成了一棵树，可以直接做树上背包。
          </figcaption>
        </figure>
        <InfoBox kind="warn" title="易错点">
          <strong>虚根的 +1</strong>：容量上界和答案下标都是 <M>{'m+1'}</M>，漏掉就只选了 <M>{'m-1'}</M> 门真课。
          <strong>负权</strong>：上面的代码让不存在的格子保持 0，只因为权值不为负才安全。权值可能为负时（如「有线电视网」），除已知的初值外，都要设为 <M>{'-\\infty'}</M>，否则会把凑不出来的方案当成收益 0。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P2015" name="二叉苹果树" src="洛谷原生" diff="普及+/提高-">
          <Field k="题意">
            一棵有 <M>{'n'}</M> 个节点的<strong>二叉</strong>苹果树，1 号是根，每条枝上有若干苹果。只保留 <M>{'Q'}</M> 条枝，保留的枝必须与根连通，求最多保留多少苹果。
          </Field>
          <Field k="对应关系">
            <M>{'f[u][j]'}</M> 是 u 子树里恰好保留 j 条边的最大苹果数。每个点至多两个孩子，但代码没有用到这个限制，对任意树都成立。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[u][j]=\\max_t(f[u][j-t]+w_{u,c}+f[c][t-1])'}</M>；时间 <M>{'O(nQ)'}</M>，空间 <M>{'O(nQ)'}</M>。
          </Field>
          <Field k="参考代码（边权分组背包）">
            <CodeBlock code={CODE_P2015} luogu="P2015" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P2014" name="[CTSC1997] 选课" src="CTSC 1997" diff="普及+/提高-">
          <Field k="题意">
            <M>{'n'}</M> 门课，每门有学分，至多有一门直接先修课（0 表示没有）。选 <M>{'m'}</M> 门使学分最大，选一门课之前必须选它的先修课。
          </Field>
          <Field k="为什么选它">
            它比上一题多两点：依赖关系是<strong>森林</strong>，要接虚根；容量按<strong>点</strong>计，而不是按边计。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[u][j]=\\max_k(f[u][j-k]+f[c][k])'}</M>，共选 <M>{'m+1'}</M> 个点（含虚根）；时间、空间都是 <M>{'O(nm)'}</M>。
          </Field>
          <Field k="参考代码（虚根 + 点数背包）">
            <CodeBlock code={CODE_P2014} luogu="P2014" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise pid="P1273" name="[CHCI 2002 Final Exam #2] 有线电视网" hint="叶子是用户，愿意付费；每条边有转播成本。f[u][j] 是 u 子树里服务 j 个用户的最大净收益，可能为负，初值要设成 −∞。答案是使 f[1][j] ≥ 0 的最大 j。" />
        <Exercise pid="P3177" name="[HAOI2015] 树上染色" hint="拔高：染 k 个黑点，使同色点对的距离之和最大。一条边会被两端分居两侧的同色点对各经过一次，所以可以逐条边算贡献。f[u][j] 表示 u 子树里有 j 个黑点；若孩子 c 的子树有 sz 个点、t 个黑点，边 u–c 的贡献是边权 × [t(k−t) + (sz−t)(n−k−sz+t)]，前一项是黑点对，后一项是白点对。" />
        <Exercise pid="P1064" name="[NOIP 2006 提高组] 金明的预算方案" hint="每个主件至多带两个附件，依赖只有一层。可以把「主件 + 附件的子集」列成一组物品做分组背包，相当于深度为 1 的树上背包。" />
      </section>

    </>
  )
}
