import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import RerootInOutDemo from '../../components/demos/reroot/RerootInOutDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { InOutFigure, TwoPassFigure } from './RerootArt'

const CODE_BLOCKS = `
#include <iostream>
#include <vector>
using namespace std;
typedef long long ll;

const int N = 100005;
int n;
ll M;                         // 模数，不一定是质数
vector<int> g[N];
ll down[N], up[N];            // 子树内含 u 的连通块数；子树外含父亲的连通块数

void dfs1(int u, int fa)
{
    down[u] = 1;
    for (int v : g[u])
    {
        if (v == fa) continue;
        dfs1(v, u);
        down[u] = down[u] * (down[v] + 1) % M;   // 每个孩子：不带它，或带上它的一种块
    }
}

void dfs2(int u, int fa)
{
    vector<int> son;
    for (int v : g[u])
        if (v != fa) son.push_back(v);

    int m = son.size();
    vector<ll> pre(m + 1, 1), suf(m + 1, 1);     // 空的前后缀是 1
    for (int i = 0; i < m; i++)
        pre[i + 1] = pre[i] * (down[son[i]] + 1) % M;
    for (int i = m - 1; i >= 0; i--)
        suf[i] = suf[i + 1] * (down[son[i]] + 1) % M;

    for (int i = 0; i < m; i++)
    {
        int v = son[i];
        up[v] = (up[u] + 1) * pre[i] % M * suf[i + 1] % M;   // ★跳过 v 自己那一份
        dfs2(v, u);
    }
}

int main()
{
    cin >> n >> M;
    for (int i = 1; i < n; i++)
    {
        int a, b;
        cin >> a >> b;
        g[a].push_back(b);
        g[b].push_back(a);
    }

    dfs1(1, 0);
    dfs2(1, 0);                                  // 根没有子树外，up[1] = 0
    for (int i = 1; i <= n; i++)
        cout << down[i] * (up[i] + 1) % M << endl;
    return 0;
}`

const CODE_P3047 = `
#include <iostream>
#include <vector>
using namespace std;

const int N = 100005;
int n, k;
vector<int> g[N];
long long val[N];             // 点权
long long dp[N][21];          // 第一遍后：子树内距 u 恰为 j 的点权和；第二遍后：全树

// 第一遍（后序）：只统计子树内
void dfs1(int u, int fa)
{
    dp[u][0] = val[u];
    for (int v : g[u])
    {
        if (v == fa) continue;
        dfs1(v, u);
        for (int j = 1; j <= k; j++)
            dp[u][j] += dp[v][j - 1];   // 距 v 为 j-1 的点，距 u 为 j
    }
}

// 第二遍（前序）：进入时 dp[u] 已是全树答案，用它补全每个孩子
void dfs2(int u, int fa)
{
    for (int v : g[u])
    {
        if (v == fa) continue;
        // ★j 必须从大到小：dp[v][j-2] 要用还没补过的子树内旧值
        for (int j = k; j >= 1; j--)
        {
            dp[v][j] += dp[u][j - 1];                // 加上 u 的第 j-1 层
            if (j >= 2) dp[v][j] -= dp[v][j - 2];    // 减去其中来自 v 子树的部分
        }
        dfs2(v, u);
    }
}

int main()
{
    cin >> n >> k;
    for (int i = 1; i < n; i++)
    {
        int a, b;
        cin >> a >> b;
        g[a].push_back(b);
        g[b].push_back(a);
    }
    for (int i = 1; i <= n; i++) cin >> val[i];

    dfs1(1, 0);
    dfs2(1, 0);

    for (int i = 1; i <= n; i++)
    {
        long long s = 0;
        for (int j = 0; j <= k; j++) s += dp[i][j];  // 距离不超过 k：各层相加
        cout << s << endl;
    }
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
ll sz[N], down[N], up[N];     // 子树点数、子树内距离和、子树外距离和

void dfs1(int u, int fa)
{
    sz[u] = 1;
    for (int v : g[u])
    {
        if (v == fa) continue;
        dfs1(v, u);
        sz[u] += sz[v];
        down[u] += down[v] + sz[v];     // v 子树里每个点都多走 1 步到 u
    }
}

void dfs2(int u, int fa)
{
    for (int v : g[u])
    {
        if (v == fa) continue;
        ll rest = down[u] - (down[v] + sz[v]);   // ★u 的子树里，去掉 v 那一支
        up[v] = up[u] + rest + (n - sz[v]);      // 子树外每个点都多走 1 步到 v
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
    dfs2(1, 0);                         // 根没有子树外，up[1] = 0

    int best = 1;
    for (int i = 1; i <= n; i++)
    {
        if (down[i] + up[i] < down[best] + up[best]) best = i;
    }
    cout << best << " " << down[best] + up[best] << endl;
    return 0;
}`

