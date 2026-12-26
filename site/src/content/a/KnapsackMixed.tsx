import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { MousePointerClick, Gamepad2 } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import KnapsackMixedDemo from '../../components/demos/knapsack/KnapsackMixedDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { MixedSetupFigure, DispatchFigure, MixedTraceFigure } from './KnapsackMixedArt'

const preMono: CSSProperties = {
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
}

const CODE_P1833 = `
#include <iostream>
#include <algorithm>
using namespace std;

int f[1005];                 // f[j]：用时不超过 j 的最大美观度
int w2[100005], v2[100005];  // 拆分后的「打包件」（有限件走这里）
int cnt;                     // 打包件总数

int main()
{
    int sh, sm, eh, em, n;              // 起止时刻 h:m 与樱花种数
    char colon;                         // 读掉时刻中间的冒号
    cin >> sh >> colon >> sm >> eh >> colon >> em >> n;
    int T = (eh - sh) * 60 + (em - sm); // 总时长（分钟）= 背包容量

    for (int i = 1; i <= n; i++)
    {
        int w, v, p;                    // 花时间、美观度、件数上限 P
        cin >> w >> v >> p;

        if (p == 0)                     // ★P=0：无限件，完全背包，正推
        {
            for (int j = w; j <= T; j++)
                f[j] = max(f[j], f[j - w] + v);
        }
        else                            // ★P>0：至多 P 件，二进制拆分成打包件
        {
            int k = 1;                  // 1,2,4,… 株各捆一包，余数单独成包
            while (k < p)
            {
                cnt++;
                w2[cnt] = k * w;
                v2[cnt] = k * v;
                p -= k;
                k <<= 1;
            }
            if (p > 0)
            {
                cnt++;
                w2[cnt] = p * w;
                v2[cnt] = p * v;
            }
        }
    }

    for (int i = 1; i <= cnt; i++)      // 打包件当作 01 物品，逆推
        for (int j = T; j >= w2[i]; j--)
            f[j] = max(f[j], f[j - w2[i]] + v2[i]);

    cout << f[T] << endl;
    return 0;
}`

const CODE_P2851 = `
#include <iostream>
#include <algorithm>
using namespace std;

const int INF = 1e9;
int val[105], c[105];        // 第 i 种硬币面值、付款端持有数量
int fpay[100005];            // 付款端：恰好付出 j 元的最少枚数（多重）
int fchg[100005];            // 找零端：恰好找回 j 元的最少枚数（完全）

int main()
{
    int n, T;                           // 硬币种数、商品价格
    cin >> n >> T;
    int mx = 0;                         // 最大单面值（决定超付上界）
    for (int i = 1; i <= n; i++) { cin >> val[i]; mx = max(mx, val[i]); }
    for (int i = 1; i <= n; i++)   cin >> c[i];

    int LIM = T + mx * mx;              // 付款不必超过这个上界，证明见正文
    for (int j = 1; j <= LIM; j++) fpay[j] = fchg[j] = INF;

    // 付款端：硬币有限，是多重背包，二进制拆分后逆推，求最少枚数
    for (int i = 1; i <= n; i++)
    {
        int rest = c[i], k = 1;
        while (rest > 0)
        {
            int t = min(k, rest);       // 一包 t 枚
            for (int j = LIM; j >= t * val[i]; j--)
                if (fpay[j - t * val[i]] != INF)
                    fpay[j] = min(fpay[j], fpay[j - t * val[i]] + t);
            rest -= t;
            k <<= 1;
        }
    }

    // 找零端：店家硬币无限，是完全背包，正推，求最少枚数
    for (int i = 1; i <= n; i++)
        for (int j = val[i]; j <= LIM; j++)
            if (fchg[j - val[i]] != INF)
                fchg[j] = min(fchg[j], fchg[j - val[i]] + 1);

    int ans = INF;                      // 枚举「实付 j 元、找零 j−T 元」
    for (int j = T; j <= LIM; j++)
        if (fpay[j] != INF && fchg[j - T] != INF)
            ans = min(ans, fpay[j] + fchg[j - T]);

    cout << (ans == INF ? -1 : ans) << endl;
    return 0;
}`

