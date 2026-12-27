import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import SubsetEnumDemo from '../../components/demos/bitmask/SubsetEnumDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { BitLattice, SubsetEnumFigure, CountVariantFigure } from './BitArt'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'

const CODE_SUBSET = `
// 把 n 个元素分成若干组，cost[T] 是把集合 T 作为一组的代价，求最小总代价
f[0] = 0;
for (int S = 1; S < (1 << n); S++)
{
    f[S] = INF;
    int low = S & -S;                       // S 里编号最小的元素
    for (int T = S; T; T = (T - 1) & S)     // ★T 取遍 S 的每个非空子集
    {
        if (!(T & low)) continue;           // 规定 T 是含 low 的那一组，不重复
        f[S] = min(f[S], f[S ^ T] + cost[T]);   // T 含于 S，S ^ T 就是剩下的元素
    }
}

// 「宝藏」枚举的是补集的子集：rest = full ^ S
// for (int sub = rest; sub; sub = (sub - 1) & rest) ...`

const CODE_P4163 = `
#include <iostream>
#include <string>
#include <cstring>
#include <algorithm>
using namespace std;

int T;
int f[1 << 10][1000];            // f[mask][r]：用掉的数位为 mask、拼出的数模 d 余 r

int main()
{
    cin >> T;
    while (T--)
    {
        string s;
        int d;
        cin >> s >> d;
        sort(s.begin(), s.end());           // ★先排序，相同的数字才会挨在一起
        int n = s.size();

        memset(f, 0, sizeof f);
        f[0][0] = 1;                        // 一位都没放，余数 0

        for (int mask = 0; mask < (1 << n); mask++)
            for (int r = 0; r < d; r++)
            {
                if (f[mask][r] == 0) continue;
                for (int i = 0; i < n; i++)
                {
                    if (mask >> i & 1) continue;        // 第 i 个数字已用
                    // ★去重：相同的数字必须从左到右依次用
                    if (i > 0 && s[i] == s[i - 1] && !(mask >> (i - 1) & 1))
                        continue;
                    int nr = (r * 10 + s[i] - '0') % d; // 末尾追加一位
                    f[mask | (1 << i)][nr] += f[mask][r];
                }
            }

        cout << f[(1 << n) - 1][0] << endl; // 数字全用完，且能被 d 整除
    }
    return 0;
}`

