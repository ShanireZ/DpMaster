import { Link } from 'react-router-dom'
import { MousePointerClick, Gamepad2 } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import PalindromeDemo from '../../components/demos/interval/PalindromeDemo'
import PalindromeInsertDemo from '../../components/demos/interval/PalindromeInsertDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { PalindromeSetupFigure, CollapseFigure, InsertFigure } from './PalindromeArt'

const CODE_P1435 = `
#include <algorithm>
#include <iostream>
#include <string>
using namespace std;

int dp[1005][1005];   // dp[i][j]：把子串 s[i..j] 补成回文的最少插入次数

int main()
{
    string s;
    cin >> s;
    int n = s.size();
    s = " " + s;                             // 让字符从下标 1 开始

    // 长度 1 的子串已是回文，空区间也不用插入，这些格子都是 0
    for (int len = 2; len <= n; len++)       // 外层枚举区间长度，由短到长
    {
        for (int i = 1; i + len - 1 <= n; i++)
        {
            int j = i + len - 1;
            if (s[i] == s[j])                // 两端相同，不用为它们插入
            {
                dp[i][j] = dp[i + 1][j - 1];
            }
            else                             // 两端不同，给其中一端补一个镜像字符
            {
                dp[i][j] = min(dp[i + 1][j], dp[i][j - 1]) + 1;
            }
        }
    }

    cout << dp[1][n] << endl;
    return 0;
}
// TAG: 区间DP 回文 最少插入`

const CODE_P4170 = `
#include <algorithm>
#include <cstring>
#include <iostream>
#include <string>
using namespace std;

int dp[55][55];       // dp[i][j]：把区间 s[i..j] 刷成目标颜色的最少次数

int main()
{
    string s;
    cin >> s;
    int n = s.size();
    s = " " + s;                             // 让字符从下标 1 开始

    memset(dp, 0x3f, sizeof(dp));
    for (int i = 1; i <= n; i++)
    {
        dp[i][i] = 1;                        // 一格刷一次
    }

    for (int len = 2; len <= n; len++)
    {
        for (int i = 1; i + len - 1 <= n; i++)
        {
            int j = i + len - 1;
            if (s[i] == s[j])                // 两端同色：刷 i 的那一笔顺带盖到 j
            {
                dp[i][j] = dp[i][j - 1];
            }
            else                             // 两端异色：必能从某处分成互不影响的两段
            {
                for (int k = i; k <= j - 1; k++)
                {
                    dp[i][j] = min(dp[i][j], dp[i][k] + dp[k + 1][j]);
                }
            }
        }
    }

    cout << dp[1][n] << endl;
    return 0;
}
// TAG: 区间DP 回文 端点同色 涂色`

