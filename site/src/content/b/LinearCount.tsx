import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import StairCountDemo from '../../components/demos/linear/StairCountDemo'
import PartitionDemo from '../../components/demos/linear/PartitionDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { MaxToPlusFigure, StairCountFigure, PartitionFigure } from './LinearCountArt'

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

const CODE_P1255 = `
#include <algorithm>
#include <iostream>
using namespace std;

// f[i] = f[i-1] + f[i-2]，n = 5000 时有一千多位，必须用高精度。
// 每个数用一个数组逆序存：a[i][0] 是位数，a[i][1] 是个位，a[i][2] 是十位，依此类推。
int n;
int a[5005][2005];               // a[i]：走到第 i 级的走法数

void add(int *c, int *x, int *y)  // c = x + y（高精度加）
{
    int len = max(x[0], y[0]);
    for (int i = 1; i <= len; i++)
    {
        c[i] += x[i] + y[i];
        c[i + 1] += c[i] / 10;    // 进位
        c[i] %= 10;
    }
    if (c[len + 1] > 0)
    {
        len++;
    }
    c[0] = len;                   // 记录位数
}

int main()
{
    cin >> n;
    a[0][0] = a[0][1] = 1;        // f[0] = 1，位数也是 1
    a[1][0] = a[1][1] = 1;        // f[1] = 1
    for (int i = 2; i <= n; i++)
    {
        add(a[i], a[i - 1], a[i - 2]);
    }

    for (int i = a[n][0]; i >= 1; i--) // 从最高位输出到个位
    {
        cout << a[n][i];
    }
    cout << endl;
    return 0;
}
// TAG: 线性DP 计数 斐波那契 高精度`

const CODE_P1077 = `
#include <iostream>
using namespace std;

const int MOD = 1000007;
int n, m, a[105];
int f[105][105];                 // f[i][j]：前 i 种花恰好摆 j 盆的方案数

int main()
{
    cin >> n >> m;
    for (int i = 1; i <= n; i++)
    {
        cin >> a[i];
    }

    for (int j = 0; j <= m; j++)     // 0 种花只能摆 0 盆，算 1 种；j > 0 时 0 种
    {
        f[0][j] = (j == 0) ? 1 : 0;
    }

    for (int i = 1; i <= n; i++)
    {
        for (int j = 0; j <= m; j++)
        {
            for (int k = 0; k <= a[i] && k <= j; k++) // 第 i 种取 k 盆
            {
                f[i][j] = (f[i][j] + f[i - 1][j - k]) % MOD;
            }
        }
    }

    cout << f[n][m] << endl;
    return 0;
}
// TAG: 线性DP 有界计数 摆花 取模`

const CODE_P2401 = `
#include <iostream>
using namespace std;

const int MOD = 2015;
int n, k;
int f[1005][1005];               // f[i][j]：1..i 的排列中恰有 j 处 a[t]<a[t+1] 的方案数

int main()
{
    cin >> n >> k;
    f[1][0] = 1;                     // 单个数：0 处上升

    for (int i = 2; i <= n; i++)     // 把最大的数 i 插进 1..i-1 的排列
    {
        for (int j = 0; j < i; j++)
        {
            // 插在最前面，或插进原有 j 个上升处之一（共 j+1 处）：上升数不变
            long long same = (long long)f[i - 1][j] * (j + 1);
            // 插在末尾，或插进原有的下降处：多一个上升，所以原来有 j-1 个（j=0 时没有这一项）
            long long grow = (j > 0) ? (long long)f[i - 1][j - 1] * (i - j) : 0;
            f[i][j] = (same + grow) % MOD;
        }
    }

    cout << f[n][k] << endl;
    return 0;
}
// TAG: 线性DP 逐个插入 排列计数 不等数列`

