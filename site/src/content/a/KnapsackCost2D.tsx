import { Link } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import KnapsackCost2DDemo from '../../components/demos/knapsack/KnapsackCost2DDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { Cost2DSetupFigure, Cost2DDimensionFigure, Cost2DDecisionFigure } from './KnapsackCost2DArt'

const CODE_P1855 = `
#include <iostream>
#include <algorithm>
using namespace std;

int m[205], t[205];          // 第 i 个愿望花的金钱 m、时间 t
int f[205][205];             // f[j][k]：花钱不超 j、花时间不超 k 时，最多实现的愿望数

int main()
{
    int n, M, T;
    cin >> n >> M >> T;
    for (int i = 1; i <= n; i++)
        cin >> m[i] >> t[i];

    for (int i = 1; i <= n; i++)            // 逐个愿望
        for (int j = M; j >= m[i]; j--)     // ★费用1（钱）逆推
            for (int k = T; k >= t[i]; k--) // ★费用2（时间）逆推
                f[j][k] = max(f[j][k], f[j - m[i]][k - t[i]] + 1); // 每个愿望价值为 1

    cout << f[M][T] << endl;
    return 0;
}`

const CODE_P1507 = `
#include <iostream>
#include <algorithm>
using namespace std;

int h[55], t[55], c[55];     // 第 i 份食物的体积 h、质量 t、卡路里 c
int f[405][405];             // f[j][k]：体积不超 j、质量不超 k 时的最大卡路里

int main()
{
    int H, T;
    cin >> H >> T;
    int n;
    cin >> n;
    for (int i = 1; i <= n; i++)
        cin >> h[i] >> t[i] >> c[i];

    for (int i = 1; i <= n; i++)            // 逐份食物，每份至多带一次
        for (int j = H; j >= h[i]; j--)     // ★体积逆推
            for (int k = T; k >= t[i]; k--) // ★质量逆推
                f[j][k] = max(f[j][k], f[j - h[i]][k - t[i]] + c[i]);

    cout << f[H][T] << endl;
    return 0;
}`

