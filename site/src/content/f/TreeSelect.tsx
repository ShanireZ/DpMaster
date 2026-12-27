import { Link } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import IndepSetDemo from '../../components/demos/treedp/IndepSetDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { PostorderFigure, IndepDecisionFigure, CoverContrastFigure } from './TreeArt'

const CODE_P1352 = `
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

const int N = 6005;
vector<int> g[N];             // g[u]：u 的直接下属
int r[N];                     // 每个人的快乐值，可能是负数
int f[N][2];                  // f[u][0/1]：u 不选/选时，u 子树的最大快乐值
bool hasFa[N];                // 有没有上司，用来找根

void dfs(int u)
{
    f[u][0] = 0;              // 不选 u：先记 0
    f[u][1] = r[u];           // 选 u：先记自己的快乐值
    for (int v : g[u])
    {
        dfs(v);               // ★先把孩子的子树算完（后序）
        f[u][0] += max(f[v][0], f[v][1]); // u 不选：孩子选不选都行
        f[u][1] += f[v][0];   // u 选了：孩子只能不选
    }
}

int main()
{
    int n;
    cin >> n;
    for (int i = 1; i <= n; i++)
        cin >> r[i];

    for (int i = 1; i < n; i++)
    {
        int l, k;
        cin >> l >> k;        // l 的上司是 k
        g[k].push_back(l);
        hasFa[l] = true;
    }

    int root = 1;
    while (hasFa[root]) root++;   // 没有上司的那个人就是根

    dfs(root);
    cout << max(f[root][0], f[root][1]) << endl;
    return 0;
}`

const CODE_P2016 = `
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

const int N = 1505;
vector<int> g[N];
int f[N][2];                  // f[u][0]：u 不放兵；f[u][1]：u 放兵

void dfs(int u, int fa)       // fa 是从哪个点走来的，不再走回去
{
    f[u][0] = 0;
    f[u][1] = 1;              // u 放兵：先记 1 个
    for (int v : g[u])
    {
        if (v == fa) continue;
        dfs(v, u);
        f[u][0] += f[v][1];   // ★u 不放：边 u-v 只能靠 v 看守
        f[u][1] += min(f[v][0], f[v][1]); // u 放了：v 放不放都行
    }
}

int main()
{
    int n;
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        int u, cnt;
        cin >> u >> cnt;      // 本题点号从 0 开始，读入时加 1
        u++;
        while (cnt--)
        {
            int v;
            cin >> v;
            v++;
            g[u].push_back(v);    // ★边没有方向，两头都要记
            g[v].push_back(u);
        }
    }

    dfs(1, 0);                // 谁当根都行，答案一样
    cout << min(f[1][0], f[1][1]) << endl;
    return 0;
}`

