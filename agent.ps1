# Windows side of the dashboard: samples the machine and carries out actions.
#
# Talks JSON lines with server.js: commands on stdin, samples and acks on stdout.
# Exits when stdin closes. Keep this file ASCII (Windows PowerShell 5.1, no BOM).
param([string]$TopicsStateFile)

$ErrorActionPreference = 'Stop'
$utf8 = New-Object Text.UTF8Encoding($false)
$out = New-Object IO.StreamWriter([Console]::OpenStandardOutput(), $utf8)
$out.AutoFlush = $true
$reader = New-Object IO.StreamReader([Console]::OpenStandardInput(), $utf8)

function Send($Message) { $out.WriteLine(($Message | ConvertTo-Json -Compress -Depth 6)) }

Add-Type -AssemblyName System.Windows.Forms, System.Runtime.WindowsRuntime
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

namespace Deck
{
    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    class MMDeviceEnumerator { }

    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceEnumerator
    {
        [PreserveSig] int EnumAudioEndpoints(int flow, int stateMask, out IMMDeviceCollection devices);
        [PreserveSig] int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice device);
    }

    [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceCollection
    {
        void GetCount(out int count);
        void Item(int index, out IMMDevice device);
    }

    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDevice
    {
        [PreserveSig] int Activate(ref Guid iid, int context, IntPtr parameters, [MarshalAs(UnmanagedType.IUnknown)] out object result);
        void OpenPropertyStore(int access, out IPropertyStore store);
        void GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
    }

    [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPropertyStore
    {
        void GetCount(out int count);
        void GetAt(int index, out PropertyKey key);
        [PreserveSig] int GetValue(ref PropertyKey key, out PropertyValue value);
    }

    [StructLayout(LayoutKind.Sequential, Pack = 4)]
    struct PropertyKey { public Guid Format; public int Id; }

    [StructLayout(LayoutKind.Sequential)]
    struct PropertyValue { public short Type, Reserved1, Reserved2, Reserved3; public IntPtr Value, Extra; }

    // What the sound settings of Windows use to change the default device. Not documented, so an
    // update of Windows may break it.
    [ComImport, Guid("870AF99C-171D-4F9E-AF0D-E63DF40C2BC9")]
    class PolicyConfig { }

    [ComImport, Guid("F8679F50-850A-41CF-9C72-430F290290C8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPolicyConfig
    {
        void GetMixFormat(); void GetDeviceFormat(); void ResetDeviceFormat(); void SetDeviceFormat();
        void GetProcessingPeriod(); void SetProcessingPeriod(); void GetShareMode(); void SetShareMode();
        void GetPropertyValue(); void SetPropertyValue();
        void SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string id, int role);
    }

    // A place sound can go to. On is the one it goes to now.
    public class Output { public string Id, Kind, Name; public bool On; }

    [ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioEndpointVolume
    {
        void RegisterControlChangeNotify(IntPtr notify);
        void UnregisterControlChangeNotify(IntPtr notify);
        void GetChannelCount(out int count);
        void SetMasterVolumeLevel(float level, ref Guid context);
        void SetMasterVolumeLevelScalar(float level, ref Guid context);
        void GetMasterVolumeLevel(out float level);
        void GetMasterVolumeLevelScalar(out float level);
        void SetChannelVolumeLevel(uint channel, float level, ref Guid context);
        void SetChannelVolumeLevelScalar(uint channel, float level, ref Guid context);
        void GetChannelVolumeLevel(uint channel, out float level);
        void GetChannelVolumeLevelScalar(uint channel, out float level);
        void SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, ref Guid context);
        void GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
    }

    public static class Audio
    {
        const int Render = 0, Capture = 1, Console = 0, Multimedia = 1, Communications = 2;

        // Opened per call so a change of default device is picked up. Null when there is no device.
        static IAudioEndpointVolume Open(int flow, int role)
        {
            IMMDevice device;
            var enumerator = (IMMDeviceEnumerator)new MMDeviceEnumerator();
            if (enumerator.GetDefaultAudioEndpoint(flow, role, out device) != 0 || device == null) return null;
            var iid = typeof(IAudioEndpointVolume).GUID;
            object result;
            return device.Activate(ref iid, 23, IntPtr.Zero, out result) == 0 ? (IAudioEndpointVolume)result : null;
        }

        static IAudioEndpointVolume Require(int flow, int role)
        {
            var volume = Open(flow, role);
            if (volume == null) throw new InvalidOperationException("No audio device");
            return volume;
        }

        public static int GetVolume()
        {
            var v = Open(Render, Multimedia);
            if (v == null) return -1;
            float level; v.GetMasterVolumeLevelScalar(out level);
            return (int)Math.Round(level * 100);
        }

        public static void SetVolume(int percent)
        {
            var none = Guid.Empty;
            Require(Render, Multimedia).SetMasterVolumeLevelScalar(Math.Max(0, Math.Min(100, percent)) / 100f, ref none);
        }

        public static bool? GetMute(bool mic)
        {
            var v = mic ? Open(Capture, Communications) : Open(Render, Multimedia);
            if (v == null) return null;
            bool mute; v.GetMute(out mute);
            return mute;
        }

        public static void SetMute(bool mic, bool mute)
        {
            var none = Guid.Empty;
            if (!mic) { Require(Render, Multimedia).SetMute(mute, ref none); return; }
            // Calls and recorders may use different default microphones: mute both.
            Require(Capture, Communications).SetMute(mute, ref none);
            Require(Capture, Multimedia).SetMute(mute, ref none);
        }

        [DllImport("ole32.dll")] static extern int PropVariantClear(ref PropertyValue value);

        static object Property(IPropertyStore store, string format, int id)
        {
            var key = new PropertyKey { Format = new Guid(format), Id = id };
            PropertyValue value;
            if (store.GetValue(ref key, out value) != 0) return null;
            try { return value.Type == 31 ? Marshal.PtrToStringUni(value.Value) : value.Type == 19 ? (object)(int)value.Value.ToInt64() : null; }
            finally { PropVariantClear(ref value); }
        }

        static string DefaultId(int role)
        {
            IMMDevice device; string id;
            if (((IMMDeviceEnumerator)new MMDeviceEnumerator()).GetDefaultAudioEndpoint(Render, role, out device) != 0 || device == null) return null;
            device.GetId(out id);
            return id;
        }

        static readonly Dictionary<string, Output> known = new Dictionary<string, Output>();

        public static List<Output> Outputs()
        {
            const int active = 1;
            var found = new List<Output>();
            var current = DefaultId(Multimedia);
            IMMDeviceCollection devices; int count;
            Marshal.ThrowExceptionForHR(((IMMDeviceEnumerator)new MMDeviceEnumerator()).EnumAudioEndpoints(Render, active, out devices));
            devices.GetCount(out count);
            for (int i = 0; i < count; i++)
            {
                IMMDevice device; string id; Output output;
                devices.Item(i, out device);
                device.GetId(out id);
                if (!known.TryGetValue(id, out output))
                {
                    IPropertyStore store;
                    device.OpenPropertyStore(0, out store);
                    int form = (Property(store, "1da5d803-d492-4edd-8c23-e0c0ffee7f0e", 0) as int?) ?? 0;
                    // A monitor is called "1 - Its name"; for the others the device says more than "Headphones".
                    string name = form == 9 ? System.Text.RegularExpressions.Regex.Replace(Property(store, "a45c254e-df1c-4efd-8020-67d146a850e0", 2) as string ?? "", @"^\d+ - ", "")
                        : Property(store, "026e516e-b814-414b-83cd-856d6fef4822", 2) as string;
                    known[id] = output = new Output { Id = id, Name = name ?? "", Kind = form == 9 ? "monitor" : form == 3 || form == 5 ? "headphones" : "speakers" };
                }
                output.On = id == current;
                found.Add(output);
            }
            return found;
        }

        public static void SetOutput(string id)
        {
            // Calls move along, unless they have a device of their own.
            bool together = DefaultId(Communications) == DefaultId(Multimedia);
            var policy = (IPolicyConfig)new PolicyConfig();
            policy.SetDefaultEndpoint(id, Console);
            policy.SetDefaultEndpoint(id, Multimedia);
            if (together) policy.SetDefaultEndpoint(id, Communications);
        }
    }

    public static class Logo
    {
        [StructLayout(LayoutKind.Sequential)]
        struct Extent { public int Width, Height; }

        [ComImport, Guid("BCC18B79-BA16-442F-80C4-8A59C30C463B"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IShellItemImageFactory { [PreserveSig] int GetImage(Extent size, int flags, out IntPtr bitmap); }

        [StructLayout(LayoutKind.Sequential)]
        struct DibSection
        {
            public int Type, Width, Height, Stride;
            public short Planes, Depth;
            public IntPtr Bits;
            public int HeaderSize, HeaderWidth, HeaderHeight;
            public short HeaderPlanes, HeaderDepth;
            public int Compression, ImageSize, PixelsX, PixelsY, ColorsUsed, ColorsImportant, Red, Green, Blue;
            public IntPtr Section;
            public int Offset;
        }

        [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
        static extern void SHCreateItemFromParsingName(string path, IntPtr context, ref Guid iid,
            [MarshalAs(UnmanagedType.Interface)] out IShellItemImageFactory item);
        [DllImport("gdi32.dll")] static extern int GetObject(IntPtr handle, int size, out DibSection section);
        [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr handle);

        // The icon Explorer shows for a path or app, as PNG. Image.FromHbitmap would drop the transparency.
        public static string Read(string path, int size)
        {
            var iid = typeof(IShellItemImageFactory).GUID;
            IShellItemImageFactory item;
            SHCreateItemFromParsingName(path, IntPtr.Zero, ref iid, out item);
            IntPtr handle;
            Marshal.ThrowExceptionForHR(item.GetImage(new Extent { Width = size, Height = size }, 5, out handle));
            try
            {
                DibSection dib;
                GetObject(handle, Marshal.SizeOf(typeof(DibSection)), out dib);
                if (dib.Bits == IntPtr.Zero || dib.Depth != 32) throw new InvalidOperationException("Unexpected icon format");
                using (var image = new Bitmap(dib.Width, dib.Height, dib.Stride, PixelFormat.Format32bppPArgb, dib.Bits))
                using (var stream = new MemoryStream())
                {
                    if (dib.HeaderHeight > 0) image.RotateFlip(RotateFlipType.RotateNoneFlipY);
                    image.Save(stream, ImageFormat.Png);
                    return Convert.ToBase64String(stream.ToArray());
                }
            }
            finally { DeleteObject(handle); }
        }
    }

    public static class Presence
    {
        [StructLayout(LayoutKind.Sequential)]
        struct LastInput { public uint Size, Time; }

        [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LastInput info);
        [DllImport("wtsapi32.dll")] static extern bool WTSQuerySessionInformation(IntPtr server, int session, int info, out IntPtr buffer, out int bytes);
        [DllImport("wtsapi32.dll")] static extern void WTSFreeMemory(IntPtr buffer);

        public static int IdleSeconds()
        {
            var info = new LastInput { Size = 8 };
            GetLastInputInfo(ref info);
            return (int)(unchecked((uint)Environment.TickCount - info.Time) / 1000);
        }

        public static bool IsLocked()
        {
            IntPtr buffer; int bytes;
            if (!WTSQuerySessionInformation(IntPtr.Zero, -1, 25, out buffer, out bytes)) return false;  // 25: WTSSessionInfoEx
            try { return Marshal.ReadInt32(buffer, 16) == 0; }  // SessionFlags: 0 locked, 1 unlocked
            finally { WTSFreeMemory(buffer); }
        }
    }

    public static class Gpu
    {
        static Dictionary<string, CounterSample> previous = new Dictionary<string, CounterSample>();

        // Same reading as Task Manager: the busiest engine, summed over processes.
        public static double Read()
        {
            var data = new PerformanceCounterCategory("GPU Engine").ReadCategory()["Utilization Percentage"];
            var current = new Dictionary<string, CounterSample>();
            var engines = new Dictionary<string, double>();
            foreach (InstanceData instance in data.Values)
            {
                string name = instance.InstanceName;
                current[name] = instance.Sample;
                CounterSample before;
                int luid = name.IndexOf("_luid_");
                if (luid < 0 || !previous.TryGetValue(name, out before)) continue;
                string engine = name.Substring(luid);
                double sum;
                engines.TryGetValue(engine, out sum);
                engines[engine] = sum + CounterSample.Calculate(before, instance.Sample);
            }
            previous = current;
            double busiest = 0;
            foreach (double value in engines.Values) busiest = Math.Max(busiest, value);
            return Math.Min(100, busiest);
        }
    }

    public static class Desktop
    {
        delegate bool EnumProc(IntPtr window, IntPtr param);

        [StructLayout(LayoutKind.Sequential)]
        struct MouseInput { public int X, Y; public uint Data, Flags, Time; public IntPtr Extra; }
        [StructLayout(LayoutKind.Sequential)]
        struct KeyInput { public ushort Key, Scan; public uint Flags, Time; public IntPtr Extra; }
        [StructLayout(LayoutKind.Explicit)]
        struct InputUnion { [FieldOffset(0)] public MouseInput Mouse; [FieldOffset(0)] public KeyInput Keyboard; }
        [StructLayout(LayoutKind.Sequential)]
        struct Input { public uint Type; public InputUnion Data; }

        [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint count, Input[] inputs, int size);
        [DllImport("user32.dll")] static extern uint MapVirtualKey(uint code, uint type);
        [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback, IntPtr param);
        [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
        [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
        [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
        [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr window);
        [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr window, uint command);
        [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window, int index);
        [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
        [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
        [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int pid);
        [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr window, int attribute, out int value, int size);
        [DllImport("user32.dll", SetLastError = true)] static extern bool LockWorkStation();

        [StructLayout(LayoutKind.Sequential)]
        struct Rect { public int Left, Top, Right, Bottom; }
        [StructLayout(LayoutKind.Sequential)]
        struct MonitorInfo { public int Size; public Rect Bounds, Work; public uint Flags; }

        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, System.Text.StringBuilder text, int size);
        [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr window);
        [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out Rect bounds);
        [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);
        [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window, uint fallback);
        [DllImport("user32.dll")] static extern IntPtr MonitorFromRect(ref Rect bounds, uint fallback);
        [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr monitor, ref MonitorInfo info);
        [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
        delegate bool MonitorProc(IntPtr monitor, IntPtr device, IntPtr bounds, IntPtr param);
        [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr device, IntPtr clip, MonitorProc callback, IntPtr param);

        static readonly HashSet<ushort> Extended = new HashSet<ushort> {
            0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x2C, 0x2D, 0x2E, 0x5B, 0x5C, 0xAD, 0xAE, 0xAF, 0xB0, 0xB1, 0xB2, 0xB3 };

        static Input Key(ushort key, bool up)
        {
            var input = new Input { Type = 1 };
            input.Data.Keyboard = new KeyInput {
                Key = key, Scan = (ushort)MapVirtualKey(key, 0),
                Flags = (Extended.Contains(key) ? 1u : 0u) | (up ? 2u : 0u) };
            return input;
        }

        public static void Press(ushort[] keys)
        {
            var inputs = new List<Input>();
            foreach (ushort key in keys) inputs.Add(Key(key, false));
            for (int i = keys.Length - 1; i >= 0; i--) inputs.Add(Key(keys[i], true));
            uint sent = SendInput((uint)inputs.Count, inputs.ToArray(), Marshal.SizeOf(typeof(Input)));
            if (sent != inputs.Count) throw new InvalidOperationException("Windows blocked the key press");
        }

        // Windows lets a background process change the foreground window only right after
        // it produced input, so send an empty mouse event first.
        public static void AllowForeground()
        {
            SendInput(1, new Input[1], Marshal.SizeOf(typeof(Input)));
            AllowSetForegroundWindow(-1);
        }

        // An app's windows, front to back.
        public static List<IntPtr> Windows(string processName)
        {
            var pids = new HashSet<uint>();
            foreach (var process in Process.GetProcessesByName(processName)) using (process) pids.Add((uint)process.Id);
            var windows = new List<IntPtr>();
            if (pids.Count == 0) return windows;

            EnumWindows((window, param) =>
            {
                uint pid; GetWindowThreadProcessId(window, out pid);
                if (!pids.Contains(pid) || !IsWindowVisible(window) || GetWindowTextLength(window) == 0) return true;
                if (GetWindow(window, 4) != IntPtr.Zero || (GetWindowLong(window, -20) & 0x80) != 0) return true;
                int cloaked; DwmGetWindowAttribute(window, 14, out cloaked, 4);
                if (cloaked == 0 || cloaked == 2) windows.Add(window);  // 2: on another virtual desktop
                return true;
            }, IntPtr.Zero);
            return windows;
        }

        // Brings an app's window to the front; if it is already there, goes to its next window.
        public static bool Focus(string processName)
        {
            var windows = Windows(processName);
            if (windows.Count == 0) return false;
            return Show(windows[0] == GetForegroundWindow() ? windows[windows.Count - 1] : windows[0]);
        }

        public static string Title(IntPtr window)
        {
            var text = new System.Text.StringBuilder(512);
            GetWindowText(window, text, text.Capacity);
            return text.ToString();
        }

        class Place { public Rect Bounds; public bool Maximized; }
        static readonly Dictionary<IntPtr, Place> Places = new Dictionary<IntPtr, Place>();

        static MonitorInfo Monitor(IntPtr handle)
        {
            var info = new MonitorInfo { Size = Marshal.SizeOf(typeof(MonitorInfo)) };
            GetMonitorInfo(handle, ref info);
            return info;
        }

        public static bool IsInFront(IntPtr window) { return window == GetForegroundWindow(); }
        public static bool IsOnMainScreen(IntPtr window) { return (Monitor(MonitorFromWindow(window, 2)).Flags & 1) != 0; }

        static void Move(IntPtr window, Rect to)
        {
            // Twice: a window that enters a screen with another scaling resizes itself.
            for (int i = 0; i < 2; i++) SetWindowPos(window, IntPtr.Zero, to.Left, to.Top, to.Right - to.Left, to.Bottom - to.Top, 0x14);
        }

        // Fills the main screen with a window from another screen and remembers where it was.
        public static void BringOver(IntPtr window)
        {
            IntPtr context = SetThreadDpiAwarenessContext(new IntPtr(-4));  // Real pixels on every screen
            try
            {
                if (IsIconic(window)) ShowWindow(window, 9);
                if (IsOnMainScreen(window)) return;
                var place = new Place { Maximized = IsZoomed(window) };
                GetWindowRect(window, out place.Bounds);
                Places[window] = place;
                if (place.Maximized) ShowWindow(window, 9);
                Move(window, Monitor(MonitorFromWindow(IntPtr.Zero, 1)).Work);
                ShowWindow(window, 3);
            }
            finally { SetThreadDpiAwarenessContext(context); }
        }

        // Room on another screen: all of it, or on an upright screen the half without another of the app's windows.
        static Place FindRoom(IntPtr window, string processName)
        {
            Rect? found = null;
            EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (monitor, device, bounds, param) =>
            {
                var info = Monitor(monitor);
                if ((info.Flags & 1) == 0 && found == null) found = info.Work;
                return true;
            }, IntPtr.Zero);
            if (found == null) return null;

            Rect room = found.Value;
            if (room.Bottom - room.Top <= room.Right - room.Left) return new Place { Bounds = room, Maximized = true };
            int middle = (room.Top + room.Bottom) / 2;
            bool topTaken = false;
            foreach (IntPtr other in Windows(processName))
            {
                Rect bounds;
                if (other == window || IsIconic(other) || !GetWindowRect(other, out bounds)) continue;
                int x = (bounds.Left + bounds.Right) / 2, y = (bounds.Top + bounds.Bottom) / 2;
                if (x >= room.Left && x < room.Right && y >= room.Top && y < middle) topTaken = true;
            }
            if (topTaken) room.Top = middle; else room.Bottom = middle;
            // Windows have an invisible border of 7 pixels, except at the top.
            room.Left -= 7; room.Right += 7; room.Bottom += 7;
            return new Place { Bounds = room };
        }

        // Back to where BringOver found it, else to free room on another screen.
        public static void SendAway(IntPtr window, string processName)
        {
            IntPtr context = SetThreadDpiAwarenessContext(new IntPtr(-4));
            try
            {
                Place place;
                bool known = Places.TryGetValue(window, out place) && MonitorFromRect(ref place.Bounds, 0) != IntPtr.Zero;
                Places.Remove(window);
                if (!known) place = FindRoom(window, processName);
                if (place == null) return;  // Only one screen
                if (IsZoomed(window) || IsIconic(window)) ShowWindow(window, 9);
                Move(window, place.Bounds);
                if (place.Maximized) ShowWindow(window, 3);
            }
            finally { SetThreadDpiAwarenessContext(context); }
        }

        public static bool IsMinimized(IntPtr window) { return IsIconic(window); }

        // Restores or minimizes a window without activating it.
        public static void Peek(IntPtr window, bool open) { ShowWindow(window, open ? 4 : 7); }

        public static bool Show(IntPtr window)
        {
            AllowForeground();
            if (IsIconic(window)) ShowWindow(window, 9);
            return SetForegroundWindow(window);
        }

        public static void Lock()
        {
            if (!LockWorkStation()) throw new System.ComponentModel.Win32Exception();
        }
    }
}
'@

# --- Sampling --------------------------------------------------------------

# A reading that fails is reported as null and never stops the others.
function Read-Safely([scriptblock]$Read) { try { & $Read } catch { $null } }

$thermal = Read-Safely {
    $zone = (New-Object Diagnostics.PerformanceCounterCategory('Thermal Zone Information')).GetInstanceNames() | Select-Object -First 1
    New-Object Diagnostics.PerformanceCounter('Thermal Zone Information', 'High Precision Temperature', $zone)
}

$lastNet = $null
function Get-Network {
    $down = 0L; $up = 0L
    foreach ($nic in [Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
        if ($nic.OperationalStatus -ne 'Up' -or $nic.GetIPProperties().GatewayAddresses.Count -eq 0) { continue }
        $stats = $nic.GetIPStatistics()
        $down += $stats.BytesReceived
        $up += $stats.BytesSent
    }
    $now = $clock.Elapsed.TotalSeconds
    $before = $lastNet
    $script:lastNet = @{ At = $now; Down = $down; Up = $up }
    # Counters go backwards when an adapter drops out.
    if (-not $before -or $now -le $before.At -or $down -lt $before.Down -or $up -lt $before.Up) { return $null }
    $seconds = $now - $before.At
    @{ down = [long](($down - $before.Down) / $seconds); up = [long](($up - $before.Up) / $seconds) }
}

function Get-Battery {
    $power = [Windows.Forms.SystemInformation]::PowerStatus
    if ($power.BatteryChargeStatus -band [Windows.Forms.BatteryChargeStatus]::NoSystemBattery) { return $null }
    @{ percent = [int]($power.BatteryLifePercent * 100); plugged = $power.PowerLineStatus -eq 'Online' }
}

$asTask = [WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1

function Wait-WinRt($Operation, [type]$Type) {
    $task = $asTask.MakeGenericMethod($Type).Invoke($null, @($Operation))
    if (-not $task.Wait(1500)) { throw 'Timed out' }
    $task.Result
}

$mediaManager = Read-Safely {
    $type = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
    Wait-WinRt ($type::RequestAsync()) $type
}

function Get-MediaProperties($Session) {
    Wait-WinRt ($Session.TryGetMediaPropertiesAsync()) `
        ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime])
}

# The picture of what is playing, in base64.
function Get-Cover {
    $session = $mediaManager.GetCurrentSession()
    $picture = if ($session) { (Get-MediaProperties $session).Thumbnail }
    if (-not $picture) { return $null }
    $source = Wait-WinRt ($picture.OpenReadAsync()) `
        ([Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime])
    # PowerShell cannot match a WinRT object to this overload by itself.
    $parameters = [type[]]@([Windows.Storage.Streams.IInputStream, Windows.Storage.Streams, ContentType = WindowsRuntime])
    $stream = [IO.WindowsRuntimeStreamExtensions].GetMethod('AsStreamForRead', $parameters).Invoke($null, @($source))
    try {
        $memory = New-Object IO.MemoryStream
        $stream.CopyTo($memory)
        [Convert]::ToBase64String($memory.ToArray())
    } finally { $stream.Dispose() }
}

function Get-Media {
    $session = $mediaManager.GetCurrentSession()
    if (-not $session) { return $null }
    $properties = Get-MediaProperties $session
    @{
        title   = [string]$properties.Title
        artist  = [string]$properties.Artist
        playing = [string]$session.GetPlaybackInfo().PlaybackStatus -eq 'Playing'
    }
}

# --- Claude Code sessions --------------------------------------------------
# Same internal files and rules as the claude-topics-widget project. Read only.

$sessionsDir = Join-Path $env:USERPROFILE '.claude\sessions'
$sessionCache = @{}

function Read-Shared([string]$Path) {
    $stream = New-Object IO.FileStream($Path, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]'ReadWrite, Delete')
    try { (New-Object IO.StreamReader($stream, [Text.Encoding]::UTF8)).ReadToEnd() | ConvertFrom-Json }
    finally { $stream.Dispose() }
}

function Test-SessionAlive($Session) {
    # A crashed session leaves its file behind, and Windows can reuse its pid.
    try {
        $process = [Diagnostics.Process]::GetProcessById([int]$Session.pid)
        if (-not $Session.procStart) { return $true }
        [Math]::Abs($process.StartTime.ToFileTimeUtc() - [long]$Session.procStart) -lt 20000000
    } catch { $false }
}

function Get-Topics {
    if (-not [IO.Directory]::Exists($sessionsDir)) { return }
    $done = $null
    if ($TopicsStateFile -and [IO.File]::Exists($TopicsStateFile)) { $done = (Read-Safely { Read-Shared $TopicsStateFile }).done }

    $windows = @([Deck.Desktop]::Windows('Code'))
    $onMain = @($windows | Where-Object { [Deck.Desktop]::IsOnMainScreen($_) } | ForEach-Object { [Deck.Desktop]::Title($_) })
    $inFront = @($windows | Where-Object { [Deck.Desktop]::IsInFront($_) } | ForEach-Object { [Deck.Desktop]::Title($_) })
    $bySession = @{}
    foreach ($path in [IO.Directory]::GetFiles($sessionsDir, '*.json')) {
        $parsed = Read-Safely { Read-Shared $path }
        if ($parsed) { $sessionCache[$path] = $parsed }  # Else caught mid-write: keep the last good copy.
        $s = $sessionCache[$path]
        if (-not $s -or -not $s.sessionId -or -not (Test-SessionAlive $s)) { continue }

        $since = if ($s.statusUpdatedAt) { [long]$s.statusUpdatedAt } else { [long]$s.updatedAt }
        $id = [string]$s.sessionId
        $doneAt = [long]$done.$id
        $topic = @{
            id     = $id
            pid    = [int]$s.pid
            vscode = $s.entrypoint -eq 'claude-vscode'
            name   = [string]$s.name
            folder = ([string]$s.cwd).TrimEnd('\', '/') -replace '^.*[\\/]', ''
            main   = [bool]($onMain | Where-Object { Test-TopicTitle $_ $s.name })
            front  = [bool]($inFront | Where-Object { Test-TopicTitle $_ $s.name })
            status = [string]$s.status
            since  = $since
            done   = $doneAt -gt 0 -and [long]$s.promptedAt -le $doneAt -and -not ($s.status -eq 'busy' -and $since -gt $doneAt)
        }
        if (-not $bySession[$id] -or $bySession[$id].since -lt $since) { $bySession[$id] = $topic }
    }
    $bySession.Values
}

$windowIds = @{}
function Get-VsCodeWindowId([int]$SessionPid) {
    # The session's parent is its window's extension host, whose pid VS Code logs
    # in logs/<run>/window<N>/renderer.log.
    $hostPid = (Get-CimInstance Win32_Process -Filter "ProcessId=$SessionPid").ParentProcessId
    if (-not $hostPid) { return }
    if ($windowIds.ContainsKey($hostPid)) { return $windowIds[$hostPid] }
    foreach ($run in Get-ChildItem -LiteralPath (Join-Path $env:APPDATA 'Code\logs') -Directory | Sort-Object Name -Descending) {
        $latest = Get-ChildItem -Path (Join-Path $run.FullName 'window*\renderer*.log') |
            Select-String -Pattern "Started local extension host with pid $hostPid\." |
            Sort-Object Line | Select-Object -Last 1
        if ($latest -and $latest.Path -match '\\window(\d+)\\') {
            $windowIds[$hostPid] = $Matches[1]
            return $Matches[1]
        }
    }
}

# A window's title starts with its open tab. VS Code cuts long names: "First words of the na... - folder".
function Test-TopicTitle([string]$Title, [string]$Name) {
    if (-not $Name) { return $false }
    $cut = $Title.IndexOf([char]0x2026)
    if ($cut -ge 10 -and $Name.StartsWith($Title.Substring(0, $cut), [StringComparison]::Ordinal)) { return $true }
    $Title.StartsWith("$Name - ", [StringComparison]::Ordinal)
}

function Find-TopicWindow([string]$Name) {
    $found = @([Deck.Desktop]::Windows('Code') | Where-Object { Test-TopicTitle ([Deck.Desktop]::Title($_)) $Name })
    if ($found.Count -eq 1) { $found[0] }
}

# Shows a topic in front, on the main screen. If it is already there, its window goes to the other screen.
function Open-Topic([string]$Id) {
    $topic = Get-Topics | Where-Object { $_.id -eq $Id } | Select-Object -First 1
    if (-not $topic -or $Id -notmatch '^[0-9a-fA-F-]{36}$') { throw 'Topic is no longer open' }
    $window = Find-TopicWindow $topic.name
    if ($window) {
        if ([Deck.Desktop]::IsInFront($window) -and [Deck.Desktop]::IsOnMainScreen($window)) {
            [Deck.Desktop]::SendAway($window, 'Code')
            return
        }
        [void][Deck.Desktop]::Show($window)
        [Deck.Desktop]::BringOver($window)
        return
    }
    $windowId = Get-VsCodeWindowId $topic.pid
    # Without the window number the link could open a second copy in another window.
    if (-not $windowId) { throw 'VS Code window not found' }
    [Deck.Desktop]::AllowForeground()
    Start-Process "vscode://anthropic.claude-code/open?session=$Id&windowId=$windowId"
    # Its tab was not in front. Once it is, the title tells which window to bring over.
    for ($i = 0; $i -lt 30 -and -not $window; $i++) {
        Start-Sleep -Milliseconds 100
        $window = Find-TopicWindow $topic.name
    }
    if ($window) { [Deck.Desktop]::BringOver($window) }
}

# --- Actions ---------------------------------------------------------------

$keyCodes = @{
    ctrl = 0x11; shift = 0x10; alt = 0x12; win = 0x5B; enter = 0x0D; tab = 0x09; esc = 0x1B; space = 0x20
    backspace = 0x08; delete = 0x2E; insert = 0x2D; home = 0x24; end = 0x23; pageup = 0x21; pagedown = 0x22
    left = 0x25; up = 0x26; right = 0x27; down = 0x28; printscreen = 0x2C
    plus = 0xBB; minus = 0xBD; comma = 0xBC; period = 0xBE; slash = 0xBF; backquote = 0xC0
    next = 0xB0; previous = 0xB1; stop = 0xB2; playpause = 0xB3
}

function Send-Keys([string]$Combo) {
    $codes = foreach ($name in $Combo.ToLowerInvariant().Split('+')) {
        $name = $name.Trim()
        if ($keyCodes.ContainsKey($name)) { $keyCodes[$name] }
        elseif ($name -match '^[a-z0-9]$') { [int][char]$name.ToUpperInvariant() }
        elseif ($name -match '^f([1-9]|1\d|2[0-4])$') { 0x6F + [int]$Matches[1] }
        else { throw "Unknown key: $name" }
    }
    [Deck.Desktop]::Press([uint16[]]@($codes))
}

# Brings an open browser tab to the front, found by its title. Prefers titles that start
# with the text; "(3) " style unread counters are ignored.
function Find-Tab([IntPtr[]]$Handles, [string]$Title) {
    $element = [Windows.Automation.AutomationElement]
    $isTab = New-Object Windows.Automation.PropertyCondition($element::ControlTypeProperty, [Windows.Automation.ControlType]::TabItem)
    $found = foreach ($handle in $Handles) {
        foreach ($tab in $element::FromHandle($handle).FindAll('Descendants', $isTab)) {
            # Tabs drawn inside web pages have other class names.
            if ($tab.Current.ClassName -notin 'EdgeTab', 'Tab') { continue }
            $name = $tab.Current.Name -replace '^\(\d+\+?\) ', ''
            $position = $name.IndexOf($Title, [StringComparison]::Ordinal)
            if ($position -ge 0) { [pscustomobject]@{ Handle = $handle; Tab = $tab; Rank = [Math]::Min($position, 1) } }
        }
    }
    $found | Sort-Object Rank | Select-Object -First 1
}

function Show-Tab([string]$Title) {
    Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
    $element = [Windows.Automation.AutomationElement]
    $isWindow = New-Object Windows.Automation.PropertyCondition($element::ClassNameProperty, 'Chrome_WidgetWin_1')
    # Other apps use the same window class, so go by process.
    $browsers = @(Get-Process msedge, chrome, brave -ErrorAction SilentlyContinue | ForEach-Object Id)
    $handles = @($element::RootElement.FindAll('Children', $isWindow) |
        Where-Object { $browsers -contains $_.Current.ProcessId } | ForEach-Object { [IntPtr]$_.Current.NativeWindowHandle })

    $best = Find-Tab @($handles | Where-Object { -not [Deck.Desktop]::IsMinimized($_) }) $Title
    if (-not $best) {
        # A minimized browser does not list its tabs, so open those windows one at a time.
        foreach ($handle in @($handles | Where-Object { [Deck.Desktop]::IsMinimized($_) })) {
            [Deck.Desktop]::Peek($handle, $true)
            Start-Sleep -Milliseconds 200
            $best = Find-Tab @($handle) $Title
            if ($best) { break }
            [Deck.Desktop]::Peek($handle, $false)
        }
    }
    if (-not $best) { return $false }
    [void][Deck.Desktop]::Show($best.Handle)
    $best.Tab.GetCurrentPattern([Windows.Automation.SelectionItemPattern]::Pattern).Select()
    $true
}

function Open-App($Command) {
    if ($Command.tab -and (Read-Safely { Show-Tab $Command.tab })) { return }
    if ($Command.process -and [Deck.Desktop]::Focus($Command.process)) { return }
    [Deck.Desktop]::AllowForeground()
    $options = @{ FilePath = $Command.target }
    if ($Command.args) {
        # Start-Process joins arguments with spaces and does not quote them.
        $options.ArgumentList = [string[]]@($Command.args | ForEach-Object {
            if ($_ -match '\s' -and $_ -notmatch '"') { '"' + ($_ -replace '(\\+)$', '$1$1') + '"' } else { $_ }
        })
    }
    Start-Process @options
}

# Brings what is playing to the front: its browser tab, or the app.
function Show-MediaSource {
    $session = $mediaManager.GetCurrentSession()
    if (-not $session) { return $false }
    $app = $session.SourceAppUserModelId
    if ($app -match 'edge|chrome|brave') {
        $title = ([string](Get-MediaProperties $session).Title -replace '\s+', ' ').Trim()
        if ($title -and (Read-Safely { Show-Tab $title })) { return $true }
        # What a browser in English adds to the name of a tab that can be heard.
        return [bool](Read-Safely { Show-Tab ' - Audio playing' })
    }
    if ([Deck.Desktop]::Focus(($app -replace '\.exe$', ''))) { return $true }
    if ($app -notmatch '!') { return $false }
    [Deck.Desktop]::AllowForeground()
    Start-Process "shell:AppsFolder\$app"
    $true
}

# What the button editor on this PC offers to choose from.
function Get-Choices {
    $apps = @(Get-StartApps | Where-Object { $_.AppID -notmatch '^https?:' } | Sort-Object Name | ForEach-Object { @{ name = $_.Name; id = $_.AppID } })
    $processes = @(Get-Process | Where-Object MainWindowTitle | ForEach-Object ProcessName | Sort-Object -Unique)
    @{ apps = $apps; processes = $processes }
}

# Windows notes when each app last stopped using the microphone; 0 means it still is.
function Test-MicInUse {
    $uses = Get-ChildItem 'HKCU:\Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\microphone' -Recurse
    [bool]($uses | Where-Object { $_.GetValue('LastUsedTimeStop') -eq 0 })
}

function Get-TeamsStart {
    $first = [Diagnostics.Process]::GetProcessesByName('ms-teams') | ForEach-Object { $_.StartTime } | Sort-Object | Select-Object -First 1
    ([DateTimeOffset]$first).ToUnixTimeMilliseconds()
}

function Get-Logo([string]$Target) {
    if ($Target -notmatch '^shell:|[\\/]') { $Target = (Get-Command $Target -CommandType Application | Select-Object -First 1).Source }
    [Deck.Logo]::Read($Target, 128)
}

# Without a value, switches to the other state.
function Set-Mute([bool]$Microphone, $Value) {
    if ($null -eq $Value) { $Value = -not [Deck.Audio]::GetMute($Microphone) }
    [Deck.Audio]::SetMute($Microphone, [bool]$Value)
}

function Invoke-Action($Command) {
    switch ($Command.do) {
        'watch'  { $script:watching = [bool]$Command.on; $script:lastNet = $null }
        'volume' { [Deck.Audio]::SetVolume([int]$Command.value) }
        'mute'   { Set-Mute $false $Command.value }
        'mic'    { Set-Mute $true $Command.value }
        'output' { [Deck.Audio]::SetOutput([string]$Command.id) }
        'keys'   { Send-Keys $Command.keys }
        'open'   { Open-App $Command }
        'topic'  { Open-Topic $Command.id }
        'source' { Show-MediaSource }
        'lock'   { [Deck.Desktop]::Lock() }
        'choices' { Get-Choices }
        'logo'   { Get-Logo $Command.target }
        'cover'  { Get-Cover }
        default  { throw "Unknown command: $($Command.do)" }
    }
}

# --- Main loop -------------------------------------------------------------

$intervalMs = 2000
$watching = $false  # Nothing is sampled while no dashboard is open.
$clock = [Diagnostics.Stopwatch]::StartNew()
$nextSample = 0
$pending = $reader.ReadLineAsync()

while ($true) {
    $wait = if ($watching) { [int][Math]::Max(0, $nextSample - $clock.ElapsedMilliseconds) } else { -1 }
    if ($pending.Wait($wait)) {
        $line = $pending.Result
        if ($null -eq $line) { break }
        $pending = $reader.ReadLineAsync()
        $n = $null
        try {
            $command = $line | ConvertFrom-Json
            $n = $command.n
            $data = Invoke-Action $command
            Send @{ type = 'ack'; n = $n; ok = $true; data = $data }
        } catch { Send @{ type = 'ack'; n = $n; ok = $false; error = [string]$_.Exception.Message } }
        # Show the effect right away, unless more commands are already waiting.
        if (-not $pending.IsCompleted) { $nextSample = [Math]::Min($nextSample, $clock.ElapsedMilliseconds + 150) }
        continue
    }

    $started = $clock.ElapsedMilliseconds
    $volume = Read-Safely { [Deck.Audio]::GetVolume() }
    $idle = Read-Safely { [Deck.Presence]::IdleSeconds() }
    $sample = @{
        type    = 'sample'
        gpu     = Read-Safely { [Math]::Round([Deck.Gpu]::Read(), 1) }
        temp    = Read-Safely { if ($thermal) { [Math]::Round($thermal.NextValue() / 10 - 273.15, 1) } }
        net     = Read-Safely { Get-Network }
        battery = Read-Safely { Get-Battery }
        volume  = if ($volume -ge 0) { $volume } else { $null }
        muted   = Read-Safely { [Deck.Audio]::GetMute($false) }
        mic     = Read-Safely { [Deck.Audio]::GetMute($true) }
        outputs = @(Read-Safely { [Deck.Audio]::Outputs() | ForEach-Object { @{ id = $_.Id; kind = $_.Kind; name = $_.Name; on = $_.On } } })
        media   = Read-Safely { Get-Media }
        topics  = @(Read-Safely { Get-Topics })
        idle    = $idle
        inCall  = $idle -ge 30 -and (Read-Safely { Test-MicInUse })
        locked  = Read-Safely { [Deck.Presence]::IsLocked() }
        teamsOn = [Diagnostics.Process]::GetProcessesByName('ms-teams').Length -gt 0
        teamsSince = Read-Safely { Get-TeamsStart }
    }
    $sample.tookMs = $clock.ElapsedMilliseconds - $started
    Send $sample
    $nextSample = $started + $intervalMs
}
