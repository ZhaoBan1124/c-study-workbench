// Explicit, bilingual local grading assumptions. The original wording and user records stay intact.
const groups=[
 [
  "review1.3",
  "将罗马数字 ⅰ 视作变量 i，分开的两个加号和两个减号按自增、自减运算符理解。",
  "Read the printed ⅰ as i and the spaced pairs of signs as ++ and --."
 ],
 [
  "review1.12",
  "按教材把单独的分号归为“空语句”，本题讨论带有表达式的语句。",
  "Use the textbook convention that treats a lone semicolon as a separate null statement."
 ],
 [
  "review1.16",
  "假定执行没有遇到 return、goto 等其他会改变控制流的语句。",
  "Assume no return, goto or other jump transfers control elsewhere."
 ],
 [
  "review1.18 review1.77",
  "限于显式指定长度的普通定长数组。本题不讨论省略长度、形参声明或变长数组。",
  "Consider an ordinary fixed-size array with an explicit bound. Exclude parameter declarations and variable-length arrays."
 ],
 [
  "review1.19",
  "这里的“动态分配”指存储空间随函数调用产生，不特指堆内存。",
  "Here, dynamic allocation means storage associated with a call. It does not specifically refer to the heap."
 ],
 [
  "review1.22",
  "判断标准库对所有符合标准的实现作出的保证，包括题干对数值大小的描述。",
  "Consider what the C library guarantees on every conforming implementation, including the magnitude of the result."
 ],
 [
  "review1.30",
  "本题问的是 C 对流定位的限制，不能只按某一种操作系统的经验判断。",
  "Use the C rules for positioning streams, independent of any one operating system."
 ],
 [
  "review1.36",
  "按早期 C 的隐式 int 理解省略的类型。现代 C 请显式写出类型。",
  "Interpret the omitted type using the historical implicit-int convention. Write an explicit type in modern C."
 ],
 [
  "review1.37",
  "这里的文件指针指与成功打开的流相关联的有效 FILE *。",
  "Take a file pointer to mean a valid FILE * associated with an open stream."
 ],
 [
  "review1.43",
  "这里的非法字符是指在当前位置违反 C 词法或语法要求的字符。",
  "Assume the character violates a lexical or syntactic rule in its particular context."
 ],
 [
  "review1.45",
  "“局部变量”按作用域理解，题面没有限定存储期。",
  "Local refers to scope. The statement puts no restriction on storage duration."
 ],
 [
  "review1.56",
  "判断题干对所有情况是否成立，不排除特殊的整数常量表达式。",
  "Check whether the statement holds even for special integer constant expressions."
 ],
 [
  "review1.57",
  "两个指针指向同一数组，差值可由 ptrdiff_t 表示。",
  "Assume both pointers refer to the same array and their difference fits in ptrdiff_t."
 ],
 [
  "review1.65",
  "只讨论条件表达式中的符号，不讨论标签或位域。",
  "Consider the symbols in a conditional expression, not in labels or bit-fields."
 ],
 [
  "review1.66",
  "本地按数组内移动判断，假设 p 所指的元素不是最后一个。原题未明说这一条件。",
  "For grading, assume p points to an element before the last one. The original question left that condition implicit."
 ],
 [
  "review1.69",
  "按本课程使用的常规编译型工具链理解。",
  "Assume the usual compile-and-link workflow used in this course."
 ],
 [
  "review1.70",
  "按普通局部变量的定义理解，区分定义和重复声明。",
  "Assume ordinary block-scope variable definitions. Distinguish a definition from a repeated declaration."
 ],
 [
  "review1.72",
  "按教材中使用变量名和经由指针解引用的区别来判断。",
  "Use the textbook distinction between naming an object directly and dereferencing a pointer."
 ],
 [
  "review1.78 review1.89",
  "按 C 的语言机制判断，区分形参获得的内容和函数能修改的对象。",
  "Consider the C parameter-passing mechanism, separately from which objects the function can modify."
 ],
 [
  "review1.95",
  "这里的“寿命”指存储期规则，并非某次运行持续了多少秒。",
  "Lifetime here refers to the storage-duration rules, not the elapsed time in a particular run."
 ],
 [
  "review1.99",
  "限于在同一函数中定义并使用普通数组的入门情形。",
  "Assume an ordinary array defined and used in one function."
 ],
 [
  "review1.105",
  "按本课程使用的本地编译环境判断，不要求结论适用于所有 C 平台。",
  "Use the local C environment for this course. The question is about this implementation."
 ],
 [
  "review1.117",
  "按 C17 和当前可用的标准库判断。",
  "Use C17 and its standard library."
 ],
 [
  "review2.8 review2.48 review2.49",
  "将选项中的弯引号、全角分号等视作排版符号，按相应英文标点阅读。",
  "Treat typographic quotation marks and full-width semicolons as their plain C equivalents."
 ],
 [
  "review2.10",
  "选项 A 印为字母 II，按逻辑或运算符 || 理解。",
  "Read the printed II in option A as the logical OR operator ||."
 ],
 [
  "review2.19",
  "结合选项，“字符”指英文字母，采用 ASCII 编码。",
  "In context, character means an English letter in ASCII."
 ],
 [
  "review2.22 review2.28 F2.10",
  "有多个可成立的选项，选其中任意一个即可。",
  "More than one option is valid. Choose any one of them."
 ],
 [
  "review2.40 C2.6",
  "给出的是循环头，假定循环体不修改循环变量，也没有跳转语句。",
  "The question shows the loop header. Assume its body neither changes the counters nor exits early."
 ],
 [
  "3.1 A2.2",
  "假设这行声明写在函数内，变量具有自动存储期。",
  "Assume a block-scope declaration of variables with automatic storage duration."
 ],
 [
  "5.1",
  "本题按教材常用的“只有声明”和“含函数体的定义”区分。解析另列 C17 的严格术语。",
  "For this question, distinguish a declaration without a body from a definition. The explanation also covers the more precise C17 terminology."
 ],
 [
  "5.5 D2.1",
  "“任何类型”限于和相应形参兼容或能完成规定转换的实参。",
  "Read “any type” as any argument type compatible with, or convertible to, the corresponding parameter."
 ],
 [
  "6.1",
  "按能否可移植地存下所写的单个字符判断。",
  "Consider whether the assignment portably stores the single character shown."
 ],
 [
  "7.7",
  "假定待输出的数组元素此前已有有效值。",
  "Assume every array element to be printed already has a valid value."
 ],
 [
  "7.10",
  "此处按能否得到完整的 C 字符串判断，忽略引号的排版差异。",
  "The goal is to initialize a complete C string. Ignore the typography of the quotes."
 ],
 [
  "9.1",
  "将题面中的 Struct 和 Char 视为小写关键字，弯引号按英文引号理解。",
  "Read Struct and Char as lowercase keywords, with ordinary C quotation marks."
 ],
 [
  "9.4",
  "按题目使用的简化模型，暂不计结构体内部和末尾的对齐填充。",
  "Use a simplified layout without alignment padding between members or at the end."
 ],
 [
  "C2.8 E2.7",
  "判断能否在不出现有符号整数溢出的前提下正常结束。D 按空循环体理解。",
  "Look for normal termination without signed integer overflow. Treat option D as having an empty body."
 ],
 [
  "D2.3",
  "按旧式 C 的函数定义读题。现代 C 的声明要求见解析。",
  "Interpret the old-style function definition as intended. The explanation discusses modern C declarations."
 ]
];
const notes=new Map();
for(const [ids,zh,en] of groups)for(const id of ids.split(' '))notes.set(id,{zh,en});
export function assumption(id,english=false){return notes.get(id)?.[english?'en':'zh']||''}
