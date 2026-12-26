import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import MatrixPowerDemo from '../../components/demos/matrix/MatrixPowerDemo'
import MatrixBuildDemo from '../../components/demos/matrix/MatrixBuildDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { RecurExplodeFigure, VecMatFigure, FastPowFigure, BuildRowsFigure } from './MatrixPowerArt'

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

const CODE_P1962 = `
#include <iostream>
using namespace std;

typedef long long ll;
const ll MOD = 1000000007;

struct Mat
{
    ll a[2][2];
};

// 矩阵乘法：c[i][j] = Σ x[i][k] * y[k][j]
Mat mul(const Mat &x, const Mat &y)
{
    Mat c = {};
    for (int i = 0; i < 2; i++)
    {
        for (int j = 0; j < 2; j++)
        {
            for (int k = 0; k < 2; k++)
            {
                // 两个小于 MOD 的数相乘约为 10^18，long long 放得下，加完立刻取模
                c.a[i][j] = (c.a[i][j] + x.a[i][k] * y.a[k][j]) % MOD;
            }
        }
    }
    return c;
}

// 矩阵快速幂：求 base 的 n 次方
Mat power(Mat base, ll n)
{
    Mat res = {{{1, 0}, {0, 1}}};       // 单位矩阵，相当于数的 1
    while (n > 0)
    {
        if (n & 1)                      // 当前二进制位是 1，乘进结果
        {
            res = mul(res, base);
        }
        base = mul(base, base);         // 平方，得到下一位对应的幂
        n >>= 1;
    }
    return res;
}

int main()
{
    ll n;
    cin >> n;
    Mat M = {{{1, 1}, {1, 0}}};
    Mat r = power(M, n - 1);            // M 的 n-1 次方，左上角是 F(n)
    cout << r.a[0][0] << endl;          // n=1 时是单位矩阵，左上角 1 也正确
    return 0;
}
// TAG: 矩阵DP 矩阵快速幂 斐波那契 取模`

const CODE_P3390 = `
#include <iostream>
using namespace std;

typedef long long ll;
const ll MOD = 1000000007;

int n;                                   // 矩阵的阶数

struct Mat
{
    ll a[105][105];
};

Mat A, res;

// n×n 矩阵乘法，O(n^3)
Mat mul(const Mat &x, const Mat &y)
{
    Mat c = {};
    for (int i = 1; i <= n; i++)
    {
        for (int j = 1; j <= n; j++)
        {
            for (int k = 1; k <= n; k++)
            {
                c.a[i][j] = (c.a[i][j] + x.a[i][k] * y.a[k][j]) % MOD;
            }
        }
    }
    return c;
}

int main()
{
    ll k;
    cin >> n >> k;
    for (int i = 1; i <= n; i++)
    {
        for (int j = 1; j <= n; j++)
        {
            cin >> A.a[i][j];
            A.a[i][j] = (A.a[i][j] % MOD + MOD) % MOD;    // 元素可能为负，先化成非负
        }
        res.a[i][i] = 1;                 // res 从单位矩阵开始，k=0 时直接输出它
    }

    while (k > 0)                        // 快速幂，指数到 10^12，要用 long long
    {
        if (k & 1)
        {
            res = mul(res, A);
        }
        A = mul(A, A);
        k >>= 1;
    }

    for (int i = 1; i <= n; i++)
    {
        for (int j = 1; j <= n; j++)
        {
            cout << res.a[i][j] << " \\n"[j == n];
        }
    }
    return 0;
}
// TAG: 矩阵DP 矩阵快速幂 模板`

