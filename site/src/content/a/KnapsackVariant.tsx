import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import KnapsackVariantDemo from '../../components/demos/knapsack/KnapsackVariantDemo'
import VariantUndoDemo from '../../components/demos/knapsack/VariantUndoDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { OperatorSwapFigure, CountBuildFigure, UndoFigure } from './KnapsackVariantArt'

const CODE_PLAN = `
#include <iostream>
#include <vector>
using namespace std;

int w[105], v[105];
int f[10005];
bool take[105][10005];         // take[i][j]：前 i 件、容量 j 时，取了第 i 件

int main()
{
    int n, m;                  // 物品数、容量
    cin >> n >> m;
    for (int i = 1; i <= n; i++)
        cin >> w[i] >> v[i];

    for (int i = 1; i <= n; i++)
        for (int j = m; j >= w[i]; j--)
            if (f[j - w[i]] + v[i] > f[j])
            {
                f[j] = f[j - w[i]] + v[i];
                take[i][j] = true;      // ★记下这一步取了
            }

    vector<int> chosen;
    int j = m;
    for (int i = n; i >= 1; i--)        // ★从最后一件往回找
        if (take[i][j])
        {
            chosen.push_back(i);
            j -= w[i];
        }

    cout << f[m] << endl;               // 第一行：最大价值
    for (int k = (int)chosen.size() - 1; k >= 0; k--)
        cout << chosen[k] << " ";       // 第二行：选了哪几件
    cout << endl;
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

    f[0] = 1;                           // ★花 0 元有 1 种方案（什么都不点）
    for (int i = 1; i <= n; i++)
        for (int j = m; j >= a[i]; j--) // 逆推：每道菜至多点一次
            f[j] += f[j - a[i]];        // ★把 max 换成累加

    cout << f[m] << endl;
    return 0;
}`

const CODE_P4141 = `
#include <iostream>
using namespace std;

const int MOD = 10;
int w[2005];
int f[2005], g[2005];        // f：考虑全部物品的方案数；g：去掉某件后的方案数

int main()
{
    int n, m;
    cin >> n >> m;
    for (int i = 1; i <= n; i++)
        cin >> w[i];

    f[0] = 1;                           // 先算全部物品的方案数
    for (int i = 1; i <= n; i++)
        for (int j = m; j >= w[i]; j--) // 加入一件：逆推
            f[j] = (f[j] + f[j - w[i]]) % MOD;

    for (int i = 1; i <= n; i++)        // 逐个求去掉第 i 件的结果
    {
        for (int j = 0; j <= m; j++)
            g[j] = f[j];                // 每次都从 f 重新复制

        for (int j = w[i]; j <= m; j++) // ★去掉一件：正推，方向与加入时相反
            g[j] = (g[j] - g[j - w[i]] + MOD) % MOD;   // 减去用到第 i 件的方案数

        for (int j = 1; j <= m; j++)    // 缺第 i 件时，体积 j 的方案数
            cout << g[j];
        cout << endl;
    }
    return 0;
}`

