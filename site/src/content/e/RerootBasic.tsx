import { Link } from 'react-router-dom'
import { MousePointerClick, Gamepad2 } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import RerootTwoPassDemo from '../../components/demos/reroot/RerootTwoPassDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { BruteFigure, TwoPassFigure, CoefFigure } from './RerootArt'

const CODE_P3478 = `
#include <iostream>
#include <vector>
using namespace std;
typedef long long ll;

const int N = 1000005;
int n;
vector<int> g[N];             // 邻接表
int fa[N];                    // fa[u]：以 1 为根时 u 的父亲
int dep[N];                   // dep[u]：以 1 为根时 u 的深度
int sz[N];                    // sz[u]：以 1 为根时 u 的子树点数
int ord[N];                   // BFS 序：父亲一定排在孩子前面
ll f[N];                      // f[u]：u 到所有点的距离之和

int main()
{
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    cin >> n;
    for (int i = 1; i < n; i++)
    {
        int a, b;
        cin >> a >> b;
        g[a].push_back(b);
        g[b].push_back(a);
    }

    // 用 BFS 序代替递归：一百万个点的链也不会爆栈
    int cnt = 0;
    ord[++cnt] = 1;
    for (int i = 1; i <= cnt; i++)
    {
        int u = ord[i];
        for (int v : g[u])
        {
            if (v == fa[u]) continue;
            fa[v] = u;
            dep[v] = dep[u] + 1;
            ord[++cnt] = v;
        }
    }

    // 第一遍：倒着扫，孩子先于父亲
    for (int i = n; i >= 1; i--)
    {
        int u = ord[i];
        sz[u] += 1;                 // 孩子已经累加进来，再加上自己
        sz[fa[u]] += sz[u];         // 根的父亲是 0，写进 sz[0] 不影响答案
        f[1] += dep[u];             // 起点：以 1 为根的距离和
    }

    // 第二遍：正着扫，父亲先于孩子
    for (int i = 2; i <= n; i++)
    {
        int v = ord[i];
        f[v] = f[fa[v]] + n - 2 * sz[v];   // ★O(1) 换根
    }

    int best = 1;
    for (int i = 1; i <= n; i++)
    {
        if (f[i] > f[best]) best = i;      // 本题要距离和最大的点
    }
    cout << best << endl;
    return 0;
}`

const CODE_P1395 = `
#include <iostream>
#include <vector>
using namespace std;
typedef long long ll;

const int N = 50005;
int n;
vector<int> g[N];
ll sz[N], f[N], dep[N];

void dfs1(int u, int fa)      // 第一遍：后序求 sz，顺带求深度
{
    sz[u] = 1;
    for (int v : g[u])
    {
        if (v == fa) continue;
        dep[v] = dep[u] + 1;
        dfs1(v, u);
        sz[u] += sz[v];       // 孩子算完了才能加
    }
}

void dfs2(int u, int fa)      // 第二遍：前序换根
{
    for (int v : g[u])
    {
        if (v == fa) continue;
        f[v] = f[u] + (n - 2 * sz[v]);   // ★先算 v，再进入 v
        dfs2(v, u);
    }
}

int main()
{
    cin >> n;
    for (int i = 1; i < n; i++)
    {
        int a, b;
        cin >> a >> b;
        g[a].push_back(b);
        g[b].push_back(a);
    }

    dfs1(1, 0);
    for (int i = 1; i <= n; i++) f[1] += dep[i];   // 换根的起点
    dfs2(1, 0);

    int best = 1;
    for (int i = 1; i <= n; i++)
    {
        if (f[i] < f[best]) best = i;    // 严格小于才更新：并列时留下编号最小的
    }
    cout << best << " " << f[best] << endl;
    return 0;
}`