export default function KnapsackCost2D() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">当一件东西，同时占两种资源</h2>
        <div className="prose">
          <p>
            先看一个例子。有 <strong>2 件</strong>物品，每件都要付<strong>两种费用</strong>：
            物品 1 的费用1 是 <M>{'a=1'}</M>，费用2 是 <M>{'b=2'}</M>，价值 <M>{'v=3'}</M>；物品 2 是 <M>{'a=2,\\ b=1,\\ v=4'}</M>。
            背包要求费用1 之和 <M>{'\\le A=4'}</M>，<strong>同时</strong>费用2 之和 <M>{'\\le B=4'}</M>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/cost2d/setup" label="两件带双重费用的物品与一个双约束背包"><Cost2DSetupFigure /></Diagram>
          <figcaption className="figure__cap">
            每件物品有两个费用 (a, b)，背包有两个互相独立的上限 A 和 B，装入的物品要让两种费用之和都不超限。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            这类约束很常见：买东西受<strong>钱</strong>和<strong>时间</strong>限制，装货受<strong>体积</strong>和<strong>质量</strong>限制。
            共同点是<strong>每选一件，就要同时从两份预算里各扣一笔</strong>，而且两份预算<strong>不能互相挪用</strong>。
          </p>
          <p>
            能不能只按费用1 做普通 01 背包，最后再检查费用2？<strong>不行。</strong>设 <M>{'A=B=4'}</M>，三件物品 <M>{'(a,b,v)'}</M> 是 <M>{'(2,4,5),\\ (2,1,4),\\ (2,3,4)'}</M>。
            只看费用1，最优是第 1 件加另外任意一件，价值 9，但费用2 至少是 <M>{'4+1=5'}</M>，超限。真正的答案是第 2、3 件，价值 8，而它在只看费用1 的表里已经被 9 覆盖，再也找不回来。
            所以费用2 必须进入状态。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：给背包多开一维</h2>
        <div className="prose">
          <p>
            01 背包的一维状态 <M>{'f[j]'}</M> 表示花费不超过 <M>{'j'}</M> 时的最大价值。费用有两种，就让状态<strong>同时记两个上限</strong>：
            <M>{'dp[x][y]'}</M> 表示<strong>费用1 之和不超过 <M>{'x'}</M>、费用2 之和不超过 <M>{'y'}</M></strong> 时能取得的最大价值。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/cost2d/dimension" label="从一维费用到二维费用，DP 维度加一"><Cost2DDimensionFigure /></Diagram>
          <figcaption className="figure__cap">
            一种费用对应一个下标 j，状态排成一条线；两种费用对应一对下标 (x, y)，状态铺成一个平面。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            转移仍是 01 背包的两条路，只是要<strong>同时扣两种费用</strong>：
          </p>
          <p>
            <strong>不取第 <M>{'i'}</M> 件</strong>：<M>{'dp[x][y]'}</M> 保持原值，也就是考虑它之前的最优值。
          </p>
          <p>
            <strong>取第 <M>{'i'}</M> 件</strong>（要求 <M>{'x\\ge a_i'}</M> 且 <M>{'y\\ge b_i'}</M>）：剩下的两个上限是 <M>{'x-a_i'}</M> 和 <M>{'y-b_i'}</M>，留给前面的物品，得到 <M>{'dp[x-a_i][y-b_i]+v_i'}</M>，其中 <M>{'dp'}</M> 也是考虑它之前的旧值。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/cost2d/decision" label="二维费用下第 i 件取或不取的决策分叉"><Cost2DDecisionFigure /></Diagram>
          <figcaption className="figure__cap">
            每格 dp[x][y] 仍是两条路取较大者：不取就保留原值；取就同时扣掉两种费用，读 dp[x−a][y−b]，再加上 v。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            两条路取较大者，就得到<strong>转移方程</strong>。这里已经省掉了「前 <M>{'i'}</M> 件」那一维，只留一张二维表，逐件在原地更新：
          </p>
          <MB>{'dp[x][y]=\\max\\big(\\,dp[x][y],\\ dp[x-a_i][y-b_i]+v_i\\,\\big)'}</MB>
          <p>
            两个上限都是「不超过」，所以初值全为 0，答案是 <M>{'dp[A][B]'}</M>。
          </p>
          <p>
            正确性的证明与 <Link to="/part/a/01" style={{ color: 'var(--accent-2)' }}>01 背包</Link>相同：任何合法选法要么不含第 <M>{'i'}</M> 件，要么含它；含它时拿掉这一件，剩下的选法费用不超过 <M>{'(x-a_i,\\ y-b_i)'}</M>，价值不超过对应的旧格。反过来，两条路的值都有真实选法能达到。
          </p>
          <p>
            时间 <M>{'O(nAB)'}</M>，空间 <M>{'O(AB)'}</M>。例如 <M>{'n=100,\\ A=B=1000'}</M> 时约 <M>{'10^8'}</M> 次简单运算。
          </p>
        </div>
        <InfoBox kind="key" title="多一个独立约束，就多一维">
          如果有三种<strong>互相独立</strong>的费用，状态就要三维，时间和空间再乘上第三个上限。维数一多很快就开不下，所以先检查：某一种费用是否根本不会超限，或者能由其他费用推出来，这样的维可以省掉。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            用开头的例子：物品 <M>{'(a,b,v)=(1,2,3),\\ (2,1,4)'}</M>，上限 <M>{'A=B=4'}</M>。
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>初始化整表。</b> 一件都不装时，任何 <M>{'(x,y)'}</M> 下价值都是 0：<M>{'dp[x][y]=0'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>装入物品 1</b>（<M>{'a=1,b=2,v=3'}</M>）。凡是 <M>{'x\\ge1'}</M> 且 <M>{'y\\ge2'}</M> 的格，都能装下它：<M>{'dp[x][y]=\\max(0,\\ dp[x-1][y-2]+3)=3'}</M>。于是满足 <M>{'x\\ge1,\\ y\\ge2'}</M> 的格全变成 3，其余仍是 0。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>装入物品 2</b>（<M>{'a=2,b=1,v=4'}</M>）。看格 <M>{'(2,2)'}</M>：取它得 <M>{'dp[0][1]+4=0+4=4'}</M>，大于原值 3，所以 <M>{'dp[2][2]=4'}</M>，只装了物品 2。再看格 <M>{'(4,4)'}</M>：取它得 <M>{'dp[2][3]+4=3+4=7'}</M>，大于原值 3，所以 <M>{'dp[4][4]=7'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>读答案。</b> <M>{'dp[4][4]=7'}</M>，它对应「<strong>两件都装</strong>」：费用 1 是 <M>{'1+2=3\\le4'}</M>，费用 2 是 <M>{'2+1=3\\le4'}</M>，价值是 <M>{'3+4=7'}</M>。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示把整张二维表<strong>逐件填出</strong>，高亮每件物品让哪些格变大，并画出一个来源。改物品的 <M>{'a,b,v'}</M> 或两个上限试试。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看它一件一件更新整张表</h2>
        <KnapsackCost2DDemo />
        <div className="prose">
          <p>
            演示里<strong>每考虑一件物品，就更新整张表一遍</strong>：装得下它（<M>{'x\\ge a,\\ y\\ge b'}</M>）且价值更大的格改成新值，其余不动。
          </p>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          把演示上方切到 <strong>「数最多几件」</strong>：每件的价值都当作 1，<M>{'dp[x][y]'}</M> 就从「最大价值」变成「<strong>最多件数</strong>」，默认例子的 <M>{'dp[4][4]'}</M> 从 7 变成 2。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">循环方向：为什么两维都逆推最稳妥</h2>
        <div className="prose">
          <p>
            每件至多取一次，就要保证读到的 <M>{'dp[x-a][y-b]'}</M> 是<strong>本件还没考虑</strong>时的旧值。标准写法是两种费用都从大到小：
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
{`for 每件物品 (a, b, v):
  for x = A downto a:        // ★费用1 逆推
    for y = B downto b:      // ★费用2 逆推
      dp[x][y] = max( dp[x][y], dp[x − a][y − b] + v )`}
          </pre>
          <p>
            <strong>真正起决定作用的是外层。</strong>设 <M>{'a\\ge1'}</M>。外层 <M>{'x'}</M> 从大到小时，算第 <M>{'x'}</M> 行，第 <M>{'x-a'}</M> 行整行都还没更新，所以内层 <M>{'y'}</M> 无论什么次序，读到的都是旧值。
            反过来，外层 <M>{'x'}</M> 从小到大时，第 <M>{'x-a'}</M> 行已经整行更新过，即使 <M>{'y'}</M> 逆推，同一件也可能被重复取。
          </p>
          <p>
            <strong>那为什么 <M>{'y'}</M> 也要逆推？</strong>因为有的物品可能 <M>{'a=0'}</M>。这时来源 <M>{'dp[x][y-b]'}</M> 与当前格在同一行，全靠 <M>{'y'}</M> 逆推来保证它是旧值。
            两维都逆推，任何情形都正确，不用逐题判断。
          </p>
        </div>
        <InfoBox kind="warn" title="外层写成正推，答案可能偏大">
          只有一件物品 <M>{'(a,b,v)=(1,1,3)'}</M>，<M>{'A=B=2'}</M>，正确答案是 3。外层 <M>{'x'}</M> 正推时，先得到 <M>{'dp[1][1]=3'}</M>，再算 <M>{'dp[2][2]=dp[1][1]+3=6'}</M>，同一件取了两次。
          如果题目本来就允许每种取无限件，就把两维都改成正推，道理与<Link to="/part/a/complete" style={{ color: 'var(--accent-2)' }}>完全背包</Link>相同。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">常见变形：数件数，限件数</h2>
        <div className="prose">
          <p>
            <strong>最多能选几件。</strong>题目不问价值，只问在两种限制下最多选几件，就把每件的<strong>价值设成 1</strong>，最大价值就是最多件数：
          </p>
          <MB>{'dp[x][y]=\\max\\big(\\,dp[x][y],\\ dp[x-a_i][y-b_i]+1\\,\\big)'}</MB>
          <p>
            <strong>至多选 <M>{'K'}</M> 件。</strong>有时第二种费用藏在件数里：题目只给一种重量，但限制「至多选 <M>{'K'}</M> 件」。把每件的费用2 设为 1，上限 <M>{'B=K'}</M>，就是二维费用背包。
          </p>
          <p>
            <strong>恰好选 <M>{'K'}</M> 件。</strong>方程不变，只改初值：<M>{'dp[x][0]=0'}</M>，其余 <M>{'dp[x][y]=-\\infty\\ (y\\ge1)'}</M>。哪一维要求「恰好」，哪一维就只有 0 是合法起点；两维都要求恰好时，只留 <M>{'dp[0][0]=0'}</M>。
          </p>
          <p>
            <strong>找回选了哪些件。</strong>原地更新会丢掉过程。另开一个布尔数组 <M>{'take[i][x][y]'}</M>，在取第 <M>{'i'}</M> 件更优时记为真；最后从 <M>{'(A,B)'}</M> 出发，<M>{'i'}</M> 从 <M>{'n'}</M> 到 1，为真就选它，并同时减去两种费用。空间是 <M>{'O(nAB)'}</M>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1855" name="榨取 kkksc03" src="洛谷原生" diff="普及-">
          <Field k="题意">
            有 <M>{'n'}</M> 个愿望，你有 <M>{'M'}</M> 元钱与 <M>{'T'}</M> 单位时间。实现第 <M>{'i'}</M> 个愿望要花 <M>{'m_i'}</M> 元、<M>{'t_i'}</M> 时间。求在钱和时间都不超限的前提下，<strong>最多能实现几个愿望</strong>。
          </Field>
          <Field k="对应关系">
            钱是费用1，上限 <M>{'A=M'}</M>；时间是费用2，上限 <M>{'B=T'}</M>；每个愿望的<strong>价值都是 1</strong>。
          </Field>
          <Field k="状态">
            <M>{'dp[j][k]'}</M> 表示花钱不超过 <M>{'j'}</M>、花时间不超过 <M>{'k'}</M> 时最多实现的愿望数。初值全为 0，答案是 <M>{'dp[M][T]'}</M>。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'dp[j][k]=\\max(dp[j][k],\\ dp[j-m_i][k-t_i]+1)'}</M>，两维都逆推；时间 <M>{'O(nMT)'}</M>，空间 <M>{'O(MT)'}</M>。
          </Field>
          <Field k="参考代码（两维逆推）">
            <CodeBlock code={CODE_P1855} luogu="P1855" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1507" name="NASA 的食物计划" src="洛谷原生" diff="普及/提高-">
          <Field k="题意">
            飞船有<strong>体积</strong>上限 <M>{'H'}</M> 和<strong>质量</strong>上限 <M>{'T'}</M>。有 <M>{'n'}</M> 种食物，第 <M>{'i'}</M> 种占体积 <M>{'h_i'}</M>、质量 <M>{'t_i'}</M>，提供卡路里 <M>{'c_i'}</M>，每种最多带一份。求携带食物的<strong>最大卡路里</strong>。
          </Field>
          <Field k="对应关系">
            体积是费用1，质量是费用2，卡路里是价值。每份食物至多带一次，所以是 01 型。
          </Field>
          <Field k="与 P1855 对比">
            代码结构完全相同，只把加的 1 换成 <M>{'c_i'}</M>。注意读入次序：先读两个上限，再读 <M>{'n'}</M>。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'dp[j][k]=\\max(dp[j][k],\\ dp[j-h_i][k-t_i]+c_i)'}</M>，两维都逆推；时间 <M>{'O(nHT)'}</M>，空间 <M>{'O(HT)'}</M>。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P1507} luogu="P1507" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <p className="prose" style={{ maxWidth: 'none', fontSize: '13.5px', color: 'var(--text-3)', marginBottom: 'var(--sp-4)' }}>
          P1509 在二维费用上多了一个比较条件。第二题请不看参考代码，把上面的 P1855 独立写一遍。
        </p>
        <Exercise
          pid="P1509"
          name="找啊找啊找 GF"
          hint="钱和人品是两种费用。每格存两个量：最多人数，以及达到该人数的最少时间。转移时先比人数，人数多的更优；人数相同，再比时间，时间少的更优。"
        />
        <Exercise
          pid="P1855"
          name="榨取 kkksc03"
          hint="钱和时间两种费用，每个愿望的价值是 1。三层循环依次是逐个愿望、钱逆推、时间逆推，答案是 dp[M][T]。"
        />
      </section>

    </>
  )
}