export default function TreeSelect() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">从一场不能同席的舞会说起</h2>
        <div className="prose">
          <p>
            公司是一棵<strong>树</strong>：董事长在根，每个人往下带若干直接下属。现在办舞会，每个人到场会带来一份<strong>欢乐值</strong>。
            规矩只有一条：<strong>一个人和他的直接上司不能同时到场</strong>。要让总欢乐值最大，该请谁？
          </p>
          <p>
            用图论的话说：在树上选一个<strong>点集</strong>，使得<strong>没有一条边的两端同时被选</strong>，这样的点集叫<strong>独立集</strong>。
            要让选中点的权值和最大，就是<strong>最大权独立集</strong>。
          </p>
          <p>
            <strong>贪心行不行？</strong>按欢乐值从大到小挑，能选就选。设董事长的欢乐值是 <M>{'10'}</M>，他有两个下属，各 <M>{'6'}</M>。
            贪心先选董事长，两个下属都不能来，总和 <M>{'10'}</M>；放弃董事长、请两个下属，总和是 <M>{'12'}</M>。
          </p>
          <p>
            <strong>隔一层选一层呢？</strong>也不行。一条链上的欢乐值依次是 <M>{'9,2,1,8'}</M>，选第 1、3 个或第 2、4 个都得 <M>{'10'}</M>，而选两端得 <M>{'17'}</M>。
            枚举所有选法有 <M>{'2^n'}</M> 种，<M>{'n=6000'}</M> 时不可能完成。
            好在树可以拆：一个点的几棵子树之间没有边，可以各自求解，再往上合并。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="f/postorder" label="后序遍历：孩子先于父亲被处理"><PostorderFigure /></Diagram>
          <figcaption className="figure__cap">
            树形 DP 按<strong>后序遍历</strong>处理：先算完每棵子树，父亲再用孩子的结果做决定。
          </figcaption>
        </figure>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：这个点，选还是不选</h2>
        <div className="prose">
          <p>
            <strong>定状态。</strong>对每个点 <M>{'u'}</M> 记两个值，都只考虑以 <M>{'u'}</M> 为根的子树：
            <M>{'f[u][0]'}</M> 是 <strong>u 不选</strong>时的最大权值和，<M>{'f[u][1]'}</M> 是 <strong>u 选</strong>时的最大权值和。
          </p>
          <p>
            为什么要分两份？父亲能不能选，取决于孩子选没选。只记一个「子树最大值」，父亲就不知道这个最大值有没有用到孩子，无法判断是否冲突。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="f/decision" label="选点 u 时 f[u][0] 与 f[u][1] 的分叉"><IndepDecisionFigure /></Diagram>
          <figcaption className="figure__cap">
            u 不选，每个孩子选不选都行，各取 <M>{'\\max'}</M>；u 选了，孩子只能取「不选」的值。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>u 不选</strong>：每个孩子 <M>{'c'}</M> 选不选都行，各取较大的：
          </p>
          <MB>{'f[u][0]=\\sum_{c\\in son(u)}\\max\\big(f[c][0],\\,f[c][1]\\big)'}</MB>
          <p>
            <strong>u 选</strong>：所有孩子都<strong>不能选</strong>，再加上 u 自己的权 <M>{'w_u'}</M>：
          </p>
          <MB>{'f[u][1]=w_u+\\sum_{c\\in son(u)}f[c][0]'}</MB>
          <p>
            <strong>叶子</strong>没有孩子，两个求和都是空的，所以 <M>{'f[u][0]=0'}</M>、<M>{'f[u][1]=w_u'}</M>。
            根没有上司，答案是 <M>{'\\max(f[root][0],\\,f[root][1])'}</M>。
          </p>
          <p>
            <strong>为什么正确。</strong>对子树大小归纳。u 只有选与不选两种情况，不重不漏。u 的状态定下来之后，剩下的约束都落在各孩子的子树内部，
            因为不同孩子的子树之间没有边。于是各子树可以分别取最优再相加，而它们的最优值由归纳假设已经算对。
          </p>
        </div>
        <InfoBox kind="key" title="本质">
          状态里要记下<strong>父亲做决定时需要知道的信息</strong>，这里就是「u 选没选」。每条边只在合并时用到一次，时间、空间都是 <M>{'O(n)'}</M>。
          <M>{'f[u][0/1]'}</M> 是树形 DP 最基本的写法，后面几课都在它的基础上增加状态。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            根 <M>{'1'}</M>（权 3）带两个孩子 <M>{'2'}</M>（权 6）、<M>{'3'}</M>（权 2）；<M>{'2'}</M> 再带两个叶子 <M>{'4'}</M>（权 4）、<M>{'5'}</M>（权 7）。后序为 <M>{'4,5,2,3,1'}</M>，下面把 <M>{'(f[u][0],f[u][1])'}</M> 写成一对：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>叶子 4、5、3。</b> 没有孩子：<M>{'f[4]=(0,4)'}</M>、<M>{'f[5]=(0,7)'}</M>、<M>{'f[3]=(0,2)'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>节点 2</b>（权 6，孩子 4、5）。不选：<M>{'\\max(0,4)+\\max(0,7)=11'}</M>；选：<M>{'6+0+0=6'}</M>。得 <M>{'f[2]=(11,6)'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>根 1</b>（权 3，孩子 2、3）。不选：<M>{'\\max(11,6)+\\max(0,2)=13'}</M>；选：<M>{'3+f[2][0]+f[3][0]=3+11+0=14'}</M>。得 <M>{'f[1]=(13,14)'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">✓</span>
            <div className="step__b">
              <b>答案</b> <M>{'\\max(13,14)=14'}</M>，选的是 <strong>1、4、5</strong>：<M>{'3+4+7=14'}</M>，没有一对直接上下级同时到场。
            </div>
          </div>
        </div>
        <InfoBox kind="warn" title="树很深时，递归会爆栈">
          树形 DP 常写成递归，层数等于树的深度。一条有几十万个点的链，在默认只有 1 到 8 MB 的栈上就可能崩溃。
          这时可以放宽栈的限制，或者先求 BFS 序，再倒着扫一遍代替递归，写法见 <Link to="/part/e/basic" style={{ color: 'var(--accent-2)' }}>E 部分·换根基础模型</Link>。
        </InfoBox>
        <div className="prose">
          <p>
            <strong>怎样找回选了谁？</strong>从根往下再走一遍。上司选了，这个人就不能选；上司没选，就比较 <M>{'f[u][1]'}</M> 与 <M>{'f[u][0]'}</M>，取较大的那种情况。
            上例中 1 选；所以 2、3 不选；2 不选，于是 4 比较 <M>{'4>0'}</M>，5 比较 <M>{'7>0'}</M>，两人都选。
          </p>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面演示的公司比上例多一个人（4 号主管）。改任意员工的欢乐值，看 <M>{'f[u][0/1]'}</M> 自底向上重新算出，最后标出选了谁。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看两个状态自底向上算出来</h2>
        <IndepSetDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">最小点覆盖：约束从「不能都选」变成「至少选一个」</h2>
        <div className="prose">
          <p>
            换一个问题：在树的点上<strong>放最少的士兵，看守所有边</strong>，每条边至少有一端站着士兵。这叫<strong>最小点覆盖</strong>。
            状态仍是 <M>{'f[u][0/1]'}</M>，表示 u 不放或放，值改为最少的士兵数：
          </p>
          <MB>{'f[u][0]=\\sum_{c}f[c][1]\\qquad f[u][1]=1+\\sum_{c}\\min\\big(f[c][0],f[c][1]\\big)'}</MB>
          <p>
            u <strong>不放</strong>兵时，每条 <M>{'u\\text{-}c'}</M> 边只能靠 c 看守，孩子<strong>必须放</strong>。u 放了兵，这些边都已经有人看守，孩子放不放都行。
            独立集里是 u 选了才限制孩子，点覆盖里是 u 没选才限制孩子。
          </p>
          <p>
            两者其实是同一件事。点集 <M>{'S'}</M> 是独立集，意思是没有边的两端都在 <M>{'S'}</M> 中，也就是每条边至少有一端<strong>不在</strong> <M>{'S'}</M> 中，
            这正是说剩下的点构成点覆盖。所以独立集与点覆盖互为补集，<strong>最小点覆盖数 = n − 最大独立集的点数</strong>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="f/contrast" label="同一棵树上的最大独立集与最小点覆盖互补"><CoverContrastFigure /></Diagram>
          <figcaption className="figure__cap">
            同一棵树：最大独立集选 2、4，剩下的 1、3 正好是一个最小点覆盖。
          </figcaption>
        </figure>
        <InfoBox kind="warn" title="易错点：照抄独立集的转移">
          写点覆盖时，常见的错误是让 u 不放兵时孩子仍然随意。先写清约束：<strong>独立集是「一条边不能两端都选」，点覆盖是「一条边不能两端都不选」</strong>，再决定哪种状态会限制孩子。
          如果约束改成「每个点自己或邻居要有人」，两种状态就不够了，见 <Link to="/part/f/cover" style={{ color: 'var(--accent-2)' }}>覆盖 / 支配 / 染色</Link>。
        </InfoBox>
        <div className="prose">
          <p>
            <strong>什么时候不能用？</strong>这套做法依赖「子树之间没有边」。图里有环时，同一个点的几个分支会互相影响，不能直接相加。
            一般图上的最大独立集是 NP 难问题，目前没有已知的多项式算法。如果输入是无根树，任选一个点当根即可，答案与根的选择无关。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1352" name="没有上司的舞会" src="洛谷原生" diff="普及">
          <Field k="题意">
            <M>{'n'}</M> 名职员构成一棵树，每人有快乐值 <M>{'r_i'}</M>（可能为负）。直接上司来了，下属就不来。求到场者快乐值之和的最大值。
          </Field>
          <Field k="对应关系">
            就是最大权独立集。<M>{'f[u][0]'}</M> 表示 u 不来，<M>{'f[u][1]'}</M> 表示 u 来，答案取根的两个状态中较大的。
            快乐值为负时不用特殊处理，取 <M>{'\\max'}</M> 时自然会选「不来」。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[u][0]=\\sum_c\\max(f[c][0],f[c][1])'}</M>，<M>{'f[u][1]=r_u+\\sum_c f[c][0]'}</M>；一遍 DFS，<M>{'O(n)'}</M>。
          </Field>
          <Field k="参考代码（邻接表 + 后序 DFS）">
            <CodeBlock code={CODE_P1352} luogu="P1352" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P2016" name="[SEERC 2000] 战略游戏" src="SEERC 2000" diff="普及">
          <Field k="题意">
            在树的节点上放士兵，每个士兵能看守<strong>与它相连的所有边</strong>。求看守全部边所需的<strong>最少士兵数</strong>。
          </Field>
          <Field k="为什么选它">
            它是最小点覆盖，状态与独立集相同，约束不同。两题对照着写，能看清约束怎样决定转移。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[u][0]=\\sum_c f[c][1]'}</M>，<M>{'f[u][1]=1+\\sum_c\\min(f[c][0],f[c][1])'}</M>；<M>{'O(n)'}</M>。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P2016} luogu="P2016" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise pid="P2458" name="[SDOI2006] 保安站岗" hint="最小支配集：除了选与不选，还要区分「已被孩子看住」与「等父亲来看」，共三个状态。在「覆盖 / 支配 / 染色」一课详细讲。" />
        <Exercise pid="P1122" name="最大子树和" hint="f[u] 是以 u 为最高点的连通块的最大权值和。孩子的贡献为正才接上，即 max(0, f[c])；答案对所有 u 取最大。" />
        <Exercise pid="P1352" name="没有上司的舞会" hint="不看代码独立写一遍：建树、找根、后序 DFS 填 f[u][0/1]。写完再加一步，输出具体请了哪些人。" />
      </section>

    </>
  )
}