export default function RerootBasic() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">同一个量，要对「每个点」都算一遍</h2>
        <div className="prose">
          <p>
            换根 DP 解决这样一类问题：给一棵<strong>无根树</strong>，对<strong>每一个点</strong>都求「把它当根时的某个量」，
            比如「它到其他所有点的距离之和」。我们要的不是一个全局最优值，而是 <M>{'n'}</M> 个答案。
          </p>
          <p>
            本课会用到「先算孩子、再算父亲」的树形 DP。还没学过的话，建议先看 <Link to="/part/f/select" style={{ color: 'var(--accent-2)' }}>F 部分·选点 / 最大独立集</Link>。
          </p>
          <p>
            最直接的做法是<strong>枚举每个点当根，各自遍历一次</strong>。一次 BFS 或 DFS 花 <M>{'O(n)'}</M>，得到一个点的答案；
            <M>{'n'}</M> 个点都这么做，总共 <M>{'O(n^2)'}</M>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="e/brute" label="暴力：每个点各自从头跑一遍，共 n 遍"><BruteFigure /></Diagram>
          <figcaption className="figure__cap">
            暴力：每个点轮流当根，各自从头遍历。同一棵树被走了 n 遍，总计 O(n²)。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            <M>{'n=10^6'}</M> 时，<M>{'O(n^2)'}</M> 是 <M>{'10^{12}'}</M> 步，跑不完。但这 <M>{'n'}</M> 遍里有大量重复：
            根从一个点挪到相邻的点，每个点到根的距离都只变化 1。换根 DP 利用这一点，
            由相邻点的答案 <M>{'O(1)'}</M> 推出自己的答案，总时间降到 <M>{'O(n)'}</M>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">两遍扫描：先收集子树信息，再顺着边换根</h2>
        <div className="prose">
          <p>
            先把要求的量写清楚。每条边长 1，记 <M>{'\\mathrm{dis}(u,x)'}</M> 为树上 <M>{'u'}</M> 到 <M>{'x'}</M> 的边数，定义
          </p>
          <MB>{'f[u]=\\sum_{x=1}^{n}\\mathrm{dis}(u,x)'}</MB>
          <p>
            以 <M>{'u'}</M> 为根时，<M>{'x'}</M> 的深度就是 <M>{'\\mathrm{dis}(u,x)'}</M>，所以「距离和」与「深度和」是同一个量。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="e/passes" label="换根两遍 DFS：第一遍后序求子树大小，第二遍前序换根"><TwoPassFigure /></Diagram>
          <figcaption className="figure__cap">
            第一遍后序（叶到根）求子树大小 sz，第二遍前序（根到叶）顺着边换根。每条边各走一次，合计 O(n)。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>第一遍，后序。</strong>任选一个点固定为根，这里取 1。求每个点的子树点数{' '}
            <M>{'\\mathrm{sz}[u]=1+\\sum_{c\\in son(u)}\\mathrm{sz}[c]'}</M>。父亲要用孩子的结果，所以孩子必须先算完。
            同时累加各点深度，得到 <M>{'f[1]'}</M>，它是<strong>换根的起点</strong>。
          </p>
          <p>
            <strong>第二遍，前序。</strong>已知 <M>{'f[u]'}</M>，求孩子的 <M>{'f[v]'}</M>。问题只剩一个：根从 <M>{'u'}</M> 挪到 <M>{'v'}</M>，距离和变化多少？
          </p>
        </div>
        <figure className="figure">
          <Diagram id="e/move" label="根从 u 挪到子 v：子树内每点近 1，子树外每点远 1"><CoefFigure /></Diagram>
          <figcaption className="figure__cap">
            根从 u 挪到 v：v 的子树里 sz[v] 个点各近 1 步，其余 n − sz[v] 个点各远 1 步，净变化 n − 2·sz[v]。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            把边 <M>{'(u,v)'}</M> 剪断，树恰好分成两块：<M>{'v'}</M> 的子树有 <M>{'\\mathrm{sz}[v]'}</M> 个点，另一块有 <M>{'n-\\mathrm{sz}[v]'}</M> 个点。
            每个点 <M>{'x'}</M> 属于且只属于其中一块。
          </p>
          <p>
            若 <M>{'x'}</M> 在 <M>{'v'}</M> 这一块，从 <M>{'u'}</M> 去 <M>{'x'}</M> 必须先过这条边，所以 <M>{'\\mathrm{dis}(v,x)=\\mathrm{dis}(u,x)-1'}</M>。
            若 <M>{'x'}</M> 在另一块，从 <M>{'v'}</M> 去 <M>{'x'}</M> 必须先过这条边，所以 <M>{'\\mathrm{dis}(v,x)=\\mathrm{dis}(u,x)+1'}</M>。对所有 <M>{'x'}</M> 求和：
          </p>
          <MB>{'f[v]=f[u]-\\mathrm{sz}[v]+\\big(n-\\mathrm{sz}[v]\\big)=f[u]+n-2\\,\\mathrm{sz}[v]'}</MB>
          <p>
            <strong>为什么全部正确。</strong>对深度归纳：<M>{'f[1]'}</M> 按定义算出，正确；若 <M>{'f[u]'}</M> 正确，上式保证它每个孩子的 <M>{'f[v]'}</M> 正确。
            前序遍历让父亲总在孩子之前算好，而树连通，所以每个点都会轮到一次。
          </p>
          <p>
            公式还说明往哪边挪更省：<M>{'f[v]<f[u]'}</M> 当且仅当 <M>{'\\mathrm{sz}[v]>n/2'}</M>，也就是 <M>{'v'}</M> 那一侧的点超过一半。
          </p>
        </div>
        <InfoBox kind="key" title="本质">
          换根 DP 由两部分组成：固定根的一份答案，加上相邻两根之间的增量。能不能用它，就看根沿一条边移动时，答案能否由第一遍备好的信息快速改出来。
          时间 <M>{'O(n)'}</M>，空间 <M>{'O(n)'}</M>。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            用一条 <strong>5 个点的链</strong> <M>{'1-2-3-4-5'}</M> 手推每个点的距离和，固定根取 1：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>第一遍求 sz。</b>从叶子 5 往上：<M>{'\\mathrm{sz}[5]=1,\\ \\mathrm{sz}[4]=2,\\ \\mathrm{sz}[3]=3,\\ \\mathrm{sz}[2]=4,\\ \\mathrm{sz}[1]=5'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>起点 f[1]。</b>以 1 为根，各点深度为 <M>{'0,1,2,3,4'}</M>，所以 <M>{'f[1]=0+1+2+3+4=10'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>换根 1→2。</b>变化量 <M>{'5-2\\times4=-3'}</M>，<M>{'f[2]=10-3=7'}</M>。
              点 2 那侧 4 个点各近 1，只有点 1 远 1，合计正是 <M>{'-3'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>继续换到底。</b><M>{'f[3]=7+(5-2\\times3)=6'}</M>；<M>{'f[4]=6+(5-2\\times2)=7'}</M>；<M>{'f[5]=7+(5-2\\times1)=10'}</M>。
              最小值在<strong>中点 3</strong>，<M>{'f[3]=6'}</M>。链是对称的，结果 <M>{'10,7,6,7,10'}</M> 也对称，可以拿来自查。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示逐帧播放<strong>两遍扫描</strong>：先看 sz 自底向上算出来，再看根顺着边移动，每步只做一次加法。可以换几种树形对比。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看两遍扫描跑起来</h2>
        <RerootTwoPassDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">写法要点：无根树、固定根、递归深度</h2>
        <div className="prose">
          <p>
            换根题的输入通常是<strong>无根树</strong>，只给 <M>{'n-1'}</M> 条无向边。用邻接表存<strong>两个方向</strong>，
            遍历时传入父亲 <M>{'\\text{fa}'}</M>，遇到 <M>{'v=\\text{fa}'}</M> 就跳过，不走回头路。
            固定根选哪个点都可以：<M>{'f[u]'}</M> 的定义里没有出现根，选不同的根，算出的结果相同。
          </p>
          <p>
            两遍的次序不能写反。第一遍在递归<strong>返回之后</strong>累加 <M>{'\\mathrm{sz}[v]'}</M>；
            第二遍在递归<strong>进入之前</strong>算好 <M>{'f[v]'}</M>。
          </p>
          <p>
            <strong>链会让递归很深。</strong><M>{'n=10^6'}</M> 的链需要一百万层递归，每层占几十到一百多字节，合计可达上百 MB，而很多环境的默认栈只有 1 到 8 MB。
            很多评测系统会放宽栈的限制，但在本机上，5 万个点的链就可能让递归版崩溃。用 g++ 时，Windows 可加编译选项 <code>-Wl,--stack=268435456</code>，Linux 可先执行 <code>ulimit -s unlimited</code>。
          </p>
          <p>
            更稳妥的做法是先求一个 <strong>BFS 序</strong>，父亲一定排在孩子前面。倒着扫，孩子先于父亲，代替第一遍；正着扫，父亲先于孩子，代替第二遍。下面 P3478 的代码就这样写。
          </p>
        </div>
        <div className="prose">
          <p>
            <strong>什么时候不必换根？</strong>如果只要距离和最小的<strong>一个点</strong>，不必算出全部 <M>{'n'}</M> 个答案：找到每一侧点数都不超过一半的点即可，它就是树的<strong>重心</strong>。
            如果题目已经指定了根，只要根的答案，一遍后序就够。换根用在「每个点都要一个答案」或「要比较所有根」的时候。
          </p>
          <p>
            <strong>什么时候这个公式不能直接用？</strong>推导依赖一件事：换根后，剪开的两块里<strong>每个点的变化都一样</strong>。
            求「最远距离」或「距离不超过 <M>{'k'}</M> 的点数」时，不同的点影响不同，光有子树点数不够，要多记一些信息，见后面三课。
          </p>
        </div>
        <InfoBox kind="warn" title="易错点">
          增量里的 <M>{'\\mathrm{sz}[v]'}</M> 始终是<strong>以固定根 1 为准</strong>的那一份，第二遍只读不改。
          另外距离和会超出 <M>{'\\text{int}'}</M>：<M>{'n=10^6'}</M> 的链上，端点的距离和约为 <M>{'5\\times10^{11}'}</M>，<M>{'f'}</M> 要用 <M>{'\\text{long long}'}</M>。
        </InfoBox>
        <div className="pointer-cue">
          <Gamepad2 size={18} />
          想动手试试，可以到 <Link to="/part/e" style={{ color: 'var(--accent-1)', fontWeight: 600 }}>E 部分页的「换根巡礼」</Link>，点节点看它的距离和，找出最小的那个点。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P3478" name="[POI 2008] STA-Station" src="POI 2008" diff="普及+/提高-">
          <Field k="题意">
            给一棵 <M>{'n'}</M> 个点的树，找一个点作根，使<strong>所有点的深度之和最大</strong>，输出这个点。
          </Field>
          <Field k="为什么选它">
            深度和就是距离和，转移只有一条 <M>{'f[v]=f[u]+n-2\\,\\mathrm{sz}[v]'}</M>，没有别的干扰。
            它求最大，下一题「会议」求最小，用的是同一个 <M>{'f'}</M>。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[1]=\\sum_x \\mathrm{dis}(1,x)'}</M> 起步，逐边换根。时间、空间都是 <M>{'O(n)'}</M>。
            <M>{'n\\le 10^6'}</M>，用 BFS 序避免深递归，并加快输入。
          </Field>
          <Field k="参考代码（BFS 序，不用递归）">
            <CodeBlock code={CODE_P3478} luogu="P3478" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1395" name="会议" src="洛谷原生" diff="普及">
          <Field k="题意">
            树上 <M>{'n'}</M> 个点，选一个点开会，使<strong>所有点到它的距离和最小</strong>，输出该点与最小距离和；有多个最优点时取编号最小的。
          </Field>
          <Field k="对应关系">
            与 P3478 的 <M>{'f'}</M> 完全相同，最后改取 <M>{'\\min'}</M>。
            <M>{'n\\le 5\\times10^4'}</M> 时，<M>{'O(n^2)'}</M> 约为 <M>{'2.5\\times10^9'}</M> 步，会超时；两遍 DFS 只要 <M>{'O(n)'}</M>。
          </Field>
          <Field k="参考代码（两遍 DFS）">
            <CodeBlock code={CODE_P1395} luogu="P1395" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P2986"
          name="[USACO10MAR] Great Cow Gathering G"
          hint="点有牛数、边有长度：变化量变成 w·(W − 2·sz)，其中 sz 改为子树里的牛数之和。下一课会详细推导。"
        />
        <Exercise
          pid="P3047"
          name="[USACO12FEB] Nearby Cows G"
          hint="求距离不超过 k 的点权和：状态多一维 dp[u][j]，换根时要从父亲的信息里减去自己子树的那一份。见「子树内外合并」。"
        />
        <Exercise
          pid="P1364"
          name="医院设置"
          hint="n≤100，先写 O(n²) 暴力，再写 O(n) 换根，用随机小数据对拍，确认两份程序输出一致。"
        />
      </section>

    </>
  )
}
