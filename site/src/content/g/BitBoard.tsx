import { Link } from 'react-router-dom'
import { MousePointerClick, Gamepad2 } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import BoardDemo from '../../components/demos/bitmask/BoardDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { BitLattice, RowToMaskFigure, BoardCheckFigure, CannonTwoRowFigure } from './BitArt'

const CODE_P1896 = `
#include <iostream>
using namespace std;

long long f[10][82][1 << 9];     // f[行][已放王数][本行摆法]，K 最多 81
int st[100], num[100], cnt;      // 行内合法的 mask 及其王数，n=9 时有 89 个

int main()
{
    int n, K;
    cin >> n >> K;

    for (int s = 0; s < (1 << n); s++)      // 枚举一行的所有摆法
    {
        if (s & (s << 1)) continue;         // ★行内：左右相邻都放了王，丢弃
        st[cnt] = s;
        num[cnt] = __builtin_popcount(s);   // 这一行放了几个王
        cnt++;
    }

    f[0][0][0] = 1;                         // 虚拟的第 0 行：空着，1 种

    for (int r = 1; r <= n; r++)            // 逐行递推
        for (int i = 0; i < cnt; i++)       // 本行摆法 a
            for (int p = 0; p < cnt; p++)   // 上一行摆法 b
            {
                int a = st[i], b = st[p];
                if (a & b) continue;        // ★正上方有王
                if (a & (b << 1)) continue; // ★左上方有王
                if (a & (b >> 1)) continue; // ★右上方有王
                for (int j = num[i]; j <= K; j++)
                    f[r][j][a] += f[r - 1][j - num[i]][b];
            }

    long long ans = 0;
    for (int i = 0; i < cnt; i++)           // 末行可以是任何摆法
        ans += f[n][K][st[i]];
    cout << ans << endl;
    return 0;
}`

const CODE_P1879 = `
#include <iostream>
using namespace std;

const int MOD = 100000000;
int g[15];                        // g[i]：第 i 行的贫瘠格掩码（1 = 不能种）
int f[15][1 << 12];               // f[i][s]：前 i 行种好、第 i 行种法为 s 的方案数
int st[400], cnt;                 // 行内合法的 mask，12 列时有 377 个

int main()
{
    int m, n;
    cin >> m >> n;
    for (int i = 1; i <= m; i++)
        for (int j = 0; j < n; j++)
        {
            int x;
            cin >> x;
            if (x == 0) g[i] |= (1 << j);   // 0 = 不可种，记入贫瘠掩码
        }

    for (int s = 0; s < (1 << n); s++)
        if (!(s & (s << 1))) st[cnt++] = s; // 左右不相邻

    f[0][0] = 1;                            // 虚拟的第 0 行：空着，1 种
    for (int i = 1; i <= m; i++)
        for (int a = 0; a < cnt; a++)
        {
            int s = st[a];
            if (s & g[i]) continue;         // ★种到了贫瘠格，非法
            for (int b = 0; b < cnt; b++)
            {
                int t = st[b];
                if (s & t) continue;        // 上下相邻的两格不能都种
                f[i][s] = (f[i][s] + f[i - 1][t]) % MOD;
            }
        }

    int ans = 0;
    for (int a = 0; a < cnt; a++)
        ans = (ans + f[m][st[a]]) % MOD;
    cout << ans << endl;
    return 0;
}`

