import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import RerootDistDemo from '../../components/demos/reroot/RerootDistDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { DistSetupFigure, CoefFigure, BruteFigure } from './RerootArt'

const CODE_P2986 = `
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;
typedef long long ll;

const int N = 100005;
struct E
{
    int to;
    ll w;
};
int n;
vector<E> g[N];
ll c[N];                      // c[u]：点 u 的牛数（点权）
ll sz[N];                     // sz[u]：子树内牛数之和，不是点数
ll W;                         // 总牛数
ll f[N];                      // f[u]：在 u 集合时的总路程

// 第一遍：后序求 sz，同时累加 f[1]；dep 是 u 到 1 的路长
void dfs1(int u, int fa, ll dep)
{
    sz[u] = c[u];
    f[1] += c[u] * dep;       // u 的每头牛都走 dep 到 1
    for (E e : g[u])
    {
        if (e.to == fa) continue;
        dfs1(e.to, u, dep + e.w);
        sz[u] += sz[e.to];
    }
}

// 第二遍：前序换根
void dfs2(int u, int fa)
{
    for (E e : g[u])
    {
        if (e.to == fa) continue;
        // ★v 那侧 sz[v] 头牛各近 w，其余 W - sz[v] 头牛各远 w
        f[e.to] = f[u] + e.w * (W - 2 * sz[e.to]);
        dfs2(e.to, u);
    }
}

int main()
{
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        cin >> c[i];
        W += c[i];
    }
    for (int i = 1; i < n; i++)
    {
        int a, b;
        ll w;
        cin >> a >> b >> w;
        g[a].push_back({b, w});
        g[b].push_back({a, w});
    }

    dfs1(1, 0, 0);
    dfs2(1, 0);

    cout << *min_element(f + 1, f + n + 1) << endl;
    return 0;
}`

const CODE_P1364 = `
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;
typedef long long ll;

const int N = 105;
int n;
ll c[N];                      // 该点居民数
vector<int> g[N];
ll sz[N], f[N], W;

void dfs1(int u, int fa, ll dep)
{
    sz[u] = c[u];
    f[1] += c[u] * dep;
    for (int v : g[u])
    {
        if (v == fa) continue;
        dfs1(v, u, dep + 1);  // 本题每条边长 1
        sz[u] += sz[v];
    }
}

void dfs2(int u, int fa)
{
    for (int v : g[u])
    {
        if (v == fa) continue;
        f[v] = f[u] + (W - 2 * sz[v]);
        dfs2(v, u);
    }
}

int main()
{
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        int l, r;
        cin >> c[i] >> l >> r;   // 居民数、左儿子、右儿子（0 表示没有）
        W += c[i];
        if (l)
        {
            g[i].push_back(l);
            g[l].push_back(i);
        }
        if (r)
        {
            g[i].push_back(r);
            g[r].push_back(i);
        }
    }

    dfs1(1, 0, 0);
    dfs2(1, 0);

    cout << *min_element(f + 1, f + n + 1) << endl;
    return 0;
}`

