import { Link } from 'react-router-dom'
import { MousePointerClick, Gamepad2 } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import KnapsackDemo from '../../components/demos/knapsack/KnapsackDemo'
import CompleteContrastDemo from '../../components/demos/knapsack/CompleteContrastDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { CompleteSetupFigure, CompleteOptFigure } from './KnapsackArt'

const CODE_P1616 = `
#include <iostream>
#include <algorithm>
using namespace std;

int t[10005], v[10005];
long long f[10000005];        // 1 <= T <= 10^7，答案也可能超过 int

int main()
{
    int T, M;
    cin >> T >> M;
    for (int i = 1; i <= M; i++)
        cin >> t[i] >> v[i];

    for (int i = 1; i <= M; i++)
        for (int j = t[i]; j <= T; j++)     // ★正推：允许同一物品被重复取
            f[j] = max(f[j], f[j - t[i]] + v[i]);

    cout << f[T] << endl;
    return 0;
}`

const CODE_P5662 = `
#include <iostream>
#include <algorithm>
using namespace std;

int p[105][105];             // p[d][j]：第 d 天第 j 种纪念品价格
int f[100005];

int main()
{
    int T, n, m;
    cin >> T >> n >> m;
    for (int d = 1; d <= T; d++)
        for (int j = 1; j <= n; j++)
            cin >> p[d][j];

    for (int d = 1; d < T; d++)             // 枚举每一天：当天买，次日卖
    {
        for (int j = 0; j <= m; j++) f[j] = 0;      // 每天现金独立，重置
        for (int j = 1; j <= n; j++)                // 每种纪念品可买多份 → 完全背包
            for (int c = p[d][j]; c <= m; c++)      // ★正推
                f[c] = max(f[c], f[c - p[d][j]] + p[d + 1][j] - p[d][j]);
        m += f[m];                           // 当天最优收益并入本金
    }

    cout << m << endl;
    return 0;
}`

const CODE_P5020 = `
#include <iostream>
#include <algorithm>
using namespace std;

int a[105];
bool f[25005];               // f[j]：用已保留的面值能否凑出金额 j

int main()
{
    int T;
    cin >> T;
    while (T--)
    {
        int n;
        cin >> n;
        for (int i = 1; i <= n; i++)
            cin >> a[i];
        sort(a + 1, a + n + 1);              // 从小到大处理

        int m = a[n];                        // 只需判断面值本身，查到最大面值为止
        for (int j = 0; j <= m; j++) f[j] = false;
        f[0] = true;

        int cnt = 0;
        for (int i = 1; i <= n; i++)
            if (!f[a[i]])                    // 这个面值凑不出来，必须保留
            {
                cnt++;
                for (int j = a[i]; j <= m; j++)     // 完全背包正推标记可达
                    f[j] = f[j] || f[j - a[i]];
            }

        cout << cnt << endl;
    }
    return 0;
}`

