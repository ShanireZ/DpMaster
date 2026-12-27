import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { ContourFigure, BitLattice } from './BitArt'
import PlugContourDemo from '../../components/demos/bitmask/PlugContourDemo'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'

const CODE_P5056 = `
#include <iostream>
#include <cstring>
using namespace std;

typedef long long ll;
const int HASH = 99991;
const int MAXS = 42000;            // 13 个位置的合法括号状态共 41835 种

int n, m, ex, ey;                  // (ex, ey)：最后一个空格，只能在这里闭合
char grid[15][15];                 // 四周留一圈 0，越界的格子等于障碍

struct HashMap                     // 拉链哈希：轮廓线状态 -> 方案数
{
    int head[HASH], nxt[MAXS], state[MAXS], sz;
    ll val[MAXS];
    void clear()
    {
        sz = 0;
        memset(head, -1, sizeof head);
    }
    void add(int st, ll v)
    {
        int h = st % HASH;
        for (int i = head[h]; i != -1; i = nxt[i])
            if (state[i] == st)
            {
                val[i] += v;       // 同一个状态，方案数合并
                return;
            }
        state[sz] = st;
        val[sz] = v;
        nxt[sz] = head[h];
        head[h] = sz++;
    }
} f[2];

int get(int st, int k)             // 第 k 个位置的插头：0 无，1 左括号，2 右括号
{
    return st >> (2 * k) & 3;
}

int mate(int st, int k)            // 与第 k 个位置的括号配对的位置
{
    int self = get(st, k), dir = self == 1 ? 1 : -1, depth = 0;
    for (int i = k; ; i += dir)
    {
        if (get(st, i) == 0) continue;
        depth += get(st, i) == self ? 1 : -1;
        if (depth == 0) return i;
    }
}

int main()
{
    cin >> n >> m;
    for (int i = 1; i <= n; i++)
        for (int j = 1; j <= m; j++)
        {
            cin >> grid[i][j];
            if (grid[i][j] == '.')
            {
                ex = i;
                ey = j;
            }
        }

    ll ans = 0;
    int cur = 0;
    f[cur].clear();
    f[cur].add(0, 1);              // 还没有任何插头，1 种

    for (int i = 1; i <= n; i++)
    {
        for (int k = 0; k < f[cur].sz; k++)
            f[cur].state[k] <<= 2; // 换行：每个位置后移一位，位置 0 是左边界

        for (int j = 1; j <= m; j++)
        {
            int to = cur ^ 1;
            f[to].clear();
            bool down = grid[i + 1][j] == '.', right = grid[i][j + 1] == '.';
            int L = 2 * (j - 1), U = 2 * j;     // 处理后：位置 j-1 朝下，位置 j 朝右

            for (int k = 0; k < f[cur].sz; k++)
            {
                int st = f[cur].state[k];
                ll v = f[cur].val[k];
                int p = get(st, j - 1), q = get(st, j);     // 左插头、上插头
                int base = st & ~(3 << L) & ~(3 << U);      // 先拿掉这两个插头

                if (grid[i][j] != '.')                      // 障碍：不能有线进来
                {
                    if (p == 0 && q == 0) f[to].add(base, v);
                }
                else if (p == 0 && q == 0)                  // 新建：朝下、朝右各出一头
                {
                    if (down && right) f[to].add(base | 1 << L | 2 << U, v);
                }
                else if (p == 0 || q == 0)                  // 延续：朝下或朝右，括号不变
                {
                    if (down) f[to].add(base | (p + q) << L, v);
                    if (right) f[to].add(base | (p + q) << U, v);
                }
                else if (p == 1 && q == 1)                  // 合并：q 的右括号改成左括号
                    f[to].add(base ^ 3 << (2 * mate(st, j)), v);
                else if (p == 2 && q == 2)                  // 合并：p 的左括号改成右括号
                    f[to].add(base ^ 3 << (2 * mate(st, j - 1)), v);
                else if (p == 2 && q == 1)                  // 合并：剩下的两头本来就左右配好
                    f[to].add(base, v);
                else if (i == ex && j == ey && base == 0)   // ★( 遇上 )：只准在最后一格闭合
                    ans += v;
            }
            cur = to;
        }
    }

    cout << ans << endl;
    return 0;
}`

