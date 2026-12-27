import { Link } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import KnapsackFractionalDemo from '../../components/demos/knapsack/KnapsackFractionalDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { DivisibleFigure, GreedyFillFigure, ExchangeFigure } from './KnapsackFractionalArt'

const CODE_P2240 = `
#include <iostream>
#include <iomanip>
#include <algorithm>
using namespace std;

struct Pile            // 一堆金币：重量 m、价值 v
{
    int m, v;
};

Pile a[105];

bool cmp(const Pile &x, const Pile &y)
{
    return x.v * y.m > y.v * x.m;       // ★比较 v/m，改写成乘法，不做除法
}

int main()
{
    int n, t;                           // 堆数、背包承重
    cin >> n >> t;
    for (int i = 1; i <= n; i++)
        cin >> a[i].m >> a[i].v;

    sort(a + 1, a + n + 1, cmp);

    double ans = 0;
    for (int i = 1; i <= n && t > 0; i++)
    {
        int cut = min(t, a[i].m);       // ★装得下就整堆装，装不下就切下一部分
        ans += 1.0 * a[i].v * cut / a[i].m;
        t -= cut;
    }

    cout << fixed << setprecision(2) << ans << endl;
    return 0;
}`

const CODE_P1208 = `
#include <iostream>
#include <algorithm>
using namespace std;

struct Farmer          // 一个奶农：单价 p、存量 a
{
    int p, a;
};

Farmer g[5005];

bool cmp(const Farmer &x, const Farmer &y)
{
    return x.p < y.p;               // ★按单价升序，先买最便宜的
}

int main()
{
    int n, m;                       // n 需求量，m 奶农数
    cin >> n >> m;
    for (int i = 1; i <= m; i++)
        cin >> g[i].p >> g[i].a;

    sort(g + 1, g + m + 1, cmp);

    long long cost = 0;             // 总花费
    for (int i = 1; i <= m && n > 0; i++)   // 需求没凑够就继续买
    {
        int buy = min(n, g[i].a);   // ★可以只买一部分：取还差的量与存量的较小值
        cost += (long long)buy * g[i].p;
        n -= buy;
    }

    cout << cost << endl;
    return 0;
}`