export default function Palindrome() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">藏在字符串里的最长回文</h2>
        <div className="prose">
          <p>
            <strong>回文串</strong>正着读和反着读一样，例如 <M>{'\\texttt{aba}'}</M>、<M>{'\\texttt{noon}'}</M>、<M>{'\\texttt{racecar}'}</M>。
            给一个<strong>不一定回文</strong>的串，从中<strong>按原次序挑出若干字符</strong>（不必相邻），能拼出多长的回文？挑出来的最长的那条叫<strong>最长回文子序列</strong>，长度记作 <M>{'\\mathrm{LPS}'}</M>。
          </p>
          <p>
            以 <M>{'s=\\texttt{character}'}</M> 为例，下标从 1 开始。挑出第 <M>{'1,3,4,5,6'}</M> 个字符，得到 <M>{'\\texttt{carac}'}</M>，长度 <strong>5</strong>，而且没有更长的了。
            它<strong>两端对称</strong>：最外面一对 <M>{'\\texttt{c}'}</M>，往里一对 <M>{'\\texttt{a}'}</M>，正中留一个 <M>{'\\texttt{r}'}</M>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="c/palindrome/setup" label="串中最长回文子序列的对称配对"><PalindromeSetupFigure /></Diagram>
          <figcaption className="figure__cap">
            从 character 中挑出第 1、3、4、5、6 个字符。弧线连起对称的字符：外层是一对 c，内层是一对 a，中心的 r 没有配对。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            长度 <M>{'n'}</M> 的串有 <M>{'2^n'}</M> 个子序列，无法逐个检查。<strong>贪心</strong>也不行：假如规定「两端不同就丢掉左端」，<M>{'\\texttt{aab}'}</M> 会先丢 <M>{'\\texttt{a}'}</M>，最后只剩长度 1，而正确答案是 <M>{'\\texttt{aa}'}</M>，长度 2。丢哪一端，要看里面还能剩下什么。
          </p>
          <p>
            回文是从外向内一对一对组成的。看一段连续区间时，只要处理好<strong>两个端点</strong>，剩下的就是更短的区间，这正是区间 DP。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：只看区间的两个端点</h2>
        <div className="prose">
          <p>
            <strong>状态。</strong>设 <M>{'dp[i][j]'}</M> 表示子串 <M>{'s[i..j]'}</M> 的最长回文子序列的<strong>长度</strong>。它不要求 <M>{'s_i'}</M> 或 <M>{'s_j'}</M> 被选中。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="c/palindrome/collapse" label="回文区间 DP 的两条转移分叉"><CollapseFigure /></Diagram>
          <figcaption className="figure__cap">
            两端相同，就把这一对放在内层回文的外面，长度是 dp[i+1][j−1] + 2。两端不同，至少丢掉一端，取 dp[i+1][j]（丢左端）与 dp[i][j−1]（丢右端）中较大的。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>两端相同</strong>（<M>{'i<j'}</M> 且 <M>{'s_i=s_j'}</M>）时，把它们加在内层最长回文的两侧：
          </p>
          <MB>{'dp[i][j]=dp[i+1][j-1]+2'}</MB>
          <p>
            为什么不用再比较「丢掉一端」？任取 <M>{'s[i..j]'}</M> 的一条最长回文子序列，去掉它的第一个和最后一个字符，剩下的仍是回文，而且全部落在 <M>{'s[i+1..j-1]'}</M> 里，所以长度不超过 <M>{'dp[i+1][j-1]'}</M>。因此原来的长度不超过 <M>{'dp[i+1][j-1]+2'}</M>，而这个值又确实能做到。
          </p>
          <p>
            <strong>两端不同</strong>（<M>{'s_i\\ne s_j'}</M>）时，如果两个端点都被选中，它们就是回文的首尾，必须相同，矛盾。所以<strong>至少有一端没有选中</strong>：
          </p>
          <MB>{'dp[i][j]=\\max\\big(dp[i+1][j],\\ dp[i][j-1]\\big)'}</MB>
          <p>
            两种丢法有重叠（两端都丢），但求最大值时重复考虑不影响结果，只要没有遗漏。如果改成<strong>计数</strong>，重叠部分就必须减掉。
          </p>
          <p>
            <strong>边界：</strong><M>{'dp[i][i]=1'}</M>，空区间（<M>{'i>j'}</M>）为 0，长度 2 且两端相同时会用到它。<strong>答案：</strong><M>{'dp[1][n]'}</M>。
          </p>
        </div>
        <InfoBox kind="key" title="本质">
          回文子序列的首尾必须配成一对，所以每个区间只需要问两个端点是否相同。相同就收进里层，不同就丢掉一端。每一格只看三个更短的区间，<M>{'O(1)'}</M> 算完，整张表 <M>{'O(n^2)'}</M>。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            <M>{'s=\\texttt{bcabb}'}</M>，下标 <M>{'1..5'}</M>，按长度由短到长。只列出最后会用到的格子和几个典型的格子：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>长度 1。</b>每个字符自己就是回文，<M>{'dp[i][i]=1'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>长度 2。</b><M>{'s_4=s_5=\\texttt{b}'}</M>，内层为空，<M>{'dp[4][5]=0+2=2'}</M>。其余三个长度 2 的区间两端都不同，值为 1。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>长度 3。</b><M>{'\\texttt{cab}'}</M> 两端不同，<M>{'dp[2][4]=\\max(dp[3][4],dp[2][3])=1'}</M>。<M>{'\\texttt{abb}'}</M> 两端不同，<M>{'dp[3][5]=\\max(dp[4][5],dp[3][4])=\\max(2,1)=2'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>长度 4。</b><M>{'\\texttt{cabb}'}</M> 两端不同，<M>{'dp[2][5]=\\max(dp[3][5],dp[2][4])=\\max(2,1)=2'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">5</span>
            <div className="step__b">
              <b>长度 5。</b>整串两端都是 <M>{'\\texttt{b}'}</M>，<M>{'dp[1][5]=dp[2][4]+2=3'}</M>。对应的回文有 <M>{'\\texttt{bab}'}</M> 和 <M>{'\\texttt{bcb}'}</M>。
            </div>
          </div>
        </div>
        <div className="prose">
          <p>
            <strong>找出这条回文，</strong>从 <M>{'[1,n]'}</M> 往回走：两端相同就把这一对记下来，移到 <M>{'[i+1,j-1]'}</M>；两端不同就移到 <M>{'dp'}</M> 值较大的那一边。走到只剩一个字符时，它就是中心。
          </p>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示按长度填满三角表，并标出每一格来自里层，还是丢掉了一端。改动字符串，整张表会重新计算。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看三角表填满：相同就收进里层，不同就取较大的</h2>
        <PalindromeDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">填表顺序与复杂度</h2>
        <div className="prose">
          <p>
            <M>{'dp[i][j]'}</M> 的三个来源都比 <M>{'[i,j]'}</M> 短，所以外层枚举长度、内层枚举左端点一定可行：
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
{`for i = 1 … n:  dp[i][i] = 1
for len = 2 … n:
  for i = 1 … n-len+1:
    j = i + len - 1
    if s[i] == s[j]:
      dp[i][j] = dp[i+1][j-1] + 2
    else:
      dp[i][j] = max(dp[i+1][j], dp[i][j-1])`}
          </pre>
          <p>
            另一种顺序是 <M>{'i'}</M> 从大到小、<M>{'j'}</M> 从小到大。此时第 <M>{'i'}</M> 行只用到第 <M>{'i+1'}</M> 行和本行，<strong>只求长度</strong>时可以滚动成 <M>{'O(n)'}</M> 空间。
          </p>
          <p>
            时间 <M>{'O(n^2)'}</M>，<M>{'n'}</M> 可以到几千。要还原回文，就得保留整张 <M>{'O(n^2)'}</M> 的表，<M>{'n=5000'}</M> 时用 <M>{'\\texttt{int}'}</M> 约占 100 MB。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">最少插入几个字符能变成回文</h2>
        <div className="prose">
          <p>
            换一个问题：每次可以在<strong>任意位置插入一个字符</strong>，最少插入几次能让整串变成回文？设答案为 <M>{'m'}</M>，它与最长回文子序列的关系是：
          </p>
          <MB>{'m=n-\\mathrm{LPS}'}</MB>
          <p>
            <strong>插入 <M>{'n-\\mathrm{LPS}'}</M> 次就够。</strong>保留一条最长回文子序列不动，其余 <M>{'n-\\mathrm{LPS}'}</M> 个落单的字符，各在对称的位置补一个相同的字符，整串就对称了。
          </p>
          <p>
            <strong>不能更少。</strong>假设插入 <M>{'m'}</M> 个字符后得到回文 <M>{'T'}</M>，长度 <M>{'n+m'}</M>。从 <M>{'T'}</M> 中删去每个插入的字符，以及与它对称的那个字符，至多删掉 <M>{'2m'}</M> 个。
            删除是对称的，剩下的仍是回文，并且全由原串的字符组成，长度至少 <M>{'n+m-2m=n-m'}</M>。所以 <M>{'\\mathrm{LPS}\\ge n-m'}</M>，即 <M>{'m\\ge n-\\mathrm{LPS}'}</M>。
          </p>
          <p>
            也可以直接设 <M>{'f[i][j]'}</M> 为把 <M>{'s[i..j]'}</M> 补成回文的最少插入次数，边界是 <M>{'f[i][i]=0'}</M>，空区间也是 0：
          </p>
          <MB>{'f[i][j]=\\begin{cases}f[i+1][j-1] & s_i=s_j\\\\ \\min\\big(f[i+1][j],\\ f[i][j-1]\\big)+1 & s_i\\ne s_j\\end{cases}'}</MB>
          <p>
            两张表逐格满足 <M>{'f[i][j]=(j-i+1)-dp[i][j]'}</M>，代入上一节的转移就能得到它。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="c/palindrome/insert" label="最少插入把串补成回文"><InsertFigure /></Diagram>
          <figcaption className="figure__cap">
            abcda 的最长回文子序列长 3，例如 ada。落单的 b 和 c 各补一个镜像字符，得到 abcdcba，共插入 5 − 3 = 2 个。虚线框是新插入的字符。
          </figcaption>
        </figure>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示从两端向中间走：两端相同就配成一对，不同就按表中较省的一侧补一个镜像字符。插入次数总是等于长度减去最长回文子序列。
        </div>
        <PalindromeInsertDemo />
        <InfoBox kind="warn" title="别混淆：子序列与子串">
          <strong>子序列</strong>可以不相邻，<strong>子串</strong>必须连续。求最长回文<strong>子串</strong>时，要改记「<M>{'s[i..j]'}</M> 整段是不是回文」：两端相同，并且里层也是回文，才成立。如果把本节的 <M>{'+2'}</M> 用到子串上，<M>{'\\texttt{abca}'}</M> 会算出 3，而它的最长回文子串只有 1。
          最长回文子串还有 <M>{'O(n)'}</M> 的 Manacher 算法。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">同样看端点：括号匹配与涂色</h2>
        <div className="prose">
          <p>
            不少区间题也从两端入手，但<strong>端点配对后能不能只看里层，要重新证明</strong>，不能照搬回文的结论。
          </p>
          <p>
            <strong>括号匹配。</strong>求最长的合法括号子序列。<M>{'s_i'}</M> 与 <M>{'s_j'}</M> 能配对时，可以取 <M>{'dp[i+1][j-1]+2'}</M>，但<strong>还必须枚举分割点</strong>。看 <M>{'\\texttt{()()}'}</M>：首尾能配对，里层 <M>{'\\texttt{)(}'}</M> 是 0，只得 2；从中间分开，两边各 2，得 4。
            合法括号串可以由几段并排组成，首尾不一定互相配对，所以无论两端能否配对，都要考虑分割点：
          </p>
          <MB>{'dp[i][j]=\\max\\begin{cases}\\displaystyle\\max_{i\\le k<j}\\big(dp[i][k]+dp[k+1][j]\\big)\\\\ dp[i+1][j-1]+2 & s_i\\text{ 与 }s_j\\text{ 能配对}\\end{cases}'}</MB>
          <p>
            边界是 <M>{'dp[i][i]=0'}</M>，因为单个括号配不成对，这一点与回文的 1 不同；空区间也是 0。按长度由短到长计算，时间 <M>{'O(n^3)'}</M>。
          </p>
          <p>
            <strong>涂色。</strong>每次把一段连续格子刷成一种颜色，后刷的盖住先刷的。两端同色时可以省一笔，两端异色时枚举分割点。下面的例题 P4170 给出证明。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1435" name="[IOI 2000] 回文字串" src="IOI2000" diff="普及">
          <Field k="题意">
            给一个字符串，每次可以在任意位置插入一个字符，求把它变成回文串的<strong>最少插入次数</strong>。区分大小写。
          </Field>
          <Field k="对应关系">
            就是本页的 <M>{'n-\\mathrm{LPS}'}</M>。参考代码直接计算最少插入次数 <M>{'f[i][j]'}</M>，代码里用数组 <M>{'dp'}</M> 存放；也可以先求 <M>{'\\mathrm{LPS}'}</M> 再相减，两种写法等价。
          </Field>
          <Field k="边界">
            长度 1 的区间和空区间都是 0，全局数组默认就是 0。长度 2 且两端相同时读到 <M>{'dp[i+1][i]'}</M>，它是空区间，值为 0，结果正确。
          </Field>
          <Field k="复杂度">
            时间 <M>{'O(n^2)'}</M>，空间 <M>{'O(n^2)'}</M>，<M>{'n=1000'}</M> 时约 4 MB。
          </Field>
          <Field k="参考代码（直接求最少插入次数）">
            <CodeBlock code={CODE_P1435} luogu="P1435" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P4170" name="[CQOI2007] 涂色" src="CQOI2007" diff="提高+/省选-">
          <Field k="题意">
            一段木板有 <M>{'n'}</M> 格（<M>{'n\\le50'}</M>），每格有目标颜色。每次把一段<strong>连续区间</strong>刷成同一种颜色，后刷的盖住先刷的。求刷出目标的最少次数。
          </Field>
          <Field k="状态与转移">
            <M>{'dp[i][j]'}</M> 是刷好 <M>{'[i,j]'}</M> 的最少次数，<M>{'dp[i][i]=1'}</M>。
            <strong>两端同色：</strong><M>{'dp[i][j]=dp[i][j-1]'}</M>。
            <strong>两端异色：</strong><M>{'dp[i][j]=\\min_{i\\le k<j}\\big(dp[i][k]+dp[k+1][j]\\big)'}</M>。
          </Field>
          <Field k="先把方案整理一下">
            设 <M>{'T'}</M> 是最后一次刷到第 <M>{'i'}</M> 格的那一笔。因为 <M>{'i'}</M> 是左端点，比 <M>{'T'}</M> 更早的笔去掉被 <M>{'T'}</M> 盖住的部分后，仍是一段连续区间，而且与 <M>{'T'}</M> 不相交。所以可以把 <M>{'T'}</M> 提到<strong>最先刷</strong>，总次数不增加。
          </Field>
          <Field k="两端同色为什么省一笔">
            取 <M>{'[i,j-1]'}</M> 的一个最优方案，按上面整理好，把最先刷的 <M>{'T'}</M> 延长到 <M>{'j'}</M>。中间的格子之后会被盖成正确颜色，第 <M>{'j'}</M> 格留下 <M>{'T'}</M> 的颜色，正好是 <M>{'s_i=s_j'}</M>。所以不用多刷；而格子多一格，次数也不会变少。同理也等于 <M>{'dp[i+1][j]'}</M>。
          </Field>
          <Field k="两端异色为什么能分开">
            设 <M>{'k'}</M> 是最终颜色来自 <M>{'T'}</M> 的最后一格。因为 <M>{'s_i\\ne s_j'}</M>，所以 <M>{'k<j'}</M>。<M>{'T'}</M> 之后的每一笔都没有盖住 <M>{'k'}</M>，于是完全在 <M>{'k'}</M> 的左边或右边。两边互不影响，总次数就是 <M>{'dp[i][k]+dp[k+1][j]'}</M>。
          </Field>
          <Field k="复杂度">
            时间 <M>{'O(n^3)'}</M>，空间 <M>{'O(n^2)'}</M>。
          </Field>
          <Field k="参考代码（两端同色省一笔，异色枚举分割点）">
            <CodeBlock code={CODE_P4170} luogu="P4170" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P3205"
          name="[HNOI2010] 合唱队"
          hint="已经站好的人总是目标队形里的一段连续区间，新来的人与上一个进队的人比较高矮，矮的站到最左，高的站到最右。上一个进队的人必在区间的左端或右端，所以设 dp[i][j][0/1] 为站成区间 [i,j]、最后进队的人在左端或右端的方案数，按新人与上一个人的高矮决定能否转移。长度为 1 时左端和右端是同一个人，只能算一种。"
        />
        <Exercise
          pid="P2426"
          name="删数"
          hint="每次从左端或右端删去连续的一段：删一个数得到它本身，删第 i 到第 k 个数得到两端之差的绝对值乘以个数。设 dp[i][j] 为删完区间 [i,j] 的最大得分，要么一次删完整段，要么枚举分割点，取 dp[i][k] + dp[k+1][j]。再想一步：任何一种分段方式都能从左到右依次删完，所以这题用一维 DP 也能做。"
        />
      </section>

      <div className="pointer-cue">
        <Gamepad2 size={18} />
        想换一种方式感受区间的选择？到 <Link to="/part/c" style={{ color: 'var(--accent-1)', fontWeight: 600 }}>C 部分页</Link>的互动里亲手合并石子，再与 DP 给出的最优代价比较。
      </div>

    </>
  )
}
