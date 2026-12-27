import { Link } from 'react-router-dom'
import { MousePointerClick } from 'lucide-react'
import { M, MB } from '../../components/ui/Math'
import InfoBox from '../../components/ui/InfoBox'
import CodeBlock from '../../components/ui/CodeBlock'
import CoverDemo from '../../components/demos/treedp/CoverDemo'
import { ExampleCard, Field, Exercise } from '../../components/ui/ProblemBits'
import { Diagram } from '../../components/stage/diagrams/Diagram.tsx'
import { ThreeStateFigure, IndepDecisionFigure, PostorderFigure } from './TreeArt'

const CODE_P2458 = `
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;
typedef long long ll;

const int N = 1505;
const ll INF = 1e15;
vector<int> g[N];
ll c[N];                      // c[u]：在 u 放警卫的造价
ll dp[N][3];                  // 0：放警卫  1：被某个孩子看住  2：先不管 u，等父亲来看
bool hasFa[N];

void dfs(int u)
{
    dp[u][0] = c[u];          // 放警卫：先付自己的造价
    dp[u][2] = 0;             // 等父亲：孩子都要靠自己这一侧解决
    ll extra = INF;           // 让某个孩子改放警卫，最少多花多少

    for (int v : g[u])
    {
        dfs(v);
        dp[u][0] += min({dp[v][0], dp[v][1], dp[v][2]});  // u 能看住孩子，三种都行
        ll self = min(dp[v][0], dp[v][1]);                // 孩子不靠 u
        dp[u][2] += self;
        extra = min(extra, dp[v][0] - self);
    }

    if (g[u].empty()) dp[u][1] = INF;     // 叶子没有孩子，不可能被孩子看住
    else dp[u][1] = dp[u][2] + extra;     // ★至少一个孩子放警卫
}

int main()
{
    int n;
    cin >> n;
    for (int i = 1; i <= n; i++)
    {
        int u, cost, k;
        cin >> u >> cost >> k;
        c[u] = cost;
        while (k--)
        {
            int v;
            cin >> v;
            g[u].push_back(v);
            hasFa[v] = true;
        }
    }

    int root = 1;
    while (hasFa[root]) root++;

    dfs(root);
    cout << min(dp[root][0], dp[root][1]) << endl;  // 根没有父亲，不能取状态 2
    return 0;
}`

const CODE_P2585 = `
#include <iostream>
#include <string>
#include <vector>
#include <algorithm>
using namespace std;

const int N = 500005;
int most[N][3], least[N][3];  // u 涂 0/1/2 色时，子树里绿点的最多、最少个数；1 是绿
                              // 0 号表示没有孩子，它的值一直是 0

int main()
{
    string s;
    cin >> s;
    int n = s.size();

    // 序列是先序：每个数字是该点的孩子个数。倒着扫，孩子先于父亲
    vector<int> st;                       // 已算好、还没有认领父亲的子树
    for (int u = n; u >= 1; u--)
    {
        int l = 0, r = 0;
        if (s[u - 1] >= '1')              // 至少一个孩子：栈顶是左孩子
        {
            l = st.back();
            st.pop_back();
        }
        if (s[u - 1] == '2')              // 两个孩子：再取一个是右孩子
        {
            r = st.back();
            st.pop_back();
        }

        for (int col = 0; col < 3; col++)
        {
            int hi = -1, lo = N;
            for (int a = 0; a < 3; a++)
            {
                for (int b = 0; b < 3; b++)
                {
                    if (a == col || b == col || a == b) continue;  // ★三者互不同色
                    hi = max(hi, most[l][a] + most[r][b]);
                    lo = min(lo, least[l][a] + least[r][b]);
                }
            }
            most[u][col] = hi + (col == 1);
            least[u][col] = lo + (col == 1);
        }
        st.push_back(u);
    }

    cout << max({most[1][0], most[1][1], most[1][2]}) << " "
         << min({least[1][0], least[1][1], least[1][2]}) << endl;
    return 0;
}`