const CODE_P2704 = `
#include <iostream>
#include <cstring>
#include <algorithm>
using namespace std;

int g[105];                       // g[i]：第 i 行的山地掩码（1 = 不能放）
int st[65], num[65], cnt;         // 行内合法的 mask，10 列时有 60 个
int f[105][65][65];               // f[i][a][b]：第 i 行摆 st[a]、第 i-1 行摆 st[b]
                                  // 时最多放几个；-1 表示这种局面到不了

bool ok(int s)                    // 同行两个炮兵至少差 3 列
{
    return !(s & (s << 1)) && !(s & (s << 2));
}

int main()
{
    int n, m;
    cin >> n >> m;
    for (int i = 1; i <= n; i++)
        for (int j = 0; j < m; j++)
        {
            char c;
            cin >> c;
            if (c == 'H') g[i] |= (1 << j);
        }

    for (int s = 0; s < (1 << m); s++)
        if (ok(s))
        {
            st[cnt] = s;
            num[cnt] = __builtin_popcount(s);
            cnt++;
        }

    memset(f, -1, sizeof f);
    f[0][0][0] = 0;                         // 第 0 行和第 -1 行都空着，st[0] = 0

    for (int i = 1; i <= n; i++)
        for (int a = 0; a < cnt; a++)       // 本行
        {
            if (st[a] & g[i]) continue;     // 踩到山地
            for (int b = 0; b < cnt; b++)   // 上一行
            {
                if (st[a] & st[b]) continue;
                for (int c = 0; c < cnt; c++)   // 上上行
                {
                    if (st[a] & st[c]) continue;
                    if (f[i - 1][b][c] < 0) continue;   // b、c 自己就冲突
                    f[i][a][b] = max(f[i][a][b],
                                     f[i - 1][b][c] + num[a]);
                }
            }
        }

    int ans = 0;
    for (int a = 0; a < cnt; a++)
        for (int b = 0; b < cnt; b++)
            ans = max(ans, f[n][a][b]);
    cout << ans << endl;
    return 0;
}`

