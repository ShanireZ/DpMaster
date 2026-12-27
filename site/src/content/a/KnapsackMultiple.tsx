import { Link } from 'react-router-dom'
import { MousePointerClick, Gamepad2 } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import KnapsackMultipleDemo from '../../components/demos/knapsack/KnapsackMultipleDemo'
import MultipleSplitDemo from '../../components/demos/knapsack/MultipleSplitDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { MultipleSetupFigure, BinarySplitFigure, NaiveVsBinaryFigure } from './KnapsackMultipleArt'

const CODE_P2347 = `
#include <iostream>
using namespace std;

int a[7];                    // 六种砝码的个数
int val[7] = {0, 1, 2, 3, 5, 10, 20};  // 六种砝码的重量
bool f[1005];                // f[j]：重量 j 能否被称出

int main()
{
    for (int i = 1; i <= 6; i++)
        cin >> a[i];

    int S = 0;                          // 全部砝码的总重量
    for (int i = 1; i <= 6; i++)
        S += a[i] * val[i];

    f[0] = true;                        // 重量 0 恒可达（不放砝码）
    for (int i = 1; i <= 6; i++)        // 逐种砝码
        for (int k = 1; k <= a[i]; k++) // ★朴素：这一种一件一件地放
            for (int j = S; j >= val[i]; j--)   // 每件都是一次 01 逆推
                if (f[j - val[i]])
                    f[j] = true;

    int cnt = 0;
    for (int j = 1; j <= S; j++)        // 统计非零可达重量的种数
        if (f[j]) cnt++;

    cout << "Total=" << cnt << endl;
    return 0;
}`

const CODE_P1776 = `
#include <iostream>
#include <algorithm>
using namespace std;

int f[40005];                // f[j]：容量不超过 j 的最大价值
int w2[100005], v2[100005];  // 二进制拆分后的「打包件」
int cnt;                     // 打包件总数

int main()
{
    int n, W;
    cin >> n >> W;
    for (int i = 1; i <= n; i++)
    {
        int v, w, m;                    // 价值、重量、件数上限
        cin >> v >> w >> m;

        int k = 1;                      // ★二进制拆分：1,2,4,… 件各捆一包
        while (k < m)
        {
            cnt++;
            w2[cnt] = k * w;            // 一包含 k 件，等效重量 k*w
            v2[cnt] = k * v;            // 等效价值 k*v
            m -= k;
            k <<= 1;                    // k 翻倍
        }
        if (m > 0)                      // 剩下的件数单独成一包
        {
            cnt++;
            w2[cnt] = m * w;
            v2[cnt] = m * v;
        }
    }

    for (int i = 1; i <= cnt; i++)      // 每个打包件当一件做 01 背包
        for (int j = W; j >= w2[i]; j--)    // ★逆推：一包至多用一次
            f[j] = max(f[j], f[j - w2[i]] + v2[i]);

    cout << f[W] << endl;
    return 0;
}`

const CODE_MULTIPLE_MONOQUEUE = `
#include <deque>
#include <iostream>
#include <vector>
using namespace std;

int main()
{
    int n, W;
    cin >> n >> W;
    vector<long long> f(W + 1, 0);

    for (int i = 1; i <= n; i++)
    {
        int v, w, m;                         // 价值、重量（至少为 1）、件数上限
        cin >> v >> w >> m;
        vector<long long> g = f;             // g：还没加入第 i 种物品的旧状态

        for (int r = 0; r < w && r <= W; r++) // 容量按 j mod w 分成 w 条链
        {
            deque<int> q;                    // 存链上的下标 x，不是容量 j
            auto score = [&](int x) {
                return g[r + x * w] - 1LL * x * v;
            };

            for (int k = 0, j = r; j <= W; k++, j += w)
            {
                while (!q.empty() && q.front() < k - m)
                    q.pop_front();           // 超过 m 件，窗口左端失效
                while (!q.empty() && score(q.back()) <= score(k))
                    q.pop_back();            // 保持候选分数单调递减
                q.push_back(k);              // x=k 表示这一种取 0 件

                int x = q.front();
                f[j] = g[r + x * w] + 1LL * (k - x) * v;
            }
        }
    }

    cout << f[W] << endl;
    return 0;
}`

