// Both formats stay available. This control only affects the text copied to the clipboard.
export function promptFormat(en,host){
 const language=(english,chinese)=>en?english:chinese;
 const extended=language(`Use {"format":"c-study/v1","items":[...]} with question objects in place of the ellipsis, 1 to 2,500 items and up to 8 MiB per file. Every item requires id, kind, group, title (a short title with the original number) and prompt (full question). Each id must be unique across all files. Use up to 64 ASCII letters, digits, dots, hyphens or underscores, starting with a letter or digit. Prefer stable IDs based on source, section and number. Use the optional explanation field for solution notes. Limit group, title, prompt and explanation to 96, 240, 64000 and 64000 UTF-8 bytes respectively. Use only fields supported by each kind.
- With kind "choice" (single choice) or "multiple" (multiple choice), list 2 to 26 distinct nonempty strings in choices in their original order, each up to 4096 bytes, without repeating option letters. Use distinct zero-based indices in answers. For example, B maps to [1] and A and C to [0,2].
- For "boolean" use answers [true] or [false]. For "fill" use an array of nonempty accepted strings for each blank in order in answers, such as [["2","2.0"],["x"]]. Allow up to 24 blanks and 12 verified variants per blank, each up to 1024 bytes. Matching is case-sensitive.
- For "program" and "function" include at least one verifiable case. Put original examples in samples and extra checks in tests, up to 48 cases each. Each case has the form {"input":"input text","output":"exact output"}. Use an empty input string for no input. For functions include a driver with C17 headers, declarations and main. The learner’s definition will be appended to the driver. Put the reference implementation in solution, using only the requested function definitions for function tasks. Limit driver and solution to 16384 bytes each.
- For "lesson" you may include example (a C program), input (example input) and steps (an array of walkthrough strings). Never convert a question into a lesson.`,`最外层为 {"format":"c-study/v1","items":[...]}，用题目对象替换省略号。每个文件 1 至 2500 条、最多 8 MiB。每项必填 id、kind、group（分组）、title（含原题号的短标题）、prompt（完整题干）。id 在所有文件中唯一，最多 64 个英文字母、数字、点、短横线或下划线，首字符为字母或数字。用来源缩写、章节和题号生成稳定的 id。解析放入可选的 explanation 字段。group、title、prompt 和 explanation 的 UTF-8 字节上限依次为 96、240、64000 和 64000。仅使用对应题型支持的字段。
- kind 为 "choice"（单选）或 "multiple"（多选）时，choices 按原序列出 2 至 26 个不重复的非空选项字符串，文字里不重复编号，每项最多 4096 字节。answers 是从 0 开始的不重复下标数组，例如 B 用 [1]，A 和 C 用 [0,2]。
- 判断题 "boolean" 的 answers 用 [true] 或 [false]。填空题 "fill" 的 answers 按空的顺序列出每空的非空字符串数组，如 [["2","2.0"],["x"]]。最多 24 空，每空最多 12 种可核实的写法，每种最多 1024 字节，区分大小写。
- 完整程序题 "program" 与函数题 "function" 至少有一组可核对的用例。原有样例放到 samples，补充自测放到 tests，各最多 48 组。每组为 {"input":"输入文本","output":"准确输出"}，无输入时 input 用空字符串。函数题必须提供 driver，含 C17 头文件、函数声明及 main，待实现函数的定义会拼在 driver 后面。参考解放在 solution，函数题仅放待实现的函数定义。driver、solution 各最多 16384 字节。
- 讲义用 "lesson"，可带 example（C 示例）、input（示例输入）及 steps（手算步骤字符串数组）。不要将试题改成讲义。`);
 const fields=document.createElement('div');fields.className='importFormat';
 fields.innerHTML=`<label><span>${language('AI prompt format','AI 提示词格式')}</span>
    <select id="promptFormat"><option value="array">${language('Theory questions · JSON','理论题 · JSON 数组')}</option>
    <option value="v1">${language('All types · c-study/v1','全部题型 · c-study/v1')}</option></select></label>
    <p>${language('Includes programs, functions and lessons. Up to 2,500 items and 8 MiB per file. Both formats are detected automatically.','支持编程题、函数题和课程，每份最多 2500 条、8 MiB。导入文件时自动识别格式。')}</p>`;
 host.before(fields);
 const select=fields.querySelector('select');
 select.onchange=()=>{fields.querySelector('p').hidden=select.value!=='v1'};
 select.onchange();
 return rules=>()=>select.value==='v1'?extended:rules;
}
