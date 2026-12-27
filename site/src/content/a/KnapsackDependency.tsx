import { Link } from 'react-router-dom'
import { MousePointerClick, Network } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import KnapsackDependencyDemo from '../../components/demos/knapsack/KnapsackDependencyDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { DepSetupFigure, DepReduceFigure, DepTransitionFigure } from './KnapsackDependencyArt'

const CODE_P1064 = `
#include <iostream>
#include <algorithm>
using namespace std;

int mw[65], mv[65];             // 主件的费用、价值(=价格×重要度)
int aw[65][3], av[65][3];       // 每个主件的附件(至多 2 个)：费用、价值
int cnt[65];                    // 每个主件挂了几个附件
bool isMain[65];                // 第 i 件是不是主件
long long f[32005];             // f[j]：花费不超过 j 时的最大 价格×重要度 之和

int main()
{
    int n, m;
    cin >> n >> m;              // n=总钱数，m=物品数
    for (int i = 1; i <= m; i++)
    {
        int v, p, q;
        cin >> v >> p >> q;     // v=价格, p=重要度(1~5), q=0 主件 / 否则=所属主件编号
        if (q == 0)             // 是主件
        {
            isMain[i] = true;
            mw[i] = v;
            mv[i] = v * p;
        }
        else                    // 是附件，挂到主件 q 上
        {
            aw[q][cnt[q]] = v;
            av[q][cnt[q]] = v * p;
            cnt[q]++;
        }
    }

    for (int i = 1; i <= m; i++)    // 逐个主件，当作「一组」
    {
        if (!isMain[i]) continue;   // i 是附件，跳过
        for (int j = n; j >= mw[i]; j--)    // ★逆推：每组至多选一个组合
        {
            long long best = f[j];          // 整组都不选
            // 枚举本主件的合法组合(含主件)，对附件的每个子集取一遍
            for (int s = 0; s < (1 << cnt[i]); s++)
            {
                int w = mw[i], val = mv[i];         // 组合恒含主件
                for (int k = 0; k < cnt[i]; k++)
                    if (s >> k & 1)                 // 该附件入选
                    {
                        w += aw[i][k];
                        val += av[i][k];
                    }
                if (j >= w)
                    best = max(best, f[j - w] + val);
            }
            f[j] = best;                    // 比完整组才写回
        }
    }

    cout << f[n] << endl;
    return 0;
}`

