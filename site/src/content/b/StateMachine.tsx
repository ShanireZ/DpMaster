import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import StateMachineDemo from '../../components/demos/fsm/StateMachineDemo'
import StockStateDemo from '../../components/demos/fsm/StockStateDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { SetupFigure, TransitionFigure, StockFigure } from './StateMachineArt'

const CODE_ROB = `
#include <algorithm>
#include <iostream>
using namespace std;

int main()
{
    int n;
    cin >> n;

    long long skip = 0, take = 0;        // 不选、选上一个数时的最大和
    for (int i = 1; i <= n; i++)
    {
        long long a;
        cin >> a;
        long long oldSkip = skip;        // ★先存旧值，下面两行都要用到上一个位置
        skip = max(skip, take);
        take = oldSkip + a;
    }

    cout << max(skip, take) << endl;
    return 0;
}`

const CODE_P2196 = `
#include <algorithm>
#include <iostream>
using namespace std;

int n;
int a[25];                       // 每个地窖的地雷数
bool g[25][25];                  // g[i][j]：能否从 i 走到 j，只会有 j > i
int f[25], nxt[25];              // f[i]：从 i 出发最多能挖的地雷；nxt[i]：i 的下一个地窖

int main()
{
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        cin >> a[i];
    }
    for (int i = 1; i < n; i++)          // 第 i 行给出 i 到 i+1..n 是否相连
    {
        for (int j = i + 1; j <= n; j++)
        {
            cin >> g[i][j];
        }
    }

    int start = n;
    for (int i = n; i >= 1; i--)         // 逆序：f[i] 只依赖编号更大的地窖
    {
        f[i] = a[i];                     // 至少挖自己这一窖
        for (int j = i + 1; j <= n; j++)
        {
            if (g[i][j] && a[i] + f[j] > f[i])
            {
                f[i] = a[i] + f[j];
                nxt[i] = j;              // 记下走向谁；0 表示到此为止
            }
        }
        if (f[i] > f[start])             // 可以从任意地窖出发，取最大
        {
            start = i;
        }
    }

    cout << start;                       // 沿 nxt 打印路径
    for (int i = nxt[start]; i != 0; i = nxt[i])
    {
        cout << " " << i;
    }
    cout << endl << f[start] << endl;
    return 0;
}
// TAG: 线性DP DAG路径 方案回溯`

const CODE_P4310 = `
#include <algorithm>
#include <iostream>
using namespace std;

int n, ans;
int f[30];                       // f[b]：最后一个数的第 b 位为 1 的合法子序列，最长多长

int main()
{
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        int x;
        cin >> x;

        int best = 0;                    // x 能接在谁后面：看 x 所有为 1 的位，取最大
        for (int b = 0; b < 30; b++)
        {
            if (x >> b & 1)
            {
                best = max(best, f[b]);
            }
        }

        int cur = best + 1;              // 把 x 接上去
        for (int b = 0; b < 30; b++)     // 读完再写：更新 x 所有为 1 的位
        {
            if (x >> b & 1)
            {
                f[b] = max(f[b], cur);
            }
        }

        ans = max(ans, cur);
    }

    cout << ans << endl;
    return 0;
}
// TAG: 线性DP 按位记状态 O(30n)`

