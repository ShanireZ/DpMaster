import { Link } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import LCSDemo from '../../components/demos/grid/LCSDemo'
import LCSToLISDemo from '../../components/demos/grid/LCSToLISDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { SetupFigure, DecisionFigure, BacktrackFigure, PermToLisFigure } from './LCSArt'

const CODE_P1439 = `
#include <algorithm>
#include <iostream>
using namespace std;
#define MX 100005

int n, len;
int a[MX], p[MX];   // p[值] = 该值在 a 中的位置
int b[MX], g[MX];   // g[k] = 长度 k 的上升子序列的最小结尾（单调递增）

int main()
{
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        cin >> a[i];
        p[a[i]] = i;                // 记下 a 中每个值的位置
    }
    for (int i = 1; i <= n; i++)
    {
        int x;
        cin >> x;
        b[i] = p[x];                // 把 b 的值换成它在 a 中的位置
    }

    // 排列 LCS = 位置序列 b[] 的 LIS，二分 O(n log n)
    for (int i = 1; i <= n; i++)
    {
        if (len == 0 || b[i] > g[len])
        {
            g[++len] = b[i];        // 比末尾大，接到最长后面
        }
        else
        {
            int l = 1, r = len;
            while (l <= r)          // lower_bound：第一个 >= b[i] 的位置
            {
                int mid = (l + r) >> 1;
                if (g[mid] >= b[i])
                {
                    r = mid - 1;
                }
                else
                {
                    l = mid + 1;
                }
            }
            g[l] = b[i];
        }
    }

    cout << len << endl;
    return 0;
}
// TAG: 线性DP LCS 排列 LIS 二分 O(nlogn)`

const CODE_P4303 = `
#include <algorithm>
#include <iostream>
#include <vector>
using namespace std;
#define MX 20005

int n, len;
vector<int> pos[MX];                // pos[值] = 该值在 a 中出现的所有位置（升序）
int b[25 * MX], g[5 * MX];          // b 展开后长 25n；LIS 长度不超过 5n

int main()
{
    cin >> n;
    int tot = 5 * n;                    // 每种基因恰好出现 5 次
    for (int i = 1; i <= tot; i++)
    {
        int x;
        cin >> x;
        pos[x].push_back(i);            // 从左到右读入，位置自然升序
    }

    int cnt = 0;
    for (int i = 1; i <= tot; i++)
    {
        int x;
        cin >> x;
        // 把 x 展开成它在 a 中的 5 个位置，按降序排列，
        // 这样同一个 x 的 5 个位置在上升子序列里最多选中一个。
        for (int k = (int)pos[x].size() - 1; k >= 0; k--)
        {
            b[++cnt] = pos[x][k];
        }
    }

    // 对展开后的位置序列求 LIS（严格上升），时间 O(25n log(5n))
    for (int i = 1; i <= cnt; i++)
    {
        if (len == 0 || b[i] > g[len])
        {
            g[++len] = b[i];
        }
        else
        {
            int l = 1, r = len;
            while (l <= r)              // 第一个 >= b[i] 的位置
            {
                int mid = (l + r) >> 1;
                if (g[mid] >= b[i])
                {
                    r = mid - 1;
                }
                else
                {
                    l = mid + 1;
                }
            }
            g[l] = b[i];
        }
    }

    cout << len << endl;
    return 0;
}
// TAG: 线性DP LCS 有界重复 展开 LIS 二分`

