# Third-party notices

© 2026 ZhaoBan · C Study Workbench · Apache-2.0 for the original software only

These components are distributed under their own terms. Keep the applicable notices, licenses and disclaimers when redistributing the relevant files. Windows and browser features may have their own terms. No vendor endorsement is implied.

## Application and user interface

- [CodeMirror](https://codemirror.net/), Lezer, @marijn/find-cluster-break, crelt, style-mod and w3c-keyname are MIT-licensed. The release includes the license text for each bundled package.
- [Lucide](https://lucide.dev/license) includes ISC-licensed material and icons based on Feather under MIT. Both attributions are preserved in its license.
- [pinyin-pro](https://github.com/zh-lx/pinyin-pro) 3.29.5 is distributed under MIT. Search is performed locally.
- The editor uses the unmodified JetBrains Mono Latin variable WOFF2 from @fontsource-variable/jetbrains-mono 6.0.0. Its SIL Open Font License 1.1 and copyright notice are included in notices/frontend.txt. System fonts are not bundled.
- The course, question bank, explanations, translations and practice tests have separate terms. See [Study materials](CONTENT_NOTICE.md).
- [Node.js](https://github.com/nodejs/node/blob/v24.22.3/LICENSE) 24.22.3 is distributed with its complete license and third-party notices, including its embedded SQLite implementation.

## Compiler and execution

- [YoWASP Clang](https://github.com/YoWASP/clang/tree/944dd7c774954180e621cc8e12984023a7f8bcbe) 22.0.0-git20695-13 is an independent package. The npm metadata identifies ISC. The [README supplied with the package](https://github.com/YoWASP/clang/blob/944dd7c774954180e621cc8e12984023a7f8bcbe/npmjs/README.md) and its upstream LICENSE.txt specify Apache-2.0. We preserve both sets of notices and make no change to upstream licensing. The YoWASP JavaScript runtime is distributed under ISC. Its original notice is included.
- [LLVM, Clang, LLD, compiler-rt, libc++ and libc++abi](https://github.com/YoWASP/llvm-project/tree/97196c8eeb1d495fa43bb8af2fb26af5ef5b89fb) include Apache-2.0 with LLVM exceptions and additional notices supplied by the respective projects.
- [WASI libc](https://github.com/WebAssembly/wasi-libc/tree/ac020b86fd44bafe60aa4fa12f407d16e3731329) provides Apache-2.0 with LLVM exceptions, Apache-2.0 and MIT terms. Included notices also cover the separately licensed cloudlibc (BSD-2-Clause), musl (MIT and its third-party notices), musl-fts (BSD-3-Clause) and emmalloc (Copyright 2018 The Emscripten Authors, MIT or UIUC/NCSA). Doug Lea released dlmalloc under [CC0](https://creativecommons.org/publicdomain/zero/1.0/).

## Windows packaging

- Microsoft.Web.WebView2 SDK 1.0.4402.50. The loader and managed libraries are accompanied by the [SDK's license](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4402.50) and unmodified notices. These terms are distinct from the WebView2 Runtime.
- The setup program includes unmodified Microsoft [WebView2 Evergreen Standalone](https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution) and [.NET Framework 4.8](https://learn.microsoft.com/dotnet/framework/deployment/deployment-guide-for-developers) redistributables. They are installed when needed and remain subject to Microsoft's terms. Microsoft controls WebView2 updates and [runtime diagnostics](https://learn.microsoft.com/microsoft-edge/webview2/concepts/data-privacy).
- [NSIS](https://nsis.sourceforge.io/License) 3.13 is used to build the installer with zlib compression. The NSIS copyright and license information is included with the distribution.
- Build and test tools are not included as application dependencies. Refer to the lockfile for their versions and licenses.

## Files in a Windows release

The application folder contains LICENSE, NOTICE and this file. The notices directory contains bundled front-end and installer notices, the full Node.js text, the WebView2 SDK license and notice, compiler notices and the combined WASI license texts. The build validates each pinned input before packaging.

项目自有软件采用 Apache-2.0。第三方软件、标识、字体及用户导入的内容保留各自的权利和使用条件。请保留随附的许可文本与署名。