export default function BitSubset() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">当转移要「把集合劈成两半」</h2>
        <div className="prose">
          <p>
            前几课的转移，大多是往集合里<strong>加一个元素或一批元素</strong>。还有一类问题，要把集合 <M>{'S'}</M> <strong>拆成两部分</strong>。例如把 <M>{'n'}</M> 个任务分给若干天，每天做一批，<M>{'cost[T]'}</M> 是一天内做完集合 <M>{'T'}</M> 的代价。设 <M>{'f[S]'}</M> 为做完 <M>{'S'}</M> 的最小总代价，就要枚举最后一天做的那一批 <M>{'T'}</M>：
          </p>
          <MB>{'f[S]=\\min_{\\varnothing\\ne T\\subseteq S}\\big(f[S\\setminus T]+cost[T]\\big),\\qquad f[\\varnothing]=0'}</MB>
          <p>
            <M>{'S\\setminus T'}</M> 作为整数比 <M>{'S'}</M> 小，所以按 <M>{'S'}</M> 从小到大算即可。问题是怎么枚举 <M>{'T'}</M>。对每个 <M>{'S'}</M> 都把 <M>{'0'}</M> 到 <M>{'2^n-1'}</M> 扫一遍，再检查是不是子集，总共要 <M>{'4^n'}</M> 步，其中大部分都不是子集。
          </p>
          <p>
            如果<strong>只访问真正的子集</strong>，总数只有 <M>{'3^n'}</M>。看每个元素在一对 <M>{'(S,T)'}</M>（<M>{'T\\subseteq S'}</M>）里的去向：在 <M>{'T'}</M> 里，在 <M>{'S'}</M> 里但不在 <M>{'T'}</M> 里，或者不在 <M>{'S'}</M> 里。三选一，<M>{'n'}</M> 个元素互不影响，所以恰有 <M>{'3^n'}</M> 对。也可以按 <M>{'S'}</M> 的大小相加，用二项式定理得到同样的结果：
          </p>
          <MB>{'\\sum_{S}2^{|S|}=\\sum_{k=0}^{n}\\binom{n}{k}2^k=(1+2)^n=3^n'}</MB>
        </div>
        <figure className="figure">
          <Diagram id="g/subset/hops" label="母集 1011 的七个子集由大到小，不属于它的数被跨过"><SubsetEnumFigure /></Diagram>
          <figcaption className="figure__cap">母集 S = 1011 的 7 个非空子集，由大到小是 11、10、9、8、3、2、1。中间的 7、6、5、4 都含有第 2 位，不是 S 的子集，被一步跨过。</figcaption>
        </figure>
        <div className="prose">
          <p>
            只访问子集的写法是一行循环：
          </p>
          <MB>{'\\texttt{for (int T = S; T; T = (T - 1) \\& S)}'}</MB>
          <p>
            它从 <M>{'T=S'}</M> 开始，每次令 <M>{'T\\leftarrow(T-1)\\ \\&\\ S'}</M>，到 <M>{'0'}</M> 停止。下一节说明它为什么不重不漏。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">读懂 (T−1)&S：为什么不重不漏</h2>
        <div className="prose">
          <p>先看 <M>{'S=1011'}</M>。子集只能在第 0、1、3 位上取值，第 2 位恒为 <M>{'0'}</M>（位从 0 数起，第 0 位写在最右边）：</p>
        </div>
        <figure className="figure">
          <Diagram id="g/subset/mother" label="第 0、1、3 位可以选，第 2 位锁住"><BitLattice bits={[1, 1, 0, 1]} highlight={[0, 1, 3]} showBinary={false} /></Diagram>
          <figcaption className="figure__cap">母集 S = 1011：第 0、1、3 位可以取 0 或 1；第 2 位不在 S 里，任何子集的这一位都是 0。</figcaption>
        </figure>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>从 T = S 起步。</b><M>{'T=1011'}</M> 是最大的子集，也就是 <M>{'S'}</M> 自己。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>没有跨越的几步。</b><M>{'1011-1=1010'}</M>，<M>{'1010\\ \\&\\ 1011=1010'}</M>。同样得到 <M>{'1001'}</M> 和 <M>{'1000'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>跨过非子集的一步。</b><M>{'1000-1=0111'}</M>，它含有第 2 位，不是子集。<M>{'0111\\ \\&\\ 1011=0011'}</M>，一步跨过 <M>{'0111,0110,0101,0100'}</M> 四个数。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>走到 0 停止。</b>再得到 <M>{'0010,0001'}</M>，然后是 <M>{'0'}</M>。一共访问了 <M>{'2^3-1=7'}</M> 个非空子集。
            </div>
          </div>
        </div>
        <div className="prose">
          <p>
            <strong>证明。</strong>只要说明：<M>{'(T-1)\\ \\&\\ S'}</M> 正好是<strong>比 <M>{'T'}</M> 小的子集里最大的那个</strong>。这样，从最大的子集开始，一路走到「下一个」，每个子集就恰好经过一次。
          </p>
          <p>
            设 <M>{'T'}</M> 最低的 1 在第 <M>{'b'}</M> 位。减 1 之后，高于 <M>{'b'}</M> 的位不变，第 <M>{'b'}</M> 位变成 0，低于 <M>{'b'}</M> 的位全变成 1。再与 <M>{'S'}</M> 按位与：高位本来就在 <M>{'S'}</M> 里，不变；低位留下 <M>{'S'}</M> 有的所有位。记结果为 <M>{'T\''}</M>，显然 <M>{'T\''}</M> 是子集，且 <M>{'T\'<T'}</M>。
          </p>
          <p>
            再取任意一个比 <M>{'T'}</M> 小的子集 <M>{'U'}</M>，看 <M>{'U'}</M> 与 <M>{'T'}</M> 不同的最高位，那一位上 <M>{'T'}</M> 是 1、<M>{'U'}</M> 是 0，所以它不低于 <M>{'b'}</M>。如果它高于 <M>{'b'}</M>，<M>{'T\''}</M> 在那一位仍是 1，于是 <M>{'U<T\''}</M>。如果它就是 <M>{'b'}</M>，<M>{'U'}</M> 与 <M>{'T\''}</M> 在第 <M>{'b'}</M> 位及以上都相同；低于 <M>{'b'}</M> 的位上，<M>{'T\''}</M> 已经取满了 <M>{'S'}</M> 的每一位，于是 <M>{'U\\le T\''}</M>。所以没有子集夹在 <M>{'T\''}</M> 与 <M>{'T'}</M> 之间。
          </p>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          在下面的演示里<strong>自己拼一个母集 <M>{'S'}</M></strong>，再一步步执行 <code>T = (T - 1) &amp; S</code>，看它每次落在哪个子集。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">亲手跑一遍子集枚举</h2>
        <SubsetEnumDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">在划分问题里用它：先固定一个元素</h2>
        <div className="prose">
          <p>
            回到开头的分组问题。如果各组没有先后，「先分出 <M>{'\\{0\\}'}</M> 再分出 <M>{'\\{1,2\\}'}</M>」和反过来是<strong>同一种分法</strong>，会被枚举两次。求最小值时只是浪费，求方案数时答案就错了。
          </p>
          <p>
            办法是规定：每次分出的那一组，必须含有 <M>{'S'}</M> 里<strong>编号最小的元素</strong>。这个元素总要属于某一组，而且只属于一组，所以每种分法恰好被枚举一次，既不漏也不重。这和上一课「先处理编号最小的空缺」是同一个想法。代码里用 <code>S &amp; -S</code> 取出最低的 1。
          </p>
          <p>
            「宝藏」（P3959）是另一种用法：<M>{'S'}</M> 是已经连通的点，下一层要接上的点来自 <M>{'S'}</M> 的<strong>补集</strong>，所以枚举的是补集 <M>{'rest'}</M> 的非空子集。每个元素在 <M>{'S'}</M> 里、在新接上的一批里、或者都不在，仍是三选一，每一层最多 <M>{'3^n'}</M> 对。
          </p>
        </div>
        <InfoBox kind="key" title="3ⁿ 能算多大">
          <M>{'3^{12}\\approx 5.3\\times10^5'}</M>，<M>{'3^{16}\\approx 4.3\\times10^7'}</M>，<M>{'3^{18}\\approx 3.9\\times10^8'}</M>，<M>{'3^{20}\\approx 3.5\\times10^9'}</M>。所以枚举子集的 DP 通常配 <M>{'n\\le 16'}</M> 左右，比 <M>{'2^n\\cdot n'}</M> 的 DP 能处理的元素少几个；空间仍是 <M>{'O(2^n)'}</M>。如果只是要对每个 <M>{'S'}</M> 求「所有子集的值之和」，不必枚举子集，逐位做前缀和（高维前缀和）只需 <M>{'O(2^n\\cdot n)'}</M>。
        </InfoBox>
        <h3 className="subsection-title">高维前缀和：每次只放开一位</h3>
        <div className="prose">
          <p>
            设每个集合有一个值 <M>{'a[S]'}</M>，要对所有 <M>{'S'}</M> 求 <M>{'g[S]=\\sum_{T\\subseteq S}a[T]'}</M>。先令 <M>{'g=a'}</M>，再从第 0 位到第 <M>{'n-1'}</M> 位逐位处理：对每个含第 <M>{'i'}</M> 位的 <M>{'S'}</M>，做 <code>g[S] += g[S ^ (1 &lt;&lt; i)]</code>。
          </p>
          <p>
            处理完前几位时，<M>{'g[S]'}</M> 是这样一些子集的和：只有这几位可以比 <M>{'S'}</M> 少，其余各位与 <M>{'S'}</M> 相同。再放开第 <M>{'i'}</M> 位，子集分成含 <M>{'i'}</M> 与不含 <M>{'i'}</M> 两类，正好是上面两个数相加，不重不漏。
          </p>
          <p>
            例如 <M>{'n=2'}</M>，<M>{'a[00],a[01],a[10],a[11]=1,2,3,4'}</M>。处理第 0 位后是 <M>{'1,3,3,7'}</M>，处理第 1 位后是 <M>{'1,3,4,10'}</M>，最后的 10 就是四个数之和。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">另一副面孔：位掩码 + 附加维做计数</h2>
        <div className="prose">
          <p>
            有时只知道「用了哪些元素」还不够，要给 mask <strong>再挂一维</strong>。TSP 挂的是当前位置；数排列时，挂的常是<strong>当前拼出的数的某种特征</strong>。
          </p>
          <p>
            以「排列」（P4163）为例：给一串数字，问它们排成的<strong>不同的数</strong>里，有多少个能被 <M>{'d'}</M> 整除（允许以 0 开头）。从高位到低位一个个放数字。在末尾接上数字 <M>{'c'}</M>，数从 <M>{'x'}</M> 变成 <M>{'10x+c'}</M>，新余数是 <M>{'(10x+c)\\bmod d=(10\\,(x\\bmod d)+c)\\bmod d'}</M>。新余数<strong>只由旧余数决定</strong>，不需要知道 <M>{'x'}</M> 本身，所以状态记余数就够了。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="g/subset/remainder" label="用过 1、2 之后接上 3，余数从 0、1 落到 3、1"><CountVariantFigure /></Diagram>
          <figcaption className="figure__cap">数字 1、2、3，除以 4。用过 1、2 时有 12（余 0）和 21（余 1）；接上 3 得到 123（余 3）和 213（余 1）。</figcaption>
        </figure>
        <div className="prose">
          <p>
            设 <M>{'dp[mask][r]'}</M> 为：用掉的数字恰好是 <M>{'mask'}</M> 里的那些、拼出的数除以 <M>{'d'}</M> 余 <M>{'r'}</M> 的排法数。边界是 <M>{'dp[0][0]=1'}</M>（一个数字都没放）。接上第 <M>{'i'}</M> 个还没用的数字 <M>{'c_i'}</M>：
          </p>
          <MB>{'dp\\big[mask\\ |\\ 2^i\\big]\\big[(10r+c_i)\\bmod d\\big]\\mathrel{+}=dp[mask][r]'}</MB>
          <p>
            答案是 <M>{'dp[2^n-1][0]'}</M>。每种排法由它的最后一个数字唯一确定上一步，所以不重不漏。图里的例子算完全部 6 种排法后，余数 0 的有 2 种：132 和 312。
          </p>
          <p>
            <strong>数字有重复时要去重。</strong>数字 <M>{'1,1,2'}</M> 按位置算有 <M>{'3!=6'}</M> 种排法，但不同的数只有 112、121、211 三个。先把数字<strong>排序</strong>，让相同的数字挨在一起，再规定它们<strong>从左到右依次使用</strong>：前一个相同的数字还没用，就不能用这一个。这样每个数恰好对应一种用法。另一种做法是不去重，最后除以每种数字个数的阶乘之积，这里是 <M>{'6\\div(2!\\cdot 1!)=3'}</M>。
          </p>
        </div>
        <InfoBox kind="warn" title="常见陷阱：忘了排序、漏了空集">
          去重的判断只比较<strong>相邻</strong>的两个数字，不先排序，<M>{'1,2,1'}</M> 里的两个 1 就认不出来。另外，<code>for (T = S; T; ...)</code> 不访问空集；转移需要空集时要单独处理。不能把循环条件改成 <code>T &gt;= 0</code>：<M>{'T=0'}</M> 时 <M>{'(0-1)\\ \\&\\ S=S'}</M>，又回到开头，成了死循环。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P4163" name="[SCOI2007] 排列" src="SCOI2007" diff="提高">
          <Field k="题意">
            给一个不超过 10 位的数字串和整数 <M>{'d'}</M>（<M>{'d\\le 1000'}</M>），求这些数字的不同排列中，<strong>能被 <M>{'d'}</M> 整除</strong>的有多少个，多组数据。
          </Field>
          <Field k="为什么选它">
            <strong>掩码、附加维、去重</strong>三个要点都在一题里：mask 记用了哪些数字，附加维记余数，重复的数字靠排序加规定次序去重。
          </Field>
          <Field k="状态 · 转移 · 复杂度">
            <M>{'dp[mask][r]'}</M> 往后接一个没用过的数字；答案 <M>{'dp[2^n-1][0]'}</M>。每组数据时间 <M>{'O(2^n\\cdot d\\cdot n)'}</M>，约 <M>{'10^7'}</M>；空间 <M>{'O(2^n\\cdot d)'}</M>。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P4163} luogu="P4163" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P3959" name="[NOIP 2017 提高组] 宝藏" src="NOIP2017" diff="省选/NOI-">
          <Field k="题意">
            <M>{'n'}</M> 个点、<M>{'m'}</M> 条带权边（<M>{'n\\le 12'}</M>），选一点为根建生成树，一条边的代价 = 边长 × 它的层数，求最小总代价。
          </Field>
          <Field k="换个视角">
            上一课证明了它的转移正确，这里看<strong>枚举</strong>：对每个 <M>{'S'}</M>，枚举补集的非空子集作为下一层。下面先给出划分问题的骨架，最后两行注释是「宝藏」的写法；完整程序在上一课。
          </Field>
          <Field k="代码片段">
            <CodeBlock code={CODE_SUBSET} luogu="P3959" title="子集枚举骨架" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise pid="P2831" name="[NOIP 2016 提高组] 愤怒的小鸟" hint="换一种写法：先标出哪些猪的集合能用一条抛物线打掉，再套用本课的划分 DP，把所有猪分成最少的组。3¹⁸ 约 3.9 亿，每组数据都这样算会超时；比较它和上一课 O(2ⁿ·n) 的写法，体会「选择」太多时为什么要先筛选。" />
        <Exercise pid="P2915" name="[USACO08NOV] Mixed Up Cows G" hint="掩码加一维做计数的另一例：f[S][i] = 用完集合 S、末位是 i 的合法排列数，附加的一维是「末位是谁」。每次接上一头与末位编号差大于 K 的牛。方案数最多 16!，约 2×10¹³，要用 long long。" />
        <Exercise pid="P3959" name="[NOIP 2017 提高组] 宝藏" hint="不看代码自己写一遍：rest = full ^ S，枚举 rest 的非空子集作为新的一层。先想好 dep 从几开始、乘的是 dep 还是 dep−1，再预处理每个点接到 S 的最短边。" />
      </section>

    </>
  )
}