export default function KnapsackDependency() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">选附件之前，必须先选主件</h2>
        <div className="prose">
          <p>
            看一个例子：有一件<strong>主件</strong> <M>{'(w,v)=(2,3)'}</M>，它有两件<strong>附件</strong>，
            附件 1 是 <M>{'(2,4)'}</M>，附件 2 是 <M>{'(3,5)'}</M>，背包容量 <M>{'W=7'}</M>。
            规则是：<strong>要选附件，必须同时选它的主件</strong>；主件可以单独选。目标仍是在不超重的前提下让<strong>总价值最大</strong>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/dep/setup" label="一个主件与两个附件，附件依赖主件"><DepSetupFigure /></Diagram>
          <figcaption className="figure__cap">1 个主件和 2 个附件。连线表示依赖：不选主件，就不能选它的附件。</figcaption>
        </figure>
        <div className="prose">
          <p>
            把三件当成<strong>独立的 01 物品</strong>会出错。例如容量只有 2 时，01 背包会只选附件 1，价值 4；但它没有主件，不合法，正确答案是只选主件，价值 3。
          </p>
          <p>
            换个角度，把主件和它的附件看成<strong>一族</strong>，这一族的合法选法其实很少：整族都不选，或者选了主件之后，每个附件再各自决定带不带，也就是<strong>仅主、主+附1、主+附2、主+附1+2</strong>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">转成分组背包：把「主件 + 附件子集」打包</h2>
        <div className="prose">
          <p>
            主件加上附件的<strong>某个子集</strong>，叫一个<strong>组合</strong>。组合的费用和价值，分别是其中各件的费用之和、价值之和。
            本例有两个附件，子集共 <M>{'2^2=4'}</M> 个，所以有 4 个组合：
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/dep/reduce" label="把主件与附件子集枚举成四个组合，归为同一组"><DepReduceFigure /></Diagram>
          <figcaption className="figure__cap">
            4 个组合的（费用, 价值）：仅主 (2,3)，主+附1 (4,7)，主+附2 (5,8)，主+附1+2 (7,12)。它们归为同一组，组内至多选一个。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            一个主件最后只会落实成其中一个组合，或者整族不选。这正是
            <Link to="/part/a/group" style={{ color: 'var(--accent-2)' }}>分组背包</Link>的规则：<strong>每个主件是一组，组内物品是它的各个组合，每组至多选一个</strong>。
          </p>
          <p>
            <strong>为什么两个问题等价。</strong>任取一种满足依赖的选法，对每个主件看它那一族：没选主件，附件也一定没选，对应「本组不选」；选了主件，所带的附件恰好是某个子集，对应唯一的一个组合。
            反过来，每组至多选一个组合，因为组合里一定有主件，拆开后也一定满足依赖。两边的选法一一对应，费用和价值都相同，所以最优值相同。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移</h2>
        <div className="prose">
          <p>
            设 <M>{'f[j]'}</M> 为费用不超过 <M>{'j'}</M> 时的最大价值，初值全为 0。逐个主件更新，每个主件是一组：
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/dep/transition" label="有依赖的背包落到分组背包的一格转移"><DepTransitionFigure /></Diagram>
          <figcaption className="figure__cap">每格 f[j] 有两类来源：不选本组，主件和附件都不要；或者在组内枚举组合 c，取其中最大的。两类都用处理本组之前的旧值。</figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>不选本组</strong>：价值就是处理本组<strong>之前</strong>的 <M>{'f[j]'}</M>。
          </p>
          <p>
            <strong>选组合 <M>{'c'}</M></strong>（要求 <M>{'j\\ge w_c'}</M>）：剩下的 <M>{'j-w_c'}</M> 留给之前处理过的各组，价值是 <M>{'f[j-w_c]+v_c'}</M>。把每个组合都试一遍，取最大：
          </p>
          <MB>{'f[j]=\\max\\Big(f[j],\\ \\max_{c\\,\\in\\,\\text{本组},\\ w_c\\le j}\\big(f[j-w_c]+v_c\\big)\\Big)'}</MB>
          <p>
            循环次序与分组背包相同：<strong>外层枚举主件，中层容量 <M>{'j'}</M> 逆推，内层枚举本组的组合</strong>。逆推保证各组合都从旧值出发，所以一组至多选一个组合。
            第 <M>{'i'}</M> 个主件有 <M>{'k_i'}</M> 个附件时，总时间是 <M>{'O(W\\cdot\\sum 2^{k_i})'}</M>，空间是 <M>{'O(W)'}</M>。
          </p>
        </div>
        <InfoBox kind="key" title="依赖写进了物品的定义">
          每个组合<strong>都含有主件</strong>，所以「有附件而没有主件」的选法根本不会出现，转移里不需要再检查依赖。剩下的只是一道普通的<Link to="/part/a/group" style={{ color: 'var(--accent-2)' }}>分组背包</Link>。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            用本例：主件 <M>{'(2,3)'}</M>，附件 <M>{'(2,4)'}</M> 与 <M>{'(3,5)'}</M>，容量 7。
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>枚举组合。</b> 仅主 <M>{'(2,3)'}</M>，主+附1 <M>{'(4,7)'}</M>，主+附2 <M>{'(5,8)'}</M>，主+附1+2 <M>{'(7,12)'}</M>。四者是同一组，至多选一个。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>初始化。</b> 处理这一组之前，任何容量下 <M>{'f[j]=0'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>看容量 4。</b> 装得下的组合有两个：仅主给出 <M>{'f[2]+3=3'}</M>，主+附1 给出 <M>{'f[0]+7=7'}</M>。取较大者，<M>{'f[4]=7'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>看容量 7。</b> 四个组合都装得下，依次给出 <M>{'3,\\ 7,\\ 8,\\ 12'}</M>。所以 <M>{'f[7]=12'}</M>，主件带上两个附件，费用 <M>{'2+2+3=7'}</M>，价值 <M>{'3+4+5=12'}</M>。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示先列出 4 个组合的（费用, 价值），再<strong>逐格</strong>做这一组的转移。改主件、附件的 <M>{'w,v'}</M> 或容量试试。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看它先列组合，再逐格转移</h2>
        <KnapsackDependencyDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">附件很多时：不必枚举子集</h2>
        <div className="prose">
          <p>
            一个主件有 <M>{'k'}</M> 个附件，就有 <M>{'2^k'}</M> 个组合，<M>{'k=20'}</M> 时已超过一百万。其实<strong>主件选定之后，附件之间没有任何限制</strong>，它们就是一批普通的 01 物品。于是可以这样处理一族：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>强制选主件。</b>另开数组 <M>{'h'}</M>：<M>{'j\\ge w_0'}</M> 时 <M>{'h[j]=f[j-w_0]+v_0'}</M>，否则 <M>{'h[j]=-\\infty'}</M>。<M>{'(w_0,v_0)'}</M> 是主件的费用和价值。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>在 <M>{'h'}</M> 上放附件。</b>每个附件做一轮 01 逆推：<M>{'h[j]=\\max(h[j],\\ h[j-w]+v)'}</M>。因为 <M>{'h'}</M> 的每个有效值都含有主件，附件不会脱离主件。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>与「整族不选」比较。</b><M>{'f[j]=\\max(f[j],\\ h[j])'}</M>。
            </div>
          </div>
        </div>
        <div className="prose">
          <p>
            一族只需 <M>{'O(W(k+1))'}</M> 时间，不再有 <M>{'2^k'}</M>。所有族加起来是 <M>{'O(W\\cdot \\text{物品总数})'}</M>，与 01 背包相同。附件至多两个时，直接枚举 4 个组合更好写。
          </p>
        </div>
        <InfoBox kind="warn" title="附件还有自己的附件时，就要在树上做">
          如果附件也能有附件，依赖关系就成了<strong>树</strong>。P2014 选课就是这样：一门课最多有一门直接先修课，先修课又有自己的先修课。
          这时设 <M>{'f[u][j]'}</M> 为<strong>选了 <M>{'u'}</M>、并在 <M>{'u'}</M> 的子树里共选 <M>{'j'}</M> 门</strong>的最优值，再把各个孩子的子树当作一组一组的物品合并进来。细节见 <Link to="/part/f" style={{ color: 'var(--accent-2)' }}>F 树形 DP</Link>。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1064" name="[NOIP 2006 提高组] 金明的预算方案" src="NOIP2006 提高组" diff="普及+/提高-">
          <Field k="题意">
            总钱数 <M>{'n'}</M>，<M>{'m'}</M> 件物品，每件给出价格 <M>{'v'}</M>、重要度 <M>{'p(1\\sim5)'}</M>、以及归属 <M>{'q'}</M>（<M>{'q=0'}</M> 为主件，否则表示它是第 <M>{'q'}</M> 号主件的附件）。每个主件<strong>至多 2 个附件</strong>，选附件必先选其主件。求 <M>{'\\sum v\\times p'}</M> 的最大值。
          </Field>
          <Field k="对应关系">
            价格是费用，<M>{'v\\times p'}</M> 是价值，总钱数 <M>{'n'}</M> 是容量。<strong>每个主件是一组</strong>，组内物品是仅主、主+附1、主+附2、主+附1+2 这些组合。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[j]=\\max(f[j],\\ f[j-w_c]+v_c)'}</M>，外层枚举主件，中层 <M>{'j'}</M> 逆推，内层枚举本组的组合。每组至多 4 个组合，时间 <M>{'O(nm)'}</M>，空间 <M>{'O(n)'}</M>。
          </Field>
          <Field k="读入时要注意">
            附件可能排在主件<strong>前面</strong>。所以先把全部物品读完，按所属主件归好类，再开始做 DP。
          </Field>
          <Field k="参考代码（枚举组合的分组背包）">
            <CodeBlock code={CODE_P1064} luogu="P1064" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P2014" name="[CTSC1997] 选课" src="CTSC1997（洛谷原生 P）" diff="普及+/提高-">
          <Field k="题意">
            <M>{'n'}</M> 门课，每门有学分，部分课有<strong>唯一先修课</strong>（选它必先选先修）。先修关系把课程连成<strong>森林</strong>。选 <M>{'m'}</M> 门课，求最大学分和。
          </Field>
          <Field k="为什么选它">
            它把依赖从「主件和附件」两层推广到<strong>树</strong>，不能再枚举子集，而要在树上做 DP。它是从本课走向树上背包的桥梁。
          </Field>
          <Field k="思路">
            加一门学分为 0 的虚拟课 <M>{'0'}</M>，作为所有没有先修课的课的父结点，森林就变成一棵树，选课总数从 <M>{'m'}</M> 变成 <M>{'m+1'}</M>。然后做树上背包，答案是 <M>{'f[0][m+1]'}</M>。完整做法见 <Link to="/part/f" style={{ color: 'var(--accent-2)' }}>F 树形 DP</Link>。
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <p className="prose" style={{ maxWidth: 'none', fontSize: '13.5px', color: 'var(--text-3)', marginBottom: 'var(--sp-4)' }}>
          先独立写出两层依赖的 P1064，再去 <Link to="/part/f" style={{ color: 'var(--accent-2)' }}>F 树形 DP</Link> 学完树上背包后完成 P2014。
        </p>
        <Exercise
          pid="P1064"
          name="[NOIP 2006 提高组] 金明的预算方案"
          hint="先按枚举组合的写法完成，价值是价格乘重要度。再改用数组 h 的写法重做一遍：先强制选主件，再对附件做 01 逆推，两种写法答案应相同。"
        />
        <Exercise
          pid="P2014"
          name="[CTSC1997] 选课"
          hint="加虚拟根把森林并成一棵树，名额变成 m+1。f[u][j] 表示选了 u、在它的子树里共选 j 门的最大学分，逐个孩子合并，j 从大到小枚举。"
        />
      </section>

      <div className="pointer-cue">
        <Network size={18} />
        <span>本课用到的<Link to="/part/a/group" style={{ color: 'var(--accent-1)', fontWeight: 600 }}>分组背包</Link>可以随时回看；依赖成树的情形，请继续学习 <Link to="/part/f" style={{ color: 'var(--accent-1)', fontWeight: 600 }}>F 树形 DP</Link>。</span>
      </div>

    </>
  )
}