export default function TreeCover() {
  return (
    <>
      <section className="lesson">
        <h2 className="section-title">每个点都要有人看住</h2>
        <div className="prose">
          <p>
            在树上放<strong>警卫</strong>，一个警卫能看住自己和所有相邻的点。要让<strong>每个点都被看住</strong>，最少放几个，或者最少花多少钱？
            这样的点集叫<strong>支配集</strong>：每个点要么在集合里，要么与集合里的某个点相邻。
          </p>
          <p>
            它和前面讲过的<strong>点覆盖</strong>很像，但要求不同。点覆盖要看住每条<strong>边</strong>，支配集要看住每个<strong>点</strong>。
            在链 <M>{'1-2-3-4'}</M> 上放 1 和 4，每个点都被看住了，边 <M>{'2\\text{-}3'}</M> 却两端都没有人。
            在 6 个点的链上，点覆盖至少要 3 个点，支配集只要 2 和 5 两个点。
          </p>
          <p>
            所以两个状态不够用了。一个<strong>没放警卫</strong>的点，可能已经被孩子看住，也可能只能<strong>指望父亲</strong>。
            这两种情况对父亲的要求不同，必须分开记。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="f/cover/states" label="支配集的三种状态"><ThreeStateFigure /></Diagram>
          <figcaption className="figure__cap">
            支配集需要<strong>三个</strong>状态：自己放警卫、被某个孩子看住、等父亲来看。
          </figcaption>
        </figure>
      </section>

      <section className="lesson">
        <h2 className="section-title">三个状态：谁来看住 u</h2>
        <div className="prose">
          <p>
            三个状态都表示 <M>{'u'}</M> 的子树里的最小造价，并且<strong>子树里除 u 以外的点都已被看住</strong>。区别只在 <M>{'u'}</M> 自己：
          </p>
          <p>
            <M>{'dp[u][0]'}</M>：u <strong>放警卫</strong>。
            <M>{'dp[u][1]'}</M>：u 不放，<strong>至少一个孩子放了警卫</strong>。
            <M>{'dp[u][2]'}</M>：u 不放，<strong>不要求它已被看住</strong>，留给父亲负责。
          </p>
          <p><strong>u 放警卫。</strong>它能看住所有孩子，所以每个孩子三种状态都行，各取最小：</p>
          <MB>{'dp[u][0]=c_u+\\sum_{c}\\min\\big(dp[c][0],dp[c][1],dp[c][2]\\big)'}</MB>
          <p><strong>u 等父亲。</strong>u 没有警卫，帮不了孩子，所以每个孩子不能是状态 2：</p>
          <MB>{'dp[u][2]=\\sum_{c}\\min\\big(dp[c][0],dp[c][1]\\big)'}</MB>
          <p>
            <strong>u 被孩子看住。</strong>孩子同样只能是状态 0 或 1，但至少有一个是 0。
            先让每个孩子各取最小，再挑一个孩子改成放警卫，选多花得最少的那个：
          </p>
          <MB>{'dp[u][1]=dp[u][2]+\\min_{c}\\big(dp[c][0]-\\min(dp[c][0],dp[c][1])\\big)'}</MB>
          <p>
            为什么只改一个就够？任何合法选法里都有某个孩子 <M>{'x'}</M> 放了警卫，其余孩子最少也要花各自的最小值，所以总造价不小于「只强制 <M>{'x'}</M>」的造价。
            对所有 <M>{'x'}</M> 取最小就是答案。若某个孩子本来就是放警卫最省，多花的就是 0。
          </p>
          <p>
            <strong>叶子</strong>没有孩子：<M>{'dp=(c_u,\\ \\infty,\\ 0)'}</M>。<strong>根</strong>没有父亲，答案是 <M>{'\\min(dp[root][0],\\,dp[root][1])'}</M>。
            每条边只合并一次，时间、空间都是 <M>{'O(n)'}</M>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="f/cover/ledger" label="独立集记两格，支配集多记一格「等父亲」"><IndepDecisionFigure /></Diagram>
          <figcaption className="figure__cap">
            独立集只记「选」与「不选」两格，支配集多记一格 <M>{'dp[u][2]'}</M>：u 还没人看住，留给父亲处理。
          </figcaption>
        </figure>
        <InfoBox kind="key" title="本质">
          一个约束如果要等父亲才能满足，就给它单独一个状态。后序遍历时孩子先算，父亲还没决定，「等父亲」正是把没有满足的要求带上去。
          状态 1 也满足状态 2 的条件，两者有<strong>重叠</strong>。求最小值时重复考虑没有关系；如果改成数方案，就必须让状态互不重叠。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">跟着算一遍</h2>
        <div className="prose">
          <p>
            小树：根 <M>{'1'}</M> 带 <M>{'2,3,4'}</M>；<M>{'2'}</M> 带一个孩子 <M>{'5'}</M>。造价 <M>{'c=[5,3,4,6,2]'}</M>。后序为 <M>{'5,2,3,4,1'}</M>：
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step__n">1</span>
            <div className="step__b">
              <b>叶子 5、3、4。</b><M>{'dp[5]=(2,\\infty,0)'}</M>，<M>{'dp[3]=(4,\\infty,0)'}</M>，<M>{'dp[4]=(6,\\infty,0)'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">2</span>
            <div className="step__b">
              <b>节点 2</b>（造价 3，孩子 5）。放警卫：<M>{'3+\\min(2,\\infty,0)=3'}</M>；等父亲：<M>{'\\min(2,\\infty)=2'}</M>；
              被孩子看住：<M>{'2+(2-2)=2'}</M>。得 <M>{'dp[2]=(3,2,2)'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">3</span>
            <div className="step__b">
              <b>根 1 放警卫</b>（造价 5）。孩子 2 取 2，孩子 3、4 等父亲取 0：<M>{'dp[1][0]=5+2+0+0=7'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">4</span>
            <div className="step__b">
              <b>根 1 被孩子看住。</b>孩子各取前两格的最小值：<M>{'2+4+6=12'}</M>。3 和 4 已经放了警卫，不用再加，<M>{'dp[1][1]=12'}</M>。
            </div>
          </div>
          <div className="step">
            <span className="step__n">✓</span>
            <div className="step__b">
              <b>答案</b> <M>{'\\min(7,12)=7'}</M>：根 1 放警卫，看住 2、3、4；叶子 5 自己放一个，造价 <M>{'5+2=7'}</M>。
            </div>
          </div>
        </div>
        <div className="prose">
          <p>
            <strong>怎样找回警卫的位置？</strong>从根往下，每个点带着自己的状态，再决定孩子的状态。
            状态 0 的孩子取三个值里最小的那个状态；状态 2 的孩子取前两个里较小的；状态 1 与状态 2 相同，只是还要让「多花得最少」的那个孩子取状态 0。
            上例中 1 取状态 0；2 的最小值是 2，取状态 1；于是它唯一的孩子 5 必须放警卫。
          </p>
        </div>
        <div className="pointer-cue">
          <MousePointerClick size={18} />
          下面的演示逐点算出三个状态，最后标出谁<strong>放了警卫</strong>、谁<strong>被看住</strong>。改动造价，看警卫的位置怎样变化。
        </div>
      </section>

      <section className="lesson">
        <h2 className="section-title">看三个状态逐点算出来</h2>
        <CoverDemo />
      </section>

      <section className="lesson">
        <h2 className="section-title">三色染色：同时求绿点的最多与最少</h2>
        <div className="prose">
          <p>
            再看一个状态更多的例子。给二叉树的每个点涂红、绿、蓝之一，要求<strong>父子不同色、兄弟不同色</strong>，问<strong>绿点最多几个、最少几个</strong>。
          </p>
          <p>
            父亲选颜色时要知道孩子的颜色，所以状态按颜色分：<M>{'f[u][col]'}</M> 是 u 涂 <M>{'col'}</M> 色时子树里绿点的最多个数。
            记 <M>{'g(col)'}</M> 在 <M>{'col'}</M> 为绿色时等于 1，否则等于 0。左右孩子为 <M>{'l,r'}</M>，枚举它们的颜色 <M>{'a,b'}</M>：
          </p>
          <MB>{'f[u][col]=g(col)+\\max_{a\\ne col,\\ b\\ne col,\\ a\\ne b}\\big(f[l][a]+f[r][b]\\big)'}</MB>
          <p>
            求最少时，另开一个数组，把 <M>{'\\max'}</M> 换成 <M>{'\\min'}</M>。缺少的孩子当作值全为 0 的空树，不会影响结果。
            <M>{'col,a,b'}</M> 的合法组合只有 6 种，每个点花常数时间，总共 <M>{'O(n)'}</M>。
          </p>
        </div>
        <figure className="figure">
          <Diagram id="f/cover/colour" label="孩子每种颜色的最优值先备好，父亲挑不冲突的一对"><PostorderFigure /></Diagram>
          <figcaption className="figure__cap">
            染色也按后序：孩子每种颜色的最优绿点数先备好，父亲再枚举不冲突的颜色组合。
          </figcaption>
        </figure>
        <InfoBox kind="warn" title="易错点：最值与方案数不要混用">
          这里求的是绿点个数的<strong>最值</strong>。如果问「合法染色有多少<strong>种</strong>」，就要把左右孩子的方案数<strong>相乘</strong>，再对所有合法的 <M>{'(a,b)'}</M> <strong>相加</strong>，而且空孩子要单独处理，否则同一种染色会被数多次。
          数方案的写法见 <Link to="/part/f/count" style={{ color: 'var(--accent-2)' }}>方案数 / 距离统计</Link>。
        </InfoBox>
      </section>

      <section className="lesson">
        <h2 className="section-title">例题</h2>

        <ExampleCard pid="P2458" name="[SDOI2006] 保安站岗" src="SDOI 2006" diff="普及+/提高-">
          <Field k="题意">
            树上每点放保安有造价 <M>{'c_i'}</M>，保安可看守<strong>自己与相邻点</strong>。求看守全部点的<strong>最小造价</strong>。
          </Field>
          <Field k="对应关系">
            就是带权的最小支配集，三个状态依次是放警卫、被孩子看住、等父亲来看。
          </Field>
          <Field k="转移 · 复杂度">
            见上方三条方程；一遍 DFS，<M>{'O(n)'}</M>。根取 <M>{'\\min(dp[root][0],dp[root][1])'}</M>。
          </Field>
          <Field k="参考代码（三状态 DFS）">
            <CodeBlock code={CODE_P2458} luogu="P2458" />
          </Field>
        </ExampleCard>

        <ExampleCard pid="P2585" name="[ZJOI2006] 三色二叉树" src="ZJOI 2006" diff="普及+/提高-">
          <Field k="题意">
            用一串数字描述二叉树，按上面的规则染三种颜色，求<strong>绿点个数的最大值与最小值</strong>。
          </Field>
          <Field k="读入">
            数字按<strong>先序</strong>排列，每个数字是该点的孩子个数 0、1 或 2，后面依次接左右子树。
            倒着扫描，孩子先于父亲算好并压入栈；轮到父亲时，栈顶是左孩子，再下面一个是右孩子。这样不用建树，也不会因为树太深而爆栈。
          </Field>
          <Field k="转移 · 复杂度">
            <M>{'f[u][col]=g(col)+\\max(f[l][a]+f[r][b])'}</M>，<M>{'col,a,b'}</M> 互不相同；求最少时换成 <M>{'\\min'}</M>。时间、空间都是 <M>{'O(n)'}</M>。
          </Field>
          <Field k="参考代码（倒扫先序 + 按颜色 DP）">
            <CodeBlock code={CODE_P2585} luogu="P2585" />
          </Field>
        </ExampleCard>
      </section>

      <section className="lesson exercises">
        <h2 className="section-title">练习</h2>
        <Exercise pid="P2279" name="[HNOI2003] 消防局的设立" hint="看守距离扩大到 2 的支配集。状态要按「最近的消防局有多远」和「还有多远的点没人管」分得更细；也可以贪心，每次取最深的未覆盖点，在它的祖父处设局。" />
        <Exercise pid="P5018" name="[NOIP 2018 普及组] 对称二叉树" hint="对每个点，让左右子树同时往下比较：左的左对右的右，左的右对右的左，权值也要相同。一次比较不超过较小子树的点数，总共 O(n log n)。" />
        <Exercise pid="P2585" name="[ZJOI2006] 三色二叉树" hint="独立写一遍：先序数字串倒着扫，用栈找到左右孩子。注意只有一个孩子的点，并让最多与最少两个数组同步转移。" />
      </section>

    </>
  )
}
