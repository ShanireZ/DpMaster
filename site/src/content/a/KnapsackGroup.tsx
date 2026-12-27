import { Link } from 'react-router-dom'
import { MousePointerClick, Gamepad2 } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import KnapsackGroupDemo from '../../components/demos/knapsack/KnapsackGroupDemo'
import GroupOrderContrastDemo from '../../components/demos/knapsack/GroupOrderContrastDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { GroupSetupFigure, GroupTransitionFigure, GroupLoopOrderFigure } from './KnapsackGroupArt'

const CODE_P1757 = `
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

const int MAXG = 10005;        // 组号上限，按题目范围开大一点
int w[3405], v[3405];          // 重量、价值
int f[3405];                   // f[j]：容量不超过 j 的最大价值
vector<int> group[MAXG];       // group[t]：第 t 组有哪几件物品

int main()
{
    int m, n;
    cin >> m >> n;
    for (int i = 1; i <= n; i++)
    {
        int c;
        cin >> w[i] >> v[i] >> c;
        group[c].push_back(i);           // 把第 i 件挂到它所在的组
    }

    for (int t = 0; t < MAXG; t++)              // ★外层：逐组，空组什么也不做
        for (int j = m; j >= 0; j--)            // ★中层：容量逆推（在组内物品之外）
        {
            int best = f[j];                    // 不选本组
            for (int i : group[t])              // ★内层：枚举本组每一件
                if (j >= w[i])
                    best = max(best, f[j - w[i]] + v[i]);
            f[j] = best;                        // 全部比完才写回，重量为 0 也只选一件
        }

    cout << f[m] << endl;
    return 0;
}`