export default function BitPlug() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">从「占没占」到「怎么连」</h2>
        <InfoBox kind="key" title="学习定位">
          这是状压部分的最后一课，也是最难的一课。建议先熟悉前四课，再来学习怎样把<strong>连通关系</strong>也压进整数。
        </InfoBox>
        <div className="prose">
          <p>
            先看要解决的问题：一张 <M>{'n\\times m'}</M> 的网格，有些格子是障碍。画<strong>一条闭合的线</strong>，每步走到上下左右相邻的格子，经过<strong>每个空格恰好一次</strong>，最后回到起点。有多少种画法？
          </p>
          <p>
            这样的线在每个空格里都连着两个邻居，或直走，或拐弯。可是「每格连两个邻居」还不够：画成两个分开的圈，也满足这一点。要保证只有一个圈，必须知道画到一半时<strong>哪些线头属于同一段线</strong>。棋盘状压只记哪些格子被占，记不下这种信息。
          </p>
          <p>
            插头 DP 从左上角开始，<strong>一格一格</strong>地决定线怎么走，状态只记已处理部分的边缘。它是<strong>轮廓线 DP</strong> 的一种：轮廓线就是「已处理的格子」与「未处理的格子」的分界线。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">轮廓线与「插头」</h2>
        <div className="prose">
          <p>
            按从上到下、从左到右的次序处理。处理完第 <M>{'i'}</M> 行第 <M>{'j'}</M> 列时，已处理的是上面 <M>{'i-1'}</M> 整行，加上本行的前 <M>{'j'}</M> 格。分界线是一条阶梯形的折线，由 <M>{'m+1'}</M> 条格子边组成（<M>{'m'}</M> 是列数）：<M>{'m'}</M> 条横边，每列一条；再加一条竖边，就是当前格的右边。从左到右给它们编号 <M>{'0'}</M> 到 <M>{'m'}</M>，叫作<strong>位置</strong>。
          </p>
          <p>
            已经画好的线，如果穿过某条分界边伸向未处理的格子，这条边上就有一个<strong>插头</strong>。未处理的格子必须把它接下去。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="g/plug/contour" label="轮廓线把网格分成已决与未决两区，线头从它上面探出来"><ContourFigure /></Diagram>
          <figcaption className="figure__cap">4×4 网格，刚处理完第 2 行第 3 列。轮廓线有 5 条边：3 条在第 2 行下方，1 条是当前格的右边，1 条在第 1 行第 4 列下方。</figcaption>
        </figure>
        <div className="prose">
          <p>
            状态要记两件事：<strong>哪些位置有插头</strong>，以及<strong>哪两个插头是同一段线的两头</strong>。已处理部分的每一段线都有两个头，两个头都在轮廓线上，所以插头总是成对的。
          </p>
          <p>
            <strong>为什么可以写成括号？</strong>设两段线的线头在轮廓线上交错排列，次序是「甲、乙、甲、乙」。甲段把轮廓线上方分成里外两块，乙的一头在里、一头在外，乙段就必须穿过甲段。但每个格子只能经过一次，两段线不能相交。所以两对线头只能<strong>并列</strong>或<strong>嵌套</strong>，与括号的配对规则完全相同。把每段线左边的头写成左括号 <M>{'1'}</M>，右边的头写成右括号 <M>{'2'}</M>，没有插头写 <M>{'0'}</M>，配对关系就能由括号串唯一还原。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="g/plug/brackets" label="轮廓线状态 1 0 2 0 1 2：括号两两配对"><BitLattice bits={[2, 1, 0, 2, 0, 1]} showBinary={false} cell={30} /></Diagram>
          <figcaption className="figure__cap">状态 1 0 2 0 1 2，也就是 ( · ) · ( )。位置 0 和 2 是同一段线的两头，位置 4 和 5 是另一段线的两头。</figcaption>
        </figure>
        <div className="prose">
          <p>
            <strong>为什么一定要记配对？</strong>设四个位置都有插头。配对是 <code>( ) ( )</code> 时，把中间两个接起来，两段线连成一段。配对是 <code>( ( ) )</code> 时，同样接中间两个，却会让里面那段线自己闭合成圈。插头的位置一样，接下去的结果不同，所以只记「有没有插头」不够。
          </p>
          <p>
            每个位置用 <strong>2 个二进制位</strong>，整条轮廓线压成一个整数：位置 <M>{'k'}</M> 的值是 <code>st &gt;&gt; (2 * k) &amp; 3</code>。画图时位置 0 在最左边，写成整数时它在最低位。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">逐格转移：新建、延续、合并、闭合</h2>
        <div className="prose">
          <p>
            设 <M>{'f[st]'}</M> 为：处理完当前这些格子、轮廓线状态恰好是 <M>{'st'}</M> 的画法数。处理第 <M>{'i'}</M> 行第 <M>{'j'}</M> 列之前，位置 <M>{'j-1'}</M> 正好是它的左边，位置 <M>{'j'}</M> 正好是它的上边。这两处的值叫<strong>左插头 <M>{'p'}</M></strong> 和<strong>上插头 <M>{'q'}</M></strong>。处理之后，位置 <M>{'j-1'}</M> 变成它的下边，位置 <M>{'j'}</M> 变成它的右边，其余位置不动。
          </p>
          <p>
            空格里的线恰好用掉两条边。已经从左边、上边进来几条，就决定了还要往下边、右边出去几条：
          </p>
        </div>
        <PlugContourDemo />
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>障碍格。</b>只有 <M>{'p=q=0'}</M> 才能继续，处理后两个位置仍是 0。有插头伸进障碍，这个状态就作废。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>新建：<M>{'p=q=0'}</M>。</b>没有线进来，但空格必须经过，所以线从下边和右边各出一头，是一段新的线。下边写 1，右边写 2。下面或右面的格子走不通时，这个状态作废。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>延续：恰有一个不是 0。</b>一条线进来，再出去一头，<strong>往下或往右</strong>，是两种不同的转移。还是同一个线头，括号不变。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>合并：<M>{'(p,q)=(1,1)'}</M> 或 <M>{'(2,2)'}</M>。</b>两段线在这一格接成一段，两个位置都变成 0，剩下的两头要重新配对。<code>( ( ) )</code> 接掉左边两个，剩下 <code>) )</code>，靠里的那个要改成左括号。它是 <M>{'q'}</M> 的配对。<M>{'(2,2)'}</M> 对称：把 <M>{'p'}</M> 的配对从左括号改成右括号。
            </div>
          </div>
          <div className="step">
            <span className="step__n">5</span>
            <div className="step__b">
              <b>合并：<M>{'(p,q)=(2,1)'}</M>。</b>左边那段的右头，接上右边那段的左头。剩下的恰好一左一右，不用改。
            </div>
          </div>
          <div className="step">
            <span className="step__n">6</span>
            <div className="step__b">
              <b>闭合：<M>{'(p,q)=(1,2)'}</M>。</b>左括号紧挨着右括号，它们必然互相配对，接起来就成了一个圈。<strong>只有当前格是最后一个空格时才允许</strong>，这时把方案数加进答案。提前闭合，后面的空格就不可能再加入这个圈。
            </div>
          </div>
        </div>
        <div className="prose">
          <p>
            <M>{'p,q'}</M> 各有 3 种取值，共 9 种组合：<M>{'(0,0)'}</M> 1 种，恰有一个是 0 的 4 种，都不是 0 的 4 种。上面第 2 到第 6 条正好全部覆盖。
          </p>
          <p>
            <strong>换行。</strong>一行处理完后，位置 <M>{'m'}</M> 是最后一格的右边，已到网格边界，一定是 0。下一行开始时，位置 0 变成新的左边界，也是 0，原来的位置 <M>{'k'}</M> 变成 <M>{'k+1'}</M>。每个位置占 2 位，所以整数要左移两位：
          </p>
          <MB>{'st \\leftarrow st\\,{<}{<}\\,2'}</MB>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍：2×3 的空网格</h2>
        <div className="prose">
          <p>列数 <M>{'m=3'}</M>，轮廓线有 4 个位置，开始时是 <code>· · · ·</code>，方案数为 1。</p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>第 1 行第 1 列：</b>左、上都没有插头，新建一对，得 <code>( ) · ·</code>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>第 1 行第 2 列：</b>左插头是右括号，延续。往下得 <code>( ) · ·</code>，往右得 <code>( · ) ·</code>，现在有 2 个状态。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>第 1 行第 3 列：</b>对 <code>( ) · ·</code>，左、上都没有插头，只能新建；但右边是边界，走不通，作废。对 <code>( · ) ·</code>，左插头只能往下，仍是 <code>( · ) ·</code>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>换行：</b>整体后移一位，得 <code>· ( · )</code>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">5</span>
            <div className="step__b">
              <b>第 2 行第 1、2 列：</b>已经是最后一行，只能往右延续，依次得 <code>· ( · )</code> 和 <code>· · ( )</code>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">✓</span>
            <div className="step__b">
              <b>第 2 行第 3 列：</b>左插头是左括号，上插头是右括号，又是最后一个空格，闭合。答案是 1，就是绕网格一圈的那条线。
            </div>
          </div>
        </div>
        <h3 className="subsection-title">再看一次合并：3×4 的空网格</h3>
        <div className="prose">
          <p>
            上面的网格太小，没有出现合并。换成 3 行 4 列，轮廓线有 5 个位置，跟着其中一种画法走：先在第 1 行画出并排的两段线，再在第 2 行把它们接起来。
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>第 1 行：</b>第 1、2 列一段，第 3、4 列一段，线头都朝下，得 <code>( ) ( ) ·</code>。换行后是 <code>· ( ) ( )</code>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>第 2 行第 1、2 列：</b>第 1 列的左括号往下，得 <code>( · ) ( )</code>；第 2 列的右括号往右，还在位置 2，状态不变。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>第 2 行第 3 列：</b>左插头是右括号，上插头是左括号，正是 <M>{'(2,1)'}</M>，合并。两个位置都变成 0，得 <code>( · · · )</code>，剩下的两头本来就配好了。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>第 2 行第 4 列：</b>上插头往下，得 <code>( · · ) ·</code>，换行后是 <code>· ( · · )</code>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">✓</span>
            <div className="step__b">
              <b>第 3 行：</b>左括号一路往右，到第 4 列与右括号相遇，这是最后一格，闭合。另一种画法是把它上下翻转，所以 3×4 的答案是 2。
            </div>
          </div>
        </div>
        <div className="prose">
          <p>
            <strong>为什么不重不漏？</strong>一种合法的画法，在每个格子里用哪两条边是确定的，所以它只对应一串转移，恰好被数一次。反过来，一串走到最后的转移，让每个空格恰好连着两条边，画出来的只能是一个或几个圈；而每个圈画完时都要做一次「闭合」，闭合只允许发生在最后一格，所以只有一个圈。
          </p>
        </div>
        <InfoBox kind="key" title="状态有多少：用哈希表的理由">
          <M>{'m=12'}</M> 时有 13 个位置，每个 2 位，数组下标的范围是 <M>{'4^{13}\\approx 6.7\\times10^7'}</M>；而括号能正确配对的只有 <M>{'41835'}</M> 种（Motzkin 数，大约按 <M>{'3^m'}</M> 增长）。所以用<strong>哈希表</strong>只存出现过的状态，并且只保留前后两格的表。对 <M>{'12\\times 12'}</M> 的空网格，同一时刻最多只有 <M>{'13943'}</M> 个状态。设 <M>{'C'}</M> 是状态数的上限，时间 <M>{'O(nm\\cdot C\\cdot m)'}</M>，最后一个 <M>{'m'}</M> 来自查找配对的括号；空间 <M>{'O(C)'}</M>。
        </InfoBox>
        <InfoBox kind="warn" title="常见陷阱：编号、终点、数值范围">
          合并要在<strong>旧状态</strong>上找配对，再去改新状态。闭合要判断的是<strong>最后一个空格</strong>，不是右下角，右下角可能是障碍。答案要在闭合时累加；若等全部处理完再读「没有插头」的状态，全是障碍的网格会得到 1。<M>{'12\\times 12'}</M> 空网格的答案约 <M>{'1.08\\times 10^{18}'}</M>，必须用 <code>long long</code>。
        </InfoBox>
        <div className="prose">
          <p>
            <strong>什么时候不需要这么复杂？</strong>如果允许画成好几个圈，就不必区分线头属于哪一段，每个位置只记有没有插头，<M>{'2^{m+1}'}</M> 个状态就够。多米诺骨牌铺满网格也是这样。只有题目要求<strong>单个圈、单条路径或整体连通</strong>时，才需要记配对。
          </p>
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P5056" name="【模板】插头 DP" src="洛谷原生" diff="NOI/NOI+/CTS">
          <Field k="题意">
            给 <M>{'n\\times m'}</M> 网格（<M>{'n,m\\le 12'}</M>，含障碍），求经过所有<strong>空格</strong>恰好一次的<strong>单条闭合回路</strong>有多少种。
          </Field>
          <Field k="为什么选它">
            要求最单纯：只有一个圈，只计数，每个空格都必须经过。前面讲的六条转移全部用到，没有别的条件。
          </Field>
          <Field k="状态 · 转移 · 复杂度">
            状态是轮廓线的括号编码，用哈希表存；按左、上插头的组合分六类转移；答案在最后一个空格闭合时累加。时间 <M>{'O(nm\\cdot C\\cdot m)'}</M>，<M>{'C\\le 41835'}</M>。
          </Field>
          <Field k="读代码时注意">
            <code>grid</code> 四周留一圈 0，越界的格子自动当作障碍。改括号用异或 3：<M>{'1\\oplus3=2'}</M>，<M>{'2\\oplus3=1'}</M>。换行时直接改写 <code>state</code>，之后只会遍历这张表，不再查找，所以不必重建哈希。
          </Field>
          <Field k="参考代码">
            <CodeBlock code={CODE_P5056} luogu="P5056" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <div className="prose" style={{ maxWidth: 'none', marginBottom: 'var(--sp-4)' }}>
          <p style={{ color: 'var(--text-2)', fontSize: '14px' }}>
            本站只收洛谷原生题，而插头 DP 的经典题多数在其他评测平台，所以这里以 <strong>P5056</strong> 为主，另配一道棋盘状压作对照。
          </p>
        </div>
        <Exercise pid="P5056" name="【模板】插头 DP" hint="先自己写出九种 (p,q) 组合各走哪条转移，再动手写代码。用本课的演示核对小网格：3×4 空网格是 2 种，4×4 是 6 种，3×3 是 0 种。" />
        <Exercise pid="P2704" name="[NOI2001] 炮兵阵地" hint="它不是插头 DP。比较两者的状态：炮兵的约束只看固定的几格，记最近两行的占用情况就够；单回路的约束是整体连通，必须记轮廓线上的配对。" />
      </section>

    </>
  )
}