export default function StateMachine() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">一个位置，几种处境</h2>
        <div className="prose">
          <p>
            最大子段和与 LIS 里，每个位置 <M>{'i'}</M> 只记一个数 <M>{'dp[i]'}</M>。但有些问题里，走到同一个位置时可能处在<strong>几种不同的处境</strong>，后面能做的事也不同：
            手上<strong>有没有股票</strong>，第 <M>{'i'}</M> 个数<strong>选了没有</strong>，机器<strong>停在哪一档</strong>。
            这时给每个位置加上<strong>状态</strong> <M>{'s'}</M>，用 <M>{'dp[i][s]'}</M> 分别记录，再写清楚状态之间怎样转移，这就是<strong>状态机 DP</strong>。
          </p>
          <p>
            先看最简单的例子：给一排数 <M>{'a_1,a_2,\\dots,a_n'}</M>，挑出若干个使<strong>总和最大</strong>，但<strong>相邻的两个不能同时选</strong>。可以一个都不选，这时和是 0。这个模型常被叫作「打家劫舍」。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/fsm/setup" label="受限选取：选出的数两两不相邻"><SetupFigure /></Diagram>
          <figcaption className="figure__cap">
            受限选取：a=[1,2,3,1]，相邻两数之间的锁链表示不能同时选。选 a1 和 a3，得 1+3=4，是最大的和。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            能不能<strong>贪心</strong>，从大到小挑，冲突就跳过？看反例 <M>{'a=[2,3,2]'}</M>：贪心先拿中间的 <M>{'3'}</M>，左右两个就都不能选，只得 <M>{'3'}</M>；
            而拿<strong>两端</strong>是 <M>{'2+2=4'}</M>。<strong>选一个数，会同时影响它的左边和右边</strong>，只看眼前的大小不够。枚举每个数选或不选，又有 <M>{'2^n'}</M> 种组合。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：选，还是不选</h2>
        <div className="prose">
          <p>
            <strong>定状态。</strong>只记「前 <M>{'i'}</M> 个的最大和」不够，因为能不能选 <M>{'a_{i+1}'}</M>，取决于 <M>{'a_i'}</M> <strong>选了没有</strong>。所以把它记进状态：
            <M>{'dp[i][0]'}</M> 表示只考虑前 <M>{'i'}</M> 个数、<strong>不选</strong> <M>{'a_i'}</M> 时的最大和；<M>{'dp[i][1]'}</M> 表示只考虑前 <M>{'i'}</M> 个数、<strong>选</strong> <M>{'a_i'}</M> 时的最大和。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/fsm/transition" label="选与不选两状态之间的转移"><TransitionFigure /></Diagram>
          <figcaption className="figure__cap">
            两状态之间的转移：不选 a[i] 时，上一个选没选都可以，取较大者；选 a[i] 时，上一个必须没选，只有一条来路。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>不选 <M>{'a_i'}</M></strong>：前一个数 <M>{'a_{i-1}'}</M> <strong>选或不选都可以</strong>，从两个状态里取较大者：
          </p>
          <MB>{'dp[i][0]=\\max\\big(dp[i-1][0],\\ dp[i-1][1]\\big)'}</MB>
          <p>
            <strong>选 <M>{'a_i'}</M></strong>：前一个数 <M>{'a_{i-1}'}</M> <strong>必须没选</strong>，再加上 <M>{'a_i'}</M> 自己：
          </p>
          <MB>{'dp[i][1]=dp[i-1][0]+a_i'}</MB>
          <p>
            边界是 <M>{'dp[0][0]=0'}</M>，还没有考虑任何数。<M>{'dp[0][1]'}</M> 本来不可能出现，这里也填 0：它只会进入 <M>{'dp[1][0]=\\max(0,0)'}</M>，不影响结果。最后一个数选不选都可以，所以答案是：
          </p>
          <MB>{'\\text{ans}=\\max\\big(dp[n][0],\\ dp[n][1]\\big)'}</MB>
          <p>
            <strong>为什么是对的？</strong>前 <M>{'i'}</M> 个数的每一种合法选法，要么选了 <M>{'a_i'}</M>，要么没选，恰好属于一个状态。去掉第 <M>{'i'}</M> 个数的决定，剩下的是前 <M>{'i-1'}</M> 个数的合法选法，而且能不能接上只看 <M>{'a_{i-1}'}</M> 选了没有，这正是状态里记下的内容。
          </p>
        </div>
        <InfoBox kind="key" title="设计状态机时检查四件事">
          ① 状态之间<strong>不重叠</strong>，合起来<strong>包含所有处境</strong>；② 每个合法动作都有对应的边，不合法的动作没有边；
          ③ 只看状态就能判断<strong>下一步能做什么</strong>，如果还需要更早的信息，就说明状态记少了；④ 一开始不可能的状态，填一个不会被选中的值。
          想知道选了哪些数，就从最后较大的状态往回走，每步看它来自哪个状态。
          有 <M>{'n'}</M> 个位置、<M>{'k'}</M> 个状态时，时间至多 <M>{'O(nk^2)'}</M>；转移只看上一个位置，可以滚动，空间 <M>{'O(k)'}</M>。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>用开头的例子 <M>{'a=[1,2,3,1]'}</M>，每一步同时算两个状态，下标从 1 数起：</p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>第 1 个数，1。</b> 不选 <M>{'dp[1][0]=\\max(0,0)=0'}</M>；选 <M>{'dp[1][1]=dp[0][0]+1=0+1=1'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>第 2 个数，2。</b> 不选 <M>{'dp[2][0]=\\max(dp[1][0],dp[1][1])=\\max(0,1)=1'}</M>；选 <M>{'dp[2][1]=dp[1][0]+2=0+2=2'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>第 3 个数，3。</b> 不选 <M>{'dp[3][0]=\\max(1,2)=2'}</M>；选 <M>{'dp[3][1]=dp[2][0]+3=1+3=4'}</M>，即不选第 2 个、选了第 1 个。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>第 4 个数，1。</b> 不选 <M>{'dp[4][0]=\\max(2,4)=4'}</M>；选 <M>{'dp[4][1]=dp[3][0]+1=2+1=3'}</M>。
              最后取较大者 <M>{'\\max(4,3)=4'}</M>，对应选 <M>{'a_1'}</M> 和 <M>{'a_3'}</M>。
            </div>
          </div>
        </div>
        <h3 className="subsection-title">写成程序</h3>
        <div className="prose">
          <p>
            转移只看上一个位置，用两个变量就够：<code>skip</code> 是 <M>{'dp[i][0]'}</M>，<code>take</code> 是 <M>{'dp[i][1]'}</M>。
            要注意<strong>先存旧值</strong>。更新 <code>take</code> 用的是上一个位置的 <code>skip</code>，如果 <code>skip</code> 已经改掉，就读到了新值。例如 <M>{'a=[5,3]'}</M>，不存旧值会得到 8，等于把相邻的两个数都选了，正确答案是 5。
          </p>
        </div>
        <CodeBlock title="选数 · 两个状态滚动" code={CODE_ROB} />
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示把两个状态逐格填满，并标出每一格来自上一位置的哪个状态。可以改数组、加删元素，或换一个例子。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">动手看两个状态怎样推进</h2>
        <StateMachineDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">深化：用状态机描述股票买卖</h2>
        <div className="prose">
          <p>
            再看<strong>股票买卖</strong>：给出每天的价格 <M>{'p_1,\\dots,p_n'}</M>，可以多次<strong>买入</strong>和<strong>卖出</strong>，手上最多持一股，求最大利润。
            每天结束时，手里<strong>有股票</strong>还是<strong>没有股票</strong>，决定了第二天能做什么，所以设两个状态：
          </p>
          <p>
            <M>{'\\mathit{hold}[i]'}</M> 是第 <M>{'i'}</M> 天结束时<strong>持有</strong>一股的最多现金，<M>{'\\mathit{cash}[i]'}</M> 是第 <M>{'i'}</M> 天结束时<strong>空仓</strong>的最多现金。现金从 0 算起，买入时减少、卖出时增加，可以为负。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/fsm/stock" label="股票买卖的持有与未持有状态机"><StockFigure /></Diagram>
          <figcaption className="figure__cap">
            股票状态机有「持有」和「空仓」两个状态。买入从空仓走到持有，现金减去当天价格；卖出从持有走到空仓，现金加上当天价格；两个自环表示不动。带冷却时，卖出后要在空仓多停一天才能再买。
          </figcaption>
        </figure>
        <div className="prose">
          <p>不限交易次数时，逐日转移如下：</p>
          <MB>{'\\mathit{cash}[i]=\\max\\big(\\mathit{cash}[i-1],\\ \\mathit{hold}[i-1]+p_i\\big)'}</MB>
          <MB>{'\\mathit{hold}[i]=\\max\\big(\\mathit{hold}[i-1],\\ \\mathit{cash}[i-1]-p_i\\big)'}</MB>
          <p>
            今天空仓，要么昨天就空仓、今天不动，要么昨天持有、今天<strong>卖出</strong>。今天持有，要么昨天就持有、今天不动，要么昨天空仓、今天<strong>买入</strong>。
            同一天先卖再买，现金一减一加，等于没动，所以不必单独考虑。
          </p>
          <p>
            初始 <M>{'\\mathit{cash}[0]=0'}</M>、<M>{'\\mathit{hold}[0]=-\\infty'}</M>，因为开盘前不可能持有。答案是 <M>{'\\mathit{cash}[n]'}</M>。时间 <M>{'O(n)'}</M>，只留前一天就够，空间 <M>{'O(1)'}</M>。
          </p>
          <p>
            用价格 <M>{'7,1,5,3,6,4'}</M> 算一遍。六天的 <M>{'\\mathit{cash}'}</M> 依次是 <M>{'0,0,4,4,7,7'}</M>，<M>{'\\mathit{hold}'}</M> 依次是 <M>{'-7,-1,-1,1,1,3'}</M>。
            例如第 4 天，<M>{'\\mathit{hold}=\\max(-1,\\ 4-3)=1'}</M>，说明用前面赚到的 4 再花 3 买入更好。最后得到 7：1 买 5 卖赚 4，3 买 6 卖赚 3。
          </p>
          <p>
            再加一条<strong>冷却期</strong>：卖出后的<strong>次日</strong>不能买入。于是第 <M>{'i'}</M> 天要买入，第 <M>{'i-1'}</M> 天就不能卖出，也就是第 <M>{'i-1'}</M> 天一直空仓，现金与第 <M>{'i-2'}</M> 天结束时相同。只需改一处：
          </p>
          <MB>{'\\mathit{hold}[i]=\\max\\big(\\mathit{hold}[i-1],\\ \\mathit{cash}[i-2]-p_i\\big)'}</MB>
          <p>
            第 1 天买入时没有更早的一天，用 <M>{'\\mathit{cash}[0]=0'}</M>。另一种写法是多设一个状态，把空仓分成「今天刚卖出」和「可以买入」两种：刚卖出的状态，第二天只能走到「可以买入」。两种写法等价，规则更复杂时，<strong>多设状态</strong>通常更不容易写错。
          </p>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面逐日演示「空仓」和「持有」两个状态怎样更新。可以改价格，也可以切换到「卖出后冷却一天」，比较买入那一步的来源有什么不同。
        </div>
        <StockStateDemo />
        <InfoBox kind="key" title="规则变了，状态怎么变">
          每笔交易收<strong>手续费</strong> <M>{'c'}</M>：转移的形状不变，卖出时多减 <M>{'c'}</M>。
          <strong>最多交易 <M>{'k'}</M> 次</strong>：只知道有没有股票，还不能判断今天能不能买，所以要多记「已经买过几次」，设 <M>{'\\mathit{hold}[i][t]'}</M> 和 <M>{'\\mathit{cash}[i][t]'}</M>，买入时 <M>{'t'}</M> 加 1，时间变成 <M>{'O(nk)'}</M>。
          判断的标准始终是同一个：<strong>现有状态够不够决定下一步能做什么</strong>。
        </InfoBox>
        <InfoBox kind="warn" title="常见陷阱 · 不可能的初始状态">
          <M>{'\\mathit{hold}[0]'}</M> 必须是 <M>{'-\\infty'}</M>，不能填 0。填 0 等于凭空多出一股：只有一天、价格为 5 时，会算出 <M>{'\\mathit{cash}[1]=0+5=5'}</M>，而正确答案是 0。
          和前面的 <M>{'dp[0][1]=0'}</M> 不同，这里的初值会真的流进答案。答案取 <M>{'\\mathit{cash}[n]'}</M> 就够，因为价格不为负，把最后没卖掉的那次买入取消，现金只会更多或不变。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P2196" name="[NOIP 1996 提高组] 挖地雷" src="NOIP1996 提高" diff="普及">
          <Field k="题意">
            <M>{'n'}</M> 个地窖各有若干地雷，给出哪些地窖间有地道（只能从<strong>编号小</strong>走向<strong>编号大</strong>）。从任一地窖出发一路挖下去，求最多地雷数，并输出<strong>具体路径</strong>。
          </Field>
          <Field k="为什么选它">
            练习<strong>还原方案</strong>：除了最大值，还要用 <M>{'nxt[i]'}</M> 记下每个地窖的下一步，最后沿着它打印路径。这里的状态就是「现在在哪个地窖」，边只从小编号指向大编号，不会绕圈，所以计算次序是确定的。
          </Field>
          <Field k="转移 · 复杂度">
            设 <M>{'f[i]'}</M> 是从地窖 <M>{'i'}</M> 出发最多能挖的地雷数，<M>{'f[i]=a_i+\\max_{\\,j>i,\\ g[i][j]}f[j]'}</M>，没有可去的地窖时最大值取 0。<M>{'i'}</M> 从大到小计算，起点取 <M>{'f'}</M> 最大的地窖；时间 <M>{'O(n^2)'}</M>。
          </Field>
          <Field k="参考代码（逆序 DP + nxt 回溯路径）">
            <CodeBlock code={CODE_P2196} luogu="P2196" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P4310" name="绝世好题" src="洛谷原生" diff="普及+/提高-">
          <Field k="题意">
            给长度 <M>{'n'}</M> 的序列，求最长子序列 <M>{'b'}</M>，使相邻两项<strong>按位与不为 0</strong>（<M>{'b_i\\ \\&\\ b_{i-1}\\neq 0'}</M>，即至少共享一个为 1 的二进制位）。
          </Field>
          <Field k="状态设计（按二进制位记）">
            像 LIS 那样对每个 <M>{'i'}</M> 向左扫所有 <M>{'j'}</M> 是 <M>{'O(n^2)'}</M>，会超时。注意<strong>能不能接</strong>只看两个数有没有公共的 1，与具体是哪个数无关。
            所以设 <M>{'f[b]'}</M> 为：<strong>最后一个数的第 <M>{'b'}</M> 位为 1</strong> 的合法子序列，最长有多长。数值不超过 <M>{'10^9'}</M>，小于 <M>{'2^{30}'}</M>，只需第 0 到第 29 位，共 30 个状态。这些状态可以重叠，求最大值时没有关系。
          </Field>
          <Field k="转移 · 复杂度">
            处理 <M>{'a_i'}</M> 时，先在它所有为 1 的位里取最大：<M>{'\\mathit{cur}=1+\\max_{\\,b:\\ a_i\\ \\&\\ 2^b\\neq 0}f[b]'}</M>；全部读完后，再把这些位都更新成 <M>{'\\max(f[b],\\mathit{cur})'}</M>。
            边读边写会把 <M>{'a_i'}</M> 接到自己后面。例如第一个数是 3，两个二进制位都是 1，边读边写会把长度错算成 2。时间 <M>{'O(30n)'}</M>，空间只要 30 个数。
          </Field>
          <Field k="参考代码（按位记状态）">
            <CodeBlock code={CODE_P4310} luogu="P4310" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P2569" name="[SCOI2010] 股票交易" src="SCOI2010" diff="提高">
          <Field k="题意">
            <M>{'T'}</M> 天，每天给出买入价 <M>{'ap_i'}</M>、卖出价 <M>{'bp_i'}</M> 及单日买入上限 <M>{'as_i'}</M>、卖出上限 <M>{'bs_i'}</M>；任意时刻持股不超过 <M>{'\\max P'}</M>；<strong>两次交易之间必须间隔 <M>{'W'}</M> 天</strong>（冷却）。求最大收益。
          </Field>
          <Field k="状态与转移（只讲思路）">
            设 <M>{'f[i][j]'}</M> 为第 <M>{'i'}</M> 天结束时持有 <M>{'j'}</M> 股的最多现金，不可能的状态记 <M>{'-\\infty'}</M>。第 <M>{'i'}</M> 天有四种来源：
            ① <strong>第一次买入</strong>：<M>{'-j\\cdot ap_i'}</M>，要求 <M>{'j\\le as_i'}</M>；② <strong>不交易</strong>：<M>{'f[i-1][j]'}</M>；
            ③ <strong>再次买入</strong>：<M>{'\\max_{\\,j-as_i\\le k<j}\\big(f[i-W-1][k]-(j-k)ap_i\\big)'}</M>；④ <strong>卖出</strong>：<M>{'\\max_{\\,j<k\\le j+bs_i}\\big(f[i-W-1][k]+(k-j)bp_i\\big)'}</M>。
            <M>{'i\\le W+1'}</M> 时没有第 <M>{'i-W-1'}</M> 天可用，只考虑 ① 和 ②。答案是 <M>{'\\max_j f[T][j]'}</M>。
          </Field>
          <Field k="为什么只看第 i−W−1 天">
            上一次交易最晚在第 <M>{'i-W-1'}</M> 天。如果更早，之后每天都「不交易」，来源 ② 已经把那个值一路带到第 <M>{'i-W-1'}</M> 天，不必再往前找。
          </Field>
          <Field k="优化">
            把 ③ 改写成 <M>{'\\max_k\\big(f[i-W-1][k]+k\\cdot ap_i\\big)-j\\cdot ap_i'}</M>，括号里只与 <M>{'k'}</M> 有关，而 <M>{'k'}</M> 的范围随 <M>{'j'}</M> 向右滑动，可以用<strong>单调队列</strong>维护最大值。④ 同理，<M>{'j'}</M> 从大到小处理。
            每天的转移从 <M>{'O(\\max P^2)'}</M> 降到 <M>{'O(\\max P)'}</M>，总时间 <M>{'O(T\\cdot\\max P)'}</M>。
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P1799"
          name="数列"
          hint="设 f[i][j] 为前 i 个数里恰好保留 j 个时，最多有几个数落在自己的位置上。删掉第 i 个，来自 f[i−1][j]；保留它，它就排在第 j 位，来自 f[i−1][j−1]，如果 a_i = j 再加 1。两者取最大，答案是 f[n][j] 对所有 j 的最大值。"
        />
        <Exercise
          pid="P1103"
          name="书本整理"
          hint="拿掉 k 本，就是保留 n−k 本。先按高度排序，设 f[i][j] 为保留的第 j 本恰好是第 i 本书时，最小的宽度差之和。枚举上一本保留的书 t：f[i][j] = min(f[t][j−1] + |w_i − w_t|)，其中 t < i。边界 f[i][1]=0，答案是 f[i][n−k] 对所有 i 的最小值。"
        />
        <Exercise
          pid="P1868"
          name="饥饿的奶牛"
          hint="选若干个不重叠的区间，使总长度最大。设 f[x] 为只用坐标 1 到 x 时的最大总长度：不选以 x 结尾的区间，来自 f[x−1]；选区间 [l, x]，来自 f[l−1] + (x−l+1)。先把区间按右端点归类，再让 x 从小到大计算。"
        />
      </section>

    </>
  )
}
