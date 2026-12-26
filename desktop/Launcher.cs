using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Management;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("星落圣诞夜")]
[assembly: AssemblyCompany("Double-Cloth")]
[assembly: AssemblyProduct("星落圣诞夜")]

internal static class Launcher
{
    // 只查找已安装的浏览器，避免在工作目录或 PATH 中误启动同名文件。
    static string Browser()
    {
        var roots = new[] { Environment.SpecialFolder.ProgramFilesX86,
            Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.LocalApplicationData };
        foreach (var name in new[] { @"Microsoft\Edge\Application\msedge.exe", @"Google\Chrome\Application\chrome.exe" })
        foreach (var folder in roots)
        {
            string root = Environment.GetFolderPath(folder);
            if (String.IsNullOrEmpty(root)) continue;
            string path = Path.Combine(root, name);
            if (File.Exists(path)) return path;
        }
        throw new FileNotFoundException("未找到 Edge 或 Chrome。请使用内置浏览器的完整版。");
    }

    // Edge 有时通过一个很快退出的代理启动真正的窗口。只跟随本次专属配置目录的子进程。
    static Process WindowProcess(int parent, string profile)
    {
        string query = "SELECT ProcessId, CommandLine FROM Win32_Process WHERE ParentProcessId=" + parent +
            " AND (Name='msedge.exe' OR Name='chrome.exe')";
        using (var search = new ManagementObjectSearcher(query))
        using (var results = search.Get())
        foreach (ManagementObject child in results)
        {
            string command = child["CommandLine"] as string;
            if (command == null || !command.Contains(profile) || !command.Contains("--app=") ||
                command.Contains("--type=")) continue;
            try { return Process.GetProcessById(Convert.ToInt32(child["ProcessId"])); }
            catch (ArgumentException) { /* 窗口已关闭。 */ }
        }
        return null;
    }

    [STAThread]
    static int Main(string[] args)
    {
        // 每次独立解包，不读写收礼人的日常浏览器配置，也不共享上一轮的缓存。
        string root = Path.Combine(Path.GetTempPath(), "Starfall-" + Guid.NewGuid().ToString("N"));
        bool cleanup = true;
        try
        {
            string browser = Browser();
            string site = Path.Combine(root, "site");
            using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("site.zip"))
            using (var zip = new ZipArchive(stream, ZipArchiveMode.Read))
                zip.ExtractToDirectory(site);
            string url = new Uri(Path.Combine(site, "index.html")).AbsoluteUri;
            if (Array.IndexOf(args, "--low") >= 0) url += "?quality=low";
            if (Array.IndexOf(args, "--album") >= 0) url += "#album";
            string profile = Path.Combine(root, "profile");
            var start = new ProcessStartInfo(browser) {
                UseShellExecute = false,
                Arguments = "--no-first-run --no-default-browser-check --disable-background-mode " +
                    "--disable-background-networking --disable-sync --user-data-dir=\"" +
                    profile + "\" --app=\"" + url + "\""
            };
            using (var process = Process.Start(start))
            {
                process.WaitForExit();
                // 无法查询子进程时保留临时文件，保证已打开的窗口可以继续读取资源。
                cleanup = false;
                try
                {
                    using (var window = WindowProcess(process.Id, profile))
                        if (window != null) window.WaitForExit();
                }
                catch (ManagementException) { return process.ExitCode; }
                catch (UnauthorizedAccessException) { return process.ExitCode; }
                cleanup = true;
                return process.ExitCode;
            }
        }
        catch (Exception error)
        {
            MessageBox.Show(error.Message, "星落圣诞夜", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return 1;
        }
        finally
        {
            // 浏览器退出时子进程可能短暂占用缓存文件。
            for (int i = 0; cleanup && i < 5 && Directory.Exists(root); i++)
            {
                try { Directory.Delete(root, true); }
                catch (IOException) { Thread.Sleep(240); }
                catch (UnauthorizedAccessException) { Thread.Sleep(240); }
            }
        }
    }
}