const CODE_P1939 = `
#include <iostream>
using namespace std;

typedef long long ll;
const ll MOD = 1000000007;

struct Mat
{
    ll a[3][3];
};

Mat mul(const Mat &x, const Mat &y)
{
    Mat c = {};
    for (int i = 0; i < 3; i++)
    {
        for (int j = 0; j < 3; j++)
        {
            for (int k = 0; k < 3; k++)
            {
                c.a[i][j] = (c.a[i][j] + x.a[i][k] * y.a[k][j]) % MOD;
            }
        }
    }
    return c;
}

Mat power(Mat base, ll n)
{
    Mat res = {{{1, 0, 0}, {0, 1, 0}, {0, 0, 1}}};    // 单位矩阵
    while (n > 0)
    {
        if (n & 1)
        {
            res = mul(res, base);
        }
        base = mul(base, base);
        n >>= 1;
    }
    return res;
}

int main()
{
    int T;
    cin >> T;
    // 状态竖着写成 (a[x-1], a[x-2], a[x-3])，第一行放递推系数，其余两行是位移
    Mat M = {{{1, 0, 1}, {1, 0, 0}, {0, 1, 0}}};
    while (T--)
    {
        ll n;
        cin >> n;
        if (n <= 3)                       // 前三项都是 1
        {
            cout << 1 << endl;
            continue;
        }
        Mat r = power(M, n - 3);          // 从 (a[3], a[2], a[1]) 出发，前进 n-3 步
        // 初始三项都是 1，所以 a[n] 等于第一行三个数的和
        cout << (r.a[0][0] + r.a[0][1] + r.a[0][2]) % MOD << endl;
    }
    return 0;
}
// TAG: 矩阵DP 矩阵加速 自构转移矩阵 取模`