export default function KnapsackFractional() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">先分清：物品能不能取一部分</h2>
        <div className="prose">
          <p>
            前面几课的物品都是<strong>整件取舍</strong>，不能拿半件。但金粉、牛奶、汽油这类东西<strong>可以只取一部分</strong>。物品能任意切分的背包问题，叫<strong>分数背包</strong>，也叫部分背包。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/fractional/divisible" label="可分割物品：一整袋金粉可以只取一部分"><DivisibleFigure /></Diagram>
          <figcaption className="figure__cap">左：整件物品，只能整件拿或留下。右：可分割物品，一整袋金粉可以只舀出 0.5 袋，填满剩下的空间。</figcaption>
        </figure>
        <div className="prose">
          <p>
            在 <Link to="/part/a/01" style={{ color: 'var(--accent-2)' }}>01 背包的开头</Link>，按性价比 <M>{'v/w'}</M> 从高到低装的<strong>贪心</strong>没有得到最优，因为剩下的空间放不下整件物品。
            物品可以切开时，剩下的空间总能填满，<strong>同一个贪心就变成最优，不需要 DP</strong>。本课证明这一点，并指出整件取舍时证明断在哪一步。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">可切分时，贪心为什么就是最优</h2>
        <div className="prose">
          <p>
            设第 <M>{'i'}</M> 件取的比例是 <M>{'x_i'}</M>，<M>{'0\\le x_i\\le1'}</M>，每件的重量和价值都大于 0。要求 <M>{'\\sum x_iw_i\\le C'}</M>，让 <M>{'\\sum x_iv_i'}</M> 最大。
          </p>
          <p>
            贪心策略：<strong>按单位价值 <M>{'v/w'}</M> 从高到低装</strong>，装得下就整件装；遇到第一件装不下的，<strong>按剩余容量切下一部分</strong>，背包装满，结束。
          </p>
          <p>
            <strong>第一步，容量不会浪费。</strong>如果所有物品加起来都装得下，全拿就是最优。否则最优方案一定装满：还有空位，就一定有某件没取完，再切一点放进去，价值更高。
          </p>
          <p>
            <strong>第二步，交换。</strong>假设某个最优方案里，有两件物品 <M>{'p,q'}</M>，<M>{'p'}</M> 的单位价值更高，却没有取完（<M>{'x_p<1'}</M>），而 <M>{'q'}</M> 取了一些（<M>{'x_q>0'}</M>）。
            取一小份重量 <M>{'\\varepsilon'}</M>，不超过 <M>{'p'}</M> 剩下的 <M>{'(1-x_p)w_p'}</M>，也不超过 <M>{'q'}</M> 已取的 <M>{'x_qw_q'}</M>。把这份重量从 <M>{'q'}</M> 换成 <M>{'p'}</M>，总重不变，总价值增加
          </p>
          <MB>{'\\varepsilon\\left(\\frac{v_p}{w_p}-\\frac{v_q}{w_q}\\right)>0'}</MB>
          <p>
            这与「最优」矛盾。所以在最优方案里，单位价值高的物品没有取完之前，不会去取单位价值更低的，这正是贪心的结果。单位价值相同的物品之间怎样分配，总价值都一样。证毕。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/fractional/exchange" label="交换论证：把低性价比那一格换成高性价比，总价值只增不减"><ExchangeFigure /></Diagram>
          <figcaption className="figure__cap">
            上面的容量条里，有一格放了单位价值为 1 的物品（红色），而单位价值为 2 的物品还没取完。把这一格换过来，占用的容量不变，总价值从 9 变成 10。
          </figcaption>
        </figure>
        <div className="prose">
          <p>用 01 背包开头的同一组数据看结果：物品 <M>{'(w,v)=(2,3),(3,4),(4,5)'}</M>，容量 <M>{'C=8'}</M>。</p>
        </div>
        <figure className="figure">
          <Diagram id="a/fractional/greedy" label="贪心按单位价值降序装填容量条，最后一件切开填满"><GreedyFillFigure /></Diagram>
          <figcaption className="figure__cap">
            按 v/w=1.5, 1.33, 1.25 的次序：先装满 (2,3) 与 (3,4)，占 5 格，价值 7，容量还剩 3 格。(4,5) 装不下整件，切下 3/4，取得价值 3.75。总价值 10.75。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            同一组数据如果<strong>只能整件取</strong>，最优是 <M>{'(3,4)+(4,5)'}</M>，价值 9，比可切分时少 <M>{'10.75-9=1.75'}</M>。
            这不是偶然：01 背包的每一种选法，都是 <M>{'x_i'}</M> 只取 0 或 1 的分数方案，所以<strong>分数背包的最优值不会小于 01 背包的最优值</strong>。搜索 01 背包时，常用它作为上界来剪枝。
          </p>
          <MB>{'V_{\\text{贪心}}=\\sum_{k\\ \\text{整件装入}}v_k \\;+\\; v_{\\text{切开}}\\cdot\\frac{C_{\\text{剩余}}}{w_{\\text{切开}}}'}</MB>
          <p>
            排序 <M>{'O(n\\log n)'}</M>，扫描一遍 <M>{'O(n)'}</M>，而且容量再大也不影响时间。比较单位价值时，用 <M>{'v_pw_q>v_qw_p'}</M> 代替除法，可以避免小数误差；乘积较大时用 long long。
          </p>
        </div>
        <InfoBox kind="key" title="整件取舍时，证明断在哪一步">
          交换要求能移动<strong>任意小</strong>的一份重量 <M>{'\\varepsilon'}</M>。整件取舍时 <M>{'x_i'}</M> 只能是 0 或 1，用 <M>{'p'}</M> 换掉 <M>{'q'}</M>，总重会改变 <M>{'w_p-w_q'}</M>，可能超重，也可能留下空位，第二步不再成立。
          两种问题都有最优子结构；分数背包多了一个性质，叫<strong>贪心选择性质</strong>：先取单位价值最高的，总不会错。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着装一遍</h2>
        <div className="prose">
          <p>
            物品 <M>{'(w,v)=(2,3),(3,4),(4,5)'}</M>，容量 <M>{'C=8'}</M>：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>排序（按 <M>{'v/w'}</M> 降序）。</b> 三件的单位价值是 <M>{'3/2=1.5'}</M>、<M>{'4/3\\approx1.33'}</M>、<M>{'5/4=1.25'}</M>，已经是降序，就按这个次序装。累计价值 0，剩 8 格。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>整件装 <M>{'(2,3)'}</M>。</b> 它需要 2 格，剩 8 格，装得下。累计价值 <M>{'0+3=3'}</M>，还剩 <M>{'8-2=6'}</M> 格。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>整件装 <M>{'(3,4)'}</M>。</b> 它需要 3 格，剩 6 格，装得下。累计价值 <M>{'3+4=7'}</M>，还剩 <M>{'6-3=3'}</M> 格。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>切最后一件 <M>{'(4,5)'}</M>。</b> 它需要 4 格，只剩 3 格，所以切下 <M>{'3/4'}</M>，取得价值 <M>{'5\\times\\frac{3}{4}=3.75'}</M>。背包装满，总价值 <M>{'7+3.75=10.75'}</M>。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示会按「排序、整件装、切最后一件」的次序计算，并和整件取舍的 01 背包最优值比较。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">对比：可切分与整件取舍</h2>
        <div className="prose">
          <p>
            后面那道量槽是<strong>可切分的贪心</strong>，被切开的那一件会换颜色，并标出切了几分之几；前面那道是<strong>整件取舍的 01 背包最优值</strong>，装不满时末端会空出一段。
            改物品的 <M>{'w,v'}</M> 或容量 <M>{'C'}</M>，看两个结果相差多少。贪心恰好没有切开任何物品时，两者相等。
          </p>
        </div>
        <KnapsackFractionalDemo />
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          把某件的 <M>{'v/w'}</M> 调到最高，看它排到最前面；再逐格改变容量，看切开的比例怎样变化。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">怎样判断该用贪心还是 DP</h2>
        <div className="prose">
          <p>
            先问一句：<strong>物品能不能取一部分？</strong>
          </p>
          <p>
            <strong>能任意切分</strong>：按 <M>{'v/w'}</M> 降序贪心，最后一件切开，时间 <M>{'O(n\\log n)'}</M>。
          </p>
          <p>
            <strong>只能整件取舍</strong>：一般要用背包 DP，时间 <M>{'O(nC)'}</M>。它跟着容量的数值增长，是伪多项式。
          </p>
          <p>
            <strong>整件取舍也有贪心成立的特例。</strong>所有物品<strong>重量相同</strong>时，能装的件数固定，取价值最高的几件；所有物品<strong>价值相同</strong>时，先取最轻的，件数最多。这两种情形下，交换两件物品不会出现超重的问题。
          </p>
        </div>
        <InfoBox kind="warn" title="整件取舍时，按性价比贪心可以差得很远">
          两件物品 <M>{'(1,2)'}</M> 和 <M>{'(100,100)'}</M>，容量 100。第一件的单位价值是 2，第二件是 1，贪心先装第一件，剩 99 格，装不下第二件，只得到 <strong>2</strong>；最优是只装第二件，得到 <strong>100</strong>。容量越大，差距可以任意大。
          允许切分时，同样的次序得到 <M>{'2+100\\times\\frac{99}{100}=101'}</M>，就是最优。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P2240" name="【深基12.例1】部分背包问题" src="洛谷原生" diff="普及-">
          <Field k="题意">
            有 <M>{'n'}</M> 堆金币，第 <M>{'i'}</M> 堆重 <M>{'m_i'}</M>、价值 <M>{'v_i'}</M>，每堆都可以任意分割。背包最多装重量 <M>{'T'}</M>，求能带走的<strong>最大价值</strong>，保留两位小数。
          </Field>
          <Field k="为什么选它">
            它就是本课的<strong>模板题</strong>：按 <M>{'v_i/m_i'}</M> 从高到低装，最后一堆切开。
          </Field>
          <Field k="思路 · 复杂度">
            第 <M>{'i'}</M> 堆装 <M>{'c=\\min(t,m_i)'}</M>，得到价值 <M>{'v_i\\cdot c/m_i'}</M>，其中 <M>{'t'}</M> 是剩下的承重。排序后扫一遍，时间 <M>{'O(n\\log n)'}</M>。只有最后的价值会出现小数，排序时用乘法比较，不受误差影响。
          </Field>
          <Field k="参考代码（按单位价值降序贪心）">
            <CodeBlock code={CODE_P2240} luogu="P2240" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1208" name="[USACO1.3] 混合牛奶 Mixing Milk" src="USACO 原生" diff="普及-">
          <Field k="题意">
            要收购 <M>{'n'}</M> 单位牛奶，有 <M>{'m'}</M> 个奶农，第 <M>{'i'}</M> 个单价 <M>{'p_i'}</M>、最多供应 <M>{'a_i'}</M> 单位。每个奶农的奶<strong>可以只买一部分</strong>。求凑够 <M>{'n'}</M> 单位的<strong>最小花费</strong>。
          </Field>
          <Field k="为什么选它">
            每家的牛奶都可以只买一部分，所以是<strong>可切分</strong>的问题：<strong>按单价从低到高买，最后一家买够为止</strong>。这里求的是最小花费，交换论证的方向相反：把贵的一单位换成便宜的一单位，数量不变，花费减少。
          </Field>
          <Field k="答案为什么是整数">
            需求量和存量都是整数，每次买的是 <M>{'\\min(r,\\ a_i)'}</M>，也是整数，所以按整单位买就能达到最优，不会出现小数。
          </Field>
          <Field k="思路 · 复杂度">
            按单价 <M>{'p_i'}</M> 升序排序，用 <M>{'r'}</M> 记录还差多少，每家买 <M>{'\\min(r,\\ a_i)'}</M> 单位，直到 <M>{'r=0'}</M>。时间 <M>{'O(m\\log m)'}</M>。花费用 long long 累加。
          </Field>
          <Field k="参考代码（按单价升序贪心）">
            <CodeBlock code={CODE_P1208} luogu="P1208" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P1208"
          name="[USACO1.3] 混合牛奶 Mixing Milk"
          hint="不看参考代码再写一遍，并说出理由：如果某个方案买了贵的一单位，而便宜的还有剩，交换之后会怎样？"
        />
        <div className="prose" style={{ marginTop: 'var(--sp-4)' }}>
          <p>
            再想两个问题：每个奶农的牛奶如果<strong>必须整批买下</strong>，这题还能贪心吗？如果不能，状态该怎样设？
          </p>
          <p>
            提示：整批买下就是整件取舍，要回到 01 背包，<M>{'f[j]'}</M> 表示恰好买到 <M>{'j'}</M> 单位的最少花费，最后在 <M>{'j\\ge n'}</M> 的范围里取最小。
          </p>
        </div>
      </section>

    </>
  )
}
