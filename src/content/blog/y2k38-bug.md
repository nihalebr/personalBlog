---
author: nihalebr
pubDatetime: 2027-01-01T09:00:00+05:30
title: "The Y2K38 Bug: One Integer That Ends Time in 2038 ⏳"
postSlug: y2k38-bug
featured: false
tags:
  - linux
  - y2038
  - time
  - security
description: "Why the Year 2038 bug looks trivial, why it isn't, which products it has already hit, and how 64-bit time fixes it."
---

At 03:14:07 UTC on Tuesday, 19 January 2038, a lot of computers will tick forward one second and land in December 1901.

That's the Year 2038 problem, also called Y2K38 or the "Epochalypse". On paper it looks trivial: one integer is too small, so make it bigger. That's mostly true, and it's also why the bug is easy to underestimate. The integer isn't in one place. It's baked into kernels, C libraries, file systems, network protocols, database columns and devices that nobody will ever update.

This post walks through what the bug is, why the fix is simple in code and hard in practice, where it has already bitten real products, and how moving to 64-bit time solves it.

## Table of contents

## Unix time in one paragraph

Unix and Linux keep time as a single number: the seconds elapsed since 00:00:00 UTC on 1 January 1970, called the epoch. Your timezone, the calendar and leap years are all worked out from that number when something needs to be shown to a human. In C that number has the type `time_t`.

You can see it right now:

```bash
date +%s
# 1798774200  (1 Jan 2027, the day this post went out)

date -u -d @0
# Thu Jan  1 00:00:00 UTC 1970
```

For decades `time_t` was a **signed 32-bit integer** on most systems. Signed means one bit is used for the sign, so 31 bits are left for the value. The largest number it can hold is 2³¹ − 1 = 2,147,483,647.

## Why 2038, exactly

Count 2,147,483,647 seconds from the epoch and you get:

```bash
date -u -d @2147483647
# Tue Jan 19 03:14:07 UTC 2038
```

The next second needs 2,147,483,648, which doesn't fit. In two's complement, adding one to the largest positive number flips the sign bit, and the value becomes the most negative number instead: −2,147,483,648. Read as a date, that's 20:45:52 UTC on 13 December 1901.

![A signed 32-bit counter at 0x7FFFFFFF is 19 January 2038. Adding one second sets the sign bit and the value becomes 13 December 1901.](/images/y2k38/sign-bit-flip.svg)

Here's the whole bug in a few lines of C. I keep the counter in an explicit `int32_t` so it behaves like an old 32-bit `time_t`, even on a 64-bit machine:

```c
#include <stdio.h>
#include <stdint.h>
#include <time.h>

static void show(const char *label, int64_t t) {
    time_t tt = (time_t)t;
    char buf[64];
    strftime(buf, sizeof buf, "%Y-%m-%d %H:%M:%S UTC", gmtime(&tt));
    printf("%-10s %12lld  ->  %s\n", label, (long long)t, buf);
}

int main(void) {
    int32_t t32 = INT32_MAX;                 /* 2,147,483,647 */
    show("last ok", t32);
    t32 = (int32_t)((uint32_t)t32 + 1u);     /* one more second */
    show("next", t32);

    int64_t t64 = INT32_MAX;
    show("64-bit", t64 + 1);
    return 0;
}
```

```text
$ gcc -o y2k38 y2k38.c && ./y2k38
last ok      2147483647  ->  2038-01-19 03:14:07 UTC
next        -2147483648  ->  1901-12-13 20:45:52 UTC
64-bit       2147483648  ->  2038-01-19 03:14:08 UTC
```

Same machine, same second. The 32-bit counter jumps back 136 years and the 64-bit one just keeps counting.

## Why it looks trivial

Compared with Y2K, this one is almost polite:

- **The fix is one type.** Make `time_t` 64 bits wide and the problem goes away. No two-digit years to hunt down, no date strings to reformat.
- **Most of us already have it.** On 64-bit Linux, macOS and modern BSDs, `time_t` has been 64-bit for years. Microsoft's C runtime made `time_t` 64-bit by default in Visual Studio 2005; you only get the old 32-bit type if you define `_USE_32BIT_TIME_T`.
- **We know the exact second.** There's no ambiguity about when it happens.

