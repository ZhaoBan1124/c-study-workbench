export * from './en-local-data.mjs';
export {serviceText,localReply} from './en-messages.mjs';

// Learner-facing English. Keep pluralization, lists, and sentence order local to this edition.
const count=(n,singular,plural=singular+'s')=>`${n} ${n===1?singular:plural}`;
const questions=n=>count(n,'question');
const functionNames=new Intl.ListFormat('en-US',{style:'long',type:'conjunction'});
export const wording={
 runAll:'Run all tests', limits:'Local limits',
 search:(n,filtered)=>filtered?count(n,'match','matches'):questions(n)+' in the library',
 today:(who,n,k)=>n?`${who} · Today · ${count(n,'attempt')} · ${k} successful`:`${who} · No attempts yet today`,
 attempts:(n,k,code)=>`${count(n,'attempt')} · ${k} ${code?'passed':'correct'}`,
 practiceBasis:(k,n)=>`Latest answer per question · ${k}/${n} correct`,
 recent:code=>code?'Passed on last try':'Correct on last try',
 overall:code=>code?'Overall pass rate':'Overall accuracy',
 questions,
 personalSets:n=>count(n,'set')+' including your own questions',
 remaining:n=>n===0?'All answered':`${n} left`,
 points:n=>count(n,'pt'),
 files:n=>count(n,'file'),
 elapsed:(started,time)=>`${started} · ${time} elapsed`,
 examRule:n=>`Equal weight. Score = correct answers ÷ ${n} × 100, rounded once to one decimal place.`,
 examHistory:(right,total,skips)=>`${right}/${total} correct · ${skips} unanswered`,
 examSize:(available,taken)=>`${available} available · ${questions(taken)} selected`,
 examLength:(n,minutes)=>`${questions(n)} · ${minutes} min`,
 resume:(n,k,end)=>`You’ve answered ${k} of ${questions(n)}. The deadline is ${end}.`,
 submit:(k,n,flags)=>{
    const left=n-k;
    const remaining=left?` ${left} unanswered. Unanswered items earn zero points and do not count as attempts or mistakes.`:'';
    return `You’ve answered ${k} of ${questions(n)}.`+remaining+(flags?` You flagged ${questions(flags)} for review.`:'')+' Submit now to see your score?';
 },
 imported:(n,k,u=0)=>`Added ${questions(n)}.`+(k?` Skipped ${count(k,'duplicate')}.`:'')+(u?` Added ${count(u,'explanation')}.`:''),
 history:n=>count(n,'record'),
 cases:(a,b)=>a?`${count(a,'sample')} and ${count(b,'local test')}`:count(b,'local test'),
 checks:n=>count(n,'practice test'),
 verified:n=>`This solution passed ${n===1?'the local test':'all '+count(n,'local check')}. Use it to review your approach.`,
 passed:n=>n===1?'Your code passed the test.':`Your code passed all ${count(n,'test')}.`,
 passedRatio:(n,total)=>`${n} of ${count(total,'test')} passed`,
 result:(mode,n,total)=>mode==='custom'?'Custom run':`${mode==='sample'?'Sample run':'Full test run'} · ${n}/${total} passed`,
 exampleLine:(source,lines)=>`${lines.length===1?'Line':'Lines'} ${source}`,
 previousReport:(n,k)=>`${n}/${k} passed`,
 params:(name,n,k)=>`${name} expects ${count(n,'parameter')}. You declared ${k}. Give each parameter its own type.`,
 expectedArgs:(n,k)=>`Your format string calls for ${count(n,'argument')}. You supplied ${k}. `,
 detected:(n,k)=>k===1?(n?'Found the required function.':'The required function is missing.'):`Found ${n} of the ${k} required functions.`,
 functionList:(names,missing=false)=>{
   const list=functionNames.format(names);
   if(missing)return `No complete definition found for ${list}. Check the spelling and parameters. Replace the final semicolon with a body in braces.`;
   return `The provided test driver calls ${list}. Implement only ${names.length===1?'that function':'those functions'}.`;
 }
};