const CODE_P2516 = `
#include <algorithm>
#include <cstring>
#include <iostream>
using namespace std;
#define MX 5005
const int MOD = 100000000;           // 答案对 10^8 取模

char sa[MX], sb[MX];
int la, lb;
int f[2][MX];                        // f[i][j]：LCS 长度，i 只保留两行
int c[2][MX];                        // c[i][j]：取得该长度的方案数

int main()
{
    cin >> (sa + 1) >> (sb + 1);
    la = strlen(sa + 1) - 1;         // 去掉串尾的 '.'
    lb = strlen(sb + 1) - 1;

    for (int j = 0; j <= lb; j++)    // 与空串比：长度 0，「什么都不选」算 1 种
    {
        c[0][j] = 1;
    }

    for (int i = 1; i <= la; i++)
    {
        int cur = i & 1, pre = cur ^ 1;
        f[cur][0] = 0;
        c[cur][0] = 1;
        for (int j = 1; j <= lb; j++)
        {
            int len = max(f[pre][j], f[cur][j - 1]);
            int cnt = 0;
            if (sa[i] == sb[j])
            {
                len = f[pre][j - 1] + 1;
                cnt = c[pre][j - 1];                     // 两个末位都用，配成一对
            }
            if (f[pre][j] == len)                        // 不用 a[i]，也能达到 len
            {
                cnt = (cnt + c[pre][j]) % MOD;
            }
            if (f[cur][j - 1] == len)                    // 不用 b[j]，也能达到 len
            {
                cnt = (cnt + c[cur][j - 1]) % MOD;
            }
            if (f[pre][j - 1] == len)                    // 两个都不用的方案加了两次，减掉一次
            {
                cnt = (cnt - c[pre][j - 1] + MOD) % MOD;
            }
            f[cur][j] = len;
            c[cur][j] = cnt;
        }
    }

    cout << f[la & 1][lb] << endl;
    cout << c[la & 1][lb] << endl;
    return 0;
}
// TAG: 线性DP LCS 计数 容斥 滚动数组`

