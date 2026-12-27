import { Link } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import EditDistanceDemo from '../../components/demos/grid/EditDistanceDemo'
import EditTracebackDemo from '../../components/demos/grid/EditTracebackDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { SetupFigure, TransitionFigure, WeightedFigure } from './EditDistanceArt'

const CODE_P2758 = `
#include <algorithm>
#include <cstring>
#include <iostream>
using namespace std;

char a[2005], b[2005];
int f[2005][2005];               // f[i][j]：a 前 i 个字符改成 b 前 j 个的最少操作

int main()
{
    cin >> (a + 1) >> (b + 1);   // 下标从 1 开始存
    int n = strlen(a + 1), m = strlen(b + 1);

    for (int i = 0; i <= n; i++)
    {
        f[i][0] = i;                                // 边界：全部删掉
    }
    for (int j = 0; j <= m; j++)
    {
        f[0][j] = j;                                // 边界：从空串逐个插入
    }

    for (int i = 1; i <= n; i++)
    {
        for (int j = 1; j <= m; j++)
        {
            int sub = f[i - 1][j - 1] + (a[i] != b[j]); // 改或匹配：相同 +0，不同 +1
            int del = f[i - 1][j] + 1;                  // 删掉 a[i]
            int ins = f[i][j - 1] + 1;                  // 插入 b[j]
            f[i][j] = min(sub, min(del, ins));
        }
    }

    cout << f[n][m] << endl;
    return 0;
}
// TAG: 线性DP 编辑距离 Levenshtein 串对齐`

const CODE_P1279 = `
#include <algorithm>
#include <cstdlib>
#include <cstring>
#include <iostream>
using namespace std;

char a[2005], b[2005];
int f[2005][2005];               // f[i][j]：a 前 i 个与 b 前 j 个对齐的最小总代价
int k;                           // 一个字符与空格对齐的代价

int main()
{
    cin >> (a + 1) >> (b + 1) >> k;
    int n = strlen(a + 1), m = strlen(b + 1);

    for (int i = 0; i <= n; i++)
    {
        f[i][0] = i * k;                              // 前 i 个全部对空格
    }
    for (int j = 0; j <= m; j++)
    {
        f[0][j] = j * k;
    }

    for (int i = 1; i <= n; i++)
    {
        for (int j = 1; j <= m; j++)
        {
            int sub = f[i - 1][j - 1] + abs(a[i] - b[j]); // 两字符对齐：ASCII 差
            int del = f[i - 1][j] + k;                    // a[i] 对空格
            int ins = f[i][j - 1] + k;                    // 空格对 b[j]
            f[i][j] = min(sub, min(del, ins));
        }
    }

    cout << f[n][m] << endl;
    return 0;
}
// TAG: 线性DP 带权编辑距离 字串距离 序列对齐`