export default function RerootDistSum() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">从「无权」到「带权」的距离和</h2>
        <div className="prose">
          <p>
            上一课的距离和默认每条边长 1、每个点算 1 份。真实题目常常带<strong>两种权</strong>：
            <strong>点权</strong>（每个村庄人数不同、每个牧场牛数不同）与<strong>边权</strong>（路有长短）。
            目标变成选一个<strong>集合点</strong> <M>{'u'}</M>，使所有人赶来的总路程最小：
          </p>
          <MB>{'f[u]=\\sum_{x=1}^{n} c_x\\cdot \\mathrm{dis}(u,x)'}</MB>
          <p>
            其中 <M>{'c_x'}</M> 是点 <M>{'x'}</M> 的人数，<M>{'\\mathrm{dis}(u,x)'}</M> 是 <M>{'u'}</M> 到 <M>{'x'}</M> 路径上的边权之和。人数、路长都不为负。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="e/distsum/setup" label="带点权的树：每个村庄有人数，求集合点使总距离最小"><DistSetupFigure /></Diagram>
          <figcaption className="figure__cap">
            带点权的树：每个点标的 ×w 表示人数。集合点要让「人数 × 距离」的总和最小。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            朴素解仍是枚举每个点当集合点，各遍历一次树并累加，<M>{'O(n^2)'}</M>。
            换根的思路不变，只需把「点数」换成<strong>「点权和」</strong>，把「1 步」换成<strong>「边权 <M>{'w'}</M>」</strong>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="e/distsum/brute" label="暴力：每个点各自从头跑一遍，共 n 遍"><BruteFigure /></Diagram>
          <figcaption className="figure__cap">暴力：对每个集合点各算一遍加权总距离，n 遍合计 O(n²)，点多时跑不完。</figcaption>
        </figure>
      </section>

      <section className="lesson">
        <h2 className="section-title">换根的变化量：把「点数」换成「点权和」</h2>
        <div className="prose">
          <p>
            记 <M>{'W=\\sum_x c_x'}</M> 为<strong>总点权</strong>，<M>{'\\mathrm{sz}[u]'}</M> 改为 <strong>子树内的点权之和</strong>。
            第一遍后序求 <M>{'\\mathrm{sz}[u]=c_u+\\sum_{v\\in son(u)}\\mathrm{sz}[v]'}</M>，同时把每个点的 <M>{'c_x\\cdot\\mathrm{dis}(1,x)'}</M> 累加成起点 <M>{'f[1]'}</M>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="e/distsum/coef" label="秤的两边：换根后各近一段路的人，与各远一段路的人"><CoefFigure weighted /></Diagram>
          <figcaption className="figure__cap">
            根沿长 w 的边从 u 挪到 v：v 的子树内 sz[v] 个人各近 w，其余 W − sz[v] 个人各远 w。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            推导和上一课一样，剪断边 <M>{'(u,v)'}</M> 分成两块。<M>{'v'}</M> 这一块的每个人都不必再走这条边，各<strong>近了 <M>{'w'}</M></strong>，共有 <M>{'\\mathrm{sz}[v]'}</M> 人；
            另一块的每个人都要多走这条边，各<strong>远了 <M>{'w'}</M></strong>，共有 <M>{'W-\\mathrm{sz}[v]'}</M> 人。于是：
          </p>
          <MB>{'f[v]=f[u]+w\\cdot\\big(W-\\mathrm{sz}[v]\\big)-w\\cdot\\mathrm{sz}[v]=f[u]+w\\cdot\\big(W-2\\,\\mathrm{sz}[v]\\big)'}</MB>
          <p>
            令所有 <M>{'c_x=1'}</M>、<M>{'w=1'}</M>，则 <M>{'W=n'}</M>，方程就退回上一课的 <M>{'f[v]=f[u]+n-2\\,\\mathrm{sz}[v]'}</M>。只有点权或只有边权的题，也是它的特例。
          </p>
        </div>
        <InfoBox kind="key" title="本质">
          <M>{'f[v]=f[u]+w\\cdot(W-2\\,\\mathrm{sz}[v])'}</M> 里，<M>{'W'}</M> 是总人数，<M>{'\\mathrm{sz}[v]'}</M> 是会变近的人数，<M>{'w'}</M> 是每人变化的路程。
          把这三个量填对，无权、点权、边权共用同一份代码。
        </InfoBox>
        <div className="prose">
          <p>
            <strong>最优点由什么决定？</strong>边长为正时，<M>{'f[v]-f[u]'}</M> 的正负只看 <M>{'W-2\\,\\mathrm{sz}[v]'}</M>，与 <M>{'w'}</M> 无关：<strong>哪一侧的人超过一半，就该往哪一侧挪</strong>。
          </p>
          <p>
            假设在点 <M>{'u'}</M>，每条边另一侧的人数都不超过 <M>{'W/2'}</M>。从 <M>{'u'}</M> 往任何方向走，第一步不会更省。
            继续走，前方那一侧只会越来越小，仍不超过 <M>{'W/2'}</M>，所以每一步都不会更省。因此 <M>{'u'}</M> 就是全树最优点，它叫<strong>带权重心</strong>。
            改变边长只会改变最小值，不会改变最优点的位置。
          </p>
          <p>
            <strong>什么时候有多个最优点？</strong>当一条边两侧的人数<strong>恰好各占一半</strong>时，<M>{'W-2\\,\\mathrm{sz}[v]=0'}</M>，边的两端总路程相同。
            例如两个相邻的村庄各住 3 人，在哪一边集合，总路程都是 <M>{'3w'}</M>。若中间还隔着没有人住的点（<M>{'c_x=0'}</M>），这些点也同样最优。
            所以题目要求输出点的编号时，要看清并列时取哪一个。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            一条链 <M>{'1-2-3'}</M>，人数 <M>{'c=[1,1,4]'}</M>（点 3 住了 4 个人），边 <M>{'1\\text{-}2'}</M> 长 2，边 <M>{'2\\text{-}3'}</M> 长 3，总人数 <M>{'W=6'}</M>，固定根取 1：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>第一遍求 sz。</b><M>{'\\mathrm{sz}[3]=4,\\ \\mathrm{sz}[2]=1+4=5,\\ \\mathrm{sz}[1]=1+5=6=W'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>起点 f[1]。</b>三个点到 1 的距离是 <M>{'0,2,5'}</M>，<M>{'f[1]=1\\times0+1\\times2+4\\times5=22'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>换根 1→2。</b>变化量 <M>{'2\\times(6-2\\times5)=-8'}</M>，<M>{'f[2]=22-8=14'}</M>。
              点 2 那侧 5 个人各近 2，只有点 1 的 1 个人远 2。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>换根 2→3。</b>变化量 <M>{'3\\times(6-2\\times4)=-6'}</M>，<M>{'f[3]=14-6=8'}</M>。
              直接验算：点 1、2 的人各走 5 和 3，<M>{'1\\times5+1\\times3=8'}</M>。最优点是 3，那里住了 4 人，超过一半。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面可以改每个点的人数，再点节点当集合点。注意<strong>变化量的正负</strong>：为负表示往那边挪更省，对应的边会高亮。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">点节点，看总路程怎么变</h2>
        <RerootDistDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">n 小的题：用暴力和换根对拍</h2>
        <div className="prose">
          <p>
            「医院设置」<M>{'n\\le 100'}</M>，每个点遍历一次的 <M>{'O(n^2)'}</M> 暴力也能通过。
            可以先写暴力，再写换根，让两份程序跑同一批随机小数据，<strong>输出必须一致</strong>。
            暴力只依赖定义，不容易写错，正好检验换根的变化量。<M>{'n'}</M> 到 <M>{'10^5'}</M> 以上时，就只能用换根了。
          </p>
          <p>
            「医院设置」的输入按<strong>二叉树的左右儿子</strong>给出，但换根只关心哪些点相邻。照常建无向邻接表，当一般的树处理。
          </p>
        </div>
        <InfoBox kind="warn" title="易错点">
          带权时 <M>{'\\mathrm{sz}[u]'}</M> 的初值是 <M>{'c_u'}</M>，不是 <M>{'1'}</M>；变化量要<strong>乘边权 <M>{'w'}</M></strong>。
          估一下数值范围：<M>{'10^5'}</M> 个点、每点 1000 头牛、每条边长 1000 时，总牛数和最长距离都可达 <M>{'10^8'}</M>，乘积约 <M>{'10^{16}'}</M>，必须用 <M>{'\\text{long long}'}</M>。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P2986" name="[USACO10MAR] Great Cow Gathering G" src="USACO 2010" diff="普及+/提高-">
          <Field k="题意">
            <M>{'n'}</M> 个牧场连成树，牧场 <M>{'i'}</M> 有 <M>{'c_i'}</M> 头牛，边有长度。选一个牧场聚会，使<strong>所有牛走的总路程最小</strong>，输出这个最小值。
          </Field>
          <Field k="为什么选它">
            点权（牛数）与边权（路长）<strong>同时</strong>出现，变化量是完整的 <M>{'w\\cdot(W-2\\,\\mathrm{sz}[v])'}</M>。会写这一题，其他几种都是删去一部分。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'\\mathrm{sz}[u]=c_u+\\sum_v \\mathrm{sz}[v]'}</M>，<M>{'f[v]=f[u]+w(W-2\\,\\mathrm{sz}[v])'}</M>。两遍 DFS，时间、空间都是 <M>{'O(n)'}</M>。
            <M>{'n\\le10^5'}</M> 的链会递归十万层，本机栈不够时，照第一课 P3478 的写法改成 BFS 序。
          </Field>
          <Field k="参考代码（点权 + 边权换根）">
            <CodeBlock code={CODE_P2986} luogu="P2986" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1364" name="医院设置" src="洛谷原生" diff="普及">
          <Field k="题意">
            二叉树上每个点有若干居民，选一个点设医院，使<strong>「人数 × 到医院的距离」之和最小</strong>。
          </Field>
          <Field k="换个视角">
            <M>{'n\\le100'}</M>，适合把 <M>{'O(n^2)'}</M> 暴力与 <M>{'O(n)'}</M> 换根都写一遍并对拍。
            建成无向树后，它就是边权全为 1 的带点权距离和。
          </Field>
          <Field k="参考代码（换根，边权为 1）">
            <CodeBlock code={CODE_P1364} luogu="P1364" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise pid="P1395" name="会议" hint="无权距离和求最小，是本课通式里 c 与 w 都等于 1 的特例。注意并列时输出编号最小的点。" />
        <Exercise pid="P3478" name="[POI 2008] STA-Station" hint="深度和求最大：f 的算法不变，把 min 换成 max。n≤10⁶，要用 long long，并避免过深的递归。" />
        <Exercise pid="P2986" name="[USACO10MAR] Great Cow Gathering G" hint="自测：不算 f，只用「每一侧牛数不超过一半」找出带权重心，再从它遍历一次求总路程，答案应当相同。" />
      </section>

    </>
  )
}