If you only run 64-bit servers in the cloud, it's tempting to stop reading here.

## Why it isn't

A 64-bit CPU doesn't make every timestamp 64-bit. The 32-bit number survives in places the CPU never touches:

1. **ABIs.** `time_t` appears inside dozens of structs (`struct stat`, `struct timespec`, `struct timeval`) that a program shares with the C library and the kernel. Changing its size changes the memory layout of every one of them, so every binary and every library built against the old layout has to be rebuilt together.
2. **On-disk formats.** File systems, archives and database files store timestamps in fixed-width fields. Recompiling the program doesn't widen a field that's already written on a disk.
3. **Wire protocols.** If a protocol says "seconds, 32 bits", both ends have to agree on a new format before anything changes.
4. **Devices that never get updates.** Routers, IP cameras, industrial controllers, car electronics and medical devices often run 32-bit ARM or MIPS chips with firmware that will never be rebuilt.
5. **The future arrives early.** Anything that computes "now plus a long time" crosses 2038 today. A 15-year certificate issued in 2027 expires in 2042. A loan, a licence key or a cache timeout with a far-future expiry can overflow long before 2038 does.

That last point is why Y2K38 has already caused outages.

## It has already happened

These are real incidents and limits, each from the vendor's own documentation or the people who debugged them.

### AOLserver, May 2006: the first Y2038 outage

AOLserver, AOL's open-source web server, was widely used with the ACS and OpenACS toolkits, whose default configs set database pool timeouts of `maxidle 1000000000` and `maxopen 1000000000`, a billion seconds, roughly 31 years. Add that to the current time and you overflow a signed 32-bit number once the current time passes 2,147,483,647 − 1,000,000,000 = 1,147,483,647.

That moment was 01:27:27 UTC on 13 May 2006. That's exactly when servers using those configs started hanging. The fix was to set the timeouts to something sane, like 3600, and restart. Dossy Shiran wrote it up on his blog as the first "Y2038" bug.

### Microsoft Exchange, 1 January 2022: a cousin bug