export default function EditDistance() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">把一个词改成另一个，最少几步</h2>
        <div className="prose">
          <p>
            给两个串 <M>{'A'}</M> 和 <M>{'B'}</M>，每一步只能对 <M>{'A'}</M> 做三种操作之一：<strong>删</strong>掉一个字符、
            在任意位置<strong>插</strong>入一个字符、把一个字符<strong>改</strong>成另一个。把 <M>{'A'}</M> 变成 <M>{'B'}</M>
            所需的<strong>最少操作次数</strong>，叫 <M>{'A'}</M> 到 <M>{'B'}</M> 的<strong>编辑距离</strong>，也叫 Levenshtein 距离。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/edit/setup" label="删、插、改三种基本编辑操作各一例"><SetupFigure /></Diagram>
          <figcaption className="figure__cap">三种基本操作各一例：cart 删去 r 得 cat，cat 补上 s 得 cats，cat 的 a 改成 o 得 cot。每次操作都记 1 步。</figcaption>
        </figure>
        <div className="prose">
          <p>
            例如把 <strong>horse</strong> 改成 <strong>ros</strong>，可以走三步：<code>h</code> 改成 <code>r</code>，得 rorse；删掉第 3 个字符 <code>r</code>，得 rose；删掉末尾的 <code>e</code>，得 ros。最少就是 <strong>3</strong> 步。
            再如 <strong>sitting</strong> 改成 <strong>kitten</strong>，最少也是 <strong>3</strong> 步：<code>s</code> 改成 <code>k</code>，第 5 个字符 <code>i</code> 改成 <code>e</code>，删掉末尾的 <code>g</code>。
          </p>
          <p>
            <strong>此刻该删、该插还是该改，取决于两个串后面还剩什么</strong>，只看眼前的贪心不可靠；而枚举所有操作序列又是指数级。
            和 <Link to="/part/b/lcs" style={{ color: 'var(--accent-2)' }}>LCS</Link> 一样，这类<strong>把两个串逐位对齐</strong>的问题适合用二维 DP。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：三选一取最小</h2>
        <div className="prose">
          <p>
            <strong>定状态。</strong>设 <M>{'dp[i][j]'}</M> 表示把 <M>{'A'}</M> 的<strong>前 <M>{'i'}</M> 个字符</strong>变成 <M>{'B'}</M> 的<strong>前 <M>{'j'}</M> 个字符</strong>的最少操作数。
          </p>
          <p>
            <strong>先把操作看成对齐。</strong>操作的先后次序不重要，重要的是每个字符的去向：<M>{'A'}</M> 的字符要么被删，要么保留下来（可能被改）成为 <M>{'B'}</M> 的某个字符；<M>{'B'}</M> 中没有来源的字符都是插入的。
            保留下来的字符不会互相越过，所以可以把两串<strong>上下排成若干列</strong>，每列是下面三种之一：<M>{'A'}</M> 的字符对空位（删）、空位对 <M>{'B'}</M> 的字符（插）、两个字符相对（相同则免费，不同则改）。
            每列的花费至多 1 步，而少于这个总数又做不到，因此<strong>最少操作数等于最省的对齐方式的花费</strong>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/edit/transition" label="dp[i][j] 从上邻、左邻、左上邻三个来源取最小"><TransitionFigure /></Diagram>
          <figcaption className="figure__cap">
            dp[i][j] 只看三个邻格：上邻是删 A[i]，左邻是插 B[j]，左上邻是把 A[i] 改成 B[j]，字符相同则免费。三者取最小。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            看对齐的<strong>最后一列</strong>。它只能是上面三种之一，彼此不重复，也没有别的可能：
          </p>
          <p>
            <strong>删 <M>{'A[i]'}</M></strong>：最后一列是 <M>{'A[i]'}</M> 对空位。前面的列把 <M>{'A'}</M> 前 <M>{'i-1'}</M> 个变成 <M>{'B'}</M> 前 <M>{'j'}</M> 个，再加 1 步，得 <M>{'dp[i-1][j]+1'}</M>。
          </p>
          <p>
            <strong>插 <M>{'B[j]'}</M></strong>：最后一列是空位对 <M>{'B[j]'}</M>。前面的列把 <M>{'A'}</M> 前 <M>{'i'}</M> 个变成 <M>{'B'}</M> 前 <M>{'j-1'}</M> 个，再加 1 步，得 <M>{'dp[i][j-1]+1'}</M>。
          </p>
          <p>
            <strong>改或匹配</strong>：最后一列是 <M>{'A[i]'}</M> 对 <M>{'B[j]'}</M>。前面的列处理前 <M>{'i-1'}</M> 个与前 <M>{'j-1'}</M> 个，字符相同不加步数，不同加 1，得 <M>{'dp[i-1][j-1]+[A[i]\\ne B[j]]'}</M>。
          </p>
          <p>去掉最后一列后，前面的部分也必须最省，否则换成更省的就能让总数更小。三种取最小，就是<strong>转移方程</strong>：</p>
          <MB>{'dp[i][j]=\\min\\big(\\,dp[i-1][j]+1,\\ dp[i][j-1]+1,\\ dp[i-1][j-1]+[A[i]\\ne B[j]]\\,\\big)'}</MB>
          <p>
            记号 <M>{'[A[i]\\ne B[j]]'}</M> 表示：两字符不同时取 1，相同时取 0。<strong>边界</strong>是有一个串为空的情形：
          </p>
          <MB>{'dp[i][0]=i,\\qquad dp[0][j]=j'}</MB>
          <p>
            把 <M>{'A'}</M> 的前 <M>{'i'}</M> 个字符变成空串，只能<strong>删</strong> <M>{'i'}</M> 次；从空串得到 <M>{'B'}</M> 的前 <M>{'j'}</M> 个字符，只能<strong>插</strong> <M>{'j'}</M> 次。答案在右下角 <M>{'dp[n][m]'}</M>，其中 <M>{'n,m'}</M> 是两串的长度。
          </p>
        </div>
        <InfoBox kind="key" title="计算次序、时间与空间">
          每格只依赖上、左、左上三格，从上到下、从左到右填即可，时间 <M>{'O(nm)'}</M>。
          只要距离时，可以只留一行：<M>{'j'}</M> 从左到右更新，<M>{'f[j]'}</M> 更新前是「上」，<M>{'f[j-1]'}</M> 已更新，是「左」，「左上」会被覆盖，要先用一个变量存下来。空间降到 <M>{'O(m)'}</M>；要还原具体操作，则保留整张表。
        </InfoBox>
        <InfoBox kind="key" title="用来检验答案的两个事实">
          一是范围：<M>{'|n-m|\\le dp[n][m]\\le\\max(n,m)'}</M>。长度差只能靠删、插补上；而逐位改完、再处理多余部分，就能达到右边。
          二是与 LCS 的关系：若<strong>只允许删和插</strong>，最少步数等于 <M>{'n+m-2\\cdot\\text{LCS}'}</M>，因为留下来的字符恰好构成一条公共子序列。允许改之后，步数只会更少或相等。horse 和 ros 的 LCS 长 2，只用删和插要 <M>{'5+3-4=4'}</M> 步，允许改则是 3 步。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>用 <M>{'A'}</M>=horse、<M>{'B'}</M>=ros 走几步，下标从 1 数起：</p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>边界。</b> 首列 <M>{'dp[i][0]=i'}</M>，把 horse 的前缀全部删掉，是 0,1,2,3,4,5；首行 <M>{'dp[0][j]=j'}</M>，从空串插出 ros 的前缀，是 0,1,2,3。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b><M>{'dp[1][1]'}</M>，h 对 r，不同。</b> 删得 <M>{'dp[0][1]+1=2'}</M>，插得 <M>{'dp[1][0]+1=2'}</M>，改得 <M>{'dp[0][0]+1=1'}</M>。取最小 → <M>{'dp[1][1]=1'}</M>，即把 h 改成 r。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b><M>{'dp[2][2]'}</M>，o 对 o，相同。</b> 匹配得 <M>{'dp[1][1]+0=1'}</M>，比删（<M>{'dp[1][2]+1=3'}</M>）和插（<M>{'dp[2][1]+1=3'}</M>）都小 → <M>{'dp[2][2]=1'}</M>。字符相同时不加步数。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>右下角 <M>{'dp[5][3]'}</M>，e 对 s，不同。</b> 删得 <M>{'dp[4][3]+1=3'}</M>，改得 <M>{'dp[4][2]+1=4'}</M>，插得 <M>{'dp[5][2]+1=5'}</M>。取最小 → <M>{'dp[5][3]=3'}</M>，编辑距离是 <strong>3</strong>。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示把整张表逐格填满，每格标出上、左、左上三个来源和被选中的那一个。可以改动两个串。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">动手看填表过程</h2>
        <EditDistanceDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">深化：每种操作代价不同时</h2>
        <div className="prose">
          <p>
            上面每种操作都记 <strong>1</strong> 步。如果<strong>给各种操作不同的代价</strong>，同样的三个来源就能求出<strong>代价最小的对齐</strong>。DNA 序列比对和拼写纠错都用到这种做法。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/edit/weighted" label="普通编辑距离与带权编辑距离的单步代价对比"><WeightedFigure /></Diagram>
          <figcaption className="figure__cap">
            普通版：删、插、改各记 1。带权版：删、插是一个字符对空位，记固定代价 k；改是两字符相对，记它们的差异，如 ASCII 差 |A[i]−B[j]|。
          </figcaption>
        </figure>
        <div className="prose">
          <p>把方程里的三个 1 换成各自的代价，其余不变：</p>
          <MB>{'dp[i][j]=\\min\\big(dp[i-1][j]+c_{del},\\ dp[i][j-1]+c_{ins},\\ dp[i-1][j-1]+c_{sub}(A[i],B[j])\\big)'}</MB>
          <p>
            例如洛谷 <strong>P1279「字串距离」</strong>：一个字符与空格对齐，代价是固定的 <M>{'k'}</M>；两个字符对齐，代价是 ASCII 差 <M>{'|A[i]-B[j]|'}</M>，相同时差为 0。边界也随之变成 <M>{'dp[i][0]=i\\cdot k'}</M>、<M>{'dp[0][j]=j\\cdot k'}</M>。
          </p>
        </div>
        <div className="prose">
          <p>
            代价不同，最优的对齐也会变。以 cat 和 act 为例：直接逐位相对，c 对 a 差 2，a 对 c 差 2，t 相同，共 4；用空格错开，把 a 对齐，两个 c 各对一个空格，共 <M>{'2k'}</M>。
            <M>{'k=1'}</M> 时用空格更省，总代价 2；<M>{'k=3'}</M> 时直接相对更省，总代价 4；<M>{'k=2'}</M> 时两种一样。
          </p>
        </div>
        <InfoBox kind="warn" title="带权时要分清问的是什么">
          这个方程求的是<strong>最省的对齐</strong>，每个字符只处理一次，对任意代价都成立。
          若题目问的是<strong>允许反复修改的操作序列</strong>，两者可能不同：假如 a 改成 b 要 10，a 改成 c、c 改成 b 各要 1，那么先改成 c 只花 2，而方程只会算直接修改与删插。
          这时要先求出字符之间的最小转换代价，把它当作 <M>{'c_{sub}'}</M>，再做 DP。代价全为 1 时没有这个问题。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">还原具体怎么改：从右下角回溯</h2>
        <div className="prose">
          <p>
            <M>{'dp[n][m]'}</M> 只给出<strong>最少几步</strong>。想知道<strong>具体是哪几步</strong>，就<strong>从右下角回溯</strong>：在 <M>{'(i,j)'}</M> 格检查哪个来源能算出当前的值，走到那一格，并记下对应的操作，直到 <M>{'(0,0)'}</M>：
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
{`在 (i, j)，逐条检查（下标不能小于 0）：
  若 i>0、j>0、A[i] == B[j]，且 dp[i][j] == dp[i−1][j−1]  → 保留，走到 (i−1, j−1)
  若 i>0、j>0，且 dp[i][j] == dp[i−1][j−1] + 1            → 改 A[i] 为 B[j]，走到 (i−1, j−1)
  若 i>0，且 dp[i][j] == dp[i−1][j] + 1                   → 删 A[i]，走到 (i−1, j)
  否则                                                    → 插 B[j]，走到 (i, j−1)
走到 (0, 0) 为止，把记录倒过来，就是从左到右的操作`}
          </pre>
          <p>
            下面的演示把结果从左到右排开：上排是 <M>{'A'}</M> 的字符，下排是 <M>{'B'}</M> 的字符，中间标出每一位是<strong>留、删、插、改</strong>中的哪一种。除了「留」，每一步花 1，总数恰好等于编辑距离。
          </p>
        </div>
        <EditTracebackDemo />
        <div className="prose">
          <p>
            以 horse 改成 ros 为例，从 <M>{'(5,3)'}</M> 开始：<M>{'dp[5][3]=3=dp[4][3]+1'}</M>，删 e；<M>{'(4,3)'}</M> 都是 s，保留；<M>{'(3,2)'}</M> 是 r 对 o，<M>{'dp[3][2]=2=dp[2][2]+1'}</M>，删 r；<M>{'(2,2)'}</M> 都是 o，保留；<M>{'(1,1)'}</M> 把 h 改成 r，到达 <M>{'(0,0)'}</M>。
            倒过来就是：h 改成 r，留 o，删 r，留 s，删 e，共改动 3 处。
          </p>
          <p>
            为什么总能找到一个来源？因为 <M>{'dp[i][j]'}</M> 本来就是某个来源加上代价算出来的，至少有一个等式成立。每走一步，<M>{'i+j'}</M> 至少减 1，所以最多 <M>{'n+m'}</M> 步就结束。
          </p>
        </div>
        <InfoBox kind="warn" title="回溯时注意两点">
          第一，<strong>走到边缘</strong>时只剩一种走法：<M>{'i=0'}</M> 只能插，<M>{'j=0'}</M> 只能删，所以要先检查下标。
          第二，几个来源<strong>并列</strong>时选哪个都正确，得到的操作不同、步数相同；想让输出固定，就按固定的顺序检查，这里是先对角、再删、最后插。不能只看哪个邻格数值最小，必须检查「邻格加上代价」是否等于当前值。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P2758" name="编辑距离" src="洛谷原生" diff="普及">
          <Field k="题意">
            给两个字符串 <M>{'A'}</M>、<M>{'B'}</M>，每次可对 <M>{'A'}</M> 删一个、插一个或改一个字符，求把 <M>{'A'}</M> 变成 <M>{'B'}</M> 的最少操作次数。
          </Field>
          <Field k="为什么选它">
            编辑距离的模板题，用来写熟三个来源和边界 <M>{'dp[i][0]=i,\\ dp[0][j]=j'}</M>。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'dp[i][j]=\\min(dp[i-1][j]+1,\\ dp[i][j-1]+1,\\ dp[i-1][j-1]+[A_i\\ne B_j])'}</M>；时间和空间都是 <M>{'O(nm)'}</M>，长度 2000 时是 400 万格。
          </Field>
          <Field k="参考代码（标准三向转移）">
            <CodeBlock code={CODE_P2758} luogu="P2758" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1279" name="[CHCI 2002 National Competition #2 Seniors] 字串距离" src="CHCI 2002" diff="普及">
          <Field k="题意">
            给两个串和一个整数 <M>{'k'}</M>。可以在两串的任意位置加空格，使它们等长，再逐位配对。两字符配对的代价是 ASCII 差 <M>{'|A_i-B_j|'}</M>，字符与空格配对的代价是 <M>{'k'}</M>。求最小总代价。
          </Field>
          <Field k="为什么选它">
            它就是<strong>换了代价的编辑距离</strong>：「删、插」是字符对空格，代价 <M>{'k'}</M>；「改、匹配」是两字符相对，代价 <M>{'|A_i-B_j|'}</M>。空格对空格没有意义，去掉这样的一列总代价不变，所以仍然只有三种来源。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'dp[i][j]=\\min(dp[i-1][j]+k,\\ dp[i][j-1]+k,\\ dp[i-1][j-1]+|A_i-B_j|)'}</M>，边界 <M>{'dp[i][0]=ik'}</M>、<M>{'dp[0][j]=jk'}</M>；时间、空间 <M>{'O(nm)'}</M>。
          </Field>
          <Field k="参考代码（带权对齐）">
            <CodeBlock code={CODE_P1279} luogu="P1279" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P1032"
          name="[NOIP 2002 提高组] 字串变换"
          hint="规则是把一个子串换成另一个子串，替换后还可能再被替换，没有「前缀对前缀」这样的子问题，所以编辑距离的 DP 用不上。改用 BFS：每个状态是一个字符串，逐层扩展并去重。从 A 和 B 两头同时搜，能少扩展很多状态。题目限定 10 步以内，搜到第 10 层还没变成 B，就输出 NO ANSWER!。洛谷在题名里注明它「疑似错题」，个别数据可能有争议。"
        />
      </section>

    </>
  )
}