export default function MatrixPower() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">项数太大，不能逐项递推</h2>
        <div className="prose">
          <p>
            斐波那契数列：<M>{'F(1)=F(2)=1'}</M>，之后 <M>{'F(n)=F(n-1)+F(n-2)'}</M>。<M>{'n'}</M> 不大时，用 <M>{'O(n)'}</M> 的循环逐项相加就行，和 <Link to="/part/b/count" style={{ color: 'var(--accent-2)' }}>B 部分计数 DP</Link> 里数楼梯的做法一样。
          </p>
          <p>
            例题 P1962 的 <M>{'n'}</M> 可以接近 <M>{'2^{63}\\approx9.2\\times10^{18}'}</M>，也就是九百多亿亿。每秒算 <M>{'10^9'}</M> 项，也要将近 300 年。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="d/matpow/explode" label="线性递推逐项计算，n 极大时超时"><RecurExplodeFigure /></Diagram>
          <figcaption className="figure__cap">
            逐项递推每次只前进一格。n 接近 2⁶³ 时，不可能一格一格走到。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            要变快，就要<strong>一次跨过很多项</strong>。斐波那契的递推是<strong>线性</strong>的：新的一项等于前面几项各乘一个固定的数再相加。这样的一步可以写成乘以一个固定的矩阵，走 <M>{'n'}</M> 步就是乘 <M>{'n'}</M> 次，也就是矩阵的 <M>{'n'}</M> 次幂。求幂有<strong>快速幂</strong>，只要 <M>{'O(\\log n)'}</M> 次乘法。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">把一步递推写成矩阵乘法</h2>
        <div className="prose">
          <p>
            <strong>矩阵乘法</strong>：<M>{'C=AB'}</M> 的第 <M>{'i'}</M> 行第 <M>{'j'}</M> 列，等于 <M>{'A'}</M> 的第 <M>{'i'}</M> 行与 <M>{'B'}</M> 的第 <M>{'j'}</M> 列对应相乘再相加，<M>{'C_{ij}=\\sum_t A_{it}B_{tj}'}</M>。
          </p>
          <p>
            斐波那契的新项只用到前两项，所以把相邻两项放在一起作为<strong>状态向量</strong> <M>{'[\\,F(n-1),\\ F(n-2)\\,]'}</M>。要找一个固定的矩阵 <M>{'M'}</M>，乘一次就前进一项：
          </p>
          <MB>{'[\\,F(n),\\ F(n-1)\\,]=[\\,F(n-1),\\ F(n-2)\\,]\\cdot M'}</MB>
        </div>
        <figure className="figure">
          <Diagram id="d/matpow/step" label="状态向量乘以转移矩阵得到下一状态向量"><VecMatFigure /></Diagram>
          <figcaption className="figure__cap">
            第一列把旧的两项相加，得到 F(n)；第二列把 F(n−1) 原样搬过来。乘一次，就前进一项。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            逐列决定 <M>{'M'}</M>：新状态的第一个数是 <M>{'1\\cdot F(n-1)+1\\cdot F(n-2)'}</M>，所以第一列是 <M>{'1,1'}</M>；第二个数是 <M>{'1\\cdot F(n-1)+0\\cdot F(n-2)'}</M>，所以第二列是 <M>{'1,0'}</M>。
          </p>
          <MB>{'M=\\begin{bmatrix}1 & 1\\\\ 1 & 0\\end{bmatrix}'}</MB>
          <p>
            <strong>为什么可以先算矩阵的幂？</strong>从 <M>{'[\\,F(2),F(1)\\,]=[\\,1,1\\,]'}</M> 出发走 <M>{'k'}</M> 步，是依次右乘 <M>{'k'}</M> 个 <M>{'M'}</M>。矩阵乘法满足<strong>结合律</strong>：<M>{'(AB)C'}</M> 和 <M>{'A(BC)'}</M> 的每个元素，展开后都是同一批乘积 <M>{'A_{ip}B_{pq}C_{qj}'}</M> 的和。所以可以先把 <M>{'k'}</M> 个 <M>{'M'}</M> 乘在一起，再与向量相乘：
          </p>
          <MB>{'[\\,F(k+2),\\ F(k+1)\\,]=[\\,1,\\ 1\\,]\\cdot M^{k}'}</MB>
          <p>
            斐波那契还有一个更直接的式子。约定 <M>{'F(0)=0'}</M>，则对 <M>{'k\\ge1'}</M>：
          </p>
          <MB>{'M^{k}=\\begin{bmatrix}F(k+1) & F(k)\\\\ F(k) & F(k-1)\\end{bmatrix}'}</MB>
          <p>
            <M>{'k=1'}</M> 时就是 <M>{'M'}</M>。再右乘一个 <M>{'M'}</M>，每行的两个数相加后放到前面，原来的第一个数移到后面，正好变成 <M>{'k+1'}</M> 的样子，所以对所有 <M>{'k'}</M> 成立。于是 <M>{'M^{n-1}'}</M> 的左上角就是 <M>{'F(n)'}</M>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">快速幂：按二进制位相乘</h2>
        <div className="prose">
          <p>
            逐个连乘求 <M>{'M^n'}</M>，仍要 <M>{'n-1'}</M> 次乘法。<strong>快速幂</strong>把指数拆成二进制。例如 <M>{'13=1101_2=8+4+1'}</M>，所以
          </p>
          <MB>{'M^{13}=M^{8}\\cdot M^{4}\\cdot M^{1}'}</MB>
          <p>
            <M>{'M,M^2,M^4,M^8,\\dots'}</M> 中，每一个都是前一个的<strong>平方</strong>。一边平方，一边看 <M>{'n'}</M> 的二进制位，是 1 就把当前的幂乘进结果。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="d/matpow/square" label="矩阵快速幂：倍增平方序列按二进制位选取相乘"><FastPowFigure /></Diagram>
          <figcaption className="figure__cap">
            13 的二进制是 1101，从低位数起，第 0、2、3 位是 1，挑出 M、M⁴、M⁸ 相乘，得到 M¹³。
          </figcaption>
        </figure>
        <div className="prose">
          <pre className="mono" style={preMono}>
{`res = 单位矩阵 I
while n > 0:
  if n 是奇数:
    res = res × base
  base = base × base
  n = n / 2（向下取整）
return res`}
          </pre>
          <p>
            <strong>单位矩阵</strong> <M>{'I'}</M> 的主对角线全是 1，其余是 0，任何矩阵乘它都不变，相当于数里的 1。
          </p>
          <p>
            <strong>为什么正确？</strong>每轮循环前后，<M>{'res\\times base^{\\,n}'}</M> 始终等于要求的幂。<M>{'n'}</M> 是偶数时，<M>{'base^{\\,n}=(base^2)^{n/2}'}</M>；<M>{'n'}</M> 是奇数时，先分出一个 <M>{'base'}</M> 乘进 <M>{'res'}</M>，剩下的指数是偶数。最后 <M>{'n=0'}</M>，<M>{'res'}</M> 就是答案。
            矩阵乘法一般不能交换顺序，但这里相乘的都是同一个矩阵的幂，顺序不影响结果。
          </p>
          <p>
            <strong>代价。</strong>循环 <M>{'\\lfloor\\log_2 n\\rfloor+1'}</M> 轮，每轮最多两次矩阵乘法。<M>{'k\\times k'}</M> 的矩阵相乘要 <M>{'O(k^3)'}</M>，总时间 <strong><M>{'O(k^3\\log n)'}</M></strong>，空间 <M>{'O(k^2)'}</M>。斐波那契 <M>{'k=2'}</M>，<M>{'n'}</M> 接近 <M>{'2^{63}'}</M> 时最多 63 轮，126 次 <M>{'2\\times2'}</M> 的乘法。
          </p>
        </div>
        <InfoBox kind="warn" title="取模与溢出">
          项的大小随 <M>{'n'}</M> 指数增长，所以每次乘法后都要取模。取模不影响结果，因为先取模再加、再乘，余数不变。两个小于 <M>{'10^9+7'}</M> 的数相乘约为 <M>{'10^{18}'}</M>，<M>{'\\texttt{long long}'}</M> 能放下；用 <M>{'\\texttt{int}'}</M> 相乘会溢出。如果模数接近 <M>{'10^{16}'}</M>，乘积连 <M>{'\\texttt{long long}'}</M> 也放不下，要用 <M>{'\\texttt{\\_\\_int128}'}</M>。
        </InfoBox>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示从最低位开始逐位处理。改动指数 <M>{'n'}</M>，看哪些幂被乘进结果，以及总共做了几次矩阵乘法。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看 Mⁿ 逐位乘出来</h2>
        <MatrixPowerDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">换一个递推：自己构造转移矩阵</h2>
        <div className="prose">
          <p>
            看例题 P1939 的递推：<M>{'a[x]=a[x-1]+a[x-3]'}</M>，<M>{'a[1]=a[2]=a[3]=1'}</M>。它跳过了 <M>{'a[x-2]'}</M>。
          </p>
          <p>
            <strong>第一步，定状态。</strong>最远用到 <M>{'a[x-3]'}</M>，状态要有最近的三项：<M>{'a[x-1],a[x-2],a[x-3]'}</M>。<M>{'a[x-2]'}</M> 这一步没有用到，也不能丢：求下一项 <M>{'a[x+1]=a[x]+a[x-2]'}</M> 时就要用它。
          </p>
          <p>
            <strong>第二步，逐行写系数。</strong>项数一多，把状态<strong>竖着写</strong>、放在矩阵<strong>右边</strong>更方便，这样矩阵的每一行就对应新状态的一个数：
          </p>
          <MB>{'\\begin{bmatrix}a[x]\\\\ a[x-1]\\\\ a[x-2]\\end{bmatrix}=\\begin{bmatrix}1 & 0 & 1\\\\ 1 & 0 & 0\\\\ 0 & 1 & 0\\end{bmatrix}\\begin{bmatrix}a[x-1]\\\\ a[x-2]\\\\ a[x-3]\\end{bmatrix}'}</MB>
        </div>
        <figure className="figure">
          <Diagram id="d/matpow/rows" label="从 a[x]=a[x-1]+a[x-3] 构造 3x3 转移矩阵"><BuildRowsFigure /></Diagram>
          <figcaption className="figure__cap">
            第一行是递推系数 1、0、1，算出 a[x]。后两行各只有一个 1，把旧的 a[x−1]、a[x−2] 往下移一格。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>一般情形。</strong>递推 <M>{'a[x]=c_1a[x-1]+c_2a[x-2]+\\cdots+c_ka[x-k]'}</M> 对应 <M>{'k\\times k'}</M> 的矩阵：第一行是 <M>{'c_1,c_2,\\dots,c_k'}</M>，第 <M>{'r'}</M> 行（<M>{'r\\ge2'}</M>）只有第 <M>{'r-1'}</M> 列是 1，叫作<strong>位移行</strong>。这种矩阵称为<strong>友矩阵</strong>。
          </p>
          <p>
            <strong>横写与竖写。</strong>前面的斐波那契把状态横着写、放在左边，系数在第一<strong>列</strong>；现在竖着写、放在右边，系数在第一<strong>行</strong>。两种写法的矩阵互为<strong>转置</strong>，即行与列对调，结果一样。斐波那契的 <M>{'M'}</M> 转置后不变，所以看不出区别；阶数更高时，混用就会算错。
          </p>
          <p>
            <strong>递推式里有常数项。</strong>例如 <M>{'a[x]=a[x-1]+a[x-2]+c'}</M>，在状态里多放一个永远是 1 的数：
          </p>
          <MB>{'\\begin{bmatrix}a[x]\\\\ a[x-1]\\\\ 1\\end{bmatrix}=\\begin{bmatrix}1 & 1 & c\\\\ 1 & 0 & 0\\\\ 0 & 0 & 1\\end{bmatrix}\\begin{bmatrix}a[x-1]\\\\ a[x-2]\\\\ 1\\end{bmatrix}'}</MB>
        </div>
        <InfoBox kind="warn" title="指数是走的步数，不是第几项">
          已知前 <M>{'k'}</M> 项，初始状态里最新的一项是 <M>{'a[k]'}</M>，走到 <M>{'a[x]'}</M> 要 <M>{'x-k'}</M> 步，所以指数是 <M>{'x-k'}</M>。例题 P1939 是 <M>{'M^{n-3}'}</M>。<M>{'x\\le k'}</M> 时直接输出已知的项，否则指数为负，循环一次都不执行，结果往往是错的。写完后，用 <M>{'x=k+1'}</M> 手算一次，就能查出差一的错误。
        </InfoBox>
        <div className="prose">
          <p>
            <strong>什么时候不能用？</strong>矩阵在每一步都必须相同。<M>{'a[x]=x\\cdot a[x-1]'}</M> 的系数随 <M>{'x'}</M> 变化，<M>{'a[x]=a[x-1]\\cdot a[x-2]'}</M> 不是线性的，都不能直接套用。
            另外，<M>{'k'}</M> 很大而 <M>{'n'}</M> 不大时，逐项递推的 <M>{'O(nk)'}</M> 反而比 <M>{'O(k^3\\log n)'}</M> 快。
          </p>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          在下面的演示里点矩阵的任意一行，看它用到哪些旧项。改动递推系数，矩阵的大小和内容会一起变。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看递推系数怎样变成矩阵</h2>
        <MatrixBuildDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1962" name="斐波那契数列" src="洛谷原生" diff="普及+/提高">
          <Field k="题意">
            求斐波那契数列第 <M>{'n'}</M> 项除以 <M>{'10^9+7'}</M> 的余数，<M>{'F(1)=F(2)=1'}</M>，<M>{'1\\le n<2^{63}'}</M>。
          </Field>
          <Field k="对应关系">
            <M>{'M=\\begin{bmatrix}1&1\\\\1&0\\end{bmatrix}'}</M>，答案是 <M>{'M^{n-1}'}</M> 的左上角。<M>{'n=1'}</M> 时指数是 0，得到单位矩阵，左上角是 1，不用特判。
          </Field>
          <Field k="复杂度">
            每次矩阵乘法只有 8 次数的乘法，总时间 <M>{'O(\\log n)'}</M>。
          </Field>
          <Field k="参考代码（2×2 矩阵快速幂）">
            <CodeBlock code={CODE_P1962} luogu="P1962" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P3390" name="【模板】矩阵快速幂" src="洛谷原生" diff="普及+/提高">
          <Field k="题意">
            给 <M>{'n\\times n'}</M> 的矩阵 <M>{'A'}</M> 和指数 <M>{'k'}</M>（<M>{'n\\le100'}</M>，<M>{'0\\le k\\le10^{12}'}</M>），求 <M>{'A^k'}</M> 的每个元素除以 <M>{'10^9+7'}</M> 的余数。
          </Field>
          <Field k="注意">
            指数要用 <M>{'\\texttt{long long}'}</M>。元素可能是负数，C++ 对负数取模的结果也可能是负数，所以读入时先化成非负。<M>{'k=0'}</M> 时答案是单位矩阵。
          </Field>
          <Field k="复杂度">
            时间 <M>{'O(n^3\\log k)'}</M>：最多 40 轮，每轮至多两次 <M>{'10^6'}</M> 级别的矩阵乘法，约 <M>{'8\\times10^7'}</M> 次运算。
          </Field>
          <Field k="参考代码（通用 n×n 快速幂）">
            <CodeBlock code={CODE_P3390} luogu="P3390" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1939" name="【模板】矩阵加速（数列）" src="洛谷原生" diff="普及+/提高">
          <Field k="题意">
            <M>{'a[1]=a[2]=a[3]=1'}</M>，<M>{'x\\ge4'}</M> 时 <M>{'a[x]=a[x-1]+a[x-3]'}</M>。有 <M>{'T\\le100'}</M> 组询问，每组求 <M>{'a[n]'}</M> 除以 <M>{'10^9+7'}</M> 的余数，<M>{'n\\le2\\times10^9'}</M>。
          </Field>
          <Field k="对应关系">
            用上一节构造的 <M>{'3\\times3'}</M> 矩阵。<M>{'n\\le3'}</M> 直接输出 1；否则求 <M>{'M^{n-3}'}</M>，乘以竖着写的初始状态 <M>{'(a[3],a[2],a[1])'}</M>。三项都是 1，所以答案就是第一行三个数的和。
          </Field>
          <Field k="复杂度">
            每组 <M>{'O(3^3\\log n)'}</M>，共 <M>{'O(T\\cdot3^3\\log n)'}</M>。
          </Field>
          <Field k="参考代码（自己构造 3×3 矩阵）">
            <CodeBlock code={CODE_P1939} luogu="P1939" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P2233"
          name="[HNOI2002] 公交车路线"
          hint="8 个车站排成环，每次走到相邻的一站。设 A 为邻接矩阵，能一步走到就记 1，那么 A 的 n 次方的第 i 行第 j 列，就是从 i 恰好走 n 步到 j 的走法数。题目要求到达终点就停止，所以先删去从终点出去的边，再求幂。"
        />
        <Exercise
          pid="P4159"
          name="[SCOI2009] 迷路"
          hint="走一条边要花 1 到 9 的时间。把每个点拆成 9 个，连成一条链，权为 w 的边改为从链上第 w 个点连到目标点，每条新边都恰好花 1 个单位时间。然后对最多 90×90 的邻接矩阵求 T 次方，结果对 2009 取模。"
        />
        <Exercise
          pid="P1707"
          name="刷题比赛"
          hint="三个数列互相影响。把每个数列的最近两项，连同 k 的平方、k、1 和两个指数项放进同一个状态，共 11 个数，再逐行写出转移矩阵。模数最大到 10 的 16 次方，两数相乘会超过 long long，要用 __int128 或逐位累加的乘法。"
        />
      </section>

    </>
  )
}
