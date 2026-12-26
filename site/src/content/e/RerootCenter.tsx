import { Link } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import RerootEccDemo from '../../components/demos/reroot/RerootEccDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { EccentricityFigure, InOutFigure } from './RerootArt'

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
int down1[N], down2[N], best[N];  // 向下最长链、次长链、贡献最长链的孩子
int up[N];                        // 向上最长链
int par[N], dist[N], off[N];      // 以直径端点为根：父亲、到端点的距离、到直径的距离
bool onPath[N];

void dfs1(int u, int fa)          // 第一遍：向下最长链与次长链
{
    for (E e : g[u])
    {
        if (e.to == fa) continue;
        dfs1(e.to, u);
        int cand = down1[e.to] + e.w;
        if (cand > down1[u])
        {
            down2[u] = down1[u];  // 原来的最长退为次长
            down1[u] = cand;
            best[u] = e.to;
        }
        else if (cand > down2[u])
        {
            down2[u] = cand;
        }
    }
}

void dfs2(int u, int fa)          // 第二遍：向上最长链
{
    for (E e : g[u])
    {
        if (e.to == fa) continue;
        // ★避开 e.to 自己这一支
        int other = (best[u] == e.to) ? down2[u] : down1[u];
        up[e.to] = max(up[u], other) + e.w;
        dfs2(e.to, u);
    }
}

void walk(int u, int fa)          // 从直径端点出发，记录父亲与距离
{
    par[u] = fa;
    for (E e : g[u])
    {
        if (e.to == fa) continue;
        dist[e.to] = dist[u] + e.w;
        walk(e.to, u);
    }
}