export default function LinearCount() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">从求最好到数有多少种</h2>
        <div className="prose">
          <p>
            前几课多半在问<strong>最好是多少</strong>：最长的子序列、最大的子段和、代价最小的对齐，转移里用的是 <M>{'\\max'}</M> 或 <M>{'\\min'}</M>。
            这一课改问<strong>有多少种</strong>：上 <M>{'n'}</M> 级楼梯，每步跨 1 或 2 级，有多少种走法？把 <M>{'n'}</M> 拆成若干个正整数之和，有多少种拆法？
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/count/swap" label="把转移里的 max 换成加法、f[0] 从 0 换成 1，就从求最优变成数方案"><MaxToPlusFigure /></Diagram>
          <figcaption className="figure__cap">
            同样的转移结构，从求最优变成数方案，要改两处：合并来源时把 max 换成加法，起点 f[0] 从 0 换成 1。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            状态的设计方法不变，仍然看「最后一步从哪里来」；合并各个来源时，把取最大换成<strong>全部相加</strong>。
            但相加比取最大多一个要求：<strong>每个方案必须恰好被一个来源算到</strong>。漏掉一类，答案偏小；同一个方案出现在两类里，答案偏大。取最大值时，重叠没有影响；计数时，重叠就是错误。
          </p>
          <p>
            所以每写一个计数转移，都要确认两件事：各类合起来<strong>没有遗漏</strong>，任意两类<strong>没有共同的方案</strong>。
            例如上 <M>{'3'}</M> 级台阶，有 <M>{'1{+}1{+}1'}</M>、<M>{'1{+}2'}</M>、<M>{'2{+}1'}</M> 共 <strong>3</strong> 种。按最后一步分类，跨 1 级的有 2 种，跨 2 级的有 1 种，合起来正好 3 种。
          </p>
          <p>
            反过来，如果按「有没有跨过 1 级」和「有没有跨过 2 级」分类，<M>{'1{+}2'}</M> 和 <M>{'2{+}1'}</M> 会同时出现在两类里，算出来就是 5，多了 2。分类的标准选得不好，后面的式子再整齐也是错的。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">数楼梯：f[i] = f[i−1] + f[i−2]</h2>
        <div className="prose">
          <p>
            设 <M>{'f[i]'}</M> 表示<strong>从地面走到第 <M>{'i'}</M> 级的不同走法数</strong>。按<strong>最后一步</strong>分类：
            要么从第 <M>{'i-1'}</M> 级<strong>跨 1 级</strong>上来，要么从第 <M>{'i-2'}</M> 级<strong>跨 2 级</strong>上来。
            最后一步的跨度只有这两种，而且一种走法只有一个最后一步，所以<strong>不重不漏</strong>，直接相加：
          </p>
          <MB>{'f[i]=f[i-1]+f[i-2]'}</MB>
          <p>
            边界是 <M>{'f[0]=1'}</M>：站在地面不动，算<strong>一种</strong>走法；如果填 0，后面全都是 0。<M>{'f[1]=1'}</M>：只有跨 1 级一种。
            按 <M>{'i'}</M> 从小到大计算，得到 <M>{'1,1,2,3,5,8,13,\\dots'}</M>，这就是<strong>斐波那契数列</strong>。时间 <M>{'O(n)'}</M>，只留前两项时空间 <M>{'O(1)'}</M>，这里把每次加法看作一步。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/count/stairs" label="数楼梯：f[i]=f[i-1]+f[i-2]，两条来路相加，得到斐波那契数列"><StairCountFigure /></Diagram>
          <figcaption className="figure__cap">
            走到第 i 级有两种来路，跨 1 级或跨 2 级，方案数相加。底部是 f[0] 到 f[6]：1, 1, 2, 3, 5, 8, 13。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            同样的方法可以推广。如果每步能跨 <M>{'1\\sim K'}</M> 级，就有 <M>{'K'}</M> 类来源：<M>{'f[i]=\\sum_{t=1}^{\\min(K,i)} f[i-t]'}</M>。
            如果有若干种物品、每种有件数上限，就按「第 <M>{'i'}</M> 种取几件」分类，例题 <strong>P1077 摆花</strong>就是这样。伪代码如下：
          </p>
          <pre className="mono" style={preMono}>
{`# 每步跨 1 到 K 级（数楼梯是 K = 2）
f[0] = 1                       # 什么都不做，算 1 种
for i = 1 to n:
    f[i] = 0
    for t = 1 to min(K, i):    # 最后一步跨 t 级
        f[i] += f[i - t]

# 第 i 种物品最多取 c[i] 件，恰好取 m 件（g 的其余格初始为 0）
g[0][0] = 1
for i = 1 to n:
    for j = 0 to m:
        for k = 0 to min(c[i], j):
            g[i][j] += g[i - 1][j - k]`}
          </pre>
        </div>
        <InfoBox kind="key" title="写完以后怎样检查">
          计数的错误不容易看出来，最可靠的办法是<strong>对小数据手工列出所有方案</strong>，再与程序比较。数楼梯可以列到 <M>{'n=4'}</M>：<M>{'1111,\\ 112,\\ 121,\\ 211,\\ 22'}</M>，共 5 种，等于 <M>{'f[4]'}</M>。
          结果偏大，多半是同一方案算了两次；结果偏小，多半是漏了一类，或者边界应当填 1 却填了 0。
        </InfoBox>
        <InfoBox kind="key" title="边界 1 与 0 的含义">
          <M>{'f[0]=1'}</M> 表示「什么都不做」这一种方案；<strong>做不到</strong>的状态填 0，表示 0 种方案。
          <Link to="/part/a/variant" style={{ color: 'var(--accent-2)' }}>背包综合变形</Link>里「凑出某个数有多少种方法」用的也是同样的边界。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>用 <M>{'n=5'}</M> 走一遍，每步跨 1 或 2 级：</p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>边界。</b> <M>{'f[0]=1'}</M>，站着不动算 1 种；<M>{'f[1]=1'}</M>，只能跨 1 级。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>第 2、3 级。</b> <M>{'f[2]=f[1]+f[0]=1+1=2'}</M>（走法 <M>{'1{+}1'}</M> 与 <M>{'2'}</M>）；<M>{'f[3]=f[2]+f[1]=2+1=3'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>第 4 级。</b> <M>{'f[4]=f[3]+f[2]=3+2=5'}</M>：从第 3 级跨 1 级上来的有 3 种，从第 2 级跨 2 级上来的有 2 种。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>第 5 级。</b> <M>{'f[5]=f[4]+f[3]=5+3=8'}</M>，答案是 <strong>8</strong> 种。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示逐格计算 <M>{'f[i]'}</M>，并标出它由哪两格相加得到。可以改台阶数 <M>{'n'}</M>。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">动手看走法数的递推</h2>
        <StairCountDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">深化：整数划分，不计顺序的计数</h2>
        <div className="prose">
          <p>
            <strong>整数划分</strong>是把正整数 <M>{'n'}</M> 写成<strong>若干个正整数之和</strong>，不计顺序，<M>{'3{+}2'}</M> 与 <M>{'2{+}3'}</M> 算同一种。
            例如 <M>{'5'}</M> 有 <strong>7</strong> 种：<M>{'5;\\ 4{+}1;\\ 3{+}2;\\ 3{+}1{+}1;\\ 2{+}2{+}1;\\ 2{+}1{+}1{+}1;\\ 1{+}1{+}1{+}1{+}1'}</M>。
          </p>
          <p>
            如果照搬数楼梯的做法，按「最后一个数是几」分类，<M>{'3{+}2'}</M> 和 <M>{'2{+}3'}</M> 会各算一次。要让每种拆法只算一次，就规定一个固定的考虑次序：<strong>再加一维，限制能用的最大的数</strong>。
          </p>
          <p>
            设 <M>{'dp[i][j]'}</M> 表示<strong>把 <M>{'i'}</M> 拆成若干个正整数、每个数都不超过 <M>{'j'}</M> 的方案数</strong>。当 <M>{'i\\ge j'}</M> 时，按「有没有用到 <M>{'j'}</M>」分两类：
          </p>
          <MB>{'dp[i][j]=dp[i][j-1]+dp[i-j][j]'}</MB>
          <p>
            <strong>没有用到 <M>{'j'}</M></strong>：每个数都不超过 <M>{'j-1'}</M>，有 <M>{'dp[i][j-1]'}</M> 种。<strong>至少用了一个 <M>{'j'}</M></strong>：拿掉一个 <M>{'j'}</M>，
            剩下的 <M>{'i-j'}</M> 仍由不超过 <M>{'j'}</M> 的数组成，还可以再用 <M>{'j'}</M>，有 <M>{'dp[i-j][j]'}</M> 种。反过来，给 <M>{'i-j'}</M> 的每种拆法加上一个 <M>{'j'}</M>，就得到 <M>{'i'}</M> 的一种拆法，所以两边一一对应。
          </p>
          <p>
            当 <M>{'i<j'}</M> 时，<M>{'j'}</M> 太大用不上，<M>{'dp[i][j]=dp[i][j-1]'}</M>。边界 <M>{'dp[0][j]=1'}</M>：0 只有「一个数都不用」这一种拆法；<M>{'i>0'}</M> 时 <M>{'dp[i][0]=0'}</M>：没有数可用，拆不出来。
            按 <M>{'i'}</M>、<M>{'j'}</M> 从小到大计算，答案是 <M>{'dp[n][n]'}</M>，时间和空间都是 <M>{'O(n^2)'}</M>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/count/partition" label="整数划分二维转移：当前格由左邻与上方 i-j 行两个来源相加"><PartitionFigure /></Diagram>
          <figcaption className="figure__cap">
            dp[5][3]=5 由两格相加：左边的 dp[5][2]=3 是完全不用 3 的拆法，上方的 dp[2][3]=2 是先放一个 3、剩下 2 再拆的拆法。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            以 <M>{'i=5'}</M> 这一行为例，看能用的最大数逐渐放宽：<M>{'dp[5][1]=1'}</M>，只有全是 1 的拆法；<M>{'dp[5][2]=dp[5][1]+dp[3][2]=1+2=3'}</M>；<M>{'dp[5][3]=dp[5][2]+dp[2][3]=3+2=5'}</M>；
            <M>{'dp[5][4]=dp[5][3]+dp[1][4]=5+1=6'}</M>；<M>{'dp[5][5]=dp[5][4]+dp[0][5]=6+1=7'}</M>。最后一步多出来的 1 种，就是 5 自己单独成一份。
          </p>
        </div>
        <InfoBox kind="key" title="计顺序还是不计顺序，看循环的次序">
          把 <M>{'j'}</M> 这一维省掉，用一维数组 <M>{'f'}</M>，<M>{'f[0]=1'}</M>，每次做 <M>{'f[i]\\mathrel{+}=f[i-j]'}</M>。
          外层枚举<strong>可用的数 <M>{'j'}</M></strong>、内层让 <M>{'i'}</M> 从小到大，每种拆法只按一种次序生成，得到<strong>不计顺序</strong>的方案数，也就是整数划分。
          外层枚举<strong>总和 <M>{'i'}</M></strong>、内层枚举最后一个数 <M>{'j'}</M>，得到<strong>计顺序</strong>的方案数，也就是数楼梯。
          例如只用 1 和 2 凑 4：不计顺序有 3 种，计顺序有 5 种。
        </InfoBox>
        <InfoBox kind="warn" title="常见陷阱 · 方案数很大">
          方案数增长很快。以数楼梯为例，<M>{'\\texttt{long long}'}</M> 只能存到 <M>{'f[91]'}</M>，<M>{'f[5000]'}</M> 有 1045 位，要写<strong>高精度</strong>，用数组逐位存、逐位进位。
          如果题目要求<strong>取模</strong>：加法和乘法可以每步取模，两个数相乘前先转成 <M>{'\\texttt{long long}'}</M>；减法可能得到负数，要写成 <M>{'(a-b+\\text{MOD})\\bmod\\text{MOD}'}</M>。
          取模后的值不能再比较大小，也不能用「等于 0」判断有没有方案，因为方案数可能恰好是模数的倍数。
        </InfoBox>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示逐格填写 <M>{'dp[i][j]'}</M>：行是要拆的数 <M>{'i'}</M>，列是能用的最大的数 <M>{'j'}</M>，并标出每格的两个来源。<M>{'N=5'}</M> 时右下角是 <strong>7</strong>。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">动手看整数划分的填表过程</h2>
        <PartitionDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1255" name="数楼梯" src="洛谷原生" diff="普及-">
          <Field k="题意">
            一共 <M>{'n'}</M> 级楼梯，每步可跨 <strong>1 级或 2 级</strong>，求走到第 <M>{'n'}</M> 级的走法总数，<M>{'n\\le 5000'}</M>。
          </Field>
          <Field k="状态 · 转移">
            <M>{'f[i]'}</M> 是走到第 <M>{'i'}</M> 级的走法数，<M>{'f[i]=f[i-1]+f[i-2]'}</M>，<M>{'f[0]=f[1]=1'}</M>。
          </Field>
          <Field k="为什么选它">
            递推只有一行，难点在<strong>高精度加法</strong>：<M>{'f[5000]'}</M> 有 1045 位，<M>{'\\texttt{long long}'}</M> 放不下，也没有取模。
          </Field>
          <Field k="实现 · 复杂度">
            每个数用一个数组从个位开始存，第 0 格存位数，相加时逐位进位。时间 <M>{'O(n\\cdot L)'}</M>，<M>{'L'}</M> 是位数，逐位加法总共约 260 万次。整张表约 40 MB，也可以只留三个数组轮换使用。
          </Field>
          <Field k="参考代码（高精度斐波那契）">
            <CodeBlock code={CODE_P1255} luogu="P1255" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1077" name="[NOIP2012 普及组] 摆花" src="NOIP2012 普及" diff="普及/提高-">
          <Field k="题意">
            <M>{'n'}</M> 种花，第 <M>{'i'}</M> 种最多摆 <M>{'a_i'}</M> 盆，一共要摆<strong>恰好 <M>{'m'}</M> 盆</strong>，同种花没有区别，不同种的花按编号次序排列，求方案数 <M>{'\\bmod\\ 1000007'}</M>。
          </Field>
          <Field k="对应关系">
            这是<strong>每种物品件数有上限的计数背包</strong>。<M>{'f[i][j]'}</M> 是前 <M>{'i'}</M> 种花恰好摆 <M>{'j'}</M> 盆的方案数，<M>{'f[0][0]=1'}</M>，<M>{'j>0'}</M> 时 <M>{'f[0][j]=0'}</M>。花的次序固定，所以一个方案由每种各摆几盆唯一确定。
          </Field>
          <Field k="转移 · 复杂度">
            按第 <M>{'i'}</M> 种摆 <M>{'k'}</M> 盆分类，<M>{'k'}</M> 不同则方案不同：<M>{'f[i][j]=\\sum_{k=0}^{\\min(a_i,j)} f[i-1][j-k]'}</M>。直接计算是 <M>{'O(nm\\cdot\\max a_i)'}</M>，<M>{'n,m,a_i\\le 100'}</M>，约 100 万次。
          </Field>
          <Field k="优化到 O(nm)">
            相邻两格的求和范围只差两端，所以 <M>{'f[i][j]=f[i][j-1]+f[i-1][j]-f[i-1][j-a_i-1]'}</M>，下标为负的项当作 0。取模时减法后要加回模数。
          </Field>
          <Field k="参考代码（有界计数 + 取模）">
            <CodeBlock code={CODE_P1077} luogu="P1077" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P2401" name="不等数列" src="洛谷原生" diff="普及+/提高">
          <Field k="题意">
            把 <M>{'1\\sim n'}</M> 填成一个排列，在相邻两数间填 <M>{'<'}</M> 或 <M>{'>'}</M>，求恰好有 <M>{'k'}</M> 个 <M>{'<'}</M> 的排列数 <M>{'\\bmod\\ 2015'}</M>。
          </Field>
          <Field k="为什么选它">
            练习<strong>逐个插入</strong>来数排列。从 <M>{'1\\sim i-1'}</M> 的排列得到 <M>{'1\\sim i'}</M> 的排列，只需决定最大的数 <M>{'i'}</M> 插在哪里；拿掉 <M>{'i'}</M> 又能唯一还原，所以每个排列恰好算一次。
          </Field>
          <Field k="转移">
            设 <M>{'dp[i][j]'}</M> 是 <M>{'1\\sim i'}</M> 的排列中恰有 <M>{'j'}</M> 个 <M>{'<'}</M> 的个数。<M>{'i'}</M> 比其他数都大，插入后左边必是 <M>{'<'}</M>，右边必是 <M>{'>'}</M>。
            插在<strong>最前面</strong>，或插进原有的一个 <M>{'<'}</M> 处，<M>{'<'}</M> 的个数<strong>不变</strong>，这样的位置有 <M>{'j+1'}</M> 个。
            插在<strong>末尾</strong>，或插进原有的一个 <M>{'>'}</M> 处，<M>{'<'}</M> <strong>多一个</strong>；原来有 <M>{'j-1'}</M> 个 <M>{'<'}</M> 时，<M>{'>'}</M> 有 <M>{'i-1-j'}</M> 个，加上末尾共 <M>{'i-j'}</M> 个位置。
          </Field>
          <Field k="公式 · 复杂度">
            <M>{'dp[i][j]=dp[i-1][j]\\cdot(j+1)+dp[i-1][j-1]\\cdot(i-j)'}</M>，边界 <M>{'dp[1][0]=1'}</M>，答案 <M>{'dp[n][k]'}</M>，时间、空间 <M>{'O(n^2)'}</M>。
            可以用 <M>{'n=3'}</M> 检验：<M>{'j=0,1,2'}</M> 时分别是 <M>{'1,4,1'}</M>，合计 <M>{'3!=6'}</M>。
          </Field>
          <Field k="参考代码（逐个插入 · 排列计数）">
            <CodeBlock code={CODE_P2401} luogu="P2401" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P2513"
          name="[HAOI2009] 逆序对数列"
          hint="设 dp[i][j] 为 1 到 i 的排列中恰有 j 个逆序对的个数。把最大的数 i 插进去，它后面有 t 个数，就多出 t 个逆序对，t 从 0 到 i−1，所以 dp[i][j] 等于 dp[i−1][j−t] 对所有 t 求和。用前缀和把这个求和降到 O(1)，总时间 O(nk)。注意题目要求取模，减法后要加回模数。"
        />
        <Exercise
          pid="P1057"
          name="[NOIP2008 普及组] 传球游戏"
          hint="f[i][j] 是传 i 次后球在第 j 人手里的方案数。按「上一次在谁手里」分类，只能是左右两个邻居，所以是两项相加；第 1 人和第 n 人相邻，要特别处理。边界 f[0][1]=1，答案 f[m][1]。"
        />
        <Exercise
          pid="P2404"
          name="自然数的拆分问题"
          hint="这题要输出每一种拆法，所以用 DFS：每次选的数不小于上一个，就不会重复，也正好按字典序输出。题目要求每个数都小于 n，不能只写 n 自己，所以拆法的个数是 dp[n][n−1]，可以用它检查输出的行数。"
        />
      </section>

    </>
  )
}
