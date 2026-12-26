#define WIN32_LEAN_AND_MEAN
#define UNICODE
#define _UNICODE
#include <windows.h>
#include <shellapi.h>
#include <shlobj.h>
#include <shlwapi.h>
#include <filesystem>
#include <string>
#include <string_view>
#include <fstream>

namespace fs = std::filesystem;
using std::wstring;

// 只从标准安装目录查找浏览器，不在工作目录或 PATH 中搜索同名程序。
static fs::path browser() {
    for (auto name : {L"Microsoft\\Edge\\Application\\msedge.exe", L"Google\\Chrome\\Application\\chrome.exe"}) {
        for (int id : {CSIDL_PROGRAM_FILESX86, CSIDL_PROGRAM_FILES, CSIDL_LOCAL_APPDATA}) {
            wchar_t base[MAX_PATH];
            if (SUCCEEDED(SHGetFolderPathW(nullptr, id, nullptr, 0, base))) {
                auto path = fs::path(base) / name;
                if (fs::is_regular_file(path)) return path;
            }
        }
    }
    return {};
}

// Edge 的第一进程可能只是代理。跟踪本次独立配置目录对应的整棵进程树，
// 确认浏览器退出后才移除网页，不涉及用户已经打开的其他窗口。
static bool run(const fs::path& exe, const wstring& arguments, const fs::path& directory, bool* cleanup = nullptr) {
    wstring command = L"\"" + exe.wstring() + L"\" " + arguments;
    STARTUPINFOW startup{sizeof(startup)};
    PROCESS_INFORMATION process{};
    if (!CreateProcessW(exe.c_str(), command.data(), nullptr, nullptr, FALSE,
                        cleanup ? CREATE_SUSPENDED : CREATE_NO_WINDOW, nullptr,
                        directory.c_str(), &startup, &process)) return false;
    HANDLE job = nullptr;
    if (cleanup) {
        // 某些受管设备不允许分配作业。无法确认窗口退出时保留临时网页。
        *cleanup = false;
        job = CreateJobObjectW(nullptr, nullptr);
        if (job && !AssignProcessToJobObject(job, process.hProcess)) {
            CloseHandle(job);
            job = nullptr;
        }
        ResumeThread(process.hThread);
    }
    CloseHandle(process.hThread);
    WaitForSingleObject(process.hProcess, INFINITE);
    DWORD result = 1;
    GetExitCodeProcess(process.hProcess, &result);
    CloseHandle(process.hProcess);
    if (job) {
        JOBOBJECT_BASIC_ACCOUNTING_INFORMATION info{};
        while (QueryInformationJobObject(job, JobObjectBasicAccountingInformation, &info, sizeof(info), nullptr)) {
            if (!info.ActiveProcesses) {
                *cleanup = true;
                break;
            }
            Sleep(250);
        }
        CloseHandle(job);
    }
    return result == 0;
}

static void extract(const fs::path& root) {
    auto resource = FindResourceW(nullptr, MAKEINTRESOURCEW(101), RT_RCDATA);
    DWORD length = SizeofResource(nullptr, resource);
    auto data = static_cast<const char*>(LockResource(LoadResource(nullptr, resource)));
    if (!data || !length) throw L"分享版缺少网页资源，请重新下载。";
    std::ofstream zip(root / L"site.zip", std::ios::binary);
    zip.write(data, length);
    zip.close();
    if (!zip) throw L"无法写入网页包，请检查临时目录和磁盘空间。";

    // 使用系统目录的 tar，以相对路径解压，避免命令行中临时目录的编码差异。
    wchar_t system[MAX_PATH];
    fs::create_directory(root / L"site");
    if (!GetSystemDirectoryW(system, MAX_PATH) ||
        !run(fs::path(system) / L"tar.exe", L"-xf site.zip -C site", root) ||
        !fs::is_regular_file(root / L"site" / L"index.html"))
        throw L"无法使用 Windows 自带的 tar.exe 解压网页，请改用离线网页 ZIP 或完整版。";
    fs::remove(root / L"site.zip");
}

static wstring pageUrl(const fs::path& path) {
    wchar_t buffer[4096];
    DWORD length = ARRAYSIZE(buffer);
    if (FAILED(UrlCreateFromPathW(path.c_str(), buffer, &length, 0))) throw L"无法打开本地网页。";
    // Edge 对 --app 中未经编码的中文路径可能只打开空白标签页。
    wchar_t escaped[8192];
    length = ARRAYSIZE(escaped);
    if (FAILED(UrlEscapeW(buffer, escaped, &length, URL_ESCAPE_AS_UTF8))) throw L"无法编码本地路径。";
    wstring url = escaped;
    int count = 0;
    auto args = CommandLineToArgvW(GetCommandLineW(), &count);
    bool low = false, album = false;
    for (int i = 1; i < count; i++) {
        if (std::wstring_view(args[i]) == L"--low") low = true;
        if (std::wstring_view(args[i]) == L"--album") album = true;
    }
    LocalFree(args);
    if (low) url += L"?quality=low";
    if (album) url += L"#album";
    return url;
}

int WINAPI wWinMain(HINSTANCE, HINSTANCE, PWSTR, int) {
    fs::path root;
    bool cleanup = true;
    const wchar_t* error = nullptr;
    try {
        GUID id{};
        wchar_t name[40];
        if (FAILED(CoCreateGuid(&id)) || !StringFromGUID2(id, name, ARRAYSIZE(name)))
            throw L"无法创建独立会话。";
        auto temp = fs::temp_directory_path() / (wstring(L"Starfall-") + name);
        if (!fs::create_directory(temp)) throw L"无法创建临时目录。";
        root = temp;
        extract(root);
        auto url = pageUrl(root / L"site" / L"index.html");
        auto exe = browser();
        if (exe.empty()) {
            // 默认浏览器可能在已有窗口中打开新标签，保留网页供该标签继续读取。
            if ((INT_PTR)ShellExecuteW(nullptr, L"open", url.c_str(), nullptr, nullptr, SW_SHOWNORMAL) <= 32)
                throw L"未找到可用浏览器，请使用内置浏览器的完整版。";
            return 0;
        }
        auto args = L"--no-first-run --no-default-browser-check --disable-background-mode "
                    L"--disable-background-networking --disable-sync --user-data-dir=\"" +
                    (root / L"profile").wstring() + L"\" --app=\"" + url + L"\"";
        if (!run(exe, args, root, &cleanup)) throw L"浏览器未能正常启动或退出，请尝试离线网页或完整版。";
    } catch (const wchar_t* message) {
        error = message;
    } catch (...) {
        error = L"无法准备本地资源，请检查临时目录和磁盘空间。";
    }
    for (int i = 0; cleanup && !root.empty() && i < 5; i++) {
        std::error_code ec;
        fs::remove_all(root, ec);
        if (!ec) break;
        Sleep(240);
    }
    if (error) MessageBoxW(nullptr, error, L"星落圣诞夜", MB_OK | MB_ICONWARNING);
    return error ? 1 : 0;
}
