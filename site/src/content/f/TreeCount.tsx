import { Link } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import JointWeightDemo from '../../components/demos/treedp/JointWeightDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { JointWeightFigure, PostorderFigure, BracketTreeFigure } from './TreeArt'

const CODE_P1351 = `
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;
typedef long long ll;

const int N = 200005;
const ll MOD = 10007;
vector<int> g[N];
ll w[N];

int main()
{
    int n;
    cin >> n;
    for (int i = 1; i < n; i++)
    {
        int a, b;
        cin >> a >> b;
        g[a].push_back(b);
        g[b].push_back(a);
    }
    for (int i = 1; i <= n; i++)
        cin >> w[i];

    ll sumAns = 0, maxAns = 0;
    for (int m = 1; m <= n; m++)          // 枚举中间点
    {
        ll s1 = 0, s2 = 0;                // 邻居的权和、平方和
        ll mx1 = 0, mx2 = 0;              // 最大、次大的邻居权
        for (int v : g[m])
        {
            s1 += w[v];
            s2 += w[v] * w[v];
            if (w[v] > mx1)
            {
                mx2 = mx1;
                mx1 = w[v];
            }
            else if (w[v] > mx2)
            {
                mx2 = w[v];
            }
        }
        // ★以 m 为中点的有序点对：和的平方 - 平方和（先算准，再取模）
        sumAns = (sumAns + (s1 * s1 - s2) % MOD) % MOD;
        maxAns = max(maxAns, mx1 * mx2);  // 最大值不取模
    }
    cout << maxAns << " " << sumAns << endl;
    return 0;
}`

const CODE_P5658 = `
#include <iostream>
#include <string>
#include <vector>
using namespace std;
typedef long long ll;

const int N = 500005;
vector<int> g[N];
int fa[N];
int lst[N];                   // lst[u]：根到 u 的串里，最靠后的未匹配 '('，没有则为 0
ll f[N];                      // f[u]：以 u 结尾的合法子串数
ll k[N];                      // k[u]：根到 u 的串里合法子串的总数

int main()
{
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    int n;
    string s;
    cin >> n >> s;
    for (int i = 2; i <= n; i++)
    {
        cin >> fa[i];
        g[fa[i]].push_back(i);
    }

    ll ans = 0;
    vector<int> order = {1};              // BFS 序：父亲先于孩子，也不会爆栈
    for (int i = 0; i < n; i++)
    {
        int u = order[i];
        int m = lst[fa[u]];               // 走到 u 之前的栈顶
        if (s[u - 1] == '(')
        {
            lst[u] = u;                   // 左括号入栈，f[u] = 0
        }
        else if (m != 0)
        {
            f[u] = f[fa[m]] + 1;          // ★与 m 配对，再接上 m 前面的合法子串
            lst[u] = lst[fa[m]];          // 弹出 m，栈回到 m 入栈之前
        }
        // 右括号配不上：f[u] = 0，lst[u] = 0，都是初值

        k[u] = k[fa[u]] + f[u];
        ans ^= u * k[u];                  // 本题输出所有 u * k[u] 的异或和
        for (int v : g[u]) order.push_back(v);
    }
    cout << ans << endl;
    return 0;
}`