export default function KnapsackVariant() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">问题变了，转移的结构不变</h2>
        <div className="prose">
          <p>
            前面几课都在问<strong>价值最大是多少</strong>，所以转移里用 <M>{'\\max'}</M>。但背包还能回答别的问题：
            「恰好花完 <M>{'m'}</M> 元有<strong>多少种</strong>点法？」「这堆砝码<strong>能不能</strong>称出重量 <M>{'j'}</M>？」「最优的方案<strong>具体是哪几件</strong>？」
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/variant/operators" label="容量骨架不变，替换聚合算子得到不同问题"><OperatorSwapFigure /></Diagram>
          <figcaption className="figure__cap">枚举物品和容量的方式不变，只换合并两条路的运算：max 得到最优价值，+ 得到方案数，|| 得到能否凑出。</figcaption>
        </figure>
        <div className="prose">
          <p>
            每件物品仍然只有「取」与「不取」两条路，变的只是<strong>怎样合并两条路的结果</strong>。求最优，留较大的；数方案，把两边的数目<strong>相加</strong>；问能否凑出，有一边可行就行，用<strong>逻辑或 <M>{'\\lor'}</M></strong>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">方案数：max 换成加法，f[0] 设为 1</h2>
        <div className="prose">
          <p>
            先说清楚什么算一种方案：从 <M>{'n'}</M> 件物品里选出的一个<strong>子集</strong>。两件重量相同的物品也是不同的物品，选哪一件算不同方案。
          </p>
          <p>
            设 <M>{'f[j]'}</M> 为总重量<strong>恰好等于 <M>{'j'}</M> 的方案数</strong>。考虑第 <M>{'i'}</M> 件（重量 <M>{'w_i'}</M>），方案分两类：<strong>不含它</strong>，有旧的 <M>{'f[j]'}</M> 种；<strong>含它</strong>，其余物品要恰好凑出 <M>{'j-w_i'}</M>，有旧的 <M>{'f[j-w_i]'}</M> 种。
            两类没有公共部分，也没有遗漏，所以相加：
          </p>
          <MB>{'f[j]\\leftarrow f[j]+f[j-w_i]\\qquad j=m,\\,m-1,\\,\\dots,\\,w_i'}</MB>
          <p>
            和 01 背包一样要<strong>逆推</strong>，保证 <M>{'f[j-w_i]'}</M> 还不含第 <M>{'i'}</M> 件。初值是
          </p>
          <MB>{'f[0]=1,\\qquad f[j]=0\\ (j>0)'}</MB>
          <p>
            没有物品时，恰好凑出 0 有<strong>一种</strong>办法：什么都不选。凑出正数的办法是 0 种。如果把 <M>{'f[0]'}</M> 也写成 0，后面不管怎么加，整张表都是 0。
          </p>
        </div>
        <InfoBox kind="warn" title="计数要求分类不重叠">
          求最大值时，同一个方案被考虑两次不影响结果；计数时就会多算。所以多重背包的二进制拆分不能用于计数，完全背包计数时物品要放在外层循环，否则数到的是有先后次序的排列。
        </InfoBox>
        <h3 className="subsection-title">恰好，还是不超过</h3>
        <div className="prose">
          <p>
            转移完全相同，差别只在初值，也就是一件物品都没有时的情形：
          </p>
          <p>
            <strong>恰好等于 <M>{'j'}</M></strong>：求最优时 <M>{'f[0]=0'}</M>，其余 <M>{'-\\infty'}</M>；计数时 <M>{'f[0]=1'}</M>，其余 0；可行性时 <M>{'f[0]'}</M> 为真，其余为假。
          </p>
          <p>
            <strong>不超过 <M>{'j'}</M></strong>：求最优时全为 0；计数时全为 1，因为空方案的重量 0 不超过任何容量。也可以先按「恰好」计算，最后把 <M>{'f[0]'}</M> 到 <M>{'f[m]'}</M> 加起来。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍：凑出 5 有两种</h2>
        <div className="prose">
          <p>
            三件物品 <M>{'w=(2,3,5)'}</M>，目标 5。直接看得出，恰好凑出 5 的子集是 <M>{'\\{2,3\\}'}</M> 和 <M>{'\\{5\\}'}</M>，所以 <M>{'f[5]'}</M> 应该等于 2。
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>初始化。</b> <M>{'f[0]=1'}</M>，其余 <M>{'f[1..5]=0'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>考虑物品 1</b>（<M>{'w=2'}</M>），<M>{'j'}</M> 从 5 逆推到 2。只有 <M>{'f[2]'}</M> 的来源 <M>{'f[0]=1'}</M> 不为 0，所以 <M>{'f[2]=1'}</M>。数组是 <M>{'1,0,1,0,0,0'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>考虑物品 2</b>（<M>{'w=3'}</M>），<M>{'j'}</M> 从 5 逆推到 3。<M>{'f[5]=0+f[2]=1'}</M>，对应 <M>{'\\{2,3\\}'}</M>；<M>{'f[3]=0+f[0]=1'}</M>，对应 <M>{'\\{3\\}'}</M>。数组是 <M>{'1,0,1,1,0,1'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>考虑物品 3</b>（<M>{'w=5'}</M>），只有 <M>{'j=5'}</M>。<M>{'f[5]=1+f[0]=2'}</M>，新增的一种是 <M>{'\\{5\\}'}</M>。结果与直接数的相同。
            </div>
          </div>
        </div>
        <figure className="figure">
          <Diagram id="a/variant/count" label="方案数如何由两条组合各累加 1 得到"><CountBuildFigure /></Diagram>
          <figcaption className="figure__cap">三件全部做完后 f[0..5]=1,0,1,1,0,2：容量 5 的两种方案是 {'{2,3}'} 与 {'{5}'}，各贡献 1。</figcaption>
        </figure>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示把 <M>{'f[j]'}</M> <strong>逐格累加</strong>，并高亮来源 <M>{'f[j-w]'}</M>。改物品重量或目标容量试试；「同样重算不同件」这个例子可以看到重量相同的物品怎样分别计数。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看方案数逐格累加</h2>
        <KnapsackVariantDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">撤销：从结果里去掉一件物品</h2>
        <div className="prose">
          <p>
            洛谷 P4141「消失之物」要求：对<strong>每一件</strong>物品 <M>{'k'}</M>，求没有它时恰好凑出 <M>{'j'}</M> 的方案数。
            每次去掉一件再重算整张表，总时间 <M>{'O(n^2m)'}</M>，太慢。
          </p>
          <p>
            设 <M>{'f[j]'}</M> 是考虑<strong>全部物品</strong>的方案数，<M>{'g[j]'}</M> 是<strong>去掉第 <M>{'k'}</M> 件</strong>后的方案数。把 <M>{'f[j]'}</M> 里的方案按是否含第 <M>{'k'}</M> 件分两类：
            不含的有 <M>{'g[j]'}</M> 种；含的，拿掉它以后，其余物品恰好凑出 <M>{'j-w_k'}</M>，有 <M>{'g[j-w_k]'}</M> 种。所以 <M>{'f[j]=g[j]+g[j-w_k]'}</M>，移项得
          </p>
          <MB>{'g[j]=\\begin{cases}f[j], & j<w_k\\\\ f[j]-g[j-w_k], & j\\ge w_k\\end{cases}'}</MB>
          <p>
            这个推导没有用到物品的先后次序，所以<strong>任何一件都可以去掉</strong>，不必是最后加入的那件。去掉一件只要 <M>{'O(m)'}</M>，全部做一遍 <M>{'O(nm)'}</M>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="a/variant/undo" label="从全集方案数撤销某一物品的贡献"><UndoFigure /></Diagram>
          <figcaption className="figure__cap">先算全部物品的方案数，复制到 g，再对第 k 件做 g[j] −= g[j−w]，得到没有这件时的方案数。加入时逆推，撤销时正推。</figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>为什么要正推。</strong>式子右边需要的是<strong>已经去掉第 <M>{'k'}</M> 件</strong>的 <M>{'g[j-w_k]'}</M>。原地更新时，下标小的格必须先算好，所以 <M>{'j'}</M> 从 <M>{'w_k'}</M> 走到 <M>{'m'}</M>，与加入时的方向相反。
          </p>
          <p>
            <strong>去掉的是完全背包物品呢？</strong>加入时是正推的 <M>{'f[j]\\leftarrow f[j]+f[j-w]'}</M>，其中 <M>{'f[j-w]'}</M> 已经含有它。所以去掉时 <M>{'g[j]=f[j]-f[j-w]'}</M>，右边用的是还没去掉它的值，要<strong>逆推</strong>。
          </p>
        </div>
        <InfoBox kind="warn" title="撤销什么时候有效">
          撤销靠的是<strong>减法能抵消加法</strong>，所以只适用于计数，取模后也成立，但减完要加上模数再取模，避免负数。不取模时，要先确认方案数不会超出类型的范围。
          <M>{'\\max'}</M> 和逻辑或没有逆运算：知道 <M>{'\\max(a,b)=5'}</M> 和 <M>{'b=5'}</M>，推不出 <M>{'a'}</M>。这时可以预先算好前缀和后缀两组背包再合并；只问可行性时，也可以改成计数再撤销。计数通常要取模，这时结果是 0 不一定表示凑不出，也可能是方案数恰好是模数的倍数；换成大质数作模数，误判的机会就很小。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">看它去掉一件物品</h2>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          演示先用逆推算出全部物品的 <M>{'f[j]'}</M>，再复制到 <M>{'g'}</M>，对选中的那件<strong>正推</strong>做 <M>{'g[j]\\leftarrow g[j]-g[j-w_k]'}</M>。
          默认例子里 <M>{'w=(2,3,5)'}</M>，全部物品时 <M>{'f[5]=2'}</M>；去掉重 5 的那件，<M>{'g[5]=1'}</M>，只剩 <M>{'\\{2,3\\}'}</M>。
        </div>
        <VariantUndoDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">求出具体方案</h2>
        <div className="prose">
          <p>
            题目要求输出选了哪几件时，一维数组不够用，因为前面各行已经被覆盖。需要保留<strong>每一件是否被取</strong>的记录。做法是在 01 背包里多开一个布尔数组 <M>{'take'}</M>，初始全为假：
          </p>
        </div>
        <CodeBlock title="01 背包 · 找回选了哪几件" code={CODE_PLAN} />
        <div className="prose">
          <p>
            往回走时，<M>{'take[i][j]'}</M> 为真，说明前 <M>{'i'}</M> 件、容量 <M>{'j'}</M> 的最优方案取了第 <M>{'i'}</M> 件，剩下的就是前 <M>{'i-1'}</M> 件、容量 <M>{'j-w_i'}</M> 的最优方案；为假则直接看第 <M>{'i-1'}</M> 件。空间 <M>{'O(nm)'}</M>，每格只需 1 位。
          </p>
          <p>
            <strong>要求物品编号的字典序最小</strong>，并且价值都大于 0，就让物品从第 <M>{'n'}</M> 件到第 1 件依次加入，并在两条路价值相等时也记为取；然后从第 1 件开始往后找，只要能取就取。
          </p>
          <p>
            <strong>要求最优方案有几种</strong>，就再开 <M>{'c[j]'}</M> 记录达到 <M>{'f[j]'}</M> 的方案数：取的价值更大，<M>{'c[j]'}</M> 换成 <M>{'c[j-w_i]'}</M>；两边相等，<M>{'c[j]'}</M> 加上 <M>{'c[j-w_i]'}</M>；不取更大，保持不变。容量是「不超过」时，<M>{'c'}</M> 的初值全为 1。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1164" name="小 A 点菜" src="洛谷原生" diff="普及-">
          <Field k="题意">
            <M>{'n'}</M> 道菜价格已知，手上恰好 <M>{'m'}</M> 元，求<strong>恰好花完</strong>这 <M>{'m'}</M> 元的点菜方案数。
          </Field>
          <Field k="对应关系">
            价格是重量，手上的钱 <M>{'m'}</M> 是目标容量，每道菜至多点一次，是<strong>计数型 01 背包</strong>。
          </Field>
          <Field k="为什么选它">
            它只有本课的两处改动：<M>{'\\max'}</M> 换成 <M>{'+'}</M>，初值改为 <M>{'f[0]=1'}</M>。适合用来确认自己理解了计数的初值。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[j]\\leftarrow f[j]+f[j-a_i]'}</M>，逆推；答案 <M>{'f[m]'}</M>，时间 <M>{'O(nm)'}</M>，空间 <M>{'O(m)'}</M>。题目保证答案在 int 范围内，但中间格可能更大，所以用无符号整数，溢出时等于取模，不影响最后的答案。
          </Field>
          <Field k="参考代码（计数型 01 背包）">
            <CodeBlock code={CODE_P1164} luogu="P1164" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P4141" name="消失之物" src="洛谷原生" diff="普及">
          <Field k="题意">
            <M>{'n'}</M> 个物品各有体积 <M>{'w_i'}</M>。对每个 <M>{'i'}</M>，求「第 <M>{'i'}</M> 件消失后，用其余物品恰好凑出体积 <M>{'j'}</M>（<M>{'1\\le j\\le m'}</M>）」的方案数。
          </Field>
          <Field k="为什么选它">
            每件物品都要问一次，正好需要撤销：先算全部物品的 <M>{'f'}</M>，再逐件去掉，总时间从 <M>{'O(n^2m)'}</M> 降到 <M>{'O(nm)'}</M>。
          </Field>
          <Field k="为什么要复制一份">
            直接在 <M>{'f'}</M> 上减，处理下一件时 <M>{'f'}</M> 就已经少了前一件。所以每次都把 <M>{'f'}</M> 复制到 <M>{'g'}</M>，只在 <M>{'g'}</M> 上减。
          </Field>
          <Field k="转移 · 复杂度">
            加入：<M>{'f[j]\\leftarrow f[j]+f[j-w_i]'}</M>，逆推。去掉：<M>{'g[j]\\leftarrow g[j]-g[j-w_i]'}</M>，正推。时间 <M>{'O(nm)'}</M>，空间 <M>{'O(m)'}</M>。题目只要方案数的末位，所以对 10 取模。
          </Field>
          <Field k="参考代码（先全部加入，再逐件去掉）">
            <CodeBlock code={CODE_P4141} luogu="P4141" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P2347"
          name="[NOIP 1996 提高组] 砝码称重"
          hint="f[j] 表示能否恰好称出重量 j，f[0] 为真，用逻辑或合并两条路。每种砝码个数有限，逐个逆推，最后数有多少个大于 0 的 j 为真。"
        />
        <Exercise
          pid="P2563"
          name="[AHOI2001] 质数和分解"
          hint="把不超过 n 的质数当作无限件物品，物品放在外层，j 正推，f[0]=1。f[n] 就是把 n 写成若干质数之和的方案数，不计次序。"
        />
        <Exercise
          pid="P1077"
          name="[NOIP 2012 普及组] 摆花"
          hint="f[j] 表示恰好摆 j 盆的方案数，第 i 种花取 0 到 a_i 盆。枚举盆数是 O(n·m·a)，用前缀和可以降到 O(n·m)。按题目要求取模。"
        />
      </section>

    </>
  )
}