On New Year's Day 2022, on-premises Exchange 2016 and 2019 servers stopped delivering mail. The malware filtering engine stored its signature version, formatted like `YYMMDDNNNN`, in a signed 32-bit `long`. The first update of 2022 was version `2201010001`, which is bigger than 2,147,483,647, and the engine failed with `Can't convert "2201010001" to long`. Microsoft called it "a date check failure with the change of the new year" and shipped a fix.

It wasn't `time_t`, but it's the same mistake: a date squeezed into a signed 32-bit integer, failing on a day you could have predicted years ahead.

## Where it still bites today

### 32-bit Linux userspace

The Linux kernel gained 64-bit time system calls for 32-bit architectures in 5.1, and Arnd Bergmann's y2038 pull request for **Linux 5.6** (2020) called it "the first release that can serve as a base for a 32-bit system designed to run beyond year 2038". The same pull request lists what the kernel alone can't fix:

- **All userspace must be rebuilt with a 64-bit `time_t`.**
- Programs that make system calls directly, rather than through libc, must switch to the new `*_time64` calls. That mainly hits `futex()`, `seccomp()` filters and some language runtimes.
- Some interfaces can't be changed compatibly. The main one is `struct input_event`, used for keyboards, mice and touchscreens. It has to rely on `CLOCK_MONOTONIC` or unsigned 32-bit seconds, which pushes the problem to 2106 instead of solving it.

### Debian, done (except i386)

Debian 13 "trixie" (August 2025) rebuilt its 32-bit ports around 64-bit time. Its release notes say: "All architectures other than `i386` now use a 64-bit `time_t` ABI, supporting dates beyond 2038." On the 32-bit ARM ports `armel` and `armhf`, the ABI of many libraries changed without changing their soname, so third-party binaries built against older releases need rebuilding. Debian deliberately left `i386` on 32-bit time because its job now is running legacy software.

### 32-bit Android

Android's own C library docs are blunt: "On 32-bit Android, `time_t` is 32-bit, which will overflow in 2038." Bionic has no plans to support the kernel's 64-bit time calls for 32-bit processes. Google's answer is the 64-bit ABI, which every app already has to ship. Old 32-bit-only phones, tablets, TV boxes and kiosks will keep running into this.

### Databases

- **MySQL `TIMESTAMP`** columns have a documented range of `'1970-01-01 00:00:01'` to `'2038-01-19 03:14:07'` UTC. `DATETIME` goes to the year 9999. In MySQL 8.0.28 and later on 64-bit platforms, `FROM_UNIXTIME()` handles values up to `3001-01-18`, but the `TIMESTAMP` column type itself still stops at 2038, and out-of-range `FROM_UNIXTIME()` input quietly returns `0`.
- **MariaDB 11.5** (2024) extended `TIMESTAMP` to `2106-02-07 06:28:15` UTC on 64-bit platforms by reading the same 32 bits as unsigned. Old servers can still read the tables as long as the values stay inside the old range.

### File systems

- **ext4** stores each timestamp as 32-bit signed seconds. On inodes larger than 128 bytes, two extra "epoch" bits stretch the range to May 2446. File systems made with 128-byte inodes, which older `mke2fs` versions chose for small file systems and which turn up in old ext2/ext3 conversions, don't get those bits.
- **XFS** gained "bigtime" in Linux 5.10, covering December 1901 to July 2486. Current `mkfs.xfs` turns it on by default, but file systems formatted before that need converting.
- **NFSv3** defines `nfstime3` with an unsigned 32-bit `seconds` field (RFC 1813), so it reaches 2106. NFSv4 uses 64-bit seconds.

Since Linux 5.4, the kernel tells you when you mount something that can't go past 2038:

```text
xfs filesystem being mounted at /data supports timestamps until 2038 (0x7fffffff)
```

![Ranges of timestamp formats: signed 32-bit 1901 to 2038, unsigned 32-bit 1970 to 2106, ext4 with large inodes to 2446, XFS bigtime to 2486, signed 64-bit about 292 billion years.](/images/y2k38/timestamp-ranges.svg)

### Embedded and IoT

This is the part with no neat fix. A lot of shipping hardware runs 32-bit Linux or an RTOS with a 32-bit clock, and its firmware was built once and never touched again. Eleven years sounds like a long time, but cars, smart meters, PLCs, building controllers and medical devices are routinely in service for that long or longer. Many of them will never be patched; they'll be replaced, or they'll fail.

## How 64-bit time fixes it

A signed 64-bit `time_t` can count to 2⁶³ − 1 seconds, roughly **292 billion years** in each direction from 1970. The universe is about 13.8 billion years old, so we're covered.

But "use 64 bits" has to happen at every layer at once:

| Layer | What changed | Since |
| --- | --- | --- |
| CPU | Nothing needed: 32-bit CPUs can do 64-bit maths, just in two steps | always |
| Kernel | `*_time64` system calls for 32-bit architectures | Linux 5.1, complete in 5.6 |
| C library | 64-bit `time_t` on 32-bit targets with `_TIME_BITS=64` | glibc 2.34, musl 1.2 |
| Distro | Rebuild every library and program against the new ABI | Debian 13 (armel, armhf) |
| Storage | Wider on-disk fields: ext4 large inodes, XFS bigtime | ext4 extra bits, Linux 5.10 for XFS |
| Data | `DATETIME` or 64-bit integers instead of 32-bit timestamps | per database |

If you build software for 32-bit Linux with glibc, opting in looks like this:

```bash
gcc -D_FILE_OFFSET_BITS=64 -D_TIME_BITS=64 -o app app.c
```

glibc refuses `_TIME_BITS=64` on its own. Its header says `"_TIME_BITS=64 is allowed only with _FILE_OFFSET_BITS=64"`, because large-file support and 64-bit time touch the same structs. Projects that use gnulib's `year2038` module get these flags set automatically on 32-bit Linux with glibc 2.34 or later.

The catch is the ABI. If your app is built with 64-bit `time_t` but links against a library still built with 32-bit `time_t`, any struct containing a time value now has two different layouts. Nothing crashes at link time; you just get garbage at runtime. That's why Debian rebuilt everything in one coordinated transition instead of package by package.

### Why not just use unsigned 32-bit?

Reading the same 32 bits as unsigned moves the limit to 06:28:15 UTC on 7 February 2106 without changing any layout. MariaDB, NFSv3 and the kernel's `input_event` take this route. It's a good stopgap for data that never predates 1970, but it can't represent anything earlier, and it only buys 68 years. It postpones the bug; it doesn't remove it.

## Check your own systems

A few commands I'd run on anything that has to survive past 2038:

```bash
# Is time_t 64-bit for programs built on this machine? (prints 8 if so)
printf '#include <stdio.h>\n#include <time.h>\nint main(){printf("%%zu\\n",sizeof(time_t));}\n' \
  | gcc -x c - -o /tmp/tt && /tmp/tt

