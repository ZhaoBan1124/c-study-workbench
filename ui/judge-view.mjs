import {english as en} from './locale.mjs';
const t=(zh,eng)=>en?eng:zh;
const rules={
  square:t('用题给数 3 计算平方。判题时会在副本中替换这个数，检查平方值是否随之改变。','Compute the square from 3. The judge changes that number in copies of your code and checks the resulting squares.'),
  digits:t('用整数 152 求出三位数字。判题时会在副本中换用其他三位数，检查各位是否随之改变。','Derive all three digits from 152. The judge substitutes other three-digit numbers in copies of your code and checks the digits.'),
  temperature:t('从华氏温度 150 计算摄氏温度。判题时会更换华氏温度，检查换算结果。','Calculate Celsius from 150 °F. The judge repeats the conversion with other Fahrenheit values.'),
  seats:t('请用 8、5 和 13 列式。自测会分别改变每个数，检查剩余位置数。','Use 8, 5 and 13 in your calculation. Each value will change in a separate check.'),
  pages:t('请用 48、7 和 9 计算剩余页数。自测会分别改变这三个数。','Calculate the remaining pages using 48, 7 and 9. Each value will change in a separate check.'),
  notation:t('使用八进制、十六进制和科学计数法写出题给常量，输出必须来自这些常量。','Use octal, hexadecimal and scientific notation. Compute the output from those literals.'),
  comment:t('按题意写一条说明性注释。引号里的内容不算注释。','Include a descriptive comment. Text inside quotes is not a comment.'),
  powers:t('请根据输入求幂之和，可以用循环、移位或数学公式。','Compute the sum of powers from the input using a loop, shifts or a formula.'),
  pattern:t('根据输入生成每一行，不能只按样例列出整张图案。','Generate each row from the input instead of listing complete sample patterns.'),
  inPlace:t('用指针在原字符串上交换字符。函数中不可定义数组或使用字符串处理函数。','Swap characters in place. Do not declare arrays or call string processing functions in your solution.'),
  selection:t('本题要求选择排序，请自己完成选择和交换，不要调用 qsort。','Use selection sort. Select and swap elements yourself without qsort.'),
  prime:t('prime 应返回 0 或 1，PrimeSum 需要调用 prime 判断素数。','Return 0 or 1 from prime and use it in PrimeSum to identify primes.'),
  fib:t('PrintFN 需要调用 fib 生成数列。','Use fib to generate the sequence in PrintFN.'),
  factsum:t('在 factsum 中调用 fact，注意分别返回阶乘与阶乘和。','Use fact inside factsum. Return the factorial and its sum from their respective functions.'),
  factorial:t('会单独核对 fact 的返回值，包括 0 的阶乘。请检查每一项，不能只让总和或比值正确。','The judge checks fact directly, including 0!. Verify individual factorials as well as the sum or quotient.'),
  boolean:t('完全平方数必须返回 1，其他整数返回 0。','Return exactly 1 for perfect squares and 0 otherwise.'),
  palindrome:t('判断结果必须是 true 或 false。按原样保留字符串。','Return true or false and preserve the original string.'),
  narcissistic:t('分别检查两个端点，narcissistic 应返回 0 或 1。','Check both endpoints. Return 0 or 1 from narcissistic.'),
  precision:t('函数应返回计算值，由裁判按指定小数位输出。请勿提前取整。','Return the computed value. Let the driver round it for display.'),
  writeback:t('请使用参数指针写回结果，并将输出交给裁判程序。','Write the result through the supplied pointers. Leave printing to the driver.'),
  students:t('inputArr 只读入学生数据。请在 outputArr 中按顺序输出。','Read the student records in inputArr and print them in order from outputArr.'),
  fibArray:t('本题要求用数组保存数列。注意数组长度、前两项和最后一行。','Store the sequence in an array. Check its size, the first two terms and the last row.'),
  month:t('月份无效时返回空指针 NULL，由裁判输出提示。','Return NULL for an invalid month. The driver prints the message.'),
  switch:t('按题意用 switch 处理分支。','Use a switch statement for this exercise.'),
  helper:t('在 sum7 中调用 ends7 来判断个位。','Call ends7 from sum7 to check the last digit.'),
  recursion:t('请用递归实现，先确定递归终止条件。','Use recursion and check the base case.'),
  allocation:t('按要求动态分配数组并在使用后释放。','Allocate the array dynamically and release it after use.'),
  struct:t('用结构体保存数据并访问相应成员。','Store the data in a structure and use its fields.'),
  boxes:t('请定义并调用 boxes 函数求出箱数。','Define and call boxes to calculate the box count.'),
  qsort:t('按要求调用 qsort，检查比较函数的排序方向。','Use qsort and check the ordering in the comparator.')
};
export function policy(plan){
  if(!plan)return '';
  if(plan.rule)return rules[plan.rule];
  if(plan.kind==='text')return t('本题只检查指定的文字、空格和换行。','This task checks the required text, spaces and line breaks.');
  return '';
}
export const judgeText={
  matched:t('输出匹配','Output matched'),
  sample:t('仅核对当前输出，不计入通过进度。请运行完整判题。','This checks output only. Run all tests to record a pass.'),
  previous:t('旧版已通过 · 待复测','Previously passed · Retest'),
  legacy:t('这是旧版判题记录。请重新判题以检查当前代码。','This result used earlier rules. Run all tests again to check your code.'),
  hidden:t('隐藏测试','Hidden test'), local:t('边界与常规测试','Additional test'),
  varied:t('补充测试','Extra test'), contract:t('函数接口','Function contract'),
  recalculate:t('换数复算','Recalculation'), method:t('题目要求','Method check'),
  check:t('判题规则','Grading rules'),
  checked:t('此测试点已通过。','This test passed.'),
  output:t('固定输出','Fixed output'),
  description:t('完整判题会检查样例以外的数据和本题列出的要求。只有全部通过才计入进度。','Full grading includes extra cases and the listed requirements. Only a full pass counts.'),
  listing:t('个人题目只核对导入文件中提供的测试数据。','Personal problems use only the test data supplied in the imported file.'),
  available:t('全部合法输入','All valid inputs'),
  points:n=>t('另含 '+n+' 项判题检查',n+' additional '+(n===1?'check':'checks')),
  breakdown:(s,n)=>t(s+' 组样例 · '+n+' 个隐藏测试点',s+(s===1?' sample':' samples')+' · '+n+' hidden '+(n===1?'test':'tests')),
  case:(c,n)=>t((c==='recalculate'?'复算 ':c==='method'?'方法 ':c==='contract'?'接口 ':'隐藏 ')+n,
    (c==='recalculate'?'Recheck ':c==='method'?'Method ':c==='contract'?'Function ':'Hidden ')+n)
};
export function caseAdvice(row,q){
  if(row.issue==='driver')return t('函数必须返回到裁判程序。请按接口返回结果，不要提前结束程序。','Return control to the driver. Do not exit the program from your function.');
  if(row.issue==='input')return t('程序未读取输入。请根据实际输入计算，不要照抄样例输出。','The program read no input. Compute the result from the supplied data.');
  if(row.error)return row.error;
  if(row.verdict==='AC')return judgeText.checked;
  if(row.check==='recalculate'){
    if(row.issue==='operand'&&row.rule==='digits')
      return t('请用题给常量 152 实际拆位，再输出计算结果。只打印固定答案无法通过。','Use 152 as an operand to compute the digits. Printing the final line directly does not pass.');
    const reason=row.issue==='operand'?
      t('没有找到可复算的题给常量。请用原数计算并输出结果。','No replaceable operand was found. Use the given value in an expression or initializer.'):
      t('更换题给数后，计算结果不正确。','The result was incorrect after changing the given value.');
    return row.issue==='operand'?reason:(reason+' '+(rules[row.rule]||''));
  }
  if(row.check==='method'||row.check==='contract')return rules[row.rule]||judgeText.check;
  return t('请用自定义输入复查边界和输出格式。','Try boundary values with a custom run and check the formatting.')+(q?.pitfall?' '+q.pitfall:'');
}