export default function RerootInOut() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">每个点的答案 = 子树内 + 子树外</h2>
        <div className="prose">
          <p>
            前两课的距离和，换根只要加一个数。但很多题的答案不是一个数能概括的，比如
            <strong>「距离不超过 <M>{'k'}</M> 的点权和」</strong>，换根后哪些点进来、哪些点出去，要看它们离得多远。
            这时换一种更通用的看法：把答案拆成两段。
          </p>
          <p>
            固定一个根后，除 <M>{'u'}</M> 自己以外的点分为两类：在 <M>{'u'}</M> 的子树里，或在子树外。
            <strong>子树内的贡献记为 <M>{'\\mathrm{down}[u]'}</M></strong>，<strong>子树外的贡献记为 <M>{'\\mathrm{up}[u]'}</M></strong>。
            两类不重不漏，所以答案由两段合并而成。第一遍后序能直接算出 <M>{'\\mathrm{down}'}</M>，难点在于怎样快速得到 <M>{'\\mathrm{up}'}</M>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="e/inout/split" label="每点距离和 = 子树内 down 加子树外 up"><InOutFigure /></Diagram>
          <figcaption className="figure__cap">
            u 的答案分两段：向下的 down[u] 由第一遍后序算好，父亲方向的 up[u] 由第二遍前序从父亲传来。
          </figcaption>
        </figure>
      </section>

      <section className="lesson">
        <h2 className="section-title">从父亲的信息里，去掉自己那一份</h2>
        <div className="prose">
          <p>
            从 <M>{'v'}</M> 出发去子树外的任何点，第一步都要走到父亲 <M>{'u'}</M>。所以 <M>{'\\mathrm{up}[v]'}</M> 可以从 <M>{'u'}</M> 的完整信息得到。
            但 <M>{'u'}</M> 的信息里<strong>包含了 <M>{'v'}</M> 的子树</strong>，这些点对 <M>{'v'}</M> 属于「子树内」，直接拿来会重复计算。
          </p>
          <p style={{ textAlign: 'center', fontWeight: 600, margin: 'var(--sp-3) 0', color: 'var(--text-1)' }}>
            传给 v 的信息 = u 的完整信息 − 来自 v 子树的那一份，再让每个点多走一条边
          </p>
          <p>
            以距离和为例。<M>{'v'}</M> 子树对 <M>{'\\mathrm{down}[u]'}</M> 的贡献是 <M>{'\\mathrm{down}[v]+\\mathrm{sz}[v]'}</M>，
            因为子树里 <M>{'\\mathrm{sz}[v]'}</M> 个点到 <M>{'u'}</M> 都比到 <M>{'v'}</M> 多 1 步。减去它，再让子树外 <M>{'n-\\mathrm{sz}[v]'}</M> 个点各加 1 步：
          </p>
          <MB>{'\\mathrm{up}[v]=\\mathrm{up}[u]+\\big(\\mathrm{down}[u]-\\mathrm{down}[v]-\\mathrm{sz}[v]\\big)+\\big(n-\\mathrm{sz}[v]\\big)'}</MB>
        </div>
        <figure className="figure">
          <Diagram id="e/inout/passes" label="两遍 DFS：第一遍后序求 down，第二遍前序传 up"><TwoPassFigure inOut /></Diagram>
          <figcaption className="figure__cap">
            仍是两遍 DFS：第一遍后序把子树内的 down 收上来，第二遍前序把子树外的 up 传下去。
          </figcaption>
        </figure>
        <InfoBox kind="key" title="本质">
          换根时要的是「<M>{'u'}</M> 除去 <M>{'v'}</M> 这一支」的汇总。求和可以用减法去掉一份，所以每条边只要 <M>{'O(1)'}</M>。
          能否<strong>撤销一份贡献</strong>，决定了第二遍该怎么写。
        </InfoBox>
        <div className="prose">
          <p>
            <strong>不能相减时怎么办？</strong>取 <M>{'\\max'}</M> 就无法撤销：知道最大值是 5，去掉这个 5 之后，剩下的最大值从结果里看不出来。
            乘积取模也有危险：要去掉的那一份模 <M>{'p'}</M> 为 0 时，没有逆元，不能做除法。有两种通用办法：
          </p>
          <p>
            <strong>最值，记前两名。</strong>去掉的恰是第一名就用第二名，否则仍用第一名。下一课的偏心距就这样做。
          </p>
          <p>
            <strong>任何满足结合律的合并，用前缀与后缀。</strong>设 <M>{'u'}</M> 的孩子贡献依次为 <M>{'a_1,\\dots,a_m'}</M>，合并运算写作 <M>{'\\oplus'}</M>。
            预处理前缀 <M>{'P_i=a_1\\oplus\\cdots\\oplus a_i'}</M> 与后缀 <M>{'S_i=a_i\\oplus\\cdots\\oplus a_m'}</M>，去掉第 <M>{'i'}</M> 个孩子就是
          </p>
          <MB>{'a_1\\oplus\\cdots\\oplus a_{i-1}\\oplus a_{i+1}\\oplus\\cdots\\oplus a_m=P_{i-1}\\oplus S_{i+1}'}</MB>
          <p>
            例如三个孩子的贡献是 <M>{'2,5,3'}</M>，合并方式是乘法。前缀积为 <M>{'2,10,30'}</M>，后缀积为 <M>{'30,15,3'}</M>。
            去掉第 2 个孩子，用它前面的前缀积 2 乘以后面的后缀积 3，得 <M>{'6'}</M>，全程没有做除法。
          </p>
          <p>
            空的前后缀取单位元，乘法是 1，加法是 0。<M>{'u'}</M> 自己和它的父亲方向另外合并进去。每个孩子只多做常数次合并，全树仍是 <M>{'O(n)'}</M> 次。
          </p>
        </div>
        <h3 className="subsection-title">一个必须用前后缀的例子</h3>
        <div className="prose">
          <p>
            对每个点 <M>{'v'}</M>，求<strong>含 <M>{'v'}</M> 的连通块</strong>有多少个，答案对 <M>{'M'}</M> 取模，<M>{'M'}</M> 不一定是质数。
            设 <M>{'\\mathrm{down}[u]'}</M> 为子树内含 <M>{'u'}</M> 的连通块数。每个孩子要么不带，要么带上它的一种块，所以 <M>{'\\mathrm{down}[u]=\\prod_c(\\mathrm{down}[c]+1)'}</M>。
          </p>
          <p>
            设 <M>{'\\mathrm{up}[v]'}</M> 为 <M>{'v'}</M> 的子树外、含父亲 <M>{'u'}</M> 的连通块数。它是 <M>{'u'}</M> 的父亲方向，乘上 <M>{'v'}</M> 的所有兄弟，正好要跳过 <M>{'v'}</M> 自己：
          </p>
          <MB>{'\\mathrm{up}[v]=(\\mathrm{up}[u]+1)\\prod_{c\\ne v}(\\mathrm{down}[c]+1),\\qquad \\mathrm{ans}[v]=\\mathrm{down}[v]\\,(\\mathrm{up}[v]+1)'}</MB>
          <p>
            取一棵 5 个点的树：1 连着 2、3、4，3 再连着 5，根取 1。<M>{'\\mathrm{down}[2]=\\mathrm{down}[4]=\\mathrm{down}[5]=1'}</M>，<M>{'\\mathrm{down}[3]=2'}</M>，三个孩子的因子是 <M>{'2,3,2'}</M>，<M>{'\\mathrm{down}[1]=12'}</M>。
            对点 3，前缀积是 2，后缀积是 2，<M>{'\\mathrm{up}[3]=1\\times2\\times2=4'}</M>，答案是 <M>{'2\\times(4+1)=10'}</M>。
          </p>
          <p>
            若 <M>{'M=3'}</M>，<M>{'\\mathrm{down}[1]'}</M> 与点 3 的因子取模后都是 0，想用除法去掉它，就成了 <M>{'0\\div0'}</M>。前后缀只做乘法，得到 <M>{'10\\bmod3=1'}</M>，没有这个问题。
          </p>
        </div>
        <CodeBlock title="前后缀换根 · 含每个点的连通块数" code={CODE_BLOCKS} />
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            用最简单的<strong>距离和</strong>走一遍内外两段。链 <M>{'1-2-3'}</M>，每条边长 1，固定根取 1，子树点数 <M>{'\\mathrm{sz}=[3,2,1]'}</M>：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>第一遍求 down。</b><M>{'\\mathrm{down}[3]=0'}</M>；<M>{'\\mathrm{down}[2]=\\mathrm{down}[3]+\\mathrm{sz}[3]=0+1=1'}</M>；
              <M>{'\\mathrm{down}[1]=\\mathrm{down}[2]+\\mathrm{sz}[2]=1+2=3'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>根的 up 是 0。</b>根没有子树外，<M>{'\\mathrm{up}[1]=0'}</M>，距离和为 <M>{'3+0=3'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>由 1 传给 2。</b><M>{'\\mathrm{down}[1]'}</M> 去掉点 2 那一支，剩 <M>{'3-(1+2)=0'}</M>；子树外有 <M>{'3-2=1'}</M> 个点，各加 1 步。
              <M>{'\\mathrm{up}[2]=0+0+1=1'}</M>，距离和为 <M>{'1+1=2'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>由 2 传给 3。</b><M>{'\\mathrm{down}[2]'}</M> 去掉点 3 那一支，剩 <M>{'1-(0+1)=0'}</M>；子树外有 <M>{'3-1=2'}</M> 个点。
              <M>{'\\mathrm{up}[3]=1+0+2=3'}</M>，距离和为 <M>{'0+3=3'}</M>。三个答案 <M>{'3,2,3'}</M> 与第一课的公式 <M>{'f[v]=f[u]+n-2\\,\\mathrm{sz}[v]'}</M> 一致。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示固定根不动。点任意节点，它的距离和会<strong>拆成 down（子树内）与 up（子树外）</strong>，算式里能看到父亲的信息扣掉了哪一份。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看「内 + 外」怎么拼出答案</h2>
        <RerootInOutDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">多一维状态：按距离分层</h2>
        <div className="prose">
          <p>
            现在求「距离不超过 <M>{'k'}</M> 的点权和」。令 <M>{'dp[u][j]'}</M> 为 <M>{'u'}</M> 的<strong>子树内、距 <M>{'u'}</M> 恰好为 <M>{'j'}</M></strong> 的点权和，<M>{'0\\le j\\le k'}</M>。
            初值 <M>{'dp[u][0]=val_u'}</M>，第一遍合并孩子：
          </p>
          <MB>{'dp[u][j]\\mathrel{+}=dp[v][j-1]\\qquad(1\\le j\\le k)'}</MB>
          <p>
            第二遍把它补成全树的答案 <M>{'F[u][j]'}</M>。考虑距 <M>{'v'}</M> 为 <M>{'j'}</M> 的子树外的点：它距 <M>{'u'}</M> 恰为 <M>{'j-1'}</M>，且不在 <M>{'v'}</M> 的子树里。
            而 <M>{'F[u][j-1]'}</M> 中混入的 <M>{'v'}</M> 子树里的点，距 <M>{'u'}</M> 为 <M>{'j-1'}</M>，距 <M>{'v'}</M> 就是 <M>{'j-2'}</M>，总和正是 <M>{'dp[v][j-2]'}</M>。所以
          </p>
          <MB>{'F[v][j]=dp[v][j]+F[u][j-1]-dp[v][j-2]'}</MB>
          <p>
            <M>{'j=1'}</M> 时没有要减的项；<M>{'j=0'}</M> 时 <M>{'F[v][0]=dp[v][0]'}</M>。根没有子树外，<M>{'F[1]=dp[1]'}</M>。点 <M>{'i'}</M> 的答案是 <M>{'\\sum_{j=0}^{k}F[i][j]'}</M>。
            每条边处理 <M>{'k'}</M> 层，时间、空间都是 <M>{'O(nk)'}</M>。
          </p>
        </div>
        <div className="prose">
          <p>
            <strong>用三个点验证。</strong>链 <M>{'1-2-3'}</M>，点权 <M>{'1,2,3'}</M>，<M>{'k=2'}</M>。第一遍得到 <M>{'dp[3]=[3,0,0]'}</M>，<M>{'dp[2]=[2,3,0]'}</M>，<M>{'dp[1]=[1,2,3]'}</M>。
          </p>
          <p>
            由 1 补全 2：<M>{'F[2][2]=0+F[1][1]-dp[2][0]=0+2-2=0'}</M>，<M>{'F[2][1]=3+F[1][0]=3+1=4'}</M>。点 2 的两个邻居权为 1 和 3，和正是 4；距离为 2 的点没有，也对。
            若忘了减去 <M>{'dp[2][0]'}</M>，点 2 就会把自己当成距离为 2 的点。
          </p>
        </div>
        <InfoBox kind="warn" title="易错点">
          代码让 <M>{'F'}</M> 直接覆盖 <M>{'dp'}</M>，因此 <strong><M>{'j'}</M> 要从大到小</strong>：式中的 <M>{'dp[v][j-2]'}</M> 必须是子树内的旧值，从小到大会读到已经补过的新值。
          下标也容易写错：从 <M>{'u'}</M> 取的是第 <M>{'j-1'}</M> 层，从 <M>{'v'}</M> 减的是第 <M>{'j-2'}</M> 层。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P3047" name="[USACO12FEB] Nearby Cows G" src="USACO 2012" diff="普及+/提高-">
          <Field k="题意">
            树上每点有点权，给定 <M>{'k'}</M>，对<strong>每个点</strong>求与它距离不超过 <M>{'k'}</M> 的所有点（含自己）的点权和。
          </Field>
          <Field k="为什么选它">
            状态按距离分层，换根必须从父亲的信息里减去自己子树的贡献，正好练习本课的核心步骤。<M>{'k\\le20'}</M>，多出来的一维很小。
          </Field>
          <Field k="转移 · 复杂度">
            第一遍 <M>{'dp[u][j]\\mathrel{+}=dp[v][j-1]'}</M>；第二遍 <M>{'dp[v][j]\\mathrel{+}=dp[u][j-1]-dp[v][j-2]'}</M>，<M>{'j'}</M> 从大到小。时间、空间都是 <M>{'O(nk)'}</M>。
            链很长时递归也很深，栈不够就改成 BFS 序，两条转移不变。
          </Field>
          <Field k="参考代码（按距离分层换根）">
            <CodeBlock code={CODE_P3047} luogu="P3047" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1395" name="会议" src="洛谷原生" diff="普及">
          <Field k="题意">树上选一点，使所有点到它的距离和最小。</Field>
          <Field k="换个视角">
            把每点距离和写成 <M>{'f[u]=\\mathrm{down}[u]+\\mathrm{up}[u]'}</M>。把 <M>{'\\mathrm{up}[v]'}</M> 的式子代入，
            就得到 <M>{'f[v]=f[u]+n-2\\,\\mathrm{sz}[v]'}</M>，和第一课的变化量是同一件事的两种写法。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'\\mathrm{down}[u]=\\sum_v(\\mathrm{down}[v]+\\mathrm{sz}[v])'}</M>，<M>{'\\mathrm{up}'}</M> 由父亲传来。时间、空间都是 <M>{'O(n)'}</M>。
          </Field>
          <Field k="参考代码（down + up 写法）">
            <CodeBlock code={CODE_P1395} luogu="P1395" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P6419"
          name="[COCI 2014/2015 #1] Kamp"
          hint="拔高：对每个起点，求把所有人送回家的最短时间。先算走遍所有必经边再回到起点的往返路程，送完最后一人不必返回，所以减去到最远一家的距离；两部分都要换根。"
        />
        <Exercise pid="P1395" name="会议" hint="用 down 与 up 重写一遍，再和第一课的写法对拍，两份程序的输出应当一致。" />
        <Exercise pid="P3478" name="[POI 2008] STA-Station" hint="深度和最大：同样拆成 down + up。n≤10⁶，记得把递归改成 BFS 序。" />
      </section>

    </>
  )
}