export default function BitBoard() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">当「一行的选择」有了 2ⁿ 种</h2>
        <div className="prose">
          <p>
            先看一个具体问题：在 <M>{'3\\times 3'}</M> 的棋盘上放国际象棋的<strong>王</strong>。王会攻击周围 8 格，要求两两<strong>互不攻击</strong>，问放 2 个王有多少种方案。
            如果一行一行地放，一行的状态就是「哪些列放了王」，共有 <M>{'2^3=8'}</M> 种可能。
          </p>
          <p>
            能不能像线性 DP 那样，只记「这一行放了几个王」？不能。上一行同样放 1 个王：放在第 1 列，下一行还有 2 种摆法（空着，或放第 3 列）；放在第 2 列，下一行只能空着。
            个数相同，后面的选择却不同，说明「几个」这个状态漏了信息，不满足<strong>无后效性</strong>。下一行怎么放，取决于上一行<strong>每一列</strong>放没放，所以要把整行的摆法记进状态。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="g/mask" label="一行棋盘压成二进制 mask"><RowToMaskFigure /></Diagram>
          <figcaption className="figure__cap">一行 5 列，第 1、3 列放了王，写成二进制是 00101，也就是整数 5。第 1 列对应最低位，写在最右边，所以次序和棋盘左右相反。</figcaption>
        </figure>
        <div className="prose">
          <p>
            做法是把<strong>一整行的摆法压成一个整数</strong>，叫作 mask（掩码）。棋盘的列从 1 数起，二进制的位从 0 数起：第 <M>{'c'}</M> 列放了王，第 <M>{'c-1'}</M> 位就写 <M>{'1'}</M>，否则写 <M>{'0'}</M>。
            第 1、3 列放王就是 <M>{'00101_2=2^0+2^2=5'}</M>。整行的 <M>{'2^n'}</M> 种摆法，与 <M>{'0'}</M> 到 <M>{'2^n-1'}</M> 的整数一一对应。用整数代替集合当作下标，就是<strong>状态压缩</strong>，简称状压。
          </p>
          <p>
            逐行推进、把当前行压成 mask 的做法叫<strong>棋盘状压</strong>。状态数随列数指数增长，所以它只适合<strong>一条边很短</strong>的棋盘，常见的范围是 <M>{'n\\le 12'}</M>。行数可以很大；两条边一长一短时，让短的那条边当作「行」来压。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">两道判定：行内合法、行间合法</h2>
        <div className="prose">
          <p>
            压成整数之后，对集合的操作都变成位运算。最常用的是四个：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">查</span>
            <div className="step__b">
              <b>第 k 位是不是 1：</b><code>s &gt;&gt; k &amp; 1</code>。先把第 <M>{'k'}</M> 位移到最低位，再取出来。
            </div>
          </div>
          <div className="step">
            <span className="step__n">加</span>
            <div className="step__b">
              <b>把第 k 位变成 1：</b><code>s | (1 &lt;&lt; k)</code>。原来就是 1 也没有影响。
            </div>
          </div>
          <div className="step">
            <span className="step__n">删</span>
            <div className="step__b">
              <b>把第 k 位变成 0：</b><code>s &amp; ~(1 &lt;&lt; k)</code>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">数</span>
            <div className="step__b">
              <b>有几个 1：</b><code>__builtin_popcount(s)</code>，本课里就是这一行放了几个王。
            </div>
          </div>
        </div>
        <div className="prose">
          <p>
            接着用位运算检查放王的两条约束。
          </p>
          <p>
            <strong>① 行内：左右不相邻。</strong>把摆法 <M>{'x'}</M> 左移一位，再和自己按位与，得到 <M>{'x\\ \\&\\ (x{<}{<}1)'}</M>。它的第 <M>{'k'}</M> 位是 1，当且仅当 <M>{'x'}</M> 的第 <M>{'k'}</M> 位和第 <M>{'k-1'}</M> 位都是 1，也就是有两个王挨着。所以行内合法，当且仅当 <M>{'x\\ \\&\\ (x{<}{<}1)=0'}</M>。
          </p>
          <p>
            <strong>② 行间：上面三格没有王。</strong>设本行是 <M>{'x'}</M>，上一行是 <M>{'y'}</M>。正上方有王，即 <M>{'x\\ \\&\\ y\\ne 0'}</M>。左上方有王，把 <M>{'y'}</M> 左移一位后就和 <M>{'x'}</M> 对齐，即 <M>{'x\\ \\&\\ (y{<}{<}1)\\ne 0'}</M>。右上方同理，用 <M>{'x\\ \\&\\ (y{>}{>}1)'}</M>。三个结果全是 <M>{'0'}</M>，两行才<strong>兼容</strong>，记作 <M>{'y\\sim x'}</M>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="g/check" label="行内与行间的合法性判定"><BoardCheckFigure /></Diagram>
          <figcaption className="figure__cap">上一行 y=01010，行内合法。本行 x=10010 自己也合法，但和 y 冲突：第 2 列的正上方、第 5 列的左上方都有王（红线标出）。</figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>定状态。</strong>设 <M>{'f[r][j][x]'}</M> 为：前 <M>{'r'}</M> 行<strong>恰好</strong>放了 <M>{'j'}</M> 个王，并且第 <M>{'r'}</M> 行的摆法正是 <M>{'x'}</M> 的方案数。
          </p>
          <p>
            <strong>写转移。</strong>枚举第 <M>{'r-1'}</M> 行的摆法 <M>{'y'}</M>。本行用掉 <M>{'|x|'}</M> 个王（<M>{'|x|'}</M> 表示 <M>{'x'}</M> 里 1 的个数），前面的行就要放 <M>{'j-|x|'}</M> 个：
          </p>
          <MB>{'f[r][j][x]=\\sum_{y\\,\\sim\\,x} f[r-1][\\,j-|x|\\,][y]'}</MB>
          <p>
            <strong>边界与答案。</strong>设想棋盘上方还有空着的第 0 行，<M>{'f[0][0][0]=1'}</M>，其余为 0。这样第 1 行不用单独处理：任何合法的 <M>{'x'}</M> 都和空行兼容，得到 <M>{'f[1][|x|][x]=1'}</M>。末行怎么摆都行，所以答案是 <M>{'\\sum_x f[n][K][x]'}</M>。按行从小到大算，第 <M>{'r'}</M> 行只用到第 <M>{'r-1'}</M> 行。
          </p>
          <p>
            <strong>为什么不重不漏？</strong>一个前 <M>{'r'}</M> 行的布局，第 <M>{'r-1'}</M> 行只有一种摆法，所以它恰好被一个 <M>{'y'}</M> 数到一次，这是不重不漏。王只攻击相邻的行，所以整个布局合法，等价于每行自己合法、相邻两行都兼容；加上第 <M>{'r'}</M> 行时，只需检查它和第 <M>{'r-1'}</M> 行，这是合法性不出错。对 <M>{'r'}</M> 归纳，每个 <M>{'f[r][j][x]'}</M> 都正确。
          </p>
        </div>
        <InfoBox kind="key" title="真正的复杂度由合法状态数决定">
          每行枚举一对摆法 <M>{'(x,y)'}</M> 和王数 <M>{'j'}</M>，时间上界是 <M>{'O(n\\cdot K\\cdot 4^n)'}</M>，但行内合法的摆法远少于 <M>{'2^n'}</M>。设 <M>{'n'}</M> 列有 <M>{'a_n'}</M> 种：最后一列空着，前面有 <M>{'a_{n-1}'}</M> 种；最后一列放王，倒数第二列必空，前面有 <M>{'a_{n-2}'}</M> 种。于是 <M>{'a_n=a_{n-1}+a_{n-2}'}</M>，是斐波那契数，约按 <M>{'1.618^n'}</M> 增长：<M>{'a_3=5'}</M>、<M>{'a_9=89'}</M>、<M>{'a_{12}=377'}</M>。<M>{'n=9'}</M> 时 <M>{'89^2=7921'}</M> 对摆法里，兼容的只有 683 对。空间只需保留相邻两行，是 <M>{'O(K\\cdot 2^n)'}</M>。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>回到 <M>{'3\\times 3'}</M> 棋盘放 <M>{'K=2'}</M> 个王。先找出行内合法的摆法：</p>
        </div>
        <figure className="figure">
          <Diagram id="g/legal" label="摆法 101：两个王之间空一格"><BitLattice bits={[1, 0, 1]} showBinary={false} /></Diagram>
          <figcaption className="figure__cap">摆法 101 在第 1、3 列放王，两个 1 不相邻，行内合法；011、110、111 都有相邻的 1，被淘汰。</figcaption>
        </figure>
        <div className="steps">
          <div className="step">
            <span className="step__n">0</span>
            <div className="step__b">
              <b>列出合法摆法。</b>8 种里去掉 <M>{'011,110,111'}</M>，剩下 <M>{'000,001,010,100,101'}</M> 共 5 种。放了 2 个王的只有 <M>{'101'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>第 1 行。</b>每种合法摆法各算 1 种：<M>{'f[1][0][000]=1'}</M>，<M>{'f[1][1][001]=f[1][1][010]=f[1][1][100]=1'}</M>，<M>{'f[1][2][101]=1'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>第 2 行，共放 2 个。</b>想摆 <M>{'x=101'}</M>，上一行要放 0 个王，只能是空行：<M>{'f[2][2][101]=f[1][0][000]=1'}</M>。想摆 <M>{'x=001'}</M>，上一行要放 1 个王且和 <M>{'001'}</M> 兼容，只有 <M>{'y=100'}</M>：<M>{'f[2][2][001]=1'}</M>。同理 <M>{'f[2][2][100]=1'}</M>，<M>{'f[2][2][010]=0'}</M>，<M>{'f[2][2][000]=f[1][2][101]=1'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>第 3 行，共放 2 个。</b><M>{'x=000'}</M> 时，前两行放 2 个，把上一步的五个数相加：<M>{'1+1+0+1+1=4'}</M>。<M>{'x=001'}</M> 时，前两行放 1 个，第 2 行只能是 <M>{'000'}</M> 或 <M>{'100'}</M>：<M>{'3+1=4'}</M>。<M>{'x=100'}</M> 与它对称，也是 4。<M>{'x=010'}</M> 时第 2 行必须空着，得 3。<M>{'x=101'}</M> 时前两行全空，得 1。
            </div>
          </div>
          <div className="step">
            <span className="step__n">✓</span>
            <div className="step__b">
              <b>求和。</b><M>{'4+4+3+4+1=16'}</M>。换个方法核对：9 格里选 2 格有 <M>{'36'}</M> 种，相邻的格子有 <M>{'20'}</M> 对（横 6、竖 6、斜 8），<M>{'36-20=16'}</M>，一致。
            </div>
          </div>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示先逐行摆出<strong>其中一种</strong>合法布局，再由状压 DP 算出<strong>方案总数</strong>。把 N 调到 3、K 调到 2，总数应该是 16。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">逐行放王，再数尽所有方案</h2>
        <BoardDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">当攻击「隔两格」：状态升到两行</h2>
        <div className="prose">
          <p>
            王只攻击相邻的行，所以状态记住上一行就够。<strong>炮兵阵地</strong>里，炮兵沿上下左右各攻击<strong>两格</strong>。于是第 <M>{'i'}</M> 行的炮兵，会打到第 <M>{'i-1'}</M> 行<strong>和</strong>第 <M>{'i-2'}</M> 行的同一列。只记上一行，就不知道第 <M>{'i-2'}</M> 行哪些列有炮兵。
          </p>
          <p>
            所以状态要带上<strong>最近两行</strong>：<M>{'f[i][x][y]'}</M> 表示第 <M>{'i'}</M> 行摆 <M>{'x'}</M>、第 <M>{'i-1'}</M> 行摆 <M>{'y'}</M> 时，前 <M>{'i'}</M> 行最多放几个。转移枚举第 <M>{'i-2'}</M> 行的 <M>{'z'}</M>：
          </p>
          <MB>{'f[i][x][y]=|x|+\\max_{z}\\ f[i-1][y][z]\\qquad(x\\&y=x\\&z=y\\&z=0)'}</MB>
        </div>
        <figure className="figure">
          <Diagram id="g/cannon" label="炮兵攻击隔两格，新行避开前两行"><CannonTwoRowFigure /></Diagram>
          <figcaption className="figure__cap">第 i−2 行的炮兵在第 1、5 列，第 i−1 行的在第 3 列，新的一行要同时避开这三列；图中放在第 2、6 列。</figcaption>
        </figure>
        <div className="prose">
          <p>
            同一行里两个炮兵至少差 <M>{'3'}</M> 列，判定是 <M>{'x\\ \\&\\ (x{<}{<}1)=0'}</M> 且 <M>{'x\\ \\&\\ (x{<}{<}2)=0'}</M>。这里求的是<strong>最大值</strong>，到不了的状态要记成 <M>{'-1'}</M>（当作 <M>{'-\\infty'}</M>），不能和「能到但放了 0 个」混在一起。
          </p>
          <p>
            一般的规律是：<strong>约束能跨几行，状态就要留几行</strong>。留两行会让状态变多，但 10 列时行内合法的摆法只有 60 种，两两不冲突的三行组合只有 44728 组，乘上 100 行也不到五百万次转移。
          </p>
          <p>
            如果要输出一种具体摆法，给每个状态记下取到最优的上一个状态，从末行往回走即可。如果约束涉及「这些格子是否连成一片」，只记最近几行的占用情况就不够了，要用本家族最后一课的<strong>插头 DP</strong>。
          </p>
        </div>
        <InfoBox kind="warn" title="常见陷阱：重复枚举非法状态、运算优先级">
          合法的 mask 要<strong>先筛一遍存进数组</strong>，转移只在它们之间配对。炮兵若对三行各枚举全部 <M>{'2^{10}'}</M> 种，100 行要检查约 <M>{'10^{11}'}</M> 组，会超时。
          另外，C++ 里比较运算比按位与先算：<code>a &amp; b == 0</code> 会被当成 <code>a &amp; (b == 0)</code>，必须写 <code>(a &amp; b) == 0</code>。加减又比移位先算：<code>1 &lt;&lt; n - 1</code> 是 <M>{'2^{n-1}'}</M>，想要 <M>{'2^n-1'}</M> 得写 <code>(1 &lt;&lt; n) - 1</code>。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P1896" name="[SCOI2005] 互不侵犯" src="SCOI2005" diff="提高">
          <Field k="题意">
            <M>{'N\\times N'}</M> 棋盘放 <M>{'K'}</M> 个王，王攻击周围 8 格，求两两互不攻击的方案数（<M>{'N\\le 9'}</M>）。
          </Field>
          <Field k="为什么选它">
            棋盘状压的最小完整模型：行内一道判定，行间三道判定，再加「已放几个王」这一维。
          </Field>
          <Field k="状态 · 转移 · 复杂度">
            <M>{'f[r][j][x]'}</M> 是前 <M>{'r'}</M> 行恰放 <M>{'j'}</M> 个、末行摆 <M>{'x'}</M> 的方案数，对兼容的上一行求和。时间 <M>{'O(N\\cdot K\\cdot P)'}</M>，<M>{'P\\le 683'}</M> 是兼容的行对数，另有 <M>{'O(N\\cdot 89^2)'}</M> 的配对检查。方案数会超过 <code>int</code>，例如 <M>{'N=9,K=12'}</M> 时是 <M>{'50734210126'}</M>，要用 <code>long long</code>。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P1896} luogu="P1896" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P1879" name="[USACO06NOV] Corn Fields G" src="USACO 2006" diff="普及+/提高-">
          <Field k="题意">
            <M>{'M\\times N'}</M> 田地，部分格<strong>贫瘠不可种</strong>，上下左右相邻的格不能都种，求种植方案数（一块都不种也算一种），对 <M>{'10^8'}</M> 取模。
          </Field>
          <Field k="换个视角">
            比互不侵犯多了「<strong>禁格</strong>」：把每行不可种的格压成掩码 <M>{'g[i]'}</M>，摆法 <M>{'x'}</M> 还要满足 <M>{'x\\ \\&\\ g[i]=0'}</M>。斜角不算相邻，行间只需检查 <M>{'x\\ \\&\\ y=0'}</M>。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P1879} luogu="P1879" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P2704" name="[NOI2001] 炮兵阵地" src="NOI2001" diff="提高">
          <Field k="题意">
            <M>{'N\\times M'}</M> 地图（<M>{'N\\le 100,\\ M\\le 10'}</M>），山地不可驻扎；炮兵沿上下左右各攻击<strong>两格</strong>，求互不攻击时最多能驻扎多少炮兵。
          </Field>
          <Field k="为什么选它">
            状态从「一行」升到「<strong>前两行</strong>」，逼你想清楚状态要留几行。实现时下标用<strong>合法摆法的编号</strong>而不是 mask 本身，数组就从 <M>{'1024^2'}</M> 缩到 <M>{'60^2'}</M>。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P2704} luogu="P2704" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise pid="P2622" name="关灯问题 II" hint="把灯的开关状态压成 mask。一个按钮对每盏灯的作用是「关掉」「打开」或「不变」，所以新状态是先删去一批位，再加上一批位，不是异或。求从全亮到全灭的最少次数：每次代价都是 1，状态之间又可能绕回来，用 BFS 而不是按 mask 递推。" />
        <Exercise pid="P2915" name="[USACO08NOV] Mixed Up Cows G" hint="排列型状压：f[S][i] = 用完集合 S 的奶牛、末位是 i 的合法排列数，转移要求相邻两头的编号差大于 K。状态的形状和下一课的 TSP 相同。方案数会超过 int，用 long long。" />
        <Exercise pid="P3694" name="邦邦的大合唱站队" hint="从队首开始，一个乐队接一个乐队地排好。f[S] = S 中的乐队占满最前面一段时，最少要出列多少人。枚举最后排的乐队，它占的区间由 S 里的总人数决定，用前缀和数出区间里本来就对的人。" />
      </section>

      <div className="pointer-cue">
        <Gamepad2 size={18} />
        想亲手试试？到 <Link to="/part/g" style={{ color: 'var(--accent-1)', fontWeight: 600 }}>G 部分页的「棋盘布阵」</Link>手动放王，看各行的 mask 怎么变、哪些王会冲突，再对照 DP 算出的方案总数。
      </div>

    </>
  )
}
