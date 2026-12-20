# BM4

[首页](https://hydrogenated233.github.io/bms-ordinal/) · [API 文档](https://hydrogenated233.github.io/bms-ordinal/docs.html) · [Playground](https://hydrogenated233.github.io/bms-ordinal/playground.html) · [浏览器版 JS](https://hydrogenated233.github.io/bms-ordinal/bms-ordinal.js)

基于原版 BM4 标记层级表的序数计算库。支持任意有限行的标准化、序数加法、Hessenberg 自然和、序数乘法、序数乘方、任意底的序数对数、序比较和基本列。TypeScript 编写，无运行时依赖，实例不可变。

## 快速开始

打开 [Playground](https://hydrogenated233.github.io/bms-ordinal/playground.html) 即可编写多行 JavaScript。已加载 `BM4`，点击“运行”或按 Ctrl / ⌘ + Enter，可查看 `console.log()` 和最后一个表达式的结果。每次运行都会重新初始化，默认 ω[n] = n。

从仓库克隆后，在项目目录用 Node.js 22 或更高版本构建。

```sh
git clone https://github.com/Hydrogenated233/bms-ordinal.git
cd bms-ordinal
npm ci
npm run build
```

构建后可以直接导入 ES 模块。

```js
import BM4 from './dist/index.js'

const w = BM4.OMEGA
console.log(BM4.add(1, w).toCNF())             // ω
console.log(BM4.naturalAdd(1, w).toCNF())      // ω + 1
console.log(w.add(1).pow(2).toCNF())           // ω^2 + ω + 1
console.log(BM4.mul(2, w).toCNF())             // ω
console.log(w.mul(2).toCNF())                  // ω·2
console.log(BM4.pow(2, 'ω + 3').toCNF())       // ω·8
console.log(BM4.from('ω·8').log(2).toCNF())    // ω + 3
console.log(w.pow('ω').toBMS())                // (0)(1)(2)
console.log(BM4.max(5, 'ω', 'ε0').toCNF())     // ε₀
console.log(w.fs(3).toBigInt())                // 3n
console.log(w.fs(3, { offset: 1 }).toBigInt()) // 4n
```

要在另一个项目中使用，先在仓库中运行 `npm pack`，再到目标项目运行 `npm install ./bms-ordinal-0.3.0.tgz`，按需替换为压缩包的实际路径。安装后用 `import BM4 from 'bms-ordinal'` 或 `const { BM4 } = require('bms-ordinal')`。直接在网页引入时只需一个脚本文件。

```html
<script src="./dist/bms-ordinal.js"></script>
<script>
  const a = new BM4('()(1,1)(2,2,1)')
  console.log(a.toBMS())  // (0,0,0)(1,1,1)
</script>
```

## 输入与输出

- `new BM4(x)` 与 `BM4.from(x)` 接受序数实例、非负安全整数、非负 bigint、十进制字符串、按列的二维数组、BM4 括号串和算术表达式。构造时自动标准化。零用 `0` 或空数组表示，单个 `()` 表示一。
- 短列末尾补零。标准化后去掉多余的全零高行，最小高度为 1。`BM4.fromParents('()(1,1)(2,2,2)')` 接受从 1 起编号的父地址，0 表示无父项。数值深度和父地址必须符合最近较小规则。非法输入抛出异常。
- `BM4.isStandard(matrix)` 检查原始数值矩阵，`BM4.normalize(x)` 返回标准化的序数实例。`toArray()`、`toParents()` 导出数值列或父地址列的副本。`height` 为 number，`width` 为 bigint。
- 表达式支持 `ω`、`omega`、`ε0`、`ε₀`，以及 `BMS[()(1,1,1)]` 这样的矩阵字面量。优先级从高到低为右结合的 `^`、乘法 `*` 或 `·`、同级左结合的 `+` 和 `⊕`。纯括号矩阵按 BM4 读入，混合算式内用 `BMS[...]` 区分矩阵与分组。
- `toBMS()` 和 `toJSON()` 返回同一个规范 BM4 字符串，零为 `"0"`，一为 `"(0)"`。超过 100 万格时改用可读回的压缩形式，例如 `BMS[(0)(1)]*1000000000000+3`。实例只保存 BM4 主项和系数，输入记号、额外零行、基本列偏移等信息均不随值保存。
- `toString()` 便于简短显示，有限数返回十进制，超过 4096 格的无限序数使用压缩形式。`toCNF()` 输出康托标准形，未命名的 ε 不动点保留为 BM4 字面量。`toBigInt()` 仅适用于有限序数。

```js
const x = BM4.fromOCF('ψM(0)')
const json = JSON.stringify(x)                  // '"(0,0)(1,1)"'
console.log(json === JSON.stringify(BM4.from('0 1100'))) // true
console.log(BM4.from(JSON.parse(json)).eq(x))             // true
```

## BM4、BOCF 与 MOCF 互转

两种 OCF 共用 [EBO-Translator.html](ref/EBO-Translator.html) 的转换算法，运行时无需加载网页。用 `BM4.fromOCF(text)` 读入任一体系或混合表达式。`toBOCF()` 固定使用 `ψB` 和下划线下标，`toMOCF()` 固定使用 `ψM` 和方括号下标。两个方法的结果都能直接交回 `BM4.fromOCF()`。

```js
const a = BM4.fromOCF('ψM(ψB[1](0))')
console.log(a.toBMS())                                // (0,0)(1,1)(2,1)
console.log(a.toBOCF())                               // ψB(ψB_1(Ω))
console.log(a.toMOCF())                               // ψM(Ω)
console.log(BM4.fromOCF('ψM(ψB_1(0))').eq(a))        // true
console.log(BM4.fromOCF('ψB(Ω[ψM(0)])').toMOCF())    // ψM(Ω[ψM(0)])
console.log(BM4.fromOCF('ψ(0)', { defaultPsi: 'M' }).toCNF()) // ε₀
console.log(new BM4('ψB(0) ⊕ ψM(0)').toCNF())        // ε₀ + 1
```

- `ψB(0)` 等于 1，`ψM(0)` 等于 ε₀。`ψB`、`ψM` 可以混合嵌套，包括出现在下标中。两种体系中的 `ψ` 与 `Ω` 都接受 `_1`、`_{1}`、`[1]`、`₁` 等写法。
- 从附件直接粘贴裸 `ψ` 时，通过 `{ defaultPsi: 'B' }` 或 `{ defaultPsi: 'M' }` 指定其含义。嵌套的裸 `ψ` 继承最近一层的记号，显式标记优先。没有上下文的裸 `ψ` 会报错。
- `fromOCF` 要求整体为可数标准式，加数按非增顺序排列。内部可以含 Ω 等不可数项。转换会检查闭包条件和回译结果。需要先做加法、自然和等运算时，可在 `new BM4(...)` 的算式中使用显式标记的可数 OCF 项。

| BM4 简写 | BOCF | MOCF |
| --- | --- | --- |
| `0 1` | `ω` | `ω` |
| `0 11` | `ψB(Ω)` | `ψM(0)` |
| `0 11 11` | `ψB(Ω×2)` | `ψM(1)` |
| `0 11 22` | `ψB(Ω_2)` | `ψM(ψM[1](0))` |
| `0 111` | `ψB(Ω_{ω})` | `ψM(Ω[ω])` |
| `0 111 211 31` | `ψB(Ω_{Ω})` | `ψM(Ω[Ω])` |

简写用空格分列，每个数字对应一行，只适合单格值小于 10 的矩阵。单独的 `"0"` 表示零。多位数值请用括号写法，例如 `(0,0)(1,0)`。

OCF 互转只支持 **0 ≤ α < EBO**。常量 `BM4.EBO` 等于 `BM4.from('0 111 211 31 2')`。到达上限时仍可使用 BM4 进行比较、展开和运算。转换沿用附件的计算预算，最多 1800 列，高阶段的 0-Y 逆向搜索最多 650 项，超限会抛出 `RangeError`。

## 运算与比较

以下二元方法同时支持 `a.method(b)` 和 `BM4.method(a,b)`。

| 方法 | 语义 |
| --- | --- |
| `add` | 序数加法。右侧首项吸收左侧较小的尾项 |
| `naturalAdd`、`naturalSum` | 自然和。按指数合并两边的系数，满足交换律 |
| `mul` | 序数乘法，左因子在前 |
| `pow` | 序数乘方，约定 0⁰ = 1 |
| `log` | 以 b 为底求 a 的序数对数，返回满足 b<sup>q</sup> ≤ a 的最大序数 q |
| `cmp` | 小于、等于、大于分别返回 −1、0、1 |
| `eq neq lt lte gt gte` | 相等、不等、小于、小于等于、大于、大于等于 |
| `min max` | 取极值，可传多个参数 |

比较先标准化，再按列逐行比较数值，缺失高行视为零，真前缀较小。内部将相邻相同的加法主项用 bigint 系数保存。比较大系数时无需重复生成所有列。

`BM4.omegaPow(x)` 计算 ωˣ。`a.logOmega()` 取非零序数的首项指数。例如 `BM4.from('ω^3·4 + 5').logOmega().eq(3)` 为真。另有 `isZero()`、`isFinite()`、`isSuccessor()`、`isLimit()` 以及常量 `ZERO`、`ONE`、`OMEGA`、`EPSILON_0`。

### 序数对数

`a.log(b)` 与 `BM4.log(a, b)` 都返回满足 **b<sup>q</sup> ≤ a < b<sup>q+1</sup>** 的序数 q。要求 a > 0 且 b > 1，否则抛出 `RangeError`。以 ω 为底时，`a.log('ω')` 等价于 `a.logOmega()`。

```js
const b = BM4.from('ω + 1')
BM4.log(80, 3).toCNF()                    // 3
BM4.from('ω^2 + ω').log(b).toCNF()       // 1
BM4.from('ω^2 + ω + 1').log(b).toCNF()   // 2
BM4.from('ω^ω').log(b).toCNF()           // ω
```

因为 (ω + 1)² = ω² + ω + 1，去掉末尾的 1 就会落在前一个区间。对数直接比较 BM4 主项、系数和必要的尾项，无须转为 CNF 文本或 OCF，也无须完整展开候选幂。仍受下文的矩阵预算限制。[在 Playground 中试用](https://hydrogenated233.github.io/bms-ordinal/playground.html#log)

## 基本列

`fs(n, options)` 与 `expand(n, options)` 等价，也可以调用 `BM4.fs(a,n,options)`。下标须为非负安全整数或 bigint。

`BM4.setFSOffset(1)` 会改变同一库实例中后续所有基本列调用的默认偏移，包括已创建的序数。`BM4.fsOffset` 可读出当前设置。单次传入 `offset` 只影响该次调用。

```js
const omega = BM4.OMEGA
console.log(omega.fs(3).toBigInt())                // 3n
BM4.setFSOffset(1)
console.log(omega.fs(3).toBigInt())                // 4n
console.log(BM4.expand('ω', 3, { offset: 0 }).toBigInt()) // 3n
console.log(BM4.fsOffset)                          // 1
BM4.setFSOffset(0)
```

| α | 默认 α[0] | 默认 α[1] | 默认 α[3] | `{offset:1}` 下的 α[3] |
| --- | --- | --- | --- | --- |
| ω | 0 | 1 | 3 | 4 |
| ω·2 | ω | ω+1 | ω+3 | ω+4 |
| ω² | 0 | ω | ω·3 | ω·4 |
| ω^ω | 1 | ω | ω³ | ω⁴ |
| ε₀ | 0 | 1 | ω^ω | ω^(ω^ω) |

默认把 n 当作末块的总份数。对极限序数，n ≥ 1 时对应上游 `expand(n-1)`，n = 0 时只保留复制根之前的前缀。指定 `{offset:1}` 对应上游 `expand(n)`。两种模式下零返回零，后继序数返回前驱。

## 计算范围与验证

标准化依据 [bms-levels](https://github.com/hzyhhzy/googology-misc/tree/e1ee3d97f72438956ca32e4978f58d4b9cdfd15d/bms-levels) 的 BM4 定义和通用改写算法。静态与实例方法的用法参考 [PowiainaNum.js](https://github.com/VeryrrDefine/PowiainaNum.js)。

- 计算 ωˣ 时，在 x 的矩阵前插入零列，将原列的第一行加一，再标准化。乘法与乘方按康托标准形计算。对有限底数 a > 1 及非零极限指数 λ，先求满足 ω·q = λ 的 q，再用 a^λ = ω^q。
- 单次实体矩阵上限为 100 万格，通用改写按各轮表格大小累计，预算为 5000 万格。有限幂在指数乘以底数二进制位数减一超过 800 万时提前拒绝。超限抛出 RangeError。重复项的系数可以很大，例如 `BM4.fs('ω^2', 10n**24n)` 可直接比较和读取宽度。尚未实现上游对两行指数族与上升链的超大矩阵按列查询。
- 上游 Lean 证明针对其 BM4 算法。本库的 TypeScript 实现、算术和默认的零下标约定只做了程序测试。

使用 Node.js 22 或以上版本，在项目目录运行以下命令。

```sh
npm ci
npm test
npm run verify
npm run verify:ocf
npm pack
```

`npm test` 会构建三种入口并运行离线测试。`npm run verify` 会下载指定提交的网页，核对 SHA-256 后对照 16,721 组标准化输入、50,163 次基本列展开及 23,466 个标准主项的 ω 乘方和首项指数。已有该版本的网页时，可离线运行 `npm run verify -- /path/to/index.html`。

`npm run verify:ocf` 默认读取仓库里的 `ref/EBO-Translator.html`，也可用 `npm run verify:ocf -- "路径/EBO-Translator.html"` 指定同一版本的本地副本。脚本校验文件哈希后，枚举 0 至 9 个 ψ 节点的 15,891 个可数标准式，逐个核对 BOCF、MOCF 和 BM4。对至多 5 个节点的项，还会核对 16,428 次序数加法、乘法和乘方，再用其中 5,328 个底数大于 1 的幂检验 `b.pow(q).log(b).eq(q)`。

## 增量游戏压力测试

[在线模拟](https://hydrogenated233.github.io/bms-ordinal/playground.html#factory) · [实测数据和复现方法](STRESS.md)

每帧累积金币和序数点数，每秒自动购买或重置。运行 `npm run stress -- 86400 8` 模拟 8 条生产线运转 24 小时。脚本逐秒对照在线和离线结果，另用逐级扣款和连续乘法检验批量购买与对数等级。每分钟保存并读回一次。

## 本地文档与 Playground

直接打开 [docs/index.html](docs/index.html) 或 [docs/playground.html](docs/playground.html) 即可离线使用。GitHub Pages 从 `main` 的 `/docs` 发布。修改库或 [文档示例](docs/docs.html) 后运行 `npm test`，将自动生成的 `docs/bms-ordinal.js` 和 `docs/examples.js` 随源码一起提交。
