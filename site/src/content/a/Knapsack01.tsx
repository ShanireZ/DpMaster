import { Link } from 'react-router-dom'
import { MousePointerClick, Gamepad2 } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import ZeroOneDemo from '../../components/demos/knapsack/ZeroOneDemo.tsx'
import ForwardBugDemo from '../../components/demos/knapsack/ForwardBugDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { SetupFigure, DecisionFigure, ForwardBugFigure } from './KnapsackArt'

const CODE_P1048 = `
#include <iostream>
#include <algorithm>
using namespace std;

int t[105], v[105];
int f[1005];                 // f[j]：用时不超过 j 的最大价值，全局数组初值为 0

int main()
{
    int T, M;
    cin >> T >> M;
    for (int i = 1; i <= M; i++)
        cin >> t[i] >> v[i];

    for (int i = 1; i <= M; i++)        // 逐株草药
        for (int j = T; j >= t[i]; j--) // ★逆推：从大容量往小推
            f[j] = max(f[j], f[j - t[i]] + v[i]);

    cout << f[T] << endl;
    return 0;
}`

const CODE_P2871 = `
#include <iostream>
#include <algorithm>
using namespace std;

int w[3405], d[3405];
int f[12885];                // f[j]：重量不超过 j 的最大魅力和

int main()
{
    int n, m;
    cin >> n >> m;
    for (int i = 1; i <= n; i++)
        cin >> w[i] >> d[i];

    for (int i = 1; i <= n; i++)        // 二维表约 175 MB，改用一维
        for (int j = m; j >= w[i]; j--)
            f[j] = max(f[j], f[j - w[i]] + d[i]);

    cout << f[m] << endl;
    return 0;
}`

const CODE_P1164 = `
#include <iostream>
using namespace std;

int a[105];
unsigned long long f[10005]; // f[j]：恰好花 j 元的方案数；中间格可能很大，用无符号避免溢出出错

int main()
{
    int n, m;
    cin >> n >> m;
    for (int i = 1; i <= n; i++)
        cin >> a[i];

    f[0] = 1;                           // 花 0 元有 1 种方案（什么都不点）
    for (int i = 1; i <= n; i++)
        for (int j = m; j >= a[i]; j--)
            f[j] += f[j - a[i]];        // 计数：max 换成累加

    cout << f[m] << endl;
    return 0;
}`