# Can the system's own tools format a post-2038 date?
date -u -d @2147483648

# ext4: 128 means no extra epoch bits
sudo tune2fs -l /dev/sda1 | grep 'Inode size'

# XFS: look for bigtime=1
xfs_info /data | grep -o 'bigtime=[01]'

# Any mounts the kernel has already warned about?
sudo dmesg | grep 'timestamps until 2038'
```

And in MySQL, find every column that will stop at 2038:

```sql
SELECT table_schema, table_name, column_name
FROM information_schema.columns
WHERE data_type = 'timestamp'
  AND table_schema NOT IN ('mysql', 'sys', 'performance_schema', 'information_schema');
```

For applications, the honest test is to run them in 2038. `libfaketime` lets a process believe it's a different time without touching the system clock:

```bash
faketime '2038-01-19 03:14:00' ./your-app
```

Watch the next minute closely.

## Wrapping up

Y2K38 is trivial in the way most good bugs are: the cause fits in one sentence, and the fix fits in one type. What makes it real is everything that copied that 32-bit number into a struct, a file, a protocol or a chip. The 64-bit move is mostly done for servers and desktops. The work left is in old binaries, old data and devices that will still be running in 2038, and the earlier we find them, the cheaper they are to fix.

## Sources

- Arnd Bergmann, [y2038: core, driver and file system changes](https://lkml.iu.edu/hypermail/linux/kernel/2001.3/05499.html), Linux 5.6 pull request, January 2020
- GNU, [Avoiding the year 2038 problem](https://www.gnu.org/software/gnulib/manual/html_node/Avoiding-the-year-2038-problem.html), gnulib manual
- Debian, [What's new in Debian 13: 64-bit time_t ABI transition](https://www.debian.org/releases/trixie/release-notes/whats-new.en.html)
- Android, [32-bit ABI bugs](https://android.googlesource.com/platform/bionic/+/HEAD/docs/32-bit-abi.md), bionic docs
- Microsoft, [Time management](https://learn.microsoft.com/en-us/cpp/c-runtime-library/time-management), C runtime docs
- MySQL, [The DATE, DATETIME, and TIMESTAMP types](https://dev.mysql.com/doc/refman/8.0/en/datetime.html) and [Date and time functions](https://dev.mysql.com/doc/refman/8.0/en/date-and-time-functions.html)
- MariaDB, [11.5.0 release notes](https://mariadb.com/docs/release-notes/community-server/old-releases/11.5/11.5.0)
- Linux kernel docs, [ext4 index nodes](https://docs.kernel.org/next/filesystems/ext4/inodes.html)
- [mkfs.xfs(8)](https://man.archlinux.org/man/mkfs.xfs.8), bigtime option
- [RFC 1813](https://rfc-editor.org/rfc/rfc1813), NFS version 3
- [Warnings about filesystem timestamp support until 2038](https://lkml.iu.edu/hypermail/linux/kernel/2008.3/03869.html), LKML, August 2020
- Dossy Shiran, [AOLserver, Y2038 and bad maxidle/maxopen configuration examples](https://dossy.org/2006/08/aolserver-y2038-and-bad-maxidlemaxopen-configuration-examples/), 2006
- BleepingComputer, [Microsoft Exchange year 2022 bug in FIP-FS breaks email delivery](https://www.bleepingcomputer.com/news/microsoft/microsoft-exchange-year-2022-bug-in-fip-fs-breaks-email-delivery/), 1 January 2022