export default function LCS() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">什么是「公共子序列」</h2>
        <div className="prose">
          <p>
            <Link to="/part/b/lis" style={{ color: 'var(--accent-2)' }}>LIS 一课</Link>的<strong>子序列</strong>是从<em>一</em>串里挑元素、保持原次序。现在有<strong>两</strong>串，
            <strong>同时是两串的子序列</strong>的序列，叫<strong>公共子序列</strong>。其中<strong>最长</strong>的叫最长公共子序列，简称 LCS
            （Longest Common Subsequence）。它是「子序列」，不是「子串」：字符<strong>不必相邻</strong>，只要在两串里都能按次序找到。
          </p>
          <p>
            例如 <M>{'A=\\texttt{ABCBDAB}'}</M>、<M>{'B=\\texttt{BDCAB}'}</M>。<M>{'\\texttt{BD}'}</M> 在两串里都按次序出现，是长度 2 的公共子序列。
            <M>{'\\texttt{BCAB}'}</M> 也是：它在 A 里是第 2、3、6、7 位，在 B 里是第 1、3、4、5 位，两边都递增。长度 5 则要用完整个 B，而 <M>{'\\texttt{BDCAB}'}</M> 不是 A 的子序列，因为 A 中 <M>{'\\texttt{D}'}</M> 的后面没有 <M>{'\\texttt{C}'}</M>。所以最长就是 4。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/setup" label="两串字符与它们的一条最长公共子序列"><SetupFigure /></Diagram>
          <figcaption className="figure__cap">
            A=ABCBDAB、B=BDCAB。连线标出公共子序列 B C A B 的四对字符。连线互不交叉，说明它在两串里的下标都递增。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            能不能<strong>贪心</strong>，从头扫 A，遇到能配的字符就立刻配？看 <M>{'A=\\texttt{CAB}'}</M>、<M>{'B=\\texttt{ABC}'}</M>：先把两个 <M>{'\\texttt{C}'}</M> 配上，B 的 <M>{'\\texttt{C}'}</M> 后面就什么都不剩了，只得长度 1；
            而正解是放弃 <M>{'\\texttt{C}'}</M>，取 <M>{'\\texttt{AB}'}</M>，长度 2。<strong>此刻配哪一对最好，取决于后面还能配出多少</strong>，所以需要 DP。
          </p>
          <p>
            若用枚举，A 的子序列有 <M>{'2^{|A|}'}</M> 种挑法，逐个去 B 里验证是指数级。下面用一张<strong>二维表</strong>做到 <M>{'O(|A|\\cdot|B|)'}</M>。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">状态与转移：只看两串的「末位」</h2>
        <div className="prose">
          <p>
            两串要一起处理，就各取一个<strong>前缀</strong>。设 <M>{'dp[i][j]'}</M> 表示 <strong>A 的前 <M>{'i'}</M> 个字符</strong>与 <strong>B 的前 <M>{'j'}</M> 个字符</strong>的最长公共子序列长度，不要求末位一定被选中。
            计算它只需看两个前缀的<strong>最后一个字符</strong> <M>{'A_i'}</M> 与 <M>{'B_j'}</M> 是否相等。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/decision" label="LCS 转移：末位相等取左上加一，否则取上、左的较大者"><DecisionFigure /></Diagram>
          <figcaption className="figure__cap">
            算 dp[i][j] 只看末位：相等就把这一对配上，长度是左上加 1；不等则至少有一个末位用不上，去掉 A 的末位或 B 的末位，取较大者。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>末位相等</strong>（<M>{'A_i=B_j'}</M>）：把这两个末位配成一对，其余部分是「A 前 <M>{'i-1'}</M> 与 B 前 <M>{'j-1'}</M> 的 LCS」，长度再加 1：
          </p>
          <MB>{'dp[i][j]=dp[i-1][j-1]+1'}</MB>
          <p>
            为什么配上<strong>一定不亏</strong>？任取一条最长公共子序列。如果两个末位都没用到，把它们加到末尾还能更长，矛盾。如果只用到其中一个，例如 <M>{'A_i'}</M> 配的是更靠前的 <M>{'B_k'}</M>，那么它必是最后一对，把 <M>{'B_k'}</M> 换成同样的字符 <M>{'B_j'}</M>，长度不变、次序也不乱。所以总有一条最优解以这一对收尾。
          </p>
          <p>
            <strong>末位不等</strong>（<M>{'A_i\\ne B_j'}</M>）：两个末位配不成一对，又不可能各自和前面的字符配对，否则两条连线会交叉。所以<strong>至少有一个用不上</strong>。没用到 <M>{'A_i'}</M> 就是 <M>{'dp[i-1][j]'}</M>，没用到 <M>{'B_j'}</M> 就是 <M>{'dp[i][j-1]'}</M>，取较大者：
          </p>
          <MB>{'dp[i][j]=\\max\\big(dp[i-1][j],\\ dp[i][j-1]\\big)'}</MB>
          <p>
            两个末位都没用到的情况，在上、左两项里都包含了。求<strong>最大值</strong>时重复考虑没有关系，但<strong>计数</strong>时会重复相加，后面的例题 P2516 就要处理这一点。
          </p>
          <p>
            边界是 <M>{'dp[0][j]=dp[i][0]=0'}</M>，因为空串与任何串的公共子序列都是空的。答案是 <M>{'dp[|A|][|B|]'}</M>。
          </p>
        </div>
        <InfoBox kind="key" title="计算次序、时间与空间">
          每格<strong>只依赖左上、上、左三格</strong>，所以从上到下、从左到右填表，每格 <M>{'O(1)'}</M>，时间 <M>{'O(|A|\\cdot|B|)'}</M>。
          两串长 5000 时是 2500 万格，时间没有问题，但一张 <M>{'\\texttt{int}'}</M> 表就要约 100 MB。
          只要长度时，保留相邻两行就够，空间降到 <M>{'O(|B|)'}</M>。要还原子序列本身，就需要留下整张表，空间 <M>{'O(|A|\\cdot|B|)'}</M>。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>用一对更短的串 <M>{'A=\\texttt{ABCB}'}</M>、<M>{'B=\\texttt{BDCB}'}</M> 走几格，下标从 1 数起：</p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>第 0 行、第 0 列。</b> 有一串取空前缀，公共子序列只能是空的：<M>{'dp[0][\\cdot]=dp[\\cdot][0]=0'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>前两行的第 1 列。</b> <M>{'dp[1][1]'}</M>：<M>{'\\texttt{A}\\ne\\texttt{B}'}</M>，取 <M>{'\\max(dp[0][1],dp[1][0])=0'}</M>。
              <M>{'dp[2][1]'}</M>：<M>{'A_2=B_1=\\texttt{B}'}</M> 相等，得 <M>{'dp[1][0]+1=1'}</M>，配上了第一对。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>第 3 行。</b> <M>{'dp[3][2]'}</M>：<M>{'\\texttt{C}\\ne\\texttt{D}'}</M>，取 <M>{'\\max(dp[2][2],dp[3][1])=\\max(1,1)=1'}</M>，长度不涨。
              <M>{'dp[3][3]'}</M>：<M>{'A_3=B_3=\\texttt{C}'}</M> 相等，得 <M>{'dp[2][2]+1=2'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>右下角。</b> <M>{'A_4=B_4=\\texttt{B}'}</M> 相等，<M>{'dp[4][4]=dp[3][3]+1=3'}</M>。LCS 长度是 3，即 <M>{'\\texttt{BCB}'}</M>。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示把整张 <M>{'dp'}</M> 表逐格填满，标出每格来自左上（相等）还是上、左（不等），填完再回溯出一条 LCS。可以改两串的字符，也可以加删长度。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">动手看填表与回溯</h2>
        <LCSDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">还原一条 LCS：从右下角回溯</h2>
        <div className="prose">
          <p>
            <M>{'dp[|A|][|B|]'}</M> 只给出<strong>长度</strong>。想要子序列<strong>本身</strong>，就从右下角<strong>沿转移的来路往回走</strong>。
            在格 <M>{'(i,j)'}</M>，若 <M>{'A_i=B_j'}</M>，就<strong>斜着</strong>走到 <M>{'(i-1,j-1)'}</M>，并<strong>记下这个字符</strong>；
            否则走向上、左两格中数值较大的一格，不记字符。<M>{'i'}</M> 或 <M>{'j'}</M> 变成 0 就停，把记下的字符<strong>倒过来</strong>，就是一条 LCS。每步至少退一格，所以只要 <M>{'O(|A|+|B|)'}</M> 步。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/backtrack" label="沿转移来路从右下角回溯，斜向一步摘一个公共字符"><BacktrackFigure /></Diagram>
          <figcaption className="figure__cap">
            从右下角回溯：绿格是末位相等的格，斜着退一步并记下一个字符；其余经过的格末位不等，直着退一步。倒过来读得到 B C B。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            对照上图走一遍。<M>{'(4,4)'}</M> 都是 <M>{'\\texttt{B}'}</M>，记下，走到 <M>{'(3,3)'}</M>；都是 <M>{'\\texttt{C}'}</M>，记下，走到 <M>{'(2,2)'}</M>。
            这里 <M>{'\\texttt{B}\\ne\\texttt{D}'}</M>，左边一格是 1，上面一格是 0，所以往左走到 <M>{'(2,1)'}</M>；都是 <M>{'\\texttt{B}'}</M>，记下，走到 <M>{'(1,0)'}</M>，<M>{'j=0'}</M>，结束。记下的是 <M>{'\\texttt{B},\\texttt{C},\\texttt{B}'}</M>，倒过来还是 <M>{'\\texttt{BCB}'}</M>。
          </p>
          <p>
            LCS <strong>可能不唯一</strong>。上、左两格一样大时，往哪边走都对，可能得到<strong>不同但等长</strong>的结果，例如 <M>{'\\texttt{AB}'}</M> 与 <M>{'\\texttt{BA}'}</M> 的 LCS 可以是 <M>{'\\texttt{A}'}</M>，也可以是 <M>{'\\texttt{B}'}</M>。
            要统计有多少种，需要另开一张方案数的表，见例题 <strong>P2516</strong>。
          </p>
          <p>
            回溯时也可以不看字符，只比较数值：如果 <M>{'dp[i][j]'}</M> 等于上面一格，就往上走；否则如果等于左边一格，就往左走；两者都不等，说明这一格一定是配对得来的，斜着走并记下字符。两种写法都正确，只是并列时可能得到不同的 LCS。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">深化：两串是排列时，用 LIS 做到 O(n log n)</h2>
        <div className="prose">
          <p>
            当 <M>{'|A|=|B|=10^5'}</M>，二维 DP 要算 <M>{'10^{10}'}</M> 格，必然超时。但如果两串是<strong>同一集合的两个排列</strong>，每个值在每串里恰好出现一次，就可以<strong>把 LCS 转成 LIS</strong>。
          </p>
          <p>
            这时每个值在 A 里有<strong>唯一的位置</strong>。把 B 里的每个值<strong>换成它在 A 中的位置</strong>，得到一串位置序列，再求它的最长上升子序列。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="b/lis" label="位置序列的最长上升子序列即为 LCS"><PermToLisFigure /></Diagram>
          <figcaption className="figure__cap">
            A 取 1 2 3 4 5，值恰好等于位置。把 B=2 4 1 5 3 逐个换成它在 A 里的位置，得到 2 4 1 5 3。它的一条最长上升子序列是 2 4 5，长 3，就是 LCS 的长度。
          </figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>为什么位置序列的 LIS 就是 LCS？</strong>从 B 里从左到右挑出一些值，它们自动是 B 的子序列。它们也是 A 的子序列，当且仅当它们在 A 里的位置<strong>严格递增</strong>，也就是对应的位置序列是一条<strong>上升子序列</strong>。
            因此公共子序列与位置序列的上升子序列一一对应，长度相同，最长的长度也相同。
          </p>
          <p>
            LIS 可以用<Link to="/part/b/lis" style={{ color: 'var(--accent-2)' }}>贪心加二分</Link>在 <M>{'O(n\\log n)'}</M> 内求出，所以排列的 LCS 也只要 <strong><M>{'O(n\\log n)'}</M></strong>。
          </p>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面逐个把 B 的值换成它在 A 里的位置，换完后标出位置序列里的一条 LIS。第二个例子里 A 是乱序，可以看到值与位置不同的情形。
        </div>
        <LCSToLISDemo />
        <InfoBox kind="warn" title="适用条件 · 有重复时怎么办">
          上面的论证真正用到的，是<strong>每个值在 A 里至多出现一次</strong>。B 里多出来的值直接丢掉，B 里的重复值也不碍事，因为严格上升不会选到两个相同的位置。
          若 A 里<strong>也有重复</strong>，就把 B 的每个元素展开成它在 A 中的<strong>所有位置，并按降序排列</strong>。降序保证同一个元素的多个位置里至多选中一个。例如 A 是 <M>{'1,1'}</M>、B 只有一个 <M>{'1'}</M>：降序展开成 <M>{'2,1'}</M>，LIS 是 1，正确；若按升序展开成 <M>{'1,2'}</M>，LIS 变成 2，等于把 B 的一个元素用了两次。展开后的长度 <M>{'r'}</M> 等于两串中相等的字符对数，时间 <M>{'O((|A|+|B|+r)\\log|A|)'}</M>。
          重复不多时很快，如例题 <strong>P4303</strong>；字母很少的普通字符串，<M>{'r'}</M> 接近 <M>{'|A|\\cdot|B|'}</M>，反而比二维 DP 慢。
        </InfoBox>
        <InfoBox kind="key" title="和子串、子段的区别">
          如果要求公共部分在两串里都<strong>连续</strong>，就是<strong>最长公共子串</strong>。这时状态要改成「以 <M>{'A_i'}</M> 和 <M>{'B_j'}</M> <strong>结尾</strong>的最长公共子串」：相等时是左上加 1，<strong>不等时直接为 0</strong>，不能取上、左的较大者，答案是全表的最大值。
        </InfoBox>
        <InfoBox kind="key" title="延伸 · 最长公共上升子序列">
          如果还要求公共子序列<strong>严格上升</strong>，就把 LCS 与 LIS 的状态合起来：设 <M>{'f[i][j]'}</M> 为只用 A 的前 <M>{'i'}</M> 个、且<strong>以 <M>{'b_j'}</M> 结尾</strong>的最大长度。
          <M>{'a_i\\ne b_j'}</M> 时 <M>{'f[i][j]=f[i-1][j]'}</M>；相等时 <M>{'f[i][j]=1+\\max_{k<j,\\ b_k<a_i}f[i-1][k]'}</M>，没有可选的 <M>{'k'}</M> 时最大值取 0。
          固定 <M>{'i'}</M>、从左到右扫 <M>{'j'}</M> 时，顺手维护这个最大值，总时间就是 <M>{'O(|A|\\cdot|B|)'}</M>。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1439" name="两个排列的最长公共子序列" src="洛谷原生" diff="普及+/提高-">
          <Field k="题意">
            给定 <M>{'1\\dots n'}</M> 的<strong>两个排列</strong>，求它们的最长公共子序列长度，<M>{'n\\le 10^5'}</M>。
          </Field>
          <Field k="为什么选它">
            排列 LCS 转 LIS 的模板题。<M>{'n=10^5'}</M> 时 <M>{'O(n^2)'}</M> 会超时，必须用上「两串都是排列」这个条件。
          </Field>
          <Field k="转移 · 复杂度">
            先记 <M>{'p[a_i]=i'}</M>，再令 <M>{'b_i\\gets p[b_i]'}</M>，对 <M>{'b'}</M> 用 <M>{'\\texttt{lower\\_bound}'}</M> 求严格上升的 LIS。时间 <M>{'O(n\\log n)'}</M>，空间 <M>{'O(n)'}</M>。
          </Field>
          <Field k="参考代码（映射位置 + LIS 二分）">
            <CodeBlock code={CODE_P1439} luogu="P1439" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P4303" name="[AHOI2006] 基因匹配" src="AHOI2006" diff="提高">
          <Field k="题意">
            两串基因序列，每串长 <M>{'5n'}</M>，且 <M>{'1\\dots n'}</M> 每种基因在<strong>每串里恰好出现 5 次</strong>。求两串的最长公共子序列长度。
          </Field>
          <Field k="为什么选它">
            它是排列 LCS 的<strong>有重复版本</strong>：每个值在 A 里有 5 个位置。把 B 的每个元素<strong>展开成这 5 个位置，按降序排列</strong>，于是同一个元素的 5 个位置在严格上升子序列里<strong>至多选中一个</strong>，正好对应「B 的一个元素只能配一次」。同一个 A 位置也不会用两次，因为要求严格上升。
          </Field>
          <Field k="转移 · 复杂度">
            对 A 建<strong>位置表</strong> <M>{'pos[v]'}</M>，存值 <M>{'v'}</M> 的所有位置；扫 B，把每个元素的位置降序接到新序列后面，再求 LIS。B 有 <M>{'5n'}</M> 个元素，每个展开成 5 个，新序列长 <strong><M>{'25n'}</M></strong>，<M>{'n\\le20000'}</M> 时是 50 万。
            LIS 长度不超过 <M>{'5n'}</M>，时间 <M>{'O(25n\\log(5n))'}</M>。
          </Field>
          <Field k="参考代码（位置展开 + LIS 二分）">
            <CodeBlock code={CODE_P4303} luogu="P4303" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P2516" name="[HAOI2010] 最长公共子序列" src="HAOI2010" diff="普及+/提高-">
          <Field k="题意">
            给定两串大写字母，每串以一个句点结束。求它们的 LCS <strong>长度</strong>，以及<strong>方案数</strong>，对 <M>{'10^8'}</M> 取模。这里按<strong>选取的位置</strong>区分方案：拼出的字符串相同，但在任一串中选的位置不同，算不同方案。
          </Field>
          <Field k="为什么选它">
            在 LCS 的表上再加一层<strong>计数</strong>。求最大值时，几种来源重叠也没有关系；计数时每个方案必须<strong>恰好算一次</strong>，所以要重新检查转移有没有重复和遗漏。
          </Field>
          <Field k="转移">
            按「<M>{'A_i'}</M>、<M>{'B_j'}</M> 是否被选中」分类，设 <M>{'f'}</M> 是长度、<M>{'c'}</M> 是方案数，只计入长度等于 <M>{'f[i][j]'}</M> 的来源：
            两个都选，只在相等时可行，它们互相配对，加 <M>{'c[i-1][j-1]'}</M>；不选 <M>{'A_i'}</M>，加 <M>{'c[i-1][j]'}</M>；不选 <M>{'B_j'}</M>，加 <M>{'c[i][j-1]'}</M>；两个都不选的方案在后两项里各算了一次，若 <M>{'f[i-1][j-1]=f[i][j]'}</M>，就减去一次 <M>{'c[i-1][j-1]'}</M>。
          </Field>
          <Field k="容易漏的地方">
            <strong>末位相等时，后两项仍然要加。</strong>例如 <M>{'\\texttt{AAB}'}</M> 与 <M>{'\\texttt{AB}'}</M>：A 的第 1 位或第 2 位都能与 B 的第 1 位配对，共 2 种方案。若相等时只继承左上，就只算出 1 种。
          </Field>
          <Field k="复杂度">
            时间 <M>{'O(|A|\\cdot|B|)'}</M>，长度 5000 时是 2500 万格。两张完整的 <M>{'\\texttt{int}'}</M> 表约占 200 MB，所以用滚动数组只留两行，空间 <M>{'O(|B|)'}</M>。
          </Field>
          <Field k="参考代码（长度 + 方案数容斥）">
            <CodeBlock code={CODE_P2516} luogu="P2516" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise
          pid="P2837"
          name="[USACO08FEB] Dining Cows B"
          hint="牛的次序不能动，只能改卡片上的编号 1 或 2，最后要让相同编号连在一起，先 1 后 2。没被改的牛组成一条不降子序列，所以答案 = 总数 − 最长不降子序列的长度。也可以枚举分界点，数出左边的 2 和右边的 1。"
        />
        <Exercise
          pid="P1279"
          name="[CHCI 2002 National Competition #2 Seniors] 字串距离"
          hint="把 LCS 的「配上或跳过」加上代价：两个字符对齐，代价是它们的差；一个字符与空格对齐，代价是 K。求总代价最小，三种来源取最小值。详细讲解见编辑距离一课。"
        />
      </section>

    </>
  )
}