export default function KnapsackGroup() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">当物品被分成几组</h2>
        <div className="prose">
          <p>
            看一个例子：有 <strong>2 组</strong>物品，背包容量 <M>{'m=6'}</M>。组 1 是
            <M>{'(w,v)=(2,3),(3,4)'}</M>，组 2 是 <M>{'(2,2),(4,5)'}</M>。
            <strong>每组至多选一件</strong>，也可以一件都不选。组与组之间互不影响。目标是在不超重的前提下让<strong>总价值最大</strong>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/group/setup" label="物品被分成若干组，每组至多选一件"><GroupSetupFigure /></Diagram>
          <figcaption className="figure__cap">2 组物品，每组至多取一件。例如组 1 的 (2,3) 与 (3,4) 只能选其中一件，或者都不选。</figcaption>
        </figure>
        <div className="prose">
          <p>
            不能把 4 件物品直接交给 01 背包。把容量改成 5 就能看出来：01 背包会同时拿走组 1 的两件，重 5、价值 7，这违反了规则；守规则时最多只有 6，比如 <M>{'(3,4)'}</M> 加 <M>{'(2,2)'}</M>。01 背包的状态里没有「组」。
          </p>
          <p>
            枚举每组选哪一件也不行：<M>{'G'}</M> 组、每组 <M>{'c'}</M> 件，加上「不选」，共有 <M>{'(c+1)^G'}</M> 种搭配。
            办法是<strong>让每一组成为 DP 的一个阶段</strong>，一次决定这一组选哪一件。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：以「组」为阶段</h2>
        <div className="prose">
          <p>
            <strong>定状态。</strong>设 <M>{'f[g][j]'}</M> 表示：<strong>只在前 <M>{'g'}</M> 组里挑选，每组至多一件，总重量不超过 <M>{'j'}</M></strong> 时的最大价值。
            01 背包的一个阶段决定一<strong>件</strong>物品取不取；这里的一个阶段决定一<strong>组</strong>：不选，还是选组内的哪一件。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/group/transition" label="分组背包一格 f[g][j] 的两条转移路径"><GroupTransitionFigure /></Diagram>
          <figcaption className="figure__cap">每格 f[g][j] 有两类来源：不选本组，沿用上一行；或者在组内枚举第 k 件，取其中最大的。两类都只看上一行，所以本组至多选一件。</figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>不选第 <M>{'g'}</M> 组</strong>：最优值等于前 <M>{'g-1'}</M> 组在同一容量下的最优值 <M>{'f[g-1][j]'}</M>。
          </p>
          <p>
            <strong>选第 <M>{'g'}</M> 组的第 <M>{'k'}</M> 件</strong>（要求 <M>{'j\\ge w_k'}</M>）：剩下的容量 <M>{'j-w_k'}</M> 留给前 <M>{'g-1'}</M> 组，价值是 <M>{'f[g-1][j-w_k]+v_k'}</M>。
            不知道哪一件最好，就<strong>把每一件都试一遍</strong>。
          </p>
          <MB>{'f[g][j]=\\max\\Big(\\,f[g-1][j],\\ \\max_{k\\,\\in\\,\\text{第 } g \\text{ 组},\\ w_k\\le j}\\big(f[g-1][j-w_k]+v_k\\big)\\Big)'}</MB>
          <p>
            边界是 <M>{'f[0][j]=0'}</M>，答案是 <M>{'f[G][m]'}</M>，其中 <M>{'G'}</M> 是组数。每件物品在每个容量下只试一次，所以时间是 <M>{'O(nm)'}</M>，<M>{'n'}</M> 是<strong>所有组的物品总数</strong>，与分成几组无关。
          </p>
          <p>
            <strong>为什么正确。</strong>一种合法选法在第 <M>{'g'}</M> 组里，要么一件不选，要么恰好选了某个第 <M>{'k'}</M> 件，这些情形不重不漏。选了第 <M>{'k'}</M> 件时，把它拿掉，剩下的是前 <M>{'g-1'}</M> 组、容量 <M>{'j-w_k'}</M> 的合法选法，价值不超过 <M>{'f[g-1][j-w_k]'}</M>。反过来，右边每个候选值都有真实选法能达到。对 <M>{'g'}</M> 归纳即可。
          </p>
        </div>
        <InfoBox kind="key" title="互斥是怎样保证的">
          所有候选都从<strong>上一行 <M>{'f[g-1][\\cdot]'}</M></strong> 取值，而上一行里没有本组的任何物品。所以不管组内试了多少件，最后进入 <M>{'f[g][j]'}</M> 的至多一件。每组只有一件物品时，方程就是 01 背包。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            用开头的例子：组 1 是 <M>{'(2,3),(3,4)'}</M>，组 2 是 <M>{'(2,2),(4,5)'}</M>，容量 6。
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>初始化第 0 行。</b> 一组都不考虑，任何容量下价值都是 0：<M>{'f[0][0..6]=0'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>处理组 1。</b>看容量 5：不选本组是 <M>{'f[0][5]=0'}</M>；选 <M>{'(2,3)'}</M> 是 <M>{'f[0][3]+3=3'}</M>；选 <M>{'(3,4)'}</M> 是 <M>{'f[0][2]+4=4'}</M>。取最大，<M>{'f[1][5]=4'}</M>。第 1 行是 <M>{'0,0,3,4,4,4,4'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>处理组 2。</b>看容量 6：不选本组是 <M>{'f[1][6]=4'}</M>；选 <M>{'(2,2)'}</M> 是 <M>{'f[1][4]+2=4+2=6'}</M>；选 <M>{'(4,5)'}</M> 是 <M>{'f[1][2]+5=3+5=8'}</M>。取最大，<M>{'f[2][6]=8'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>读答案，并找回选法。</b><M>{'f[2][6]=8\\ne f[1][6]=4'}</M>，说明组 2 选了一件，逐件核对，是 <M>{'(4,5)'}</M>，回到 <M>{'f[1][2]=3'}</M>；它又不等于 <M>{'f[0][2]=0'}</M>，核对后是组 1 的 <M>{'(2,3)'}</M>。总重 <M>{'2+4=6'}</M>，总价值 <M>{'3+5=8'}</M>。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示会把整张表<strong>逐格填满</strong>，高亮每格的两个来源：不选本组，以及组内最好的那一件。改改组、物品或容量试试。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看它一格一格长出来</h2>
        <KnapsackGroupDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">压成一维：三重循环的次序</h2>
        <div className="prose">
          <p>
            转移只用到<strong>上一行</strong> <M>{'f[g-1][\\cdot]'}</M>，所以可以只留一维 <M>{'f[j]'}</M>，在原地更新，空间 <M>{'O(m)'}</M>。这时三层循环的次序很重要：
          </p>
          <pre
            className="mono"
            style={{
              margin: 'var(--sp-4) 0',
              padding: 'var(--sp-4)',
              borderRadius: 'var(--r-2)',
              background: 'var(--surface-2)',
              border: '1px solid var(--border)',
              fontSize: '13.5px',
              lineHeight: 1.7,
              color: 'var(--text-1)',
              overflowX: 'auto',
              whiteSpace: 'pre',
            }}
          >
{`for 组 g = 1 … G:
  for j = m downto 0:        // ★容量逆推，在组内枚举之外
    for 组内每件 (w, v):
      if j ≥ w:
        f[j] = max( f[j], f[j − w] + v )`}
          </pre>
          <p>
            <strong>证明它正确。</strong>处理第 <M>{'g'}</M> 组、即将计算 <M>{'f[j]'}</M> 时，下标小于 <M>{'j'}</M> 的格还没有更新，都是第 <M>{'g-1'}</M> 行的值。
            只要 <M>{'w\\ge1'}</M>，每一件读到的 <M>{'f[j-w]'}</M> 都是上一行的旧值，里面没有本组的物品。组内各件都从旧值出发，再取最大，正好就是二维方程。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/group/order" label="分组背包容量循环放外层与放内层的对照"><GroupLoopOrderFigure /></Diagram>
          <figcaption className="figure__cap">
            左：容量 j 在组内物品之外，组内各件都从旧值出发，每组至多选 1 件，正确。右：容量 j 在组内物品之内，前一件更新过 f 之后，同组的下一件又加上去，一组可能选出多件，错误。
          </figcaption>
        </figure>
      </section>

      <section className="lesson">
        <h2 className="section-title">若把容量循环放进组内，会怎样</h2>
        <div className="prose">
          <p>
            把三重循环写反，让<strong>组内物品在外、容量 <M>{'j'}</M> 在里</strong>：
          </p>
          <pre
            className="mono"
            style={{
              margin: 'var(--sp-4) 0',
              padding: 'var(--sp-4)',
              borderRadius: 'var(--r-2)',
              background: 'color-mix(in srgb, var(--viz-invalid) 6%, var(--surface-2))',
              border: '1px solid var(--viz-invalid)',
              fontSize: '13.5px',
              lineHeight: 1.7,
              color: 'var(--text-1)',
              overflowX: 'auto',
              whiteSpace: 'pre',
            }}
          >
{`for 组 g = 1 … G:
  for 组内每件 (w, v):        // ✗ 组内枚举在容量之外
    for j = m downto w:
      f[j] = max( f[j], f[j − w] + v )`}
          </pre>
          <p>
            这正是 01 背包的写法：每件物品各做一轮逆推。第二件物品读到的 <M>{'f[j-w]'}</M> 可能已经含有第一件，于是同组的两件<strong>可以被同时选中</strong>，分组的限制完全失效。
          </p>
          <p>
            只用组 1 的 <M>{'(2,3),(3,4)'}</M>，容量 5。先处理 <M>{'(2,3)'}</M>，得到 <M>{'f[2]=f[5]=3'}</M>；再处理 <M>{'(3,4)'}</M>，<M>{'f[5]=\\max(3,\\ f[2]+4)=\\max(3,\\ 7)=7'}</M>。
            这里的 <M>{'f[2]=3'}</M> <strong>已经含有 <M>{'(2,3)'}</M></strong>，所以 7 是两件之和。正确答案是 4。
          </p>
        </div>
        <InfoBox kind="warn" title="次序是：组，容量逆推，组内物品">
          容量放到<strong>最里层</strong>，同组会选出多件，答案可能偏大。容量放到<strong>最外层</strong>并逆推也不对：算 <M>{'f[j]'}</M> 时，所有更小的容量都还是初值 0，结果整个背包只装得下一件，答案可能偏小；开头的例子会得到 5，而不是 8。
          如果有重量为 0 的物品，<M>{'f[j-w]'}</M> 就是当前格自己，可能已经含有同组物品。所以先用一个临时变量比完整组，再写回 <M>{'f[j]'}</M>，例题代码就是这样写的。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">并排看两种次序</h2>
        <div className="prose">
          <p>
            默认就是上面手算的那一组：<M>{'(2,3),(3,4)'}</M>，容量 5。左边是正确次序，<M>{'f[5]=4'}</M>；右边把容量放进里层，<M>{'f[5]=7'}</M>。
            右边走到 <M>{'j=5'}</M> 时，来源格会标成红色，那里已经装了同组的另一件。可以改改 <M>{'w,v'}</M>，或者再加一组。
          </p>
        </div>
        <GroupOrderContrastDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">变形：每组必须恰好选一件</h2>
        <div className="prose">
          <p>
            有的题要求每组<strong>必须选一件</strong>。这时「不选本组」不再合法，要把 <M>{'f[g-1][j]'}</M> 从候选里去掉：
          </p>
          <MB>{'f[g][j]=\\max_{k\\,\\in\\,\\text{第 } g \\text{ 组},\\ w_k\\le j}\\big(f[g-1][j-w_k]+v_k\\big)'}</MB>
          <p>
            没有任何候选时，<M>{'f[g][j]=-\\infty'}</M>，表示这个容量下无法满足要求。容量仍是「不超过」，所以 <M>{'f[0][j]=0'}</M> 不变。
          </p>
          <p>
            用一维数组时要特别小心：<M>{'f[j]'}</M> 里的旧值代表「不选本组」，不能参与比较。先用一个临时变量从 <M>{'-\\infty'}</M> 开始，把组内各件比完，再覆盖 <M>{'f[j]'}</M>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1757" name="通天之分组背包" src="洛谷原生" diff="普及-">
          <Field k="题意">
            背包容量 <M>{'m'}</M>，<M>{'n'}</M> 件物品，每件给出重量 <M>{'a_i'}</M>、价值 <M>{'b_i'}</M> 和<strong>所在组号</strong> <M>{'c_i'}</M>。同一组至多取一件，求最大价值。
          </Field>
          <Field k="为什么选它">
            这是分组背包的<strong>模板题</strong>：读入后按组号归类，直接写三重循环。组号不一定按顺序给出，所以要先归类再做 DP。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[j]=\\max(f[j],\\ f[j-a_i]+b_i)'}</M>，外层枚举组，中层 <M>{'j'}</M> 逆推，内层枚举组内物品，比完整组再写回；时间 <M>{'O(nm)'}</M>。
          </Field>
          <Field k="参考代码（三重循环）">
            <CodeBlock code={CODE_P1757} luogu="P1757" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P5322" name="[BJOI2019] 排兵布阵" src="BJOI2019" diff="普及+/提高-">
          <Field k="题意">
            有 <M>{'S'}</M> 位对手、<M>{'n'}</M> 座城池，你有 <M>{'m'}</M> 名士兵。你只能用同一套兵力分配与每位对手比较。在第 <M>{'i'}</M> 座城，你的兵力<strong>严格大于</strong>某位对手兵力的 2 倍，就从这位对手得到 <M>{'i'}</M> 分。求最高总分。
          </Field>
          <Field k="状态设计（把城池抽象成组）">
            <strong>每座城池是一组。</strong>把 <M>{'S'}</M> 位对手在这座城的兵力从小到大排成 <M>{'c_1\\le c_2\\le\\dots\\le c_S'}</M>。派 <M>{'2c_k+1'}</M> 名士兵，就恰好足以胜过前 <M>{'k'}</M> 位。
            于是组内第 <M>{'k'}</M> 件物品的<strong>重量是 <M>{'2c_k+1'}</M></strong>，<strong>价值是 <M>{'k\\times i'}</M></strong>。派出的兵力介于两档之间没有好处，所以只需考虑这 <M>{'S'}</M> 档，或者不派兵。每座城只能选一档，正好是「每组至多一件」。
          </Field>
          <Field k="复杂度">
            共 <M>{'nS'}</M> 件物品、容量 <M>{'m'}</M>，时间 <M>{'O(nSm)'}</M>，空间 <M>{'O(m+nS)'}</M>。
          </Field>
          <Field k="为什么选它">
            难点不在转移，而在<strong>看出城池是组、「胜过前 <M>{'k'}</M> 位」是组内物品</strong>。写代码时，把 P1757 的重量和价值换成上面的定义即可。
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <p className="prose" style={{ maxWidth: 'none', fontSize: '13.5px', color: 'var(--text-3)', marginBottom: 'var(--sp-4)' }}>
          第一题把主件与附件的关系转成分组，会在<Link to="/part/a/dep" style={{ color: 'var(--accent-2)' }}>有依赖的背包</Link>详细讲。依赖关系是一棵树时，见 <Link to="/part/f" style={{ color: 'var(--accent-2)' }}>F 树形 DP</Link>。
        </p>
        <Exercise
          pid="P1064"
          name="[NOIP 2006 提高组] 金明的预算方案"
          hint="每个主件连同它的附件是一组，组内物品是所有合法搭配：只买主件、主件加附件 1、主件加附件 2、主件加两个附件。每组至多选一种搭配。"
        />
        <Exercise
          pid="P1757"
          name="通天之分组背包"
          hint="不看参考代码再写一遍：外层枚举组，中层容量逆推，内层枚举组内物品。写完后把中、内两层对调，用自己的小数据看答案会怎样变。"
        />
      </section>

      <div className="pointer-cue">
        <Gamepad2 size={18} />
        <span>回到 <Link to="/part/a" style={{ color: 'var(--accent-1)', fontWeight: 600 }}>A 部分页的「装包大师」</Link>，把清单里的宝物两两分成一组，规定每组至多拿一件，再找一次最优选法。</span>
      </div>

    </>
  )
}