export default function KnapsackComplete() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">同一种物品，取之不尽</h2>
        <div className="prose">
          <p>
            01 背包里每件物品<strong>要么取，要么留</strong>。完全背包里每种物品有<strong>无限件</strong>，同一种想拿几件就拿几件。
            目标不变：总重量不超过容量，让装入的<strong>总价值最大</strong>。「无限」其实受容量限制，第 <M>{'i'}</M> 种最多也只装得下 <M>{'\\lfloor m/w_i\\rfloor'}</M> 件。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/complete/setup" label="每种物品可无限次取用的完全背包场景"><CompleteSetupFigure /></Diagram>
          <figcaption className="figure__cap">每种物品都带 ×∞：容量 m=9 时，物品 1（w=2,v=3）可拿到 4 件价值 12，物品 2（w=3,v=5）可拿 3 件价值 15，同一种可反复取用。</figcaption>
        </figure>
        <div className="prose">
          <p>
            状态和 01 背包一样：<M>{'f[i][j]'}</M> 表示<strong>只用前 <M>{'i'}</M> 种物品，总重量不超过 <M>{'j'}</M></strong> 时的最大价值。
            变的是第 <M>{'i'}</M> 步的选择：不再是「取或不取」，而是「取 0 件、1 件、2 件……」。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">为什么还是 O(nm)：从枚举件数到一次转移</h2>
        <div className="prose">
          <p>
            最直接的做法是<strong>枚举第 <M>{'i'}</M> 种取几件</strong>，每个件数 <M>{'k'}</M> 各算一遍，取最大：
          </p>
          <MB>{'f[i][j]=\\max_{0\\le k\\le\\lfloor j/w_i\\rfloor}\\big(f[i-1][j-k\\,w_i]+k\\,v_i\\big)'}</MB>
          <p>
            这个式子是对的，但一格最多要试 <M>{'\\lfloor j/w_i\\rfloor+1'}</M> 个件数。物品很轻时，总时间接近 <M>{'O(nm^2)'}</M>。
          </p>
          <p>
            其实这些件数不用每格重试。换一种分类：<strong>第 <M>{'i'}</M> 种一件都不取，或者至少取一件。</strong>
          </p>
          <p>
            一件都不取，价值是 <M>{'f[i-1][j]'}</M>。至少取一件，就先拿出其中一件，剩下的容量是 <M>{'j-w_i'}</M>，而且<strong>仍然可以继续取第 <M>{'i'}</M> 种</strong>，所以剩下部分的最优值是<strong>本行</strong>的 <M>{'f[i][j-w_i]'}</M>，不是上一行的。于是
          </p>
          <MB>{'f[i][j]=\\max\\big(f[i-1][j],\\ f[i][j-w_i]+v_i\\big)\\qquad(j\\ge w_i)'}</MB>
        </div>
        <figure className="figure">
          <Diagram id="a/complete/reuse" label="01 背包与完全背包转移来源的对比"><CompleteOptFigure /></Diagram>
          <figcaption className="figure__cap">
            差别只在「取」的来源。01 背包看<strong>上一行</strong> f[i−1][j−w]，里面一定没有第 i 件；完全背包看<strong>本行</strong> f[i][j−w]，里面可能已经有第 i 种，所以能再取一件。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>证明两个式子相等。</strong>把枚举式里 <M>{'k\\ge1'}</M> 的部分单独拿出来，令 <M>{'k=t+1'}</M>：
          </p>
          <MB>{'\\max_{1\\le k\\le\\lfloor j/w_i\\rfloor}\\big(f[i-1][j-kw_i]+kv_i\\big)=v_i+\\max_{0\\le t\\le\\lfloor (j-w_i)/w_i\\rfloor}\\big(f[i-1][(j-w_i)-tw_i]+tv_i\\big)'}</MB>
          <p>
            右边的最大值正是容量 <M>{'j-w_i'}</M> 时的枚举式，也就是 <M>{'f[i][j-w_i]'}</M>。<M>{'t'}</M> 的上界也刚好对上，没有多出或漏掉任何件数。剩下的 <M>{'k=0'}</M> 就是 <M>{'f[i-1][j]'}</M>。
            所以每格只要比较两个数，总时间回到 <M>{'O(nm)'}</M>。
          </p>
          <p>
            边界和 01 背包相同：<M>{'f[0][j]=0'}</M>。如果要求恰好装满，就只留 <M>{'f[0][0]=0'}</M>，其余设为 <M>{'-\\infty'}</M>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">压成一维：正推就是「允许重复」</h2>
        <div className="prose">
          <p>
            和 01 背包一样，可以只留一行，在原地更新。写出来的式子和 01 背包的一维式<strong>完全相同</strong>：
          </p>
          <MB>{'f[j]=\\max\\big(f[j],\\ f[j-w_i]+v_i\\big)\\qquad j=w_i,\\,w_i+1,\\,\\dots,\\,m'}</MB>
          <p>
            不同的是循环方向。完全背包要的是本行的 <M>{'f[i][j-w_i]'}</M>，所以让 <M>{'j'}</M> <strong>从小到大</strong>走，叫<strong>正推</strong>。
          </p>
          <p>
            <strong>证明正推正确。</strong>考虑第 <M>{'i'}</M> 种时，始终成立的事实是：即将计算 <M>{'f[j]'}</M> 的那一刻，下标<strong>小于</strong> <M>{'j'}</M> 的格已经是第 <M>{'i'}</M> 行的值，下标不小于 <M>{'j'}</M> 的格还是第 <M>{'i-1'}</M> 行的值。
            因为 <M>{'j-w_i<j'}</M>，读到的 <M>{'f[j-w_i]'}</M> 是 <M>{'f[i][j-w_i]'}</M>，读到的 <M>{'f[j]'}</M> 是 <M>{'f[i-1][j]'}</M>，正是方程需要的两个数。写回后 <M>{'j'}</M> 加 1，事实依然成立。
          </p>
        </div>
        <InfoBox kind="key" title="方向决定读到哪一行">
          逆推读到上一行，每件至多取一次；正推读到本行，同一种可以一再取。
          <Link to="/part/a/01" style={{ color: 'var(--accent-2)' }}>01 背包「不能正推」那一节</Link>里的错误，在这里正好就是题目允许的事。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍：同一种反复拿</h2>
        <div className="prose">
          <p>先只看一种物品 <M>{'(w,v)=(2,3)'}</M>、容量 6，正推时偶数格依次是 <M>{'j=2,4,6'}</M>：</p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>初始化。</b> 空背包，任何容量下价值都是 0：<M>{'f[0..6]=0'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>正推到 <M>{'j=2'}</M>。</b> <M>{'f[2]=\\max(f[2],f[0]+3)=3'}</M>，放进第 <b>1</b> 件。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>正推到 <M>{'j=4'}</M>。</b> 此刻 <M>{'f[2]=3'}</M> <b>已经含有 1 件</b>，<M>{'f[4]=f[2]+3=6'}</M>，同一种又拿了 1 件，共 <b>2</b> 件。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>正推到 <M>{'j=6'}</M>。</b> <M>{'f[6]=f[4]+3=9'}</M>，第 <b>3</b> 件。容量 6、每件重 2，最多 3 件，总价值 <b>9</b>。
            </div>
          </div>
        </div>
        <div className="prose">
          <p>
            再算开头那两种物品 <M>{'(2,3),(3,5)'}</M>，容量 9。考虑完第 1 种，<M>{'f[0..9]'}</M> 是 <M>{'0,0,3,3,6,6,9,9,12,12'}</M>。
            接着用第 2 种正推，得到 <M>{'0,0,3,5,6,8,10,11,13,15'}</M>。例如 <M>{'f[8]=\\max(12,\\ f[5]+5)=\\max(12,\\ 8+5)=13'}</M>，其中 <M>{'f[5]=8'}</M> 是本轮刚算出的值，里面已经有一件物品 2。
          </p>
          <p>
            答案 <M>{'f[9]=15'}</M> 来自 3 件物品 2。<strong>想知道各取几件</strong>，可以从 <M>{'j=m'}</M> 往回走：若 <M>{'f[j]=f[j-1]'}</M>，<M>{'j'}</M> 减 1；否则找一种满足 <M>{'f[j]=f[j-w_i]+v_i'}</M> 的物品，记一件，<M>{'j'}</M> 减去 <M>{'w_i'}</M>。走到 0 为止。
          </p>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示按 <M>{'j'}</M> 从小到大<strong>逐格</strong>更新 <M>{'f[j]'}</M>，并标出每一格的来源。改物品或容量，看同一种物品被取了几次。
        </div>
      </section>

      <section className="lesson lesson--instrument-terminal">
        <h2 className="section-title">看它累积起来</h2>
        <KnapsackDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">01 还是完全？并排看差别</h2>
        <div className="prose">
          <p>
            同一组物品、同一容量，左边每种至多 1 件，右边每种无限件。01 背包的每一种选法，在完全背包里也合法，所以右边的答案<strong>不会比左边小</strong>。改改 <M>{'w,v'}</M> 和容量，看什么时候两边相等。
          </p>
        </div>
        <CompleteContrastDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">数方案时，两层循环不能随便对调</h2>
        <div className="prose">
          <p>
            求最大价值时，把容量放在外层、物品放在内层也对：此时 <M>{'f[j]=\\max(f[j-1],\\ \\max_i(f[j-w_i]+v_i))'}</M>，枚举的是「最后放进去的是哪一种」。
            但<strong>求方案数</strong>时，两种次序数的是不同的东西。
          </p>
          <p>
            用面值 1 和 2 凑出 3，每种面值不限个数，初值 <M>{'f[0]=1'}</M>，转移 <M>{'f[j]\\mathrel{+}=f[j-w_i]'}</M>：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>物品在外层，数的是组合。</b>先处理面值 1，<M>{'f[0..3]=1,1,1,1'}</M>；再处理面值 2，<M>{'f[2]=2,\\ f[3]=2'}</M>。2 种是 <M>{'1+1+1'}</M> 和 <M>{'1+2'}</M>。面值按固定次序加入，同一组硬币只会数到一次。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>容量在外层，数的是排列。</b><M>{'f[1]=1,\\ f[2]=f[1]+f[0]=2,\\ f[3]=f[2]+f[1]=3'}</M>。3 种是 <M>{'1+1+1'}</M>、<M>{'1+2'}</M>、<M>{'2+1'}</M>。每一步都可以选任何面值，所以先后不同算不同方案。
            </div>
          </div>
        </div>
        <InfoBox kind="warn" title="动手前先确认这三件事">
          一、每种真的不限件数吗？有上限就要用<Link to="/part/a/multiple" style={{ color: 'var(--accent-2)' }}>多重背包</Link>，直接正推会多取。
          二、求方案数时，先后不同算不算两种？
          三、有没有重量为 0 而价值为正的物品？它可以无限取，最大价值就不存在了。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1616" name="疯狂的采药" src="洛谷原生" diff="普及/提高-">
          <Field k="题意">
            与 P1048 采药同型，但每株草药可采<strong>无限次</strong>。求 <M>{'T'}</M> 时间内最大价值。
          </Field>
          <Field k="为什么选它">
            与 P1048 放在一起看：代码的<strong>核心差别只有内层循环方向</strong>，一个逆推，一个正推。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[j]=\\max(f[j],f[j-t_i]+v_i)'}</M>，一维正推；时间 <M>{'O(TM)'}</M>，空间 <M>{'O(T)'}</M>。题目保证 <M>{'T\\times M\\le 10^7'}</M>，所以很快。
          </Field>
          <Field k="数据范围 · 别照搬 P1048 的数组">
            本题 <M>{'T\\le 10^7'}</M>，<M>{'f'}</M> 要开到 <M>{'10^7+5'}</M>。每株价值最多 <M>{'10^4'}</M>，耗时可以只有 1，总价值能到 <M>{'10^{11}'}</M>，超过 32 位整数，必须用 <code>long long</code>。照搬 P1048 的 <code>int f[1005]</code> 会同时越界和溢出。
          </Field>
          <Field k="参考代码（一维正推）">
            <CodeBlock code={CODE_P1616} luogu="P1616" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P5662" name="[CSP-J2019] 纪念品" src="CSP-J 2019" diff="普及+/提高">
          <Field k="题意">
            <M>{'T'}</M> 天、<M>{'n'}</M> 种纪念品，每天可无限量买卖。用初始金币 <M>{'m'}</M>，问 <M>{'T'}</M> 天后最多有多少金币。
          </Field>
          <Field k="为什么选它">
            难点在建模。一件纪念品从第 1 天留到第 3 天，等于第 2 天卖掉再按原价买回，手上的钱和东西都不变。所以可以假设<strong>每件都是当天买、次日卖</strong>，各天就分开了。
          </Field>
          <Field k="转移 · 复杂度">
            第 <M>{'d'}</M> 天，纪念品 <M>{'j'}</M> 的费用是当天价格，价值是次日差价，每种不限件数，做一次完全背包；<M>{'f[m]'}</M> 是当天最多赚到的钱，加进 <M>{'m'}</M> 再算下一天。差价为负的不会被选中，因为 <M>{'\\max'}</M> 会保留原值。
            题目保证钱数不超过 <M>{'10^4'}</M>，总时间约 <M>{'100\\times100\\times10^4=10^8'}</M> 次简单运算。每天都要把 <M>{'f'}</M> 清零。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P5662} luogu="P5662" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P5020" name="[NOIP2018 提高组] 货币系统" src="NOIP2018 提高" diff="提高+/省选-">
          <Field k="题意">
            给定 <M>{'n'}</M> 种面值的货币系统，求一个<strong>面值种数最少</strong>的等价系统（能表示的金额集合完全相同）。
          </Field>
          <Field k="换个视角看完全背包">
            这里用完全背包判断<strong>能不能凑出</strong>某个金额。面值从小到大处理：若当前面值已经能被更小的保留面值凑出（<M>{'f[a_i]'}</M> 为真），它就是多余的；否则保留它，并用它正推更新能凑出的金额。答案是保留的个数。
          </Field>
          <Field k="为什么保留的个数最少">
            凑不出来的面值 <M>{'a'}</M> 非留不可。假设某个等价系统里没有 <M>{'a'}</M>，它就得用几个更小的面值凑出 <M>{'a'}</M>；而这些更小的面值，原系统只能用小于 <M>{'a'}</M> 的面值凑出。合起来，<M>{'a'}</M> 就能被原系统中更小的面值凑出，矛盾。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[j]=f[j]\\lor f[j-a_i]'}</M>，正推，<M>{'f[0]'}</M> 为真；每组数据时间 <M>{'O(n\\cdot a_{\\max})'}</M>。多组数据，每组都要重置 <M>{'f'}</M>。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P5020} luogu="P5020" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise pid="P2918" name="[USACO08NOV] Buying Hay S" hint="完全背包求最小花费：f[j] 表示恰好买 j 磅的最少花费，f[0]=0，其余为正无穷，max 换成 min。可以多买，所以容量开到需求量加上最大的一包，最后在不小于需求量的范围里取最小。" />
        <Exercise pid="P2725" name="[USACO3.1] 邮票 Stamps" hint="f[j] 表示凑出面值 j 最少用几张邮票，正推取最小。从 1 开始往上找，遇到第一个需要超过 K 张的 j，答案就是 j−1。" />
        <Exercise pid="P1832" name="A+B Problem（再升级）" hint="把不超过 n 的质数当物品，每个可以重复用，求恰好凑出 n 的组合数：f[0]=1，物品放外层，f[j] 累加。答案较大，用 long long。" />
      </section>

      <div className="pointer-cue">
        <Gamepad2 size={18} />
        <span>回到 <Link to="/part/a" style={{ color: 'var(--accent-1)', fontWeight: 600 }}>A 部分页的「装包大师」</Link>，想一想：如果每件宝物都能拿无限件，这一局的最优选法会怎么变？</span>
      </div>

    </>
  )
}