// The English guide follows an English-speaking learner through typical tasks.
export const userGuide=[
 {key:'start',icon:'LayoutGrid',label:'Getting started',title:'Where should I start?',
  intro:'Choose a lesson if you’re new to C, a practice set if you’re reviewing, or a timed exam if you want to see what you remember.',
  go:'learn',goText:'Start learning',steps:[
    ['Run a working program','Open Learn and choose the first lesson. Click Run example, change a word inside the quotes and run it again. You’ve just edited, compiled and run a C program.'],
    ['Search everywhere','Press Ctrl+K to jump to a page, setting, lesson or exercise. Use pinyin for Chinese titles. Filter by actions, lessons, theory or coding. Expand the window with the button beside Close. Select a result with the arrow keys and press Enter.'],
    ['Use the context menu','Right-click an editor and choose Save all. Select text to copy it or search for it in the app. Search the web appears only for selected text. It opens Bing in your default browser. Avoid private information.'],
    ['Print or refresh','Print uses your selection when there is one. Otherwise it prints the current content. Right-click a blank area to refresh. Leave an exam before searching.'],
    ['Pick up where you left off','Use Continue on the Home page to return to your last question or program. Learn remembers your last lesson separately.']
  ],tip:'C Study works offline. It never sends your code or answers to PTA.'},
 {key:'learn',icon:'GraduationCap',label:'Lessons',title:'Go from reading code to writing it',
  intro:'Each lesson gives you a working program, a new task to solve on your own and links to lab and test problems.',
  go:'learn',goText:'Browse lessons',steps:[
    ['Make a prediction','Read the sample input. What should the program print? Choose Run example to check. Try changing a single line so you can tell exactly what it does.'],
    ['Follow the walkthrough','Open Walkthrough to see which lines run and how the values change. Use the numbered steps or the left and right arrow keys. The walkthrough uses the original example and leaves your edits alone.'],
    ['Write a solution','In Practice, answer the quick quiz and jot down your plan. Write the code without looking at the example, then choose Check solution. Pass both parts to finish the lesson.'],
    ['Try a lab','Open Related tasks or Practice map. Put the steps in order, then solve the problem in Coding. To start over, choose Reset lesson beside the bookmark.']
  ],tip:'For a second copy to read or print, open C Study Handbook.html from the app folder.'},
 {key:'theory',icon:'BookOpen',label:'Theory',title:'Practice a topic and check your reasoning',
  intro:'Use short practice sessions to find the parts of a topic you’d like to review.',
  go:'theory',goText:'Open Theory',steps:[
    ['Choose the questions','Pick a set in the sidebar. Choose a question type, then work in order or shuffle the set. The list button lets you filter for unanswered, incorrect or saved questions.'],
    ['Choose when to grade','Instant feedback checks a single choice or true-or-false response as soon as you select it. Confirm multiple selections or blanks when ready. Choose Grade together to move between items and revise your answers before checking the set.'],
    ['Try again or start over','Try again gives you another attempt. Reset progress marks just this question unattempted. Restart practice begins a new round for the set. Your past attempts stay in History.']
  ],tip:'Opening the explanation without answering doesn’t count toward your score. Questions labeled Discussion are ungraded.'},
 {key:'code',icon:'CodeXml',label:'Coding',title:'Write, run and test your program',
  intro:'Check whether the problem asks for a complete program or just a function. For a function exercise, C Study supplies a test driver that includes main.',
  go:'code',goText:'Open Coding',steps:[
    ['Browse your assignments','Select Labs or Tests in Coding. A lab tag in Tests takes you to an existing problem. Both entries share the same code and progress. Use the source link next to the problem to switch between the two numbers.'],
    ['Start with the editor','Type in the blank editor or select Starter template. If you’ve already written something, you can cancel before the template replaces it.'],
    ['Undo or redo a change','Press Ctrl+Z to undo, or Ctrl+Y or Ctrl+Shift+Z to redo. Your code, test input and notes have separate undo histories. Recent edits are available for the rest of this session.'],
    ['Get feedback as you type','Hints checks what the task expects from your function and what you’ve already written. You can work out of order. Use the first failed test to narrow down a mismatch.'],
    ['Keep a plan','Open Notes beside History. The same plan is available for that task in Learn. Press Ctrl+S to save the active field. The bent arrow above the editor toggles word wrap.'],
    ['Complete a call','The split button cycles through completion, enhanced hints and off. Enter accepts a suggestion. In enhanced mode, Tab inserts a call template.'],
    ['Try a small input','Enter your own data and choose Run code. Use Run samples to check the examples in the problem. If there are no samples, use Check output.'],
    ['Check your solution','Only Run all tests updates your pass status. Open History beside Solution to compare previous submissions.'],
    ['Hidden tests','Additional inputs check boundary cases. For fixed calculations the judge changes the given numbers in copies of your code, keeping the original draft intact. You may print text and patterns directly where that is the entire task.']
  ],tip:'Drag a divider to resize the panes. Double-click it to restore the default split.'},
 {key:'keys',label:'Editing shortcuts',icon:'Keyboard',title:'Work in the active editor',intro:'Click in your code, test input or notes first. These commands affect only the active field. Other apps keep their own shortcuts.',go:'code',goText:'Start coding',
    steps:[],tip:'Search tries exact text before suggesting similar matches. Only exact text can be replaced. Use Aa for case-sensitive matching. To undo a bulk replacement, press Esc to return to the editor, then Ctrl+Z.'},
 {key:'results',icon:'SquareTerminal',label:'Test results',title:'What does my result mean?',
  intro:'Select the first test that failed. Reproduce the problem with a small input before you change the code.',
  go:'records',goText:'Open History',steps:[
    ['AC · Accepted','Your program passed the local checks. If the task calls for a particular technique such as recursion, make sure your code uses it.'],
    ['WA · Wrong Answer','Compare output on public samples. The eye icon reveals whitespace. For hidden tests, read the hint and try a custom input.'],
    ['CE · Compilation Error','Start with the first error and choose Go to line. Look at the previous line as well. A missing semicolon there can cause several later errors.'],
    ['RE · Runtime Error','Check array bounds, pointer targets, divisors and the return value from main. The runner has no access to files on your computer.'],
    ['TLE · Time Limit Exceeded','Trace one loop iteration or recursive call. Does it move closer to stopping? If it does, estimate the work needed for the largest input.']
  ],tip:'Extra test cases were written for local practice. Only the course platform can confirm an official result.'},
 {key:'exam',icon:'ClipboardList',label:'Mock exams',title:'Build a timed practice exam',
  intro:'Choose the sets and question types to include. You’ll see solutions after you submit.',
  go:'exam',goText:'Set up an exam',steps:[
    ['Build your paper','Choose theory, coding or both. Select the sets, types and number of items for each section. Duplicate and discussion items are excluded. Code answers are kept separate from your regular drafts.'],
    ['Mark items to revisit','Flag a question to find it later on your answer sheet. Clear answer removes only your current response. You can answer it again before submitting.'],
    ['Take a break if you need one','Use the back arrow to leave. Choose Resume exam to return to the same answer. The clock keeps running while you read this guide, close the window or switch accounts.'],
    ['Review your results','Submit when you’re ready. C Study grades the exam automatically if time runs out. Each question has equal weight. Your score is the number correct divided by the total, multiplied by 100 and rounded once to one decimal place. Code must pass all local tests. Unanswered questions earn zero points. Find them in History, separate from attempts and mistakes.']
  ],tip:'Resetting practice progress later leaves your submitted exam and its score intact.'},
 {key:'records',icon:'History',label:'Review & history',title:'Choose what to review next',
  intro:'Use Mistakes to work on a weak spot, Saved to collect useful questions and History to compare attempts.',
  go:'wrong',goText:'Review mistakes',steps:[
    ['Review theory','Mistakes lists theory questions. After a correction, return to Theory to see the latest graded answer for that question. Stats counts every graded attempt, including retries. Find earlier answers and code in History.'],
    ['Open a day','In Stats, choose any ring from the past seven days to see the lessons, graded questions and coding tasks for that day.'],
    ['Save a useful example','Use the star beside a question to save it. In Learn, use the bookmark beside a lesson. Click the same icon again to remove the mark.'],
    ['Reset one item','Choose Reset lesson or Reset progress next to the title. In a narrow window, look for the curved arrow. You keep your notes, drafts, saved items and history. Your next attempt starts a fresh count.'],
    ['Compare your attempts','In History, filter by activity and open Details. Choose Open question to review a past answer without losing your place in Theory. To start a new attempt, choose Try this question. You can also revisit sample runs and custom inputs.']
  ],tip:'Choose any day in Stats to see the lessons you visited and the practice you completed.'},
 {key:'settings',icon:'Palette',label:'Display & language',title:'Set up your workspace',
  intro:'Open Settings with the gear icon in the upper right. You can change the language at sign-in or at any time in Settings.',
  go:'settings',goText:'Open settings',steps:[
    ['Switch languages','Choose English or Simplified Chinese. You’ll keep the same progress and drafts. A problem may require exact output in a particular language, whichever interface you use.'],
    ['Choose a color and size','Pick a light or dark theme, or follow Windows. Choose a color swatch to preview it immediately. Adjust the question and editor font sizes separately.'],
    ['Fit the window','Pick a preset or enter a custom width and height. Select Apply size to use a custom window size. The four-corner icon expands the whole app. The icon above the code expands just the editor.'],
    ['Set the refresh rate','Choose a frame limit and set Smooth scrolling, then select Apply settings. In use shows the limit for animations and scrolling. Auto follows your display up to 320 Hz. If you close the panel with pending changes, choose to save, discard or keep editing.']
  ],tip:'If the sidebar is hidden, use the panel button next to the question set or select Contents in Learn.'},
 {key:'account',icon:'UserRound',label:'Account & backups',title:'Keep your work on this PC',
  intro:'Use the profile icon next to Settings to switch or delete an account, change your password or manage automatic sign-in.',
  go:'account',goText:'Open account',steps:[
    ['Close the app','Use × or Alt+F4 to exit. Select Don’t ask again and choose Exit to skip the prompt next time. Turn Confirm before exiting back on in Settings. Closing the app leaves automatic sign-in unchanged.'],
    ['Share the computer, keep separate records','Each account has its own answers, drafts, bookmarks and preferences. Leave automatic sign-in off on shared computers.'],
    ['Back up one account','Open Settings → Backup and restore to export an encrypted file. Check both accounts before restoring. This replaces your current data. Create backup still saves a separate local copy. The installer does not include your records.'],
    ['Updates and feedback','Use Settings → About to check for updates, review changes or open the feedback page. After an interruption, resume your last saved work.'],
    ['Prepare your own questions','Choose Import your own questions in Settings. To request missing explanations, check the box before copying the AI prompt. Existing explanations stay intact. Missing ones display “None”. Each account has a separate library.'],
    ['Manage libraries','In Manage libraries, select a library name to see its contents. Before you delete a library, check its name, number and item count. This removes items unique to that library and their practice records. Shared items and other profiles are unaffected.'],
    ['Leaving an exam and switching profiles','Leave the exam or submit it before signing out or switching profiles. The timer keeps running while you are away. Sign back in before the deadline to continue. Submit your exam before deleting the profile. Let any active run or grading finish. If saving fails, keep the window open and retry.'],
    ['Delete your account','In your account panel, choose Delete account. Check the name, enter the current password and confirm. This permanently deletes your progress, exams, saved items, notes, drafts, imports and in-app backups. Save any copies you need outside this account first.'],
    ['Move to a new computer','Close C Study on both computers. Back up both study data folders separately. Copy the entire source data folder only into a fresh installation with no records you need to keep. Then sign in again.']
  ],tip:'The offline installer includes everything you need to run C Study. Personal accounts and scores are stored separately.'}
];
