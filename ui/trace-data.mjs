// Explanatory snapshots keyed to the unchanged C17 example. Some steps are hypothetical branches.
const frames=String.raw`
first 3:进入 main，尚未输出|4:新增输出 Ready↵|5:新增输出 Go!↵|6:返回值 0，输出不变
keyboard 4:注释，输出为空|5:本行输出 A↵|6:注释，已有输出不变|7:本行输出 ··B↵
printing 4:输出 Load:·50%↵|5:第二行已有 ··|6:第二行变成 ··*↵|7:第三行 ·***↵
repair 4:忽略注释|5:输出 A↵|6:输出 B↵
design 4-5:每盒 6 支 × 4 盒，另送 2 支|4:bought = 6 × 4 = 24|5:total = 24 + 2 = 26|6:输出 26↵
values 4:original = 20|5:balance = 20|6-7:balance 20 → 13 → 16|8:original = 20，balance = 16
literals 4:12 → 12|4:012 → 10，0x12 → 18|4:输出 12·10·18↵|5:输出 0.25·7↵
input 5:a = 3，b = 5|5:scanf 返回 2|6:perimeter = 2 × (3 + 5) = 16|7:输出 16↵
arithmetic 5-6:sum = 5 + 8 = 13|7:13 / 2 → 6|7:13 / 2.0 → 6.5|7:换例 4 + 8 = 12，两种商都是 6
updates 5:n = 4|6:old = 4，n = 5|7:next = 6，n = 6|8:输出 4·6·6↵
format 6:id = 7，price = 3.5|7:%04d → 0007|7:%6.2f → ··3.50|7:输出 [0007][··3.50]↵
digits 6:h = 3672 / 3600 = 1|7:m = 61 % 60 = 1|8:s = 3672 % 60 = 12|9:输出 01:01:12↵
math 6:a = 3，b = 4|7:square = 9 + 16 = 25|8:diagonal = √25 = 5|9:输出 5.00↵
condition 5-6:t = 0，0 < 0 为假|8-9:输出 water↵|6-7:换例 t = -1 → ice
ranges 6:h = 5，h < 0 为假|8:5 ≤ 2 为假|11-12:fee = 6 + 3 × 2 = 12|8-9:换例 h = 2 → 6
logic 6:ordinary = 1|7:2024 % 400 = 24|7:假或真 → 真 → leap|6-8:换例 1900 → normal，2000 → leap
swap 5:a, b, c = 7, 5, 2|6:a, b, c = 5, 7, 2|7:a, b, c = 2, 7, 5|8-9:a, b, c = 2, 5, 7
ternary 5:a = 12，b = 8，count = 3|6:12 < 8 → 0，price = 8|7:8 × 3 = 24
choices 6:a = 8|6:op = '-'，b = 3|7,9:8 - 3 = 5|9:break → 离开 switch
count 6-7:i = 1，sum = 0|7-8:i = 1，sum = 0 + 1 = 1|7-8:i = 2，sum = 1 + 4 = 5|7-8:i = 3，sum = 5 + 9 = 14|7:i = 4，4 ≤ 3 → 0|10:14↵
looptrace 4-6:n = 3，total = 0|7-9:i = 1，total 0 → 1|7-9:i = 2，total 1 → 3|7-9:i = 3，total 3 → 6|6:i = 4，4 ≤ 3 为假
sentinel 5,8:x = 4，sum = 4|7:x = -2，跳过，sum = 4|8:x = 7，sum = 11|6,10:x = 0，结束，输出 11
extrema 4,6:best = -8，pos = 1|10-12:best = -3，pos = 2|10:-5 > -3 为假，pos = 2|10,15:-3 > -3 为假，pos = 2
split 7-10:digit = 0，sum = 0，n = 502|7-10:digit = 2，sum = 2，n = 50|7-10:digit = 0，sum = 2，n = 5|7-12:digit = 5，sum = 7，count = 4
series 7-9:i = 0，sum = 1|7-9:i = 1，sum = 1 − 1/3|8,11:i = 2，sum ≈ 0.866667
epsilon 5-6:eps = 0.25，sum = 0，term = 1|8-10:sum = 1，下一项 0.5|8-10:sum = 1.5，下一项 0.25|8-9,12:sum = 1.75，停止
nested 6-10:row = 1，输出 *↵|6-8:row = 2，col = 1 → *|7-8:row = 2，col = 2 → **|7,10:3 > 2 → **↵|6-10:row = 3，输出 ***↵
enumerate 7-8:left = 12，count = 1|7-8:left = 10、8，count = 1|7-8:left = 6，count = 2|6,10:a = 6 时不进入循环，输出 2
prime 6:n = 49，prime = 1|7-8:49 % 2 = 1|7-8:49 % 3 = 1，49 % 4 = 1|7-8:49 % 5 = 4，49 % 6 = 1|7:7 ≤ 49 / 7 → 1|8-10:d = 7，49 % 7 = 0，prime = 0|13:输出 NO↵
pair 6:a = 0，b = 1|8-10:next = 0 + 1 = 1，(a, b) → (1, 1)|8-10:next = 1 + 1 = 2，(a, b) → (1, 2)|8-10:next = 1 + 2 = 3，(a, b) → (2, 3)|8-10:next = 2 + 3 = 5，(a, b) → (3, 5)|8-10:next = 3 + 5 = 8，(a, b) → (5, 8)|7,12:i = 5，a = 5 → 5↵
contract 10-11:x = 4，y = 9|3-4:a > b 为假|5,11:返回 b，result = 9|12:输出 9↵
scope 9-11:调用前 n = 7|3-5:形参 n 由 7 变成 8|11-12:main 的 n = 7，result = 8|11:换写法 n = plusOne(n) → 8
product 11-13:n = 4，s = 0|4-6,13:fact(1) = 1，s = 1|5,13:fact(2) = 2，s = 3|5,13:fact(3) = 6，s = 9|4-6:p = 1 → 2 → 6 → 24|13:s = 9 + 24 = 33|14:24·33↵
helpers 3-4:同时是 2 和 3 的倍数|8-10:i 从 1 到 14，count 从 0 起|10:命中 6 和 12，count = 2|11,17:返回并输出 2
void 4,11:连续输出三个 =|5:输出换行↵|4-5,12:再输出 ===↵
array 6-7:a = [7, 2, 8, 3]|8-9:i = 3，输出 3|8-10:i = 2、1，依次输出 8、2|9-10,12:i = 0，最后输出 7↵
locate 8-11:[5, 2, 3, 4, 1]|8-11:[5, 4, 3, 2, 1]|8:i = j = 2，停止交换|13-14:输出 5·4·3·2·1↵
buckets 6-9:count[3] = 2，count[1] = 1|9:1 和 3 各出现两次|11-13:best = 2|14-17:输出 2:·1·3↵
ordered 5-8:j = 4，x = 4|8-11:j 由 4 减到 3，8 右移|9-11:j 由 3 减到 2，5 右移|9:a[1] = 3 ≤ 4|9,13:在 a[2] 写入 4|14-15:[1, 3, 4, 5, 8]
matrix 5-6:i = 0，sum = 0|7-9:a[0][0] = 1，sum = 1|7-9:sum = 1 + 2 + 3 = 6|11,6:输出 6，下一行重新置零|7-9:i = 1，sum = 0 → 4 → 9 → 15|11:6↵15↵
chars 7-9:跳过 a，value = 2|7:跳过 b 和空格|8-9:value = 2 × 10 + 5 = 25|6,12:忽略 C，输出 25↵
strings 6:s 读到 cat·dog|7:第一个行末符或终止符下标为 7|7:s[7] = '\0'|8-9:strlen(s) = 7
mixed 7:id = 3，换行还未读|8:读走行末换行|11:line 读到 red·car|12-13:输出 3·red·car↵
textops 7:best = pear|9-10:tea 排在 pear 后面，保留 pear|10:apple 更小，复制到 best|12:输出 apple↵
address 6:p 指向 x，x = 8|7:*p = 11，x = 11|8:p 改为指向 y|9-10:y = 29，x = 11
writeback 10-11:x = -6，传入 &a 和 &b|3:positive → a，negative → b|4:*positive = 0，a = 0|5,12:*negative = 6，b = 6
arrayptr 4-5:p 从 a[0] 出发，end = a + 4|6-8:total 0 → 3 → 3|6-8:total 3 → 1 → 6|6,10:p == end，返回 6
pointerlimit 16:begin = a，end = a + 4|4-6:5、0 均不小于 0|5:p 指向 a[2]，*p = -7|17:p - a = 2
cursor 5-9:有效前缀 a|7:遇到两次 -，w 不动|7-9:有效前缀 ab → abc|12,20:补上终止符，输出 abc
memory 7-8:分配 4 个 double 的空间|10-11,15:sum = 280|17-20:avg = 70，count = 1|21-22:输出 70.00·1，释放内存
records 3-7,10:p 含 name、price、count|11:name = Tea，price = 3.5，count = 4|12-13:total = 3.5 × 4 = 14
teams 16-18:best = 0，Li 81|18:best = 1，Wu 93|18,20:93 没有超过 93，保留 Wu
compound 5,15:a = (1, 2)，b = (3, 4)|7-8:r.x = 4，r.y = 6|9,15-16:ans = (4, 6)
fractions 14:a = 18，b = 24|4-7:(18, 24) → (24, 18)|4-7:(24, 18) → (18, 6)|4-9,15:(18, 6) → (6, 0)，g = 6|16-17:a = 3，b = 4|18-20:输出 3/4↵
basecase 5,11:power(2,3) 等待 power(2,2)|5:指数 3 → 2 → 1 → 0|4:n = 0，返回 1|5:power(2,1) = 2 × 1 = 2|5:power(2,2) = 2 × 2 = 4|5,11:power(2,3) = 2 × 4 = 8
direction 4-5:show(506) → show(50)|4-5:show(50) → show(5)|8:先输出 5|6,8:补上 ·0·6
memo 13-15:n = 6，memo[0…46] = 0|4-7:fib(6) 递归到出口|4,8-9:memo[2] = 1|6-9:memo[3] = 1 + 1 = 2|5,7-9:memo[4] = 2 + 1 = 3|5,7-9:memo[5] = 3 + 2 = 5|8-9,15:fib(6) = 5 + 3 = 8
names 5:n = 2，编号有效|6:下标 2 − 1 = 1|4,12-13:输出 Tue↵|5,13:换例 n = 0 → Invalid
limits 5-6:预估乘积 10¹⁰ 超过 32 位 int|6:先将 a 转为 long long|6:宽类型乘积 10000000000|7:用 %lld 打印结果
bits 5:x = 13 → 1101|6:k = 2，mask = 0100|7:1101 & 0100 → 0100，非零|7:1101 & 1011 → 1001，即 9
lifetime 5-7:last = LOW，count = 0|6-8,14:LOW → HIGH，count = 1|6-8,14:HIGH → HIGH → LOW，count = 1|14-15:LOW → HIGH，count = 2
modules 3-5:常量、声明、函数实现|3,7:TOP 展开成 100|4-5,14:声明与定义匹配|7,14:clamp(113) = 100
debug 6:prev = 2，count = 0|8-10:5 > 2，count = 1|9-10:5 = 5，count = 1|9-10,12:7 > 5，count = 2
binary 4-7:[0, 5)，x = 4|8-10:mid = 2，hi = 2|8-10:mid = 1，hi = 1|8-9:mid = 0，lo = 1|7,12:lo = hi = 1
comparator 5-6:4 与 -2 比较 → 1|6:相同元素 → 0|6:较小元素在前 → -1|13-16:排序结果 [-2, 0, 4, 4]
linked 17:head → NULL|20-24:head → 3 → NULL|22-24:head → 8 → 3 → NULL|22-24:head → 2 → 8 → 3 → NULL|26-27:2·8·3↵|9-12,28:先保存 next，再逐个释放
stack 8-9:压入 (，top = 1|9:再压入 [，top = 2|11-13:弹出 [ 匹配 ]，top = 1|11-13:top = 0，( ↔ )|19:ok = 1，top = 0 → YES↵
queue 7-9:head = 0，size = 3|10-13:取出 1，head = 1，size = 2|8-9:4 写入下标 0，队列为 2 3 4|10-13:head = 2，size = 2 → 2↵|10-13:head = (2 + 1) % 3 = 0 → 3↵|10-13:head = 1，size = 0 → 4↵
streams 14:total 接收标准输入流|6:sum 0 → 3 → 8 → 7|8-9:正常读完，输出 7↵|6-7:换例 3 x → Invalid
parse 7-8:used = 2，valid = 1|7-8:used = 1，忽略本行|7-8:used = 3，忽略多余字段行|8,11:100 有效，valid = 2
inventory 13-14:used = 0|20-26:Pen 3，used = 1|20-26:Book 1，used = 2|20,26:Pen 3 → 5，used 仍为 2|29-30:Pen·5↵Book·1↵
capstone 22-24:Ann = 80 + 60 = 140|22-24:Bo = 180，sum = 320|22-24:Li = 140，sum = 460|5,26:sum = 460，显示 153.3|7-8:Ann: 140 × 3 = 420 ≤ 460|8-10:Bo: 180 × 3 = 540 > 460|7-8,13:Li: 420 ≤ 460，found = 1
`;
export const traceData=new Map(frames.trim().split('\n').map(row=>{
 const start=row.indexOf(' ');
 return [row.slice(0,start),row.slice(start+1).split('|').map(entry=>{
    const at=entry.indexOf(':'),source=entry.slice(0,at);
    const lines=source.split(',').flatMap(range=>{
      const [first,last=first]=range.split('-').map(Number);
      return Array.from({length:last-first+1},(_,i)=>first+i);
    });
    return {lines,source:source.replaceAll('-','–').replaceAll(',','、'),detail:entry.slice(at+1)};
 })];
}));