export default function KnapsackMixed() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">同一道题里，三种「件数」并存</h2>
        <div className="prose">
          <p>
            前三课各管一种件数规则：<Link to="/part/a/01" style={{ color: 'var(--accent-2)' }}>01 背包</Link>每种<strong>至多一件</strong>，
            <Link to="/part/a/complete" style={{ color: 'var(--accent-2)' }}>完全背包</Link>每种<strong>无限件</strong>，
            <Link to="/part/a/multiple" style={{ color: 'var(--accent-2)' }}>多重背包</Link>每种<strong>至多 <M>{'m'}</M> 件</strong>。
            如果一道题里<strong>三种物品都有</strong>，就是<strong>混合背包</strong>。本课用 <M>{'W'}</M> 表示容量，<M>{'m'}</M> 只表示件数上限。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/mixed/setup" label="三件物品分别可取一件、无限件、有限件，进入同一个背包"><MixedSetupFigure /></Diagram>
          <figcaption className="figure__cap">同一个背包，三种物品的件数规则不同：物品 1 只有一件（×1），物品 2 无限件（×∞），物品 3 最多 m 件（×m）。</figcaption>
        </figure>
        <div className="prose">
          <p>
            先取前两种物品，容量 <M>{'W=8'}</M>：物品 1 是 01 件 <M>{'(w,v)=(2,3)'}</M>，物品 2 是完全件 <M>{'(3,4)'}</M>。
            如果对它俩用<strong>同一个循环方向</strong>，必有一个出错：都正推，只有一件的物品 1 会被取多次；都逆推，物品 2 只能取一件。
          </p>
          <p>
            所以混合背包<strong>没有新方程</strong>，要做的是<strong>逐种判断件数规则，再选用对应的转移方式</strong>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态不变，按件数规则选转移方式</h2>
        <div className="prose">
          <p>
            <M>{'f[j]'}</M> 表示容量不超过 <M>{'j'}</M> 时的最大价值，初值全为 0。三类物品用的是同一个数组和同一个式子：
          </p>
          <MB>{'f[j]=\\max\\big(f[j],\\ f[j-w]+v\\big)'}</MB>
          <p>差别只在<strong>怎样遍历容量 <M>{'j'}</M></strong>：</p>
        </div>
        <figure className="figure">
          <Diagram id="a/mixed/dispatch" label="件数属性到循环方向的分派表，三者落在同一套转移上"><DispatchFigure /></Diagram>
          <figcaption className="figure__cap">看这一种物品的件数规则，选用对应的转移方式：01 逆推，完全正推，多重先做二进制拆分再逐包逆推。三条路写的是同一个 f 数组。</figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>01 件逆推</strong>（<M>{'j'}</M> 从 <M>{'W'}</M> 到 <M>{'w'}</M>）：算 <M>{'f[j]'}</M> 时，<M>{'f[j-w]'}</M> 还没被本件更新，所以本件至多计入一次。
          </p>
          <p>
            <strong>完全件正推</strong>（<M>{'j'}</M> 从 <M>{'w'}</M> 到 <M>{'W'}</M>）：算 <M>{'f[j]'}</M> 时，<M>{'f[j-w]'}</M> 已经更新过，里面可能含有这种物品，所以能一取再取。
          </p>
          <p>
            <strong>多重件先拆再逆推</strong>：把 <M>{'m'}</M> 件拆成 <M>{'1,2,4,\\dots'}</M> 和余数几个包，每包当作一件 01 物品。拆分保证 0 到 <M>{'m'}</M> 件都能凑出，逆推保证每包至多用一次。
          </p>
        </div>
        <h3 className="section-title">为什么可以混着处理，次序也不影响答案</h3>
        <div className="prose">
          <p>
            不管走哪条分支，处理完一种物品后，数组都从旧值 <M>{'f'}</M> 变成
          </p>
          <MB>{'f^{\\text{新}}[j]=\\max_{c\\ \\text{允许},\\ cw\\le j}\\big(f[j-cw]+cv\\big)'}</MB>
          <p>
            其中「允许」的件数 <M>{'c'}</M>：01 件是 0 或 1，完全件是任意非负整数，多重件是 0 到 <M>{'m'}</M>。前三课分别证明了各自的循环算出的就是这个式子。
          </p>
          <p>
            逐种套用这个式子，最后的 <M>{'f[W]'}</M> 就是在<strong>所有「每种取允许的件数、总重不超过 <M>{'W'}</M>」的组合</strong>中取最大值。这个组合的集合与先处理哪一种无关，所以<strong>物品的次序可以任意调换</strong>。
            但处理某一种时，内层的循环方向不能换。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">分派的骨架长这样</h2>
        <div className="prose">
          <p>写成代码，就是逐种物品判断规则，走对应的分支：</p>
          <pre className="mono" style={preMono}>
{`for 每种物品 (kind, w, v, m):
    if kind == 01:                 // 至多一件
        for j = W downto w:        //   逆推
            f[j] = max(f[j], f[j−w] + v)
    elif kind == 完全:              // 无限件
        for j = w to W:            //   正推
            f[j] = max(f[j], f[j−w] + v)
    else:                          // 多重：至多 m 件
        把 m 二进制拆分成若干个包 (cnt·w, cnt·v)
        for 每个包 (w', v'):
            for j = W downto w':   //   逐包逆推
                f[j] = max(f[j], f[j−w'] + v')`}
          </pre>
          <p>
            所有物品处理完，<M>{'f[W]'}</M> 就是答案。01 件和完全件各花 <M>{'O(W)'}</M>，多重件花 <M>{'O(W\\log m)'}</M>；空间 <M>{'O(W)'}</M>。
          </p>
          <p>
            三种规则换成求方案数时要小心：多重件的二进制拆分会重复计数，要改成枚举件数或用前缀和。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍：一件 01 + 一件完全</h2>
        <div className="prose">
          <p>
            用开头的例子：物品 1 是 01 件 <M>{'(2,3)'}</M>，物品 2 是完全件 <M>{'(3,4)'}</M>，容量 8。
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>初始化。</b> 空背包，<M>{'f[0..8]=0'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>处理物品 1（01 件）</b>，<M>{'j'}</M> 从 8 <strong>逆推</strong>到 2：每格 <M>{'f[j]=\\max(f[j],f[j-2]+3)'}</M>，来源都是旧值 0。数组变成 <M>{'0,0,3,3,3,3,3,3,3'}</M>，这件只计入一次。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>处理物品 2（完全件）</b>，<M>{'j'}</M> 从 3 <strong>正推</strong>到 8。先得到 <M>{'f[3]=\\max(3,\\ f[0]+4)=4'}</M>；到 <M>{'j=6'}</M> 时，<M>{'f[6]=\\max(3,\\ f[3]+4)=\\max(3,\\ 4+4)=8'}</M>，物品 2 取了 2 件。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>读答案。</b> <M>{'f[5]=\\max(3,\\ f[2]+4)=7'}</M>，是物品 1 一件加物品 2 一件；<M>{'f[8]=\\max(3,\\ f[5]+4)=11'}</M>，又加一件物品 2。总重 <M>{'2+3+3=8'}</M>，总价值 <M>{'3+4+4=11'}</M>。
            </div>
          </div>
        </div>
        <figure className="figure">
          <Diagram id="a/mixed/trace" label="同一个 f 数组先用 01 件逆推更新，再用完全件正推更新"><MixedTraceFigure /></Diagram>
          <figcaption className="figure__cap">同一个 f 数组的两次快照：上行是处理完 01 件之后，下行是再处理完完全件之后。高亮格是被完全件更新过的位置，f[8] 从 3 变成 11。</figcaption>
        </figure>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示可以给每种物品<strong>切换件数规则</strong>（01 / 完全 / 多重），看它们怎样逐格更新同一个 <M>{'f[j]'}</M>。改改规则、<M>{'w,v,m'}</M> 或容量试试。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看三类物品更新同一个 f</h2>
        <KnapsackMixedDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">一个统一写法：把 01 并进多重</h2>
        <div className="prose">
          <p>
            01 件就是件数上限 <M>{'m=1'}</M> 的多重件：二进制拆分后只有一个 <M>{'\\times1'}</M> 包，逆推一遍，与 01 背包完全相同。所以只要<strong>两条分支</strong>：
          </p>
          <pre className="mono" style={preMono}>
{`for 每种物品 (w, v, p):        // p = 件数，0 表示无限
    if p == 0:                 // 无限件：正推
        for j = w to W: f[j] = max(f[j], f[j−w] + v)
    else:                      // p ≥ 1，包括 p == 1
        把 p 二进制拆分，每个包当作 01 物品逆推`}
          </pre>
          <p>
            例题 P1833 就是这样编码的：<M>{'P_i=0'}</M> 是完全件，<M>{'P_i=1'}</M> 是 01 件，<M>{'P_i\\ge2'}</M> 是多重件。
          </p>
        </div>
        <InfoBox kind="warn" title="三种常见错误">
          <strong>完全件写成逆推</strong>：每种最多取一件，答案可能偏小。<strong>01 件写成正推</strong>：同一件被取多次，答案可能偏大。
          <strong>多重件没有拆分</strong>：直接正推会超出件数上限，只逆推一遍又最多取一件。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1833" name="樱花" src="洛谷原生" diff="普及/提高-">
          <Field k="题意">
            给定赏花的起止时刻，算出总时长 <M>{'T'}</M> 作为容量。<M>{'n'}</M> 种樱花各有观赏耗时 <M>{'w_i'}</M>、美观度 <M>{'v_i'}</M> 和可观赏次数 <M>{'P_i'}</M>（0 表示不限次数），求 <M>{'T'}</M> 时间内的最大总美观度。
          </Field>
          <Field k="对应关系">
            每种樱花是一种物品，耗时是重量，美观度是价值，次数规则由 <M>{'P_i'}</M> 决定，三类都可能出现。
          </Field>
          <Field k="为什么选它">
            读入 <M>{'P_i'}</M> 就知道走哪条分支，正好练习上面的两分支写法。参考代码先处理所有无限件，把有限件的包攒到最后再逆推。这样做是对的，因为次序不影响答案。
          </Field>
          <Field k="转移 · 复杂度">
            无限件正推，有限件拆分后逐包逆推。设 <M>{'n_0'}</M> 是无限件的种数，时间 <M>{'O\\!\\big(T\\cdot(n_0+\\sum_{P_i>0}\\log (P_i+1))\\big)'}</M>，空间 <M>{'O(T+\\sum\\log P_i)'}</M>。
          </Field>
          <Field k="参考代码（两分支写法）">
            <CodeBlock code={CODE_P1833} luogu="P1833" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P2851" name="[USACO2006 Dec] The Fewest Coins S" src="USACO 2006" diff="提高+/省选-">
          <Field k="题意">
            商品价格 <M>{'T'}</M>。你手上第 <M>{'i'}</M> 种硬币有<strong>有限枚</strong>；店家找零的硬币<strong>无限枚</strong>。你付出若干、店家找回若干，求这笔交易<strong>经手硬币总数最少</strong>。
          </Field>
          <Field k="对应关系（两个背包合成）">
            <strong>付款端</strong>：自己的硬币有限，是<strong>多重背包</strong>，<M>{'p[j]'}</M> 表示恰好付出 <M>{'j'}</M> 元的最少枚数。
            <strong>找零端</strong>：店家的硬币无限，是<strong>完全背包</strong>，<M>{'q[j]'}</M> 表示恰好找回 <M>{'j'}</M> 元的最少枚数。
            两者都是「恰好」，所以 <M>{'p[0]=q[0]=0'}</M>，其余初值为 <M>{'+\\infty'}</M>。付出 <M>{'j'}</M> 元就要找回 <M>{'j-T'}</M> 元，答案是 <M>{'\\min_{j\\ge T}\\big(p[j]+q[j-T]\\big)'}</M>。代码里的 <code>fpay</code>、<code>fchg</code> 就是 <M>{'p'}</M>、<M>{'q'}</M>。
          </Field>
          <Field k="为什么选它">
            它不是把三类物品混在一个背包里，而是<strong>多重和完全两个背包各算一半，再合起来</strong>。练的是判断哪一边有限、哪一边无限。
          </Field>
          <Field k="付款为什么不用超过 T+V²">
            设 <M>{'V'}</M> 是最大面值。取一个枚数最少的方案，重新安排交钱和找钱的先后，记录「已付减去已找」的差 <M>{'s'}</M>，从 0 开始：<M>{'s\\le0'}</M> 时付一枚，<M>{'s>0'}</M> 时找一枚，直到找零全部找完。
            <M>{'s'}</M> 始终在 <M>{'-(V-1)'}</M> 到 <M>{'V'}</M> 之间，共 <M>{'2V'}</M> 种取值。同一个值若出现两次，中间付的和找的金额相等，可以一起去掉，枚数更少，矛盾。所以最多走 <M>{'2V-1'}</M> 步。
          </Field>
          <Field k="由步数得到上界">
            如果找钱的步数不超过 <M>{'V-1'}</M>，找零总额不超过 <M>{'(V-1)V'}</M>。否则付钱的步数不超过 <M>{'V-1'}</M>，付出不超过 <M>{'(V-1)V'}</M>，再加上 <M>{'s\\ge-(V-1)'}</M>，找零总额不超过 <M>{'(V-1)V+(V-1)=V^2-1'}</M>。两种情形都小于 <M>{'V^2'}</M>，所以付款只需考虑到 <M>{'T+V^2'}</M>。
          </Field>
          <Field k="转移 · 复杂度">
            付款：含 <M>{'c'}</M> 枚、面值 <M>{'a'}</M> 的一包，<M>{'p[j]=\\min(p[j],\\ p[j-ca]+c)'}</M>，逆推。找零：<M>{'q[j]=\\min(q[j],\\ q[j-a]+1)'}</M>，正推。
            时间 <M>{'O\\!\\big((T+V^2)\\cdot(n+\\sum\\log c_i)\\big)'}</M>，其中 <M>{'c_i'}</M> 是第 <M>{'i'}</M> 种硬币的枚数。
          </Field>
          <Field k="参考代码（付款多重 + 找零完全）">
            <CodeBlock code={CODE_P2851} luogu="P2851" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <p className="prose" style={{ maxWidth: 'none', fontSize: '13.5px', color: 'var(--text-3)', marginBottom: 'var(--sp-4)' }}>
          直接考「三类物品混在一起」的题不多。下面两道分别练无限件和有限件，做完再回头写 P1833。
        </p>
        <Exercise
          pid="P1616"
          name="疯狂的采药"
          hint="无限件分支：每种草药可采无限次，f[j]=max(f[j],f[j−w]+v)，j 从 w 正推到 T。数组要开到 10⁷，答案会超过 int，用 long long。"
        />
        <Exercise
          pid="P1077"
          name="[NOIP2012 普及组] 摆花"
          hint="有限件分支的计数版：f[j] 表示前几种花恰好摆 j 盆的方案数，每种不超过 a_i 盆，把 max 换成累加。不能用二进制拆分，应枚举件数或用前缀和。"
        />
      </section>

      <div className="pointer-cue">
        <Gamepad2 size={18} />
        <span>回到 <Link to="/part/a" style={{ color: 'var(--accent-1)', fontWeight: 600 }}>A 部分页的「装包大师」</Link>，试着给每件宝物指定一种件数规则，再说出它该逆推、正推还是先拆分。</span>
      </div>

    </>
  )
}