export default function KnapsackMultiple() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">介于「一件」与「无限件」之间</h2>
        <div className="prose">
          <p>
            <Link to="/part/a/01" style={{ color: 'var(--accent-2)' }}>01 背包</Link>每种<strong>至多一件</strong>，
            <Link to="/part/a/complete" style={{ color: 'var(--accent-2)' }}>完全背包</Link>每种<strong>无限件</strong>。更常见的情形在中间：第 <M>{'i'}</M> 种物品有 <M>{'m_i'}</M> 件，可以取 0 到 <M>{'m_i'}</M> 件，这就是<strong>多重背包</strong>。本课用 <M>{'W'}</M> 表示背包容量，把 <M>{'m_i'}</M> 留给件数。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/multiple/setup" label="每种物品有限 m 件的多重背包场景"><MultipleSetupFigure /></Diagram>
          <figcaption className="figure__cap">每种物品标着件数上限：物品 1（w=2,v=3）只有 3 件，物品 2（w=3,v=5）只有 2 件，不能像完全背包那样无限取。</figcaption>
        </figure>
        <div className="prose">
          <p>
            先看能不能直接套旧方法。完全背包的正推不限件数，会取超。把 <M>{'m_i'}</M> 件当成 <M>{'m_i'}</M> 件<strong>各不相同的 01 物品</strong>，结果正确，但物品总数变成 <M>{'\\sum m_i'}</M>，每种上万件时就太慢了。
          </p>
          <p>
            关键问题是：<strong>能不能用远少于 <M>{'m_i'}</M> 个「物品」，表达出「取 0 到 <M>{'m_i'}</M> 件」的全部可能？</strong>答案是能，方法叫<strong>二进制拆分</strong>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">朴素解：把每种拆成 m 件 01 物品</h2>
        <div className="prose">
          <p>
            <strong>状态和 01 背包一样</strong>：<M>{'f[j]'}</M> 表示容量不超过 <M>{'j'}</M> 时的最大价值，初值全为 0。
            第 <M>{'i'}</M> 种物品当作 <M>{'m_i'}</M> 件相同的 01 物品，一件一件地逆推：
          </p>
          <MB>{'\\text{重复 } m_i \\text{ 次：}\\quad f[j]=\\max\\big(f[j],\\ f[j-w_i]+v_i\\big)\\qquad j=W,\\,W-1,\\,\\dots,\\,w_i'}</MB>
          <p>
            内层<strong>必须逆推</strong>，道理和 01 背包相同：每一「件」至多用一次，逆推保证 <M>{'f[j-w_i]'}</M> 还是「这一件没放进来」的旧值。
            时间 <M>{'O(W\\cdot\\sum m_i)'}</M>，空间 <M>{'O(W)'}</M>。
          </p>
          <p>
            写成「对每个 <M>{'j'}</M> 枚举取几件」也对，<M>{'f_i[j]=\\max_{0\\le c\\le\\min(m_i,\\lfloor j/w_i\\rfloor)}(f_{i-1}[j-cw_i]+cv_i)'}</M>，但工作量是同一个量级，没有变快。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">二进制拆分：用 log 个「打包件」代替 m 件</h2>
        <div className="prose">
          <p>
            朴素解取 5 件，要一件一件加五次。如果手上有「1 件装」「2 件装」「4 件装」的<strong>打包件</strong>，拿「1 件装 + 4 件装」两次就够了。
          </p>
          <p>
            拆法是：依次取出 <M>{'1,2,4,\\dots,2^{k-1}'}</M> 件，各捆成一包，直到剩下的件数不够下一个 2 的幂；剩下的 <M>{'r'}</M> 件再捆成一包，叫<strong>余数包</strong>。也就是说，<M>{'k'}</M> 是满足 <M>{'2^k-1\\le m_i'}</M> 的最大整数，并且
          </p>
          <MB>{'r=m_i-(2^{k}-1),\\qquad 0\\le r\\le 2^k-1'}</MB>
          <p>
            <M>{'r=0'}</M> 时没有余数包。含 <M>{'c'}</M> 件原物的一包，等效成<strong>一件</strong>重量 <M>{'c\\,w_i'}</M>、价值 <M>{'c\\,v_i'}</M> 的新物品，放进 01 背包逆推，每包至多用一次。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/multiple/split" label="件数上限 13 的二进制拆分"><BinarySplitFigure /></Diagram>
          <figcaption className="figure__cap">m=13 拆成 1、2、4 和余数 6 四个打包件，⌈log₂14⌉=4 包就能表达出「取 0 到 13 件」的每一种可能。</figcaption>
        </figure>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          改<strong>件数上限 <M>{'m'}</M></strong>，看它拆成哪几个打包件；再点中间那排的包，或拖动「要凑出的件数」，看任选几包怎样凑出 <M>{'0\\dots m'}</M> 的每一个件数。试试 <M>{'m=7'}</M>（3 包）、<M>{'m=13'}</M>（4 包）。
        </div>
        <MultipleSplitDemo />
        <div className="prose">
          <p>
            <strong>证明：能凑出的件数恰好是 0 到 <M>{'m_i'}</M>，一个不少，一个不多。</strong>
          </p>
          <p>
            <strong>不多。</strong>所有包的件数加起来正好是 <M>{'m_i'}</M>，任选几包都不会超过它。
          </p>
          <p>
            <strong>不少。</strong>只用 <M>{'1,2,4,\\dots,2^{k-1}'}</M>，每包选或不选，就是二进制的每一位取 1 或 0，所以 0 到 <M>{'2^k-1'}</M> 都能凑出，例如 <M>{'5=1+4'}</M>。
            再加上余数包，这些件数整体加 <M>{'r'}</M>，又能凑出 <M>{'r'}</M> 到 <M>{'2^k-1+r=m_i'}</M>。因为 <M>{'r\\le 2^k-1'}</M>，后一段的起点不超过前一段的终点，中间没有空隙。
          </p>
          <p>
            包数从 <M>{'m_i'}</M> 降到 <M>{'\\lceil\\log_2(m_i+1)\\rceil'}</M>，时间从 <M>{'O(W\\cdot\\sum m_i)'}</M> 降到
            <strong> <M>{'O\\!\\big(W\\cdot\\sum\\log m_i\\big)'}</M></strong>。这是多重背包最常用的写法。
          </p>
        </div>
        <InfoBox kind="warn" title="数方案时不能用二进制拆分">
          同一个件数可能有几种凑法：<M>{'m=13'}</M> 时，6 件可以是 <M>{'2+4'}</M>，也可以是单独的余数包 6。
          求最大价值或能不能凑出时，重复无所谓；<strong>求方案数时会把同一方案数两遍</strong>。计数要用 <M>{'f_i[j]=\\sum_{c=0}^{\\min(m_i,\\lfloor j/w_i\\rfloor)}f_{i-1}[j-cw_i]'}</M>，再用前缀和加速。
        </InfoBox>
        <figure className="figure">
          <Diagram id="a/multiple/naive" label="朴素枚举与二进制拆分的转移次数对比"><NaiveVsBinaryFigure /></Diagram>
          <figcaption className="figure__cap">件数上限为 7 和 15 的两种物品：朴素要做 7+15=22 轮 01 逆推，二进制拆分只要 3+4=7 轮。m 越大，差距越大。</figcaption>
        </figure>
        <InfoBox kind="key" title="拆完就是 01 背包">
          每个打包件都是一件普通的 01 物品，逆推、取或不取，规则完全相同。所以多重物品也能和 01、完全物品混在同一题里，见<Link to="/part/a/mixed" style={{ color: 'var(--accent-2)' }}>混合背包</Link>。
          要找回每种取了几件，就像 01 背包那样记录每一包是否选中，再把选中的包的件数加起来。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍：把 3 件拆成两包</h2>
        <div className="prose">
          <p>
            用一种物品 <M>{'(w,v,m)=(2,3,3)'}</M>、容量 6 走一遍。先拆件数 <M>{'m=3'}</M>：取 1（剩 2），再取 2（剩 0），得两个包，<strong>×1 包</strong>（<M>{'w{=}2,v{=}3'}</M>）与 <strong>×2 包</strong>（<M>{'w{=}4,v{=}6'}</M>）。
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>初始化。</b> 空背包，<M>{'f[0..6]=0'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>放 ×1 包</b>（<M>{'w=2,v=3'}</M>），<M>{'j'}</M> 从 6 逆推到 2。每格 <M>{'f[j]=\\max(f[j],f[j-2]+3)'}</M>，来源都是旧值 0，所以数组变成 <M>{'0,0,3,3,3,3,3'}</M>。这一包只代表「取 1 件」。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>放 ×2 包</b>（<M>{'w=4,v=6'}</M>），<M>{'j'}</M> 从 6 逆推到 4。<M>{'f[6]=\\max(3,\\ f[2]+6)=\\max(3,9)=9'}</M>，其中 <M>{'f[2]=3'}</M> 是「×1 包」留下的，加上「×2 包」的 6，正好是 <strong>1+2=3 件</strong>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>读答案。</b> <M>{'f[6]=9'}</M>，容量 6、每件重 2，最多装 3 件，价值 <M>{'3\\times3=9'}</M>。两个包组合出的最大件数正好卡在上限 3，没有超过。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示把每个<strong>打包件</strong>逐格做 01 逆推，下方比较逐件摊开与二进制拆分各要做几轮。改物品的 <M>{'w,v,m'}</M> 或容量试试。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看它把每个打包件逐格放进去</h2>
        <KnapsackMultipleDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">再进一步：单调队列 O(nW)（选讲）</h2>
        <div className="prose">
          <p>
            二进制拆分已经能应付大多数题目。如果 <M>{'\\log m_i'}</M> 这个因子也嫌多，可以用<strong>单调队列</strong>把总时间降到 <M>{'O(nW)'}</M>，和 01 背包同一个量级。
          </p>
          <p>
            <strong>第一步，按余数分组。</strong>取几件第 <M>{'i'}</M> 种物品，容量就变化几个 <M>{'w_i'}</M>，除以 <M>{'w_i'}</M> 的余数不变。所以容量可以按余数 <M>{'r=0,1,\\dots,w_i-1'}</M> 分成 <M>{'w_i'}</M> 条链，每条链是 <M>{'r,\\ r+w_i,\\ r+2w_i,\\dots'}</M>。转移只在同一条链内部发生，各条链可以分别处理。
          </p>
          <p>
            <strong>第二步，把式子变成滑动窗口。</strong>设 <M>{'g'}</M> 是加入当前物品前的旧数组。在余数为 <M>{'r'}</M> 的链上，令 <M>{'j=r+kw_i'}</M>，取 <M>{'c'}</M> 件就来自位置 <M>{'x=k-c'}</M>。<M>{'c'}</M> 的范围是 0 到 <M>{'m_i'}</M>，且位置不能小于 0，于是
          </p>
          <MB>{'f[r+kw_i]=\\max_{\\max(0,k-m_i)\\le x\\le k}\\big(g[r+xw_i]+(k-x)v_i\\big)=k v_i+\\max_{\\max(0,k-m_i)\\le x\\le k}\\big(g[r+xw_i]-xv_i\\big)'}</MB>
          <p>
            <M>{'kv_i'}</M> 与 <M>{'x'}</M> 无关，可以提到外面。剩下的候选分数只由 <M>{'x'}</M> 决定，不随 <M>{'k'}</M> 改变，这正是<strong>滑动窗口最大值</strong>。
          </p>
          <p>
            <strong>第三步，用单调队列维护。</strong>若 <M>{'x<y'}</M> 且 <M>{'y'}</M> 的分数不低于 <M>{'x'}</M>，那么 <M>{'y'}</M> 更晚过期又不差，<M>{'x'}</M> 以后再也不会成为唯一的最优，可以删掉。删完后队列里的分数从队首到队尾严格递减，队首就是窗口最大值。
          </p>
          <p>
            每个下标进队一次、至多出队一次，一条链的时间与它的长度成正比，所有链的长度加起来是 <M>{'W+1'}</M>。所以一种物品只花 <M>{'O(W)'}</M>，与 <M>{'m_i'}</M> 无关；空间 <M>{'O(W)'}</M>。
          </p>
        </div>

        <h3 className="subsection-title">跟着算一遍：按余数链维护滑动窗口</h3>
        <div className="prose">
          <p>
            处理物品 <M>{'(w,v,m)=(2,3,2)'}</M>，容量上限 8。只看余数 <M>{'r=0'}</M> 的链；旧数组 <M>{'g'}</M> 在容量 <M>{'0,2,4,6,8'}</M> 上的值依次是 <M>{'0,4,5,7,8'}</M>。
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>先减去线性项。</b> 对链下标 <M>{'x=0,1,2,3,4'}</M>，候选分数 <M>{'g[r+xw]-xv'}</M> 依次为 <M>{'0,1,-1,-2,-4'}</M>。单调队列只需要维护这串分数的窗口最大值。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>算容量 6。</b> 此时 <M>{'k=3'}</M>，最多取 2 件，所以窗口是 <M>{'x\\in[1,3]'}</M>。最大分数是 <M>{'x=1'}</M> 的 1，故 <M>{'f[6]=3\\times3+1=10'}</M>；也就是从旧状态 <M>{'g[2]=4'}</M> 出发，再取 2 件当前物品，得到 <M>{'4+2\\times3=10'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>窗口右移到容量 8。</b> <M>{'k=4'}</M> 时合法窗口变成 <M>{'x\\in[2,4]'}</M>，<M>{'x=1'}</M> 因为会取 3 件而从队首过期。新的最大分数是 <M>{'x=2'}</M> 的 −1，于是 <M>{'f[8]=4\\times3-1=11'}</M>，正好对应 <M>{'g[4]+2\\times3=11'}</M>。
            </div>
          </div>
        </div>
        <InfoBox kind="key" title="队列里到底存什么">
          队列存的是链下标 <M>{'x'}</M>：队首过期条件是 <M>{'x<k-m_i'}</M>，队尾则按 <M>{'g[r+xw_i]-xv_i'}</M> 从大到小淘汰。每次把当前 <M>{'x=k'}</M> 也入队，表示「当前物品取 0 件」，因此不会漏掉沿用旧状态的选择。
        </InfoBox>
        <div className="prose">
          <p>
            下面是与 P1776 输入格式一致的完整写法，要求每件重量至少为 1。它比二进制拆分难写，常数也更大，比赛中通常先用二进制拆分；件数上限很大、时间又紧时，再换成单调队列。
          </p>
        </div>
        <CodeBlock code={CODE_MULTIPLE_MONOQUEUE} luogu="P1776" />
        <InfoBox kind="warn" title="三种写法，同一个答案">
          <strong>朴素 <M>{'O(W\\sum m_i)'}</M></strong>：把 <M>{'m_i'}</M> 件摊开，最好写，求方案数也能改用枚举件数的式子。
          <strong>二进制 <M>{'O(W\\sum\\log m_i)'}</M></strong>：打包，最常用，只适合求最值和可行性。
          <strong>单调队列 <M>{'O(nW)'}</M></strong>：按余数滑窗，件数上限很大时使用。
          另外，如果 <M>{'m_iw_i\\ge W'}</M>，件数上限不起作用，直接按完全背包正推即可。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P2347" name="[NOIP 1996 提高组] 砝码称重" src="NOIP1996 提高" diff="普及-">
          <Field k="题意">
            有 6 种重量（<M>{'1,2,3,5,10,20'}</M>）的砝码，各给定数量，问用它们能称出多少种<strong>不同的重量</strong>（重量 <M>{'>0'}</M>）。
          </Field>
          <Field k="对应关系">
            每种砝码个数有限，是<strong>多重背包</strong>。这里不求最大价值，只问<strong>可行性</strong>：<M>{'f[j]'}</M> 表示「能否恰好称出重量 <M>{'j'}</M>」，用逻辑或代替 <M>{'\\max'}</M>。初值只有 <M>{'f[0]'}</M> 为真。
          </Field>
          <Field k="为什么选它">
            总重量不超过 1000，数据很小，可以<strong>直接写朴素解法</strong>：依次枚举种类、件数、容量，一件一件地放。布尔数组也避免了重复计数：同一个重量不管有几种凑法，只统计一次。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[j]=f[j]\\lor f[j-w_i]'}</M>，每种的每件各逆推一遍；时间 <M>{'O(S\\cdot\\sum m_i)'}</M>，<M>{'S'}</M> 为全部砝码的总重量。
          </Field>
          <Field k="参考代码（朴素多重 + 布尔可达）">
            <CodeBlock code={CODE_P2347} luogu="P2347" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1776" name="宝物筛选" src="NOI导刊2010" diff="普及+/提高-">
          <Field k="题意">
            <M>{'n'}</M> 种宝物，第 <M>{'i'}</M> 种价值 <M>{'v_i'}</M>、重量 <M>{'w_i'}</M>、数量 <M>{'m_i'}</M>，背包承重 <M>{'W'}</M>，求最大总价值。
          </Field>
          <Field k="为什么选它">
            <M>{'\\sum m_i'}</M> 可达 <M>{'10^5'}</M>，<M>{'W'}</M> 可达 <M>{'4\\times10^4'}</M>，朴素摊开要做约 <M>{'4\\times10^9'}</M> 次转移，会超时，<strong>需要二进制拆分</strong>。单调队列的写法也能通过，可以两种都试。
          </Field>
          <Field k="转移 · 复杂度">
            二进制拆分成打包件后逐件 01 逆推 <M>{'f[j]=\\max(f[j],f[j-w\']+v\')'}</M>；时间 <M>{'O\\!\\big(W\\cdot\\sum\\log m_i\\big)'}</M>。
          </Field>
          <Field k="参考代码（二进制拆分）">
            <CodeBlock code={CODE_P1776} luogu="P1776" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise pid="P6771" name="[USACO05MAR] Space Elevator 太空电梯" hint="每种方块有件数上限，还有允许的最大高度。先按最大高度从小到大排序，再逐种做多重背包的可行性判断，更新时只考虑不超过该种最大高度的 j。" />
        <Exercise pid="P1077" name="[NOIP 2012 普及组] 摆花" hint="有限件求方案数：f[j] 表示用前几种花恰好摆 j 盆的方案数，每种不超过 a_i 盆。这是计数题，不能用二进制拆分；直接枚举件数即可，也可以用前缀和省掉这层枚举。" />
        <Exercise pid="P1833" name="樱花" hint="每种樱花可看一次、有限次或无限次，是混合背包。有限次的先做二进制拆分再逆推，无限次的按完全背包正推。" />
      </section>

      <div className="pointer-cue">
        <Gamepad2 size={18} />
        <span>回到 <Link to="/part/a" style={{ color: 'var(--accent-1)', fontWeight: 600 }}>A 部分页的「装包大师」</Link>，想一想：如果每件宝物的库存是 2 件或 3 件，最优选法会怎么变？</span>
      </div>

    </>
  )
}