void measure(int u, int fa)       // 每个点到直径的距离
{
    for (E e : g[u])
    {
        if (e.to == fa) continue;
        off[e.to] = onPath[e.to] ? 0 : off[u] + e.w;
        measure(e.to, u);
    }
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

    dfs1(1, 0);
    dfs2(1, 0);
    int a = 1;                    // 偏心距最大的点是直径的一个端点
    for (int i = 1; i <= n; i++)
    {
        if (max(down1[i], up[i]) > max(down1[a], up[a])) a = i;
    }

    walk(a, 0);
    int b = max_element(dist + 1, dist + n + 1) - dist;   // 另一个端点
    vector<int> path;
    for (int x = b; x != 0; x = par[x])
    {
        path.push_back(x);
        onPath[x] = true;
    }
    reverse(path.begin(), path.end());                    // 从 a 到 b
    measure(a, 0);
    int branch = *max_element(off + 1, off + n + 1);      // 直径外最长的分支

    int m = path.size(), ans = dist[b];
    for (int i = 0, j = 0; i < m; i++)                    // 核是 path[i..j]，尽量取长
    {
        while (j + 1 < m && dist[path[j + 1]] - dist[path[i]] <= s) j++;
        ans = min(ans, max(branch, max(dist[path[i]], dist[b] - dist[path[j]])));
    }
    cout << ans << endl;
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
ll c[N];
vector<int> g[N];
ll sz[N], f[N], W;

void dfs1(int u, int fa, ll dep)
{
    sz[u] = c[u];
    f[1] += c[u] * dep;
    for (int v : g[u])
    {
        if (v == fa) continue;
        dfs1(v, u, dep + 1);
        sz[u] += sz[v];
    }
}

void dfs2(int u, int fa)
{
    for (int v : g[u])
    {
        if (v == fa) continue;
        f[v] = f[u] + (W - 2 * sz[v]);   // 求和型换根：直接加变化量
        dfs2(v, u);
    }
}

int main()
{
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        int l, r;
        cin >> c[i] >> l >> r;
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

    cout << *min_element(f + 1, f + n + 1) << endl;   // 逐点统计后取最小
    return 0;
}`

export default function RerootCenter() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">给每个点算「到最远点有多远」</h2>
        <div className="prose">
          <p>
            这一课的目标是<strong>偏心距</strong>。点 <M>{'u'}</M> 的偏心距是它到树上最远点的距离：
          </p>
          <MB>{'\\mathrm{ecc}[u]=\\max_{x}\\mathrm{dis}(u,x)'}</MB>
          <p>
            偏心距最小的点叫<strong>树的中心</strong>，这个最小值叫<strong>半径</strong>。
            偏心距的最大值就是<strong>直径</strong>，即最远的两点之间的距离。
          </p>
          <p>
            对每个点各遍历一次要 <M>{'O(n^2)'}</M>。换根可以做到 <M>{'O(n)'}</M>：
            <M>{'u'}</M> 的最远点要么在<strong>子树里</strong>，要么在<strong>子树外</strong>，两种情况各求最远，再取较大的。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="e/center/ecc" label="每个点的偏心距=它到最远点的距离，最小者是树的中心"><EccentricityFigure /></Diagram>
          <figcaption className="figure__cap">
            每点标的 e 是偏心距（到最远点的边数）。绿色是偏心距最小的中心；弧线标出直径，从 1 到 5，长 4。
          </figcaption>
        </figure>
        <InfoBox kind="key" title="与 F 部分「直径 / 重心 DP」的分工">
          只求<strong>一条直径</strong>，固定根做一遍 DFS 就够，推导见 <Link to="/part/f/diameter" style={{ color: 'var(--accent-2)' }}>F 部分·直径 / 重心 DP</Link>。
          要求<strong>每个点</strong>的偏心距，才需要本课的第二遍扫描。建议先读 F 部分的直径，再读这一课。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">两遍扫描：向下最长链与向上最长链</h2>
        <div className="prose">
          <p>
            <strong>第一遍，后序，求向下最长链。</strong><M>{'\\mathrm{down1}[u]'}</M> 是从 <M>{'u'}</M> 走进子树能走的最远距离，
            <M>{'\\mathrm{down2}[u]'}</M> 是<strong>换一个孩子走</strong>时的最远距离。叶子两者都是 0。
          </p>
          <p>
            <strong>第二遍，前序，求向上最长链。</strong><M>{'\\mathrm{up}[v]'}</M> 是从 <M>{'v'}</M> 先走到父亲 <M>{'u'}</M>、再往下一直走的最远距离。
            到了 <M>{'u'}</M> 之后，下一步要么继续向上，最远 <M>{'\\mathrm{up}[u]'}</M>；要么走进<strong>除 <M>{'v'}</M> 以外的孩子</strong>；要么停在 <M>{'u'}</M>。所以
          </p>
          <MB>{'\\mathrm{up}[v]=w(u,v)+\\max\\big(\\mathrm{up}[u],\\ d\\big),\\qquad d=\\begin{cases}\\mathrm{down2}[u], & v=\\mathrm{best}[u]\\\\ \\mathrm{down1}[u], & v\\ne\\mathrm{best}[u]\\end{cases}'}</MB>
          <p>
            <M>{'\\mathrm{best}[u]'}</M> 是贡献最长链的那个孩子。为什么记两名就够？每次只排除一个孩子：排除的是第一名，剩下的最大值就是第二名；排除的不是第一名，最大值不变。最后合成：
          </p>
          <MB>{'\\mathrm{ecc}[u]=\\max\\big(\\mathrm{down1}[u],\\ \\mathrm{up}[u]\\big)'}</MB>
        </div>
        <figure className="figure">
          <Diagram id="e/center/arms" label="节点 4 向上的最长链与向下的最长链，取较长的一支"><InOutFigure mode="max" /></Diagram>
          <figcaption className="figure__cap">
            与「子树内外合并」结构相同：down 由第一遍算好，up 由第二遍从父亲传来，偏心距取两者较大的。
          </figcaption>
        </figure>
        <InfoBox kind="key" title="本质">
          取 <M>{'\\max'}</M> 不能像求和那样减去一份，所以换根时改成「避开自己这一支」，用最长与次长两条链来回答。
          时间、空间都是 <M>{'O(n)'}</M>；有了每点偏心距，中心、半径、直径都能直接读出。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            主链 <M>{'1-2-3-4-5'}</M> 加一个分支 <M>{'3-6'}</M>，每条边长 1，固定根取 1：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>第一遍求 down1。</b>叶子 5、6 为 0；<M>{'\\mathrm{down1}[4]=1'}</M>；<M>{'\\mathrm{down1}[3]=\\max(1+1,\\,0+1)=2'}</M>，来自孩子 4；
              <M>{'\\mathrm{down1}[2]=3,\\ \\mathrm{down1}[1]=4'}</M>。点 3 的次长链 <M>{'\\mathrm{down2}[3]=1'}</M>，来自孩子 6。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>从根往下传 up。</b><M>{'\\mathrm{up}[1]=0'}</M>。点 1 只有孩子 2，避开它就是 <M>{'\\mathrm{down2}[1]=0'}</M>，所以 <M>{'\\mathrm{up}[2]=\\max(0,0)+1=1'}</M>；
              同理 <M>{'\\mathrm{up}[3]=\\max(1,0)+1=2'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>点 3 的两个孩子不一样。</b>孩子 4 是最长链的来源，要改用次长：<M>{'\\mathrm{up}[4]=\\max(2,1)+1=3'}</M>；
              孩子 6 不是，用最长：<M>{'\\mathrm{up}[6]=\\max(2,2)+1=3'}</M>。最后 <M>{'\\mathrm{up}[5]=\\max(3,0)+1=4'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>合成偏心距。</b><M>{'\\mathrm{ecc}=[4,3,2,3,4,3]'}</M>。最小值在<strong>点 3</strong>，它是中心，半径 2；最大值 4 是直径。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面点任一节点，树会从它拎起来，垂下几层，偏心距就是几。算式里列出向下与向上两支各有多长，绿色标出中心。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看每点偏心距与中心</h2>
        <RerootEccDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">中心在直径的中点，但中心不是重心</h2>
        <div className="prose">
          <p>
            设边权非负，直径的两个端点是 <M>{'a,b'}</M>。那么每个点的最远点都可以取 <M>{'a'}</M> 或 <M>{'b'}</M>（证明见 F 部分的四点关系）：
          </p>
          <MB>{'\\mathrm{ecc}[u]=\\max\\big(\\mathrm{dis}(u,a),\\ \\mathrm{dis}(u,b)\\big)'}</MB>
          <p>
            因此边权非负时还有一种更短的写法：先找出直径两端 <M>{'a,b'}</M>，再从 <M>{'a'}</M>、<M>{'b'}</M> 各遍历一次，取两个距离中较大的，就是每个点的偏心距。
            换根的好处是不依赖这条性质：有负边权，或者还要同时算别的统计时，仍然可以照写。
          </p>
          <p>
            边长都是 1、直径为 <M>{'D'}</M> 时，<M>{'\\mathrm{dis}(u,a)+\\mathrm{dis}(u,b)\\ge D'}</M>，所以偏心距至少是 <M>{'\\lceil D/2\\rceil'}</M>，直径的中点恰好达到它。
            离直径 <M>{'t\\ge1'}</M> 步的点，两个距离之和是 <M>{'D+2t'}</M>，较大的一个至少是 <M>{'D/2+1'}</M>，所以中心一定在直径上。
            因此半径是 <M>{'\\lceil D/2\\rceil'}</M>：<M>{'D'}</M> 为偶数时中心只有一个，为奇数时有两个，而且相邻。
            边权不全为 1 时，中点可能落在边的内部，半径就会大于 <M>{'D/2'}</M>，要按每个点的偏心距来选。
          </p>
          <p>
            <strong>中心</strong>让最远距离最小，<strong>重心</strong>让距离之和最小，两者可以不同。
            取链 <M>{'1-2-3-4-5'}</M>，再在点 5 上挂 4 片叶子 <M>{'6,7,8,9'}</M>。直径从 1 到 6，长 5，中心是 3 和 4；
            而重心是 5，因为删去它之后，最大的一块只有 4 个点，不超过 <M>{'9/2'}</M>。
          </p>
        </div>
        <InfoBox kind="warn" title="易错点">
          只记最长链、不记次长链，换根到贡献最长链的那个孩子时，就会把「先向上到父亲，再走回自己子树」的假路径算进去。
          两个孩子贡献一样长时，次长等于最长，这是正确的，所以更新次长时不能要求它严格小于最长。
        </InfoBox>
        <div className="prose">
          <p>
            回顾 E 部分的四课，骨架始终相同：第一遍后序汇总子树内，第二遍前序由父亲补上子树外。变化的只是合并方式。
            <strong>求和</strong>可以减去自己那一份，<strong>取最值</strong>则要记前两名，或者用前缀与后缀避开自己。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1099" name="[NOIP2007 提高组] 树网的核" src="NOIP 2007" diff="提高+/省选-">
          <Field k="题意">
            在树的某条<strong>直径</strong>上取一段长度不超过 <M>{'s'}</M> 的路径（「核」，可以只有一个点），使<strong>全树各点到它的最大距离最小</strong>，输出这个最小值。
          </Field>
          <Field k="怎么用上偏心距">
            偏心距<strong>最大</strong>的点一定是直径的端点。从它出发遍历一次，最远点就是另一端，沿父亲往回走便得到整条直径。
          </Field>
          <Field k="一段核的最大距离">
            设直径从 <M>{'a'}</M> 到 <M>{'b'}</M>，长 <M>{'D'}</M>，核从点 <M>{'p'}</M> 到点 <M>{'q'}</M>。它的最大距离是三项中最大的：<M>{'\\mathrm{dis}(a,p)'}</M>、<M>{'\\mathrm{dis}(q,b)'}</M>，以及直径外最长的分支 <M>{'h'}</M>。
            挂在核两侧的分支不必单独考虑：分支不会长于它的挂点到同侧端点的距离，否则直径还能更长，所以它们不会超过前两项。
          </Field>
          <Field k="转移 · 复杂度">
            核越长越好，所以对每个起点取长度不超过 <M>{'s'}</M> 的最远终点，两个下标都只向前移动。换根与滑动窗口合计 <M>{'O(n)'}</M>。
          </Field>
          <Field k="参考代码（换根求偏心距 + 直径上滑动窗口）">
            <CodeBlock code={CODE_P1099} luogu="P1099" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1364" name="医院设置" src="洛谷原生" diff="普及/提高-">
          <Field k="题意">带居民数的树，选一点设医院，使「人数 × 距离」之和最小。</Field>
          <Field k="为什么再选它">
            拿它和偏心距对照：同样是每个点一个答案，这里的合并方式是<strong>求和</strong>，可以直接加变化量，不需要最长、次长两条链。
            它求的是<strong>带权重心</strong>，不是中心。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[v]=f[u]+(W-2\\,\\mathrm{sz}[v])'}</M>，两遍 DFS，<M>{'O(n)'}</M>。
          </Field>
          <Field k="参考代码（求和型换根）">
            <CodeBlock code={CODE_P1364} luogu="P1364" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P3574"
          name="[POI2014] FAR-FarmCraft"
          hint="拔高，固定根，不用换根：从 1 出发走遍全树，使最晚完成安装的时间最小。每棵子树记完成时间 f 与走一圈的时间 t，再用交换论证证明孩子应按 f − t 从大到小访问。"
        />
        <Exercise pid="P1364" name="医院设置" hint="先写 O(n²) 暴力，再写 O(n) 换根，用随机小数据对拍。" />
        <Exercise pid="P1099" name="[NOIP2007 提高组] 树网的核" hint="自测：n≤300，可以先枚举直径上的所有路段，逐个计算最大距离，再与滑动窗口的结果对拍。" />
      </section>

    </>
  )
}