export default function TreeCount() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">从「求最优」转向「数个数」</h2>
        <div className="prose">
          <p>
            前几课求的是最大权、最小造价、最长链。这一课要<strong>数</strong>：满足条件的点对、选法或子串有多少个，或者它们的某个量加起来是多少。
          </p>
          <p>
            求最值时，同一个方案看两遍没有关系；计数时，<strong>每个对象必须恰好数一次</strong>。所以第一步总是给每个对象找一个<strong>唯一的代表</strong>，再按代表分类。
          </p>
          <p>
            先看<strong>距离恰为 2 的点对</strong>：树上每点有权，求所有这样的点对的权乘积之和，以及最大的乘积。两两枚举是 <M>{'O(n^2)'}</M>，<M>{'n=2\\times10^5'}</M> 时太慢。
          </p>
          <p>
            两点距离为 2，说明它们之间恰好隔着一个点。树上两点间只有一条路径，所以这个<strong>中间点是唯一的</strong>。
            反过来，任何点 <M>{'m'}</M> 的两个不同邻居，距离都是 2。于是改为<strong>枚举中间点</strong>，不重不漏。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="f/count/pairs" label="距离为 2 的点对有一个公共中间点"><JointWeightFigure /></Diagram>
          <figcaption className="figure__cap">
            距离为 2 的点对 <M>{'(a,b)'}</M> 只有一个中间点 <M>{'m'}</M>。枚举 m，把它的邻居两两配对，就得到所有这样的点对。
          </figcaption>
        </figure>
      </section>

      <section className="lesson">
        <h2 className="section-title">一个中间点，只扫一遍邻居</h2>
        <div className="prose">
          <p>
            设 <M>{'m'}</M> 的邻居权为 <M>{'x_1,x_2,\\dots,x_k'}</M>。把 <M>{'(x_1+\\cdots+x_k)^2'}</M> 展开，会得到所有的 <M>{'x_ix_j'}</M>，去掉 <M>{'i=j'}</M> 的项，剩下的就是<strong>有序</strong>点对的乘积之和：
          </p>
          <MB>{'\\sum_{i\\ne j} x_i x_j=\\Big(\\sum_i x_i\\Big)^2-\\sum_i x_i^2'}</MB>
          <p>
            「有序」是指 <M>{'(a,b)'}</M> 与 <M>{'(b,a)'}</M> 各算一次。若题目只要无序点对，再除以 2。
            最大乘积更简单：权为正数时，就是邻居中<strong>最大与次大</strong>的乘积。
          </p>
          <p>
            每个中间点花的时间与它的邻居数成正比。所有点的邻居数加起来是 <M>{'2(n-1)'}</M>，所以总共 <M>{'O(n)'}</M>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="f/count/around" label="m 的邻居是父亲加上所有孩子"><PostorderFigure /></Diagram>
          <figcaption className="figure__cap">
            在有根树上，m 的邻居是<strong>父亲加上所有孩子</strong>，不要漏掉父亲。用邻接表就不必区分。
          </figcaption>
        </figure>
        <InfoBox kind="key" title="本质">
          数点对时，不枚举点对，而枚举它们<strong>唯一的代表</strong>，例如中间点或路径的最高点，再用一个式子一次算出这个代表的全部贡献。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            小树：根 <M>{'1'}</M> 带 <M>{'2,3,4'}</M>；<M>{'2'}</M> 又带 <M>{'5,6'}</M>。权 <M>{'w=[5,3,2,4,6,1]'}</M>。逐个中间点统计：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>中间点 1</b>（邻居 2、3、4，权 3、2、4）。和为 <M>{'9'}</M>，平方和为 <M>{'9+4+16=29'}</M>，乘积和 <M>{'9^2-29=52'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>中间点 2</b>（邻居 1、5、6，权 5、6、1）。和为 <M>{'12'}</M>，平方和为 <M>{'25+36+1=62'}</M>，乘积和 <M>{'144-62=82'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>点 3、4、5、6</b> 只有一个邻居，凑不出点对，贡献为 0。
            </div>
          </div>
          <div className="step">
            <span className="step__n">✓</span>
            <div className="step__b">
              <b>总和</b> <M>{'52+82=134'}</M>；<b>最大乘积</b>是中间点 2 的 <M>{'5\\times6=30'}</M>，来自点 1 与点 5。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          在下面的演示中<strong>点选中间点</strong>，它的邻居会高亮，并列出所有距离为 2 的点对与乘积和。点权可以修改。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">点选中间点，看它连出哪些点对</h2>
        <JointWeightDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">数选法：乘法、加法与取模</h2>
        <div className="prose">
          <p>
            把「最大独立集」改成「独立集有多少个」（空集也算）。状态不变，<M>{'g[u][0/1]'}</M> 表示 u 不选或选时，子树里的选法数：
          </p>
          <MB>{'g[u][0]=\\prod_{c}\\big(g[c][0]+g[c][1]\\big),\\qquad g[u][1]=\\prod_{c}g[c][0]'}</MB>
          <p>
            一个孩子的几种情况互不重叠，用<strong>加法</strong>；不同孩子各选各的，用<strong>乘法</strong>。叶子的两个值都是 1，答案是根的两个值之和。
            方案数增长很快，题目通常要求对 <M>{'p'}</M> 取模，每次乘法后立刻取模，中间用 <M>{'\\text{long long}'}</M>。
          </p>
          <p>
            以链 <M>{'1-2-3'}</M> 为例。以 1 为根，三个点依次是 <M>{'g[3]=(1,1)'}</M>、<M>{'g[2]=(2,1)'}</M>、<M>{'g[1]=(3,2)'}</M>，共 5 个；
            以 2 为根，<M>{'g[2]=(2\\times2,\\,1\\times1)=(4,1)'}</M>，也是 5 个。
          </p>
          <p>
            <strong>什么时候与根有关？</strong>「独立集」的定义里没有根，所以<strong>选哪个点当根，总数都一样</strong>，只需固定一个根算一遍。
            再如数非空的连通点集：每个点集有唯一的最高点，令 <M>{'h[u]=\\prod_c(1+h[c])'}</M> 为最高点是 u 的个数，总数是 <M>{'\\sum_u h[u]'}</M>。
            其中 <M>{'1+h[c]'}</M> 的 1 表示不要孩子 c 那一支。链 <M>{'1-2-3'}</M> 以 1 为根，<M>{'h[3]=1,\\ h[2]=2,\\ h[1]=3'}</M>，共 6 个，与直接列举一致。
          </p>
          <p>
            如果问的是「<strong>对每个 u</strong>，包含 u 的连通点集有几个」，答案随 u 而变，就要换根。
            换根时不要用除法去掉一个孩子，因为 <M>{'1+h[c]'}</M> 可能恰好是 <M>{'p'}</M> 的倍数，没有逆元。改用前缀与后缀乘积，见 <Link to="/part/e/inout" style={{ color: 'var(--accent-2)' }}>E 部分·子树内外合并</Link>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">沿根链递推：括号树</h2>
        <div className="prose">
          <p>
            还有一类计数从<strong>父亲推向孩子</strong>。树上每个点写着 <M>{'('}</M> 或 <M>{')'}</M>，从根走到 u 得到一个括号串。对每个 u，求这个串里有多少个<strong>合法括号子串</strong>。
          </p>
          <p>
            按子串的<strong>最后一个字符</strong>分类。设 <M>{'f[u]'}</M> 是以 u 结尾的合法子串数。
            u 是左括号，或者是配不上的右括号时，<M>{'f[u]=0'}</M>。u 是右括号并与左括号 <M>{'m'}</M> 配对时，设 <M>{'p'}</M> 是 <M>{'m'}</M> 的父亲：
          </p>
          <MB>{'f[u]=f[p]+1,\\qquad k[u]=k[\\mathrm{fa}[u]]+f[u]'}</MB>
          <p>
            理由是：以 u 结尾的合法子串一定包含从 <M>{'m'}</M> 到 <M>{'u'}</M> 这一段。前面要么什么都没有，这是 1 个；要么再接一个以 <M>{'p'}</M> 结尾的合法子串，有 <M>{'f[p]'}</M> 个。
            <M>{'k[u]'}</M> 是根到 u 的总数，等于父亲的总数加上新增的 <M>{'f[u]'}</M> 个。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="f/count/bracket" label="沿根链往下，右括号配对后由前一位递推 f"><BracketTreeFigure /></Diagram>
          <figcaption className="figure__cap">
            根链「(())」：<M>{'f'}</M> 依次为 <M>{'0,0,1,1'}</M>。后两位各结尾 1 个合法子串，即 <M>{'()'}</M> 与 <M>{'(())'}</M>，合计 2 个。
          </figcaption>
        </figure>
        <InfoBox kind="warn" title="易错点：不同分支不能共用同一个栈">
          在一条链上，用栈就能找到配对的左括号。在树上，走完一支再走另一支时，栈必须恢复成分叉处的样子。
          可以在递归返回时撤销修改；也可以像下面的代码那样，让每个点记住自己的栈顶 <M>{'\\mathrm{lst}[u]'}</M>。弹出 <M>{'m'}</M> 之后，新的栈顶就是 <M>{'\\mathrm{lst}[p]'}</M>，不需要撤销，也不需要递归。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1351" name="[NOIP2014] 联合权值" src="NOIP 2014 提高组" diff="普及+/提高">
          <Field k="题意">
            无根树每点有权 <M>{'w_i'}</M>。距离恰为 2 的<strong>有序</strong>点对 <M>{'(u,v)'}</M> 产生联合权值 <M>{'w_u\\cdot w_v'}</M>。求其中的<strong>最大值</strong>，以及<strong>总和</strong>对 10007 取模的结果。
          </Field>
          <Field k="对应关系">
            枚举中间点 m。乘积和用 <M>{'(\\sum w)^2-\\sum w^2'}</M>，最大乘积用最大与次大的邻居。最大值不取模，只有总和取模。
          </Field>
          <Field k="转移 · 复杂度">
            不需要 DP 数组，也不需要选根，直接循环每个点的邻接表，时间、空间都是 <M>{'O(n)'}</M>。
          </Field>
          <Field k="参考代码（枚举中间点）">
            <CodeBlock code={CODE_P1351} luogu="P1351" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P5658" name="[CSP-S2019] 括号树" src="CSP-S 2019" diff="提高+/省选-">
          <Field k="题意">
            <M>{'n'}</M> 个点的树，1 号是根，每点标 <M>{'('}</M> 或 <M>{')'}</M>。设 <M>{'k_u'}</M> 是根到 u 的串里合法括号子串的个数，输出所有 <M>{'u\\cdot k_u'}</M> 的<strong>异或和</strong>。
          </Field>
          <Field k="为什么选它">
            信息从父亲传给孩子，与前面自底向上的合并方向相反，同时要处理好分叉处的栈。
          </Field>
          <Field k="转移 · 复杂度">
            按 BFS 序处理，父亲先于孩子，每个点 <M>{'O(1)'}</M>，总共 <M>{'O(n)'}</M>。
            <M>{'n=5\\times10^5'}</M> 时，<M>{'k_u'}</M> 与 <M>{'u\\cdot k_u'}</M> 都会超出 <M>{'\\text{int}'}</M>，要用 <M>{'\\text{long long}'}</M>。
          </Field>
          <Field k="参考代码（BFS 序 + 记住栈顶）">
            <CodeBlock code={CODE_P5658} luogu="P5658" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise pid="P2585" name="[ZJOI2006] 三色二叉树（计数向）" hint="把求绿点的最值改成数合法染色的方案：两个孩子的方案数相乘，再对合法的颜色组合相加。只有一个孩子时，只枚举这个孩子的颜色。" />
        <Exercise pid="P1131" name="[ZJOI2007] 时态同步" hint="累加型：f[u] 是 u 到子树叶子的最长距离，每条孩子边补到与最长的一样长，把所有差值加进答案，结果要用 long long。" />
        <Exercise pid="P1352" name="没有上司的舞会（回顾）" hint="原题求最大快乐值。写完后改成数「合法的邀请方案有多少种」，对照看 max 与加法、加法与乘法怎样互换。" />
      </section>

    </>
  )
}
