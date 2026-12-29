// C17 learning aids. Text inside «…» is an editable field when the user accepts a suggestion.
export const headers='stdio.h stdlib.h string.h math.h ctype.h stdbool.h limits.h float.h stdint.h stddef.h stdarg.h inttypes.h assert.h errno.h time.h locale.h wchar.h wctype.h complex.h stdalign.h stdnoreturn.h tgmath.h'.split(' ');
export const keywords='auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while _Bool _Alignas _Alignof _Atomic _Generic _Noreturn _Static_assert'.split(' ');
export const controls={
 'if':['(«条件») {','判断条件非零时执行花括号内的语句。'],
 'while':['(«条件») {','每轮开始前判断条件，记得更新循环变量。'],
 'for':['(int «i» = 0; «i» < «n»; ++«i») {','两处分号依次分隔初始化、继续条件、步进。'],
 'switch':['(«表达式») {','使用整型表达式，case 后跟常量和冒号。'],
 'sizeof':['(«变量»)','计算对象占用的字节数，结果类型为 size_t。']
};
const signatures=String.raw`
[stdio.h]
int printf(const char *format, ...)|"«%d»", «n»|按格式向屏幕输出。%d 对应 int，%.2f 保留两位小数，%s 对应字符串，%% 输出百分号。
int scanf(const char *format, ...)|"«%d»", &«n»|按格式读入。普通变量传地址，字符数组直接传数组名。%f 读 float，%lf 读 double。返回成功赋值的数量。
int puts(const char *s)|"«文本»"|输出字符串并自动换行，字符串中无需再加换行符。
int putchar(int ch)|«ch»|一次输出一个字符，字符常量用英文单引号包围。
int getchar(void)||读取一个字符，返回 int。先与 EOF 比较再转为 char。
char *fgets(char *s, int n, FILE *stream)|«s», sizeof «s», stdin|最多读取 n−1 个字符，可能保留换行。读取成功时自动补终止符。
int fputs(const char *s, FILE *stream)|«s», stdout|输出字符串，不会自动换行。
int fgetc(FILE *stream)|stdin|从指定输入流读取一个字符，返回值用 int 保存。
int getc(FILE *stream)|stdin|从指定流读取字符，读到末尾返回 EOF。
int fputc(int ch, FILE *stream)|«ch», stdout|向输出流写入一个字符。
int putc(int ch, FILE *stream)|«ch», stdout|向指定流写入一个字符，成功时返回该字符。
int ungetc(int ch, FILE *stream)|«ch», stdin|把刚取出的字符放回输入流。
int fprintf(FILE *stream, const char *format, ...)|stdout, "«%d»", «n»|第一个参数指定输出流，后面按 printf 格式输出。
int fscanf(FILE *stream, const char *format, ...)|stdin, "«%d»", &«n»|第一个参数指定输入流，后面按 scanf 规则传地址。
int sprintf(char *s, const char *format, ...)|«s», "«%d»", «n»|把结果写入字符串，调用前确认缓冲区容量。也可用 snprintf 限制长度。
int snprintf(char *s, size_t n, const char *format, ...)|«s», sizeof «s», "«%d»", «n»|限制输出容量，n 包含终止符空间。返回本来需要写入的字符数。
int sscanf(const char *s, const char *format, ...)|«s», "«%d»", &«n»|从字符串读取数据，检查返回值是否等于期望赋值数。
int fflush(FILE *stream)|stdout|刷新输出缓冲。不要用 fflush(stdin) 清理输入。
int feof(FILE *stream)|stdin|读操作遇到流末尾后才会置位，循环优先判断读取返回值。
size_t fread(void *ptr, size_t size, size_t count, FILE *stream)|«buf», 1, sizeof «buf», stdin|按元素读入，返回完整元素数量。练习环境只支持受限的标准流。
size_t fwrite(const void *ptr, size_t size, size_t count, FILE *stream)|«buf», 1, «n», stdout|按元素输出，确认长度与缓冲区一致。
[string.h]
size_t strlen(const char *s)|«s»|长度不包含末尾的空字符。输出 size_t 可用 %zu。
int strcmp(const char *s1, const char *s2)|«a», «b»|返回 0 表示相同。按负、零、正判断次序，不能直接用 == 比较字符串内容。
int strncmp(const char *s1, const char *s2, size_t n)|«a», «b», «n»|按字典序比较至多 n 个字符。
char *strcpy(char *dest, const char *src)|«dest», «src»|连同终止符复制，目标容量至少为 strlen(src)+1。
char *strncpy(char *dest, const char *src, size_t n)|«dest», «src», «n»|最多复制 n 个字符，源串过长时需要自行确保结尾有空字符。
char *strcat(char *dest, const char *src)|«dest», «src»|在原串尾追加，目标要能容纳两串与终止符。
char *strncat(char *dest, const char *src, size_t n)|«dest», «src», «n»|最多追加 n 个字符，n 应参考剩余容量并为终止符留一位。
char *strchr(const char *s, int ch)|«s», «ch»|查找字符第一次出现的位置。找不到时返回 NULL。
char *strrchr(const char *s, int ch)|«s», «ch»|查找字符最后一次出现的位置。
char *strstr(const char *s, const char *sub)|«s», «sub»|查找子串首次出现的位置，使用返回指针前先判空。
size_t strcspn(const char *s, const char *reject)|«s», "\n"|得到首个匹配字符前的长度。可用于截去 fgets 保留的换行。
size_t strspn(const char *s, const char *accept)|«s», «accept»|返回开头连续属于给定字符集合的字符数。
char *strtok(char *s, const char *delim)|«s», "« »"|按分隔字符拆分，会修改原数组。后续调用首参数传 NULL。
void *memset(void *s, int value, size_t n)|«a», 0, sizeof «a»|以字节为单位填充，适合把普通整数数组清零。
void *memcpy(void *dest, const void *src, size_t n)|«dest», «src», «n»|复制 n 字节。源与目标重叠时使用 memmove。
void *memmove(void *dest, const void *src, size_t n)|«dest», «src», «n»|允许源与目标内存区域重叠，长度按字节计算。
int memcmp(const void *a, const void *b, size_t n)|«a», «b», «n»|比较 n 个字节，返回 0 表示这段内容一致。
[math.h]
double sqrt(double x)|«x»|求平方根，实数范围内先确认 x 非负。
double cbrt(double x)|«x»|求立方根，允许负数。
double pow(double base, double exp)|«x», «n»|求 x 的 n 次幂。C 中 ^ 是按位异或。
double hypot(double x, double y)|«dx», «dy»|计算两条直角边对应的斜边长度。
double fabs(double x)|«x»|求浮点绝对值。可用于比较两个浮点数的误差。
double floor(double x)|«x»|向负无穷取整。例如 floor(-1.2) 为 -2。
double ceil(double x)|«x»|向正无穷取整。例如 ceil(-1.2) 为 -1。
double round(double x)|«x»|取最接近的整数，恰好一半时向远离零的方向取整。
double trunc(double x)|«x»|舍弃小数部分，向零取整。
double fmod(double x, double y)|«x», «y»|浮点取余。除数 y 不能为零。
double fmax(double x, double y)|«a», «b»|返回两个浮点值中较大的一个。
double fmin(double x, double y)|«a», «b»|返回两个浮点值中较小的一个。
double modf(double x, double *integer)|«x», &«whole»|通过指针保存整数部分，返回带符号的小数部分。
double exp(double x)|«x»|求自然常数 e 的 x 次幂。
double log(double x)|«x»|求自然对数，自变量应大于零。
double log10(double x)|«x»|求以 10 为底的对数，自变量应大于零。
double sin(double x)|«x»|正弦函数，参数单位为弧度。
double cos(double x)|«x»|余弦函数，参数单位为弧度。
double tan(double x)|«x»|正切函数，参数单位为弧度。
double asin(double x)|«x»|反正弦函数，实数输入范围为负一到一。
double acos(double x)|«x»|反余弦函数，acos(-1.0) 可求圆周率。
double atan(double x)|«x»|求反正切，结果单位为弧度。
double atan2(double y, double x)|«y», «x»|按两个分量判断象限，纵坐标在前。
[stdlib.h]
int abs(int n)|«n»|求 int 的绝对值。注意最小负数的绝对值可能超出范围。
long labs(long n)|«n»|求 long 类型的绝对值。
long long llabs(long long n)|«n»|求 long long 类型的绝对值。
int atoi(const char *s)|«s»|把十进制数字字符串转为 int。需要检查转换结束位置时可用 strtol。
double atof(const char *s)|«s»|把字符串转换为 double。
long strtol(const char *s, char **end, int base)|«s», NULL, 10|解析整数。base 指定进制，可用第二个参数检查剩余文本。
double strtod(const char *s, char **end)|«s», NULL|从字符串读取浮点数。
void *malloc(size_t size)|«n» * sizeof *«p»|申请指定字节数。先检查指针是否为空，使用完要释放。
void *calloc(size_t count, size_t size)|«n», sizeof *«p»|申请多个元素的空间并把各字节清零。
void *realloc(void *ptr, size_t size)|«p», «n» * sizeof *«p»|先用临时指针接收结果，失败时原指针仍有效。
void free(void *ptr)|«p»|释放动态分配的空间。释放后避免重复使用原指针。
void qsort(void *base, size_t count, size_t size, int (*cmp)(const void *, const void *))|«a», «n», sizeof «a»[0], «cmp»|依次提供数组首地址、元素数、元素大小和比较函数。
int rand(void)||产生 0 到 RAND_MAX 的伪随机整数。
void srand(unsigned int seed)|«seed»|为 rand 设置伪随机数种子。
void exit(int status)|«status»|结束当前程序。非零退出值会被本地判题视作运行错误。
[ctype.h]
int isalpha(int c)|«ch»|检查是否为字母。
int isdigit(int c)|«ch»|检查是否为十进制数字字符。
int isalnum(int c)|«ch»|检查是否为字母或数字。
int isupper(int c)|«ch»|检查是否为大写字母。
int islower(int c)|«ch»|检查是否为小写字母。
int isspace(int c)|«ch»|检查是否为空白，包括空格、换行和制表符。
int ispunct(int c)|«ch»|检查是否为标点字符。
int isxdigit(int c)|«ch»|检查是否为十六进制数字字符。
int isprint(int c)|«ch»|检查是否为可打印字符。
int toupper(int c)|«ch»|把小写字母转换为大写，其他字符原样返回。
int tolower(int c)|«ch»|把大写字母转换为小写，其他字符原样返回。
`;
export const functions=new Map();
function entry(signature,args,tip,header){
 const name=signature.split('(')[0].match(/[a-zA-Z_]\w*$/)?.[0];
 if(!name)throw Error('函数签名不正确 '+signature);
 const list=signature.slice(signature.indexOf('(')+1,-1);
 const params=list==='void'||!list?[]:list.split(/,\s*(?![^()]*\))/);
 return {name,signature,params,variadic:list.includes('...'),args,header,tip};
}
let current='';
for(const row of signatures.trim().split('\n')){
 if(!row)continue;
 if(row.startsWith('[')){current=row.slice(1,-1);continue}
 const [sig,args,tip]=row.split('|');
 const item=entry(sig,args,tip+(current==='ctype.h'?' 参数应为 unsigned char 范围的值或 EOF。':''),current);
 functions.set(item.name,item);
}
export function interfaces(q){
 const rows=(q?.prototype||'').split(';').map(x=>x.trim()).filter(Boolean);
 return rows.map((sig,i)=>{
  const fn=entry(sig,'','本题要求的函数。'+(rows.length>1?'这是第 '+(i+1)+' 个接口。':'')+'定义函数时保留题面声明的返回类型和参数类型。','本题接口');
  fn.args=fn.params.map(p=>'«'+(p.replace(/\[[^\]]*\]/g,'').match(/\w+$/)?.[0]||'参数')+'»').join(', ');
  return fn;
 });
}
export function callExample(fn){
 return fn.name+'('+fn.args.replace(/[«»]/g,'')+')';
}
export const knownFunctions=q=>new Map([...functions,...interfaces(q).map(v=>[v.name,v])]);