export default function Knapsack01() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">从「整件取舍」说起</h2>
        <div className="prose">
          <p>
            先看一个具体场景：有 3 件物品，一个容量 <M>{'m=8'}</M> 的背包。每件物品有自己的<strong>重量 <M>{'w'}</M></strong> 和<strong>价值 <M>{'v'}</M></strong>，
            只能<strong>整件装入</strong>或者<strong>留下</strong>，不能装半件。「01」说的就是这件事：每件取 0 次或 1 次。目标是在总重量不超过容量的前提下，让装入的<strong>总价值最大</strong>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/setup" label="三件物品与一个背包"><SetupFigure /></Diagram>
          <figcaption className="figure__cap">3 件物品（重量 w、价值 v）与容量 m=8 的背包，该带走哪些？</figcaption>
        </figure>
        <div className="prose">
          <p>
            第一反应也许是<strong>贪心</strong>：按「性价比」<M>{'v/w'}</M> 从高到低装。这里三件的性价比是 <M>{'1.5,\\ 1.33,\\ 1.25'}</M>，
            于是先装物品 1（<M>{'w=2'}</M>），再装物品 2（<M>{'w=3'}</M>，累计 5），想装物品 3 时 <M>{'5+4=9>8'}</M> 塞不下，贪心只拿到 <M>{'3+4=7'}</M>。
          </p>
          <p>
            最优其实是<strong>物品 2 + 物品 3</strong>：重量 <M>{'3+4=7\\le 8'}</M>，价值 <M>{'4+5=9'}</M>。贪心少了 2。
            原因是物品不能切开：贪心先占掉 5 的容量，剩下的 3 谁也装不进，这 3 份容量就浪费了。眼前最划算的一件，可能让后面的空间用不上。
          </p>
          <p>
            那就把 <M>{'n'}</M> 件物品「取 / 不取」的所有组合都枚举一遍？一共 <M>{'2^n'}</M> 种，<M>{'n=100'}</M> 时约 <M>{'1.3\\times10^{30}'}</M> 种，算不完。
            不过很多组合之间的差别并不重要：对后面的物品来说，前面选了什么无所谓，只要知道<strong>还剩多少容量</strong>。
            DP 就抓住这一点，把容量相同的情形合并成一格，只留下其中价值最大的。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：取，还是不取</h2>
        <div className="prose">
          <p>
            <strong>定状态。</strong>设 <M>{'f[i][j]'}</M> 表示：<strong>只从前 <M>{'i'}</M> 件物品里挑，总重量不超过 <M>{'j'}</M></strong> 时，能得到的最大价值。
            注意「不超过」：背包不必装满。然后逐件考虑物品，第 <M>{'i'}</M> 步只回答一个问题：第 <M>{'i'}</M> 件，取还是不取？
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/decision" label="第 i 件取或不取的两条来源"><DecisionFigure /></Diagram>
          <figcaption className="figure__cap">每一格 f[i][j] 只有两条路：不取继承上一行，取则腾出 w 再补上 v，最后取较大者。</figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>不取第 <M>{'i'}</M> 件</strong>：它没参与，前 <M>{'i'}</M> 件的最优就等于前 <M>{'i-1'}</M> 件在同容量 <M>{'j'}</M> 下的最优，即 <M>{'f[i-1][j]'}</M>。
          </p>
          <p>
            <strong>取第 <M>{'i'}</M> 件</strong>（前提装得下 <M>{'j\\ge w_i'}</M>）：先腾出 <M>{'w_i'}</M> 的空间给它，剩下的 <M>{'j-w_i'}</M> 容量留给前 <M>{'i-1'}</M> 件去最优，再加上它自己的价值 <M>{'v_i'}</M>，即 <M>{'f[i-1][j-w_i]+v_i'}</M>。
          </p>
          <p>两条路取较大者，就得到<strong>转移方程</strong>：</p>
          <MB>{'f[i][j]=\\max\\big(\\,f[i-1][j],\\ f[i-1][j-w_i]+v_i\\,\\big)\\qquad(j\\ge w_i)'}</MB>
          <p>
            <M>{'j<w_i'}</M> 时装不下，只剩「不取」一条路：<M>{'f[i][j]=f[i-1][j]'}</M>。
            边界是 <M>{'f[0][j]=0'}</M>：没有物品可选，什么都不装，重量 0 不超过任何 <M>{'j'}</M>，价值为 0。答案是 <M>{'f[n][m]'}</M>。
            计算第 <M>{'i'}</M> 行只用到第 <M>{'i-1'}</M> 行，所以从第 1 行算到第 <M>{'n'}</M> 行即可。
          </p>
        </div>
        <h3 className="subsection-title">为什么这个方程是对的</h3>
        <div className="prose">
          <p>
            <strong>不重不漏。</strong>任何一种合法选法，要么含第 <M>{'i'}</M> 件，要么不含，恰好落在两条路中的一条。
          </p>
          <p>
            <strong>对 <M>{'i'}</M> 归纳。</strong>第 0 行显然正确。假设第 <M>{'i-1'}</M> 行的每一格都是真正的最优值，来看 <M>{'f[i][j]'}</M> 对应的任意一种合法选法：
          </p>
          <p>
            不含第 <M>{'i'}</M> 件时，它就是前 <M>{'i-1'}</M> 件、容量 <M>{'j'}</M> 的合法选法，价值不超过 <M>{'f[i-1][j]'}</M>。
            含第 <M>{'i'}</M> 件时，把这一件拿掉，剩下的是前 <M>{'i-1'}</M> 件、容量 <M>{'j-w_i'}</M> 的合法选法，所以原来的价值不超过 <M>{'f[i-1][j-w_i]+v_i'}</M>。
            于是没有选法能超过方程右边。
          </p>
          <p>
            反过来，右边的两个值都有真实的选法能达到：照搬前 <M>{'i-1'}</M> 件的最优选法，或者再加上第 <M>{'i'}</M> 件。上界能取到，所以 <M>{'f[i][j]'}</M> 正好等于右边。
          </p>
        </div>
        <InfoBox kind="key" title="状态只记剩余容量就够了">
          拿掉第 <M>{'i'}</M> 件以后，剩下的部分<strong>自己也必须是最优的</strong>，否则换成更好的，总价值还能提高。这个性质叫<strong>最优子结构</strong>，它让 <M>{'2^n'}</M> 种组合缩成 <M>{'(n+1)(m+1)'}</M> 个格子，每格只做一次比较。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>用刚才的例子（物品 <M>{'(w,v)=(2,3),(3,4),(4,5)'}</M>，容量 8）走几步，把方程「跑起来」：</p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>初始化第 0 行。</b> 一件物品都不考虑时，任何容量下价值都是 0：<M>{'f[0][0..8]=0'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>考虑物品 1</b>（<M>{'w=2,v=3'}</M>）。容量 <M>{'j<2'}</M> 装不下，仍是 0；<M>{'j\\ge2'}</M> 时 <M>{'f[1][j]=\\max(0,\\ 0+3)=3'}</M>。第 1 行是 <M>{'0,0,3,3,3,3,3,3,3'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>考虑物品 2</b>（<M>{'w=3,v=4'}</M>）。看容量 5：不取是 <M>{'f[1][5]=3'}</M>；取是 <M>{'f[1][5-3]+4=f[1][2]+4=3+4=7'}</M>。取较大者，<M>{'f[2][5]=7'}</M>。整个第 2 行是 <M>{'0,0,3,4,4,7,7,7,7'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>考虑物品 3</b>（<M>{'w=4,v=5'}</M>）。看容量 8：不取是 <M>{'f[2][8]=7'}</M>；取是 <M>{'f[2][8-4]+5=f[2][4]+5=4+5=9'}</M>。
              于是 <M>{'f[3][8]=9'}</M>，正是前面手算的「物品 2 + 物品 3」。
            </div>
          </div>
        </div>
        <h3 className="subsection-title">把选了哪几件找回来</h3>
        <div className="prose">
          <p>
            表里只有价值，选法要从答案格<strong>往回走</strong>。站在 <M>{'(i,j)'}</M>：若 <M>{'f[i][j]=f[i-1][j]'}</M>，说明不取第 <M>{'i'}</M> 件也能达到最优，走到 <M>{'(i-1,j)'}</M>；否则一定取了它，记下 <M>{'i'}</M>，走到 <M>{'(i-1,j-w_i)'}</M>。
          </p>
          <p>
            本例从 <M>{'(3,8)'}</M> 出发：<M>{'f[3][8]=9\\ne f[2][8]=7'}</M>，取物品 3，走到 <M>{'(2,4)'}</M>；<M>{'f[2][4]=4\\ne f[1][4]=3'}</M>，取物品 2，走到 <M>{'(1,1)'}</M>；<M>{'f[1][1]=f[0][1]=0'}</M>，不取物品 1。方案是物品 2 和物品 3。一共走 <M>{'n'}</M> 步，完整代码见<Link to="/part/a/variant" style={{ color: 'var(--accent-2)' }}>背包综合变形</Link>。
          </p>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示会把整张表<strong>逐格填满</strong>，并高亮每一格的两个来源。试着改物品或容量，看表格实时重算。
        </div>
      </section>

      <section className="lesson lesson--instrument-terminal">
        <h2 className="section-title">看它一格一格长出来</h2>
        <ZeroOneDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">卷成一维：滚动数组与逆推</h2>
        <div className="prose">
          <p>
            二维表的时间和空间都是 <M>{'O(nm)'}</M>。时间很难再省，空间可以：转移只用到<strong>上一行</strong> <M>{'f[i-1][\\cdot]'}</M>，更早的行再也不会被读到。
            于是只留一行 <M>{'f[j]'}</M>，每考虑一件物品就在原地更新一遍，空间降到 <M>{'O(m)'}</M>。这叫<strong>滚动数组</strong>：
          </p>
          <MB>{'f[j]=\\max\\big(f[j],\\ f[j-w_i]+v_i\\big)\\qquad j=m,\\,m-1,\\,\\dots,\\,w_i'}</MB>
          <p>
            内层循环必须<strong>逆推</strong>，也就是让 <M>{'j'}</M> 从 <M>{'m'}</M> 倒着走到 <M>{'w_i'}</M>。方程右边要的是<strong>上一行</strong>的 <M>{'f[i-1][j-w_i]'}</M>，而一维数组里新旧两行混在一起，方向决定读到的是哪一行。
          </p>
          <p>
            <strong>证明逆推正确。</strong>考虑第 <M>{'i'}</M> 件时，看一个始终成立的事实：<strong>即将计算 <M>{'f[j]'}</M> 的那一刻，下标大于 <M>{'j'}</M> 的格已经是第 <M>{'i'}</M> 行的值，下标不超过 <M>{'j'}</M> 的格还是第 <M>{'i-1'}</M> 行的值。</strong>
          </p>
          <p>
            刚开始 <M>{'j=m'}</M>，没有格被改过，事实成立。重量 <M>{'w_i\\ge1'}</M>，所以 <M>{'j-w_i<j'}</M>，读到的 <M>{'f[j]'}</M> 和 <M>{'f[j-w_i]'}</M> 都是第 <M>{'i-1'}</M> 行的值，算出来正好是二维方程的 <M>{'f[i][j]'}</M>。写回之后 <M>{'j'}</M> 减 1，事实依然成立。
            最后，<M>{'j<w_i'}</M> 的格没有动，而它们本来就满足 <M>{'f[i][j]=f[i-1][j]'}</M>。整行都对。
          </p>
        </div>
        <InfoBox kind="warn" title="O(nm) 能跑多大">
          <M>{'n=100,\\ m=1000'}</M> 只要 <M>{'10^5'}</M> 次运算；<M>{'n=3400,\\ m=13000'}</M> 约 <M>{'4.4\\times10^7'}</M> 次，也很轻松。但 <M>{'m=10^9'}</M> 时连数组都开不出来。
          复杂度跟着容量的<strong>数值</strong>走：<M>{'m'}</M> 多写一位数字，运算量就变成 10 倍。这种复杂度叫<strong>伪多项式</strong>。01 背包是 NP 难问题，目前没有已知的多项式算法。
          容量很大时要换思路：物品只有 40 件左右，可以分两半枚举再合并；总价值很小，可以改设 <M>{'g[c]'}</M> 为价值达到 <M>{'c'}</M> 的最小重量。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">为什么不能正推：一件物品被反复装入</h2>
        <div className="prose">
          <p>
            把内层循环从逆推改成<strong>正推</strong>（<M>{'j'}</M> 从 <M>{'w_i'}</M> 到 <M>{'m'}</M>），代码只差一个方向，答案却可能偏大。原因是：<strong>正推时，更新 <M>{'f[j]'}</M> 用到的 <M>{'f[j-w_i]'}</M> 在本轮已经算过，里面可能已经装了第 <M>{'i'}</M> 件。</strong>
          </p>
          <p>
            只用<strong>一件</strong>物品就能看出来：<M>{'(w,v)=(2,3)'}</M>，容量 6。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/bug" label="同一件物品在逆推与正推下的结果对比"><ForwardBugFigure /></Diagram>
          <figcaption className="figure__cap">
            同一件物品：逆推每格都取「装它之前」的旧值，f[2]、f[4]、f[6] 都是 3，只装 1 件；正推沿 f[0]→f[2]→f[4]→f[6] 每步加 3，最后得到 9，同一件被装了 3 次。
          </figcaption>
        </figure>
        <div className="steps">
          <div className="step">
            <span className="step__n">✓</span>
            <div className="step__b">
              <b>逆推</b>（<M>{'j=6,4,2'}</M>）：算 <M>{'f[6]'}</M> 用 <M>{'f[4]'}</M> 的<b>旧值 0</b>，得 3；算 <M>{'f[4]'}</M> 用 <M>{'f[2]'}</M> 的旧值 0，得 3；算 <M>{'f[2]'}</M> 用 <M>{'f[0]=0'}</M>，得 3。每格只加一次，<b>f[6]=3，装 1 件</b>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">✗</span>
            <div className="step__b">
              <b>正推</b>（<M>{'j=2,4,6'}</M>）：<M>{'f[2]=f[0]+3=3'}</M>；算 <M>{'f[4]'}</M> 时 <M>{'f[2]'}</M> <b>已经含这件了</b>，<M>{'f[4]=f[2]+3=6'}</M>，相当于 2 件；<M>{'f[6]=f[4]+3=9'}</M>，相当于 <b>3 件</b>。可是这件物品只有一件。
            </div>
          </div>
        </div>
        <InfoBox kind="warn" title="01 逆推，完全正推">
          01 背包每件至多取一次，必须<strong>逆推</strong>，让 <M>{'f[j-w_i]'}</M> 保持上一行的旧值。如果题目允许每种物品取无限件，「正推会重复取」就正好是需要的效果，这就是<Link to="/part/a/complete" style={{ color: 'var(--accent-2)' }}>完全背包</Link>。
        </InfoBox>
        <div className="prose">
          <p>
            下面把两个方向<strong>并排</strong>运行。改物品的 <M>{'w,v'}</M> 或容量：左边逆推至多是一件的价值，右边正推随着容量增大一件件往上加。
          </p>
        </div>
        <ForwardBugDemo />
        <div className="pointer-cue">
          <Gamepad2 size={18} />
          到 <Link to="/part/a" style={{ color: 'var(--accent-1)', fontWeight: 600 }}>A 部分页的「装包大师」</Link>亲手挑一组物品，再核对最优值，看看自己和贪心各差多少。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">「不超过」还是「恰好装满」：只差初值</h2>
        <div className="prose">
          <p>
            有的题要求背包<strong>恰好装满</strong>。这时把状态改成：<M>{'f[j]'}</M> 表示总重量<strong>恰好等于 <M>{'j'}</M></strong> 时的最大价值。
            取与不取的分析一个字都不用改，变的只有第 0 行：没有物品时，重量只能是 0，所以只有 <M>{'j=0'}</M> 合法，其余容量都<strong>到达不了</strong>，记成 <M>{'-\\infty'}</M>。
          </p>
          <MB>{'f[0]=0,\\qquad f[j]=-\\infty\\ (1\\le j\\le m)'}</MB>
          <p>
            <M>{'-\\infty'}</M> 加上任何价值仍是 <M>{'-\\infty'}</M>，所以从到达不了的格出发，永远造不出假方案。
            而「不超过」的写法把整行都设成 0，等于允许从任何容量空着起步，剩下的空间留白。
          </p>
          <p>
            还是那三件物品 <M>{'(2,3),(3,4),(4,5)'}</M>，容量 8。用「恰好」的初值算完，<M>{'f[0..8]'}</M> 是
          </p>
          <MB>{'0,\\ -\\infty,\\ 3,\\ 4,\\ 5,\\ 7,\\ 8,\\ 9,\\ -\\infty'}</MB>
          <p>
            三件物品怎么选都凑不出总重 1 或 8，所以这两格是 <M>{'-\\infty'}</M>，「恰好装满 8」无解。把这一行取最大值得到 9，又回到了「不超过 8」的答案。
          </p>
        </div>
        <InfoBox kind="warn" title="初值写错不会报错">
          题目要「恰好」却把初值全设成 0，程序照样输出一个数：本例会给出 9，而正确结论是无解。代码里的 <M>{'-\\infty'}</M> 可以取 <M>{'-10^9'}</M> 这样的数，它要小到加上所有价值之后仍是负数。最后看到 <M>{'f[m]<0'}</M>，就判定装不满。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1048" name="[NOIP 2005 普及组] 采药" src="NOIP2005 普及组" diff="普及-">
          <Field k="题意">
            给定总时间 <M>{'T'}</M> 与 <M>{'M'}</M> 株草药，每株耗时 <M>{'t_i'}</M>、价值 <M>{'v_i'}</M>，每株至多采一次。求 <M>{'T'}</M> 时间内最大总价值。
          </Field>
          <Field k="对应关系">「时间」= 重量 <M>{'w'}</M>，「价值」= <M>{'v'}</M>，「总时间 <M>{'T'}</M>」= 容量 <M>{'m'}</M>。标准 01 背包。</Field>
          <Field k="转移 · 复杂度">
            <M>{'f[j]=\\max(f[j],f[j-t_i]+v_i)'}</M>，一维逆推；时间 <M>{'O(TM)'}</M>，空间 <M>{'O(T)'}</M>。时间不必用完，所以初值全为 0。
          </Field>
          <Field k="参考代码（一维逆推）">
            <CodeBlock code={CODE_P1048} luogu="P1048" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P2871" name="[USACO07DEC] Charm Bracelet S" src="USACO 2007" diff="普及-">
          <Field k="题意">
            <M>{'N'}</M> 个饰品，每个重量 <M>{'W_i'}</M>、魅力 <M>{'D_i'}</M>，背包承重 <M>{'M'}</M>，求最大魅力和。
          </Field>
          <Field k="为什么选它">
            <M>{'N\\le 3402,\\ M\\le 12880'}</M>。二维表约有 4400 万格，每格 4 字节，共约 175 MB，内存放不下。一维数组只要 12881 格，时间约 <M>{'4.4\\times10^7'}</M> 次运算。这道题说明滚动数组有时不是优化，而是必需。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P2871} luogu="P2871" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1164" name="小 A 点菜" src="洛谷原生" diff="普及-">
          <Field k="题意">
            <M>{'n'}</M> 道菜价格已知，手上恰好 <M>{'m'}</M> 元，求<strong>恰好花完</strong>的点菜方案数。
          </Field>
          <Field k="关键变形">
            <M>{'f[j]'}</M> 改为「恰好花 <M>{'j'}</M> 元的方案数」。取与不取是两类不同的方案，所以把 <M>{'\\max'}</M> 换成<strong>相加</strong>。初值是 <M>{'f[0]=1'}</M>（什么都不点，算 1 种），其余为 0（没有菜时花不掉钱）。每道菜至多点一次，仍然逆推。时间 <M>{'O(nm)'}</M>。
          </Field>
          <Field k="一个容易忽略的溢出">
            题目保证答案在 int 范围内，但没有保证 <M>{'f[j]'}</M> 的中间格都很小。例如 100 道菜都是 1 元、<M>{'m=100'}</M>，答案是 1，<M>{'f[50]'}</M> 却约为 <M>{'10^{29}'}</M>。无符号整数溢出等于对 <M>{'2^{64}'}</M> 取模，只做加法时，最后的答案仍然正确；有符号溢出则是未定义行为。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P1164} luogu="P1164" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise pid="P1049" name="[NOIP 2001 普及组] 装箱问题" hint="把体积同时当作重量和价值，做一次 01 背包，最小剩余空间 = 容量 − 最大能装的体积。也可以用布尔数组记录每个体积能否恰好凑出。" />
        <Exercise pid="P1417" name="烹调方案" hint="食材的收益随完成时间下降，先后顺序会影响总和。比较相邻两种食材 x、y：当 c_x·b_y < c_y·b_x 时，x 应排在 y 前面。按此排序后做 01 背包，f[j] 表示恰好用时 j，最后对所有 j 取最大值。" />
        <Exercise pid="P1466" name="[USACO2.2] 集合 Subset Sums" hint="总和 n(n+1)/2 为奇数时答案是 0。否则用 1..n 做计数背包，求恰好凑出总和一半的方案数；两个子集不分先后，最后除以 2。" />
      </section>

    </>
  )
}
