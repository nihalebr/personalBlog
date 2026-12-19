---
author: nihalebr
pubDatetime: 2026-12-19T15:00:00+05:30
title: The Boot Sequence, Explained in 5 Levels 🔌
postSlug: boot-sequence-5-levels
featured: true
tags:
  - linux
  - boot
  - systemd
  - RHEL
description: What happens between pressing the power button and seeing a login prompt, explained five times, from a kid to a fellow engineer, in the style of WIRED's 5 Levels.
---

You press a button, and about ten seconds later you are looking at a login screen. In between, around ten different pieces of hardware and software take turns running your computer. Each one does a small job, hands over to the next, and gets out of the way.

I put together a talk on this for the Tirunelveli Tech Community meetup, and this post borrows its format from WIRED's 5 Levels series: one topic, explained five times, each level going deeper than the last. Start at whichever level fits you, or read straight through and watch the same story get sharper each time.

One idea holds at every level: **do one job, hand over, vanish.**

## Table of contents

## Level 1: Child

Have you ever watched a relay race? One runner runs as fast as they can, then passes a stick called a baton to the next runner, and that runner takes off. Nobody runs the whole race alone.

Your computer starts up the same way. It has a team of runners inside it.

- The first runner checks that the electricity coming in is steady and safe.
- The next one takes attendance, like a teacher in the morning, to make sure the memory, the keyboard and the screen are all there.
- Another one finds the operating system sleeping on the disk and wakes it up.
- The last runner puts the login screen in front of you and hands the baton to you.

If any runner drops the baton, the race stops and the screen stays black. That is why a computer sometimes gets stuck while it is starting.

## Level 2: Teenager

The brain of your computer is the CPU. When you press the power button, the CPU does not know anything yet. It has no apps, no Windows or Linux, nothing. So how does it start?

**Step 1, power.** The button does not actually switch the computer on. It is more like a doorbell. It tells the power supply "please start", and the power supply waits until its voltages are steady before it lets the CPU begin.

**Step 2, firmware.** The CPU runs a small program stored on a chip on the motherboard, not on your SSD. This program is called the firmware. Older computers called it the BIOS, newer ones use UEFI. It checks that the hardware works (this is the POST, the power-on self test, and the reason some PCs beep), and then it looks for something on the disk that it can start.

**Step 3, the boot loader.** That something is the boot loader. On Linux it is usually GRUB, on Windows it is Windows Boot Manager. If you have ever seen a menu for a few seconds that lets you choose between Windows and Linux, that was the boot loader. Its job is to load the kernel.

**Step 4, the kernel.** The kernel is the core of the operating system. It is the part that talks directly to the hardware: memory, disks, keyboard, Wi-Fi.

**Step 5, everything else.** The kernel starts one first program, and that program starts everything else: networking, sound, the desktop, and finally the login screen.

Two fun facts. First, the word "boot" comes from "bootstrapping", from the old phrase about pulling yourself up by your own bootstraps, because the computer has to start itself with almost nothing. Second, if your laptop feels slow to start, it is usually not Linux or Windows being slow. Most of the waiting happens in the firmware, before the operating system has even started.

## Level 3: College student

Now let's name all ten runners. On a typical Linux machine they are: the power supply, UEFI firmware, Secure Boot, the boot loader, the kernel, the initramfs, switch_root, systemd, udev and the login manager.

**1. Power supply.** Pressing the button pulls a signal called `PS_ON#` low. The power supply brings up its 12V, 5V and 3.3V rails, and once they are steady it asserts a "power good" signal. Only then is the CPU released from reset. An x86 CPU always fetches its first instruction from the same address, the reset vector `0xFFFFFFF0`, which is mapped to the SPI flash chip that holds the firmware. Your SSD is still fully asleep at this point.

**2. UEFI firmware.** The firmware trains the RAM (works out its timings and size), wakes up the other CPU cores, walks every PCIe slot to see what is plugged in, and writes ACPI tables that describe the hardware for the operating system to read later. Then it checks its boot entries, which live in NVRAM on the motherboard (`efibootmgr -v` shows them), finds the EFI System Partition, a small FAT32 partition on your disk, and loads one `.efi` file from it, for example `\EFI\ubuntu\shimx64.efi`. A legacy BIOS does this differently: it reads the first 512 bytes of the disk, the MBR, and jumps into whatever code is there.

**3. Secure Boot.** This is the only bouncer in the whole chain. Before running that `.efi` file, the firmware checks its signature against the keys it trusts. An unsigned or tampered loader gets a "Security Violation" and goes nowhere. On most distros the firmware first loads a small program called shim, which is signed by Microsoft's key, and shim then checks GRUB using the distro's own key. `mokutil --sb-state` tells you whether Secure Boot is on.

**4. Boot loader.** GRUB reads its config from `/boot` (`grub.cfg`), shows the menu nobody reads, and then loads two files into RAM: the kernel (`vmlinuz`) and the initramfs. It also passes the kernel a command line, something like `root=UUID=8f2c... ro quiet`. You can see the command line your system booted with in `/proc/cmdline`.

**5. Kernel.** `vmlinuz` is compressed, so the first thing the kernel does is unpack itself, like a zip file that opens itself. Then it sets up memory management, starts the scheduler and brings up all the CPU cores. But there is a chicken and egg problem: the kernel may not be able to read your root disk yet. The driver for your NVMe disk, your LVM setup or your disk encryption is often a module stored on that very disk.

**6. initramfs.** This is how the kernel gets around that problem. The initramfs is a tiny temporary filesystem that GRUB already loaded into RAM, holding just enough drivers and tools to find the real root filesystem. Think of it as a rented room you stay in until you can get into your own house. It loads the storage drivers, assembles LVM, unlocks LUKS encryption (that passphrase prompt you see at boot comes from here), and mounts the real root filesystem at `/sysroot`.

**7. switch_root.** Now the system moves house. The real root filesystem becomes `/`, the memory used by the initramfs is handed back, and `/sbin/init` on the real disk takes over. The interesting part is that it is still the same process, PID 1. Same seat, new person.

**8. systemd.** On most modern distros `/sbin/init` is systemd. Instead of starting services one after another like the old SysV init did, systemd starts as many as it can in parallel and works toward one goal, called a target. On a desktop that is usually `graphical.target`; on a server it is usually `multi-user.target`. `systemctl get-default` tells you which one your machine aims for.

**9. udev.** While services start, the kernel keeps announcing hardware it finds ("I found a disk", "I found a USB device"). udev listens for these announcements and acts on them: it creates the device files in `/dev`, loads the right kernel modules and pushes firmware to devices that need it, like your GPU.

**10. Login.** Finally a login manager (like GDM) or a plain text login prompt (getty) appears. When you type your password, it is not the login screen that decides whether you are allowed in. It hands your username and password to PAM, which checks them against `/etc/shadow`, LDAP, your fingerprint reader or whatever else is configured. Then the baton is yours.

You can see a lot of this on your own machine tonight:

```bash
systemd-analyze                   # how long each stage took
systemd-analyze critical-chain    # the slowest path through the boot
journalctl -b                     # every log line from this boot
cat /proc/cmdline                 # what GRUB passed to the kernel
efibootmgr -v                     # the firmware's boot entries
mokutil --sb-state                # is Secure Boot on?
```

## Level 4: Grad student

At this level the question is less "what happens" and more "why is it built this way".

### UEFI has its own boot sequence

UEFI firmware boots in phases. **SEC** runs first, before DRAM works, using the CPU cache as temporary RAM. **PEI** initializes and trains memory. **DXE** loads drivers for the rest of the platform, including option ROMs on add-in cards. **BDS** (boot device selection) reads the `BootOrder` and `Boot####` variables from NVRAM and picks something to run. The OS loader then calls `ExitBootServices()`, and from that moment the firmware gives up control of the hardware. A small set of runtime services stays behind, which is exactly how `efibootmgr` can edit boot entries from a running Linux system.

Compare that to legacy BIOS: the CPU starts in 16-bit real mode, the MBR has 446 bytes for boot code, and GRUB has to squeeze its core image into the gap after the MBR (or into a BIOS boot partition on GPT disks). UEFI hands over in 64-bit mode and can read a FAT filesystem by itself, which is why the boot loader can simply be a file.

### You don't strictly need GRUB

The Linux kernel can be built with an EFI stub, which makes `vmlinuz` itself a valid UEFI executable. The firmware can launch the kernel directly, and boot managers like systemd-boot are little more than a menu in front of that. GRUB earns its place with its scripting, filesystem drivers and support for legacy BIOS, but it is not a required runner.

### What the kernel does with PID 1

After decompression, the kernel's C entry point is `start_kernel()`. Near the end, `rest_init()` creates two processes: PID 1, which will become init, and PID 2, `kthreadd`, the parent of every kernel thread (that is why every `[kworker]` in `ps` has PPID 2).

PID 1 unpacks the initramfs, which is a cpio archive, into an in-memory filesystem and runs `/init` from it. If there is no initramfs, the kernel mounts `root=` itself and tries `/sbin/init`, `/etc/init`, `/bin/init` and `/bin/sh` in that order. If none of them work you get `No working init found`, and if PID 1 ever exits you get `Kernel panic - not syncing: Attempted to kill init!`. The kernel has no plan B for PID 1.

### The initramfs is just a cpio archive

An initramfs can be several cpio archives glued together. Usually an uncompressed one with CPU microcode comes first, so the kernel can apply microcode updates very early, followed by the compressed main archive. RHEL and Fedora build it with dracut, Debian and Ubuntu with initramfs-tools. You can look inside:

```bash
lsinitrd | less                          # RHEL, Fedora (dracut)
lsinitramfs /boot/initrd.img-$(uname -r) # Debian, Ubuntu
```

On RHEL the initramfs runs systemd itself, so even the rented room has its own targets: `initrd.target`, `sysroot.mount` and `initrd-switch-root.target`.

### Why switch_root and not pivot_root

The initial in-memory filesystem (rootfs) is special: it can never be unmounted or pivoted away. So `switch_root` deletes everything in it to free the RAM, moves the `/sysroot` mount onto `/`, chroots into it and `exec`s the real init. Because it is an `exec` and not a new process, PID 1 survives the move.

### systemd: ordering is not requirement

In systemd unit files, `Wants=` and `Requires=` say what should start together. `After=` and `Before=` say in what order. They are completely separate, and mixing them up is the most common reason a service starts "too early". Parallelism comes largely from socket activation: systemd creates the listening sockets up front, so a service can start before the one it talks to is ready, and its connections simply queue. The targets form a chain, `sysinit.target`, then `basic.target`, then `multi-user.target`, then `graphical.target`. `systemctl list-dependencies graphical.target` shows the whole tree.

### Interrupting the boot (hello, RHCSA)

If you have studied for the RHCSA, you have already used all of this without naming it. Adding `rd.break` to the kernel command line at the GRUB menu stops the boot inside the initramfs, just before `switch_root`, with the real root mounted read-only at `/sysroot`. That is exactly where the classic root password reset happens:

```bash
mount -o remount,rw /sysroot
chroot /sysroot
passwd root
touch /.autorelabel   # so SELinux relabels the changed files on next boot
```

Similarly, `systemd.unit=rescue.target` or `systemd.unit=emergency.target` on the command line tells systemd to aim for a smaller goal than usual.

### Which runner dropped the baton?

The error message almost always tells you:

| What you see | Who dropped it | Usual cause |
| --- | --- | --- |
| `Security Violation` | Secure Boot | Unsigned or untrusted loader |
| `grub rescue>` | GRUB | It can't find its own files, often after partitions were changed |
| `Gave up waiting for root device`, or a dracut timeout and emergency shell | initramfs | Wrong `root=` or a missing driver |
| `VFS: Unable to mount root fs on unknown-block(0,0)` | Kernel | No initramfs, or the driver isn't built in |
| `Attempted to kill init!` | PID 1 | init crashed, nobody is left to run |

## Level 5: Expert

At expert level the conversation stops being about the sequence and turns into two arguments: who do you trust, and where does the time go.

### The x86 cores are not first

The reset vector story from Level 3 is a useful simplification. On modern x86 the first code runs on a different processor entirely. On AMD Zen, the Platform Security Processor, an ARM core inside the CPU package, boots from its own ROM, verifies and loads firmware from the SPI flash and trains DRAM, all before the x86 cores are released from reset. On Intel, the CSME and Boot Guard verify the initial boot block against a key fused into the chipset. By the time the x86 core fetches `0xFFFFFFF0`, a lot has already happened and a lot has already been trusted.

### Verified boot versus measured boot

Secure Boot is a gate: PK signs KEK, KEK signs updates to `db` and `dbx`, and binaries are allowed or refused against those lists. Shim is signed by Microsoft's third-party UEFI CA, carries the distro's certificate, and adds MOK so you can enroll your own key, which is what you end up doing for DKMS modules like NVIDIA's. When the kernel boots with Secure Boot on, most distros also enable lockdown, which blocks unsigned modules, raw access to `/dev/mem` and kexec of unsigned kernels.

Revocation is the weak spot. `dbx` lives in a small amount of NVRAM, and BootHole in 2020 showed that revoking every vulnerable GRUB build by hash doesn't scale. SBAT is the answer: components carry a generation number, and shim refuses anything below the minimum generation instead of listing hashes.

Measured boot is a record instead of a gate. Each stage hashes the next one into a TPM PCR before running it: firmware code into PCR 0, the boot loader into PCR 4, the Secure Boot policy into PCR 7, and GRUB measures its commands and files into PCRs 8 and 9. Nothing is blocked, but you can prove afterwards what ran, or seal a secret to it. For example, this binds a LUKS key slot to the Secure Boot state, so the disk only unlocks automatically if that state hasn't changed:

```bash
systemd-cryptenroll --tpm2-device=auto --tpm2-pcrs=7 /dev/nvme0n1p3
```

### The gap in the classic chain

Here is the part that bothers me. In the traditional shim, GRUB, kernel flow, the kernel is signed but the initramfs and the kernel command line are not. Anyone at an unlocked GRUB prompt can add `rd.break` or `init=/bin/bash`, and the initramfs is generated locally on every machine, so nobody can sign it centrally. That is exactly the code that asks for your LUKS passphrase.

Unified Kernel Images close that gap. A UKI bundles systemd-stub, the kernel, the initramfs, the command line and `os-release` into a single PE binary that is signed as one unit, and systemd-stub measures it into PCR 11. Combined with systemd-boot, the chain becomes firmware, small boot manager, one signed blob. My bet is that this becomes the default over the next few years, partly because GRUB carries a lot of parser code (many filesystems, scripting, fonts) that sits before the kernel and has to be perfect.

### Where the time goes

On a mid-range laptop with an NVMe disk, a typical cold boot looks like this:

| Stage | Time |
| --- | --- |
| Firmware and POST | 4.2 s |
| Boot loader menu | 1.0 s |
| Kernel | 0.8 s |
| initramfs | 0.7 s |
| systemd and services | 2.1 s |
| Login screen on display | 0.5 s |

The firmware is most of it, and memory training is most of the firmware, especially on DDR5 after a hardware change. Fast boot and memory context restore exist to skip it. `systemd-analyze` shows the firmware and loader times only if the boot loader reports them (systemd-boot does), so on many GRUB machines you'll only see kernel, initrd and userspace.

Two habits help when optimizing. Read `systemd-analyze critical-chain` rather than `blame`: `blame` lists how long each unit took, but parallel units don't add up, and only the critical chain delays the login prompt. And build a host-only initramfs (dracut's `hostonly`, the default on RHEL) so it carries the drivers this machine needs rather than every driver the distro ships.

### The DevOps view

In the cloud you never see the GRUB menu, so debugging moves to the serial console. On EC2, `aws ec2 get-console-output` or the EC2 Serial Console is how you find out which runner dropped the baton on a machine that won't come back. Nitro instances support UEFI boot, UEFI Secure Boot and NitroTPM, so everything above applies to cloud instances too.

At the other extreme, Firecracker microVMs skip the firmware runner entirely and load the kernel straight into memory, which is a big part of why they boot in a fraction of a second.

And containers don't boot at all. There is no firmware, no kernel and no initramfs, just a new PID namespace where your application becomes PID 1. That seat is still special: the kernel gives PID 1 no default signal handlers, so an app that never installs a SIGTERM handler simply ignores `docker stop` until it gets killed, and PID 1 is also expected to reap orphaned zombie processes. That is why tiny inits like `tini` (or `docker run --init`) exist. Same seat, new person, same responsibilities.

## Same shape, other names

Windows runs the same relay with different runners:

| Linux | Windows |
| --- | --- |
| `shimx64.efi` / `grubx64.efi` | `bootmgfw.efi` |
| GRUB loading the kernel | `winload.efi` |
| `vmlinuz` | `ntoskrnl.exe` |
| initramfs | boot-start drivers |
| systemd | `smss.exe`, `wininit.exe`, `services.exe` |
| GDM and PAM | `winlogon.exe` and LogonUI |

Different names, same idea. You pressed one button, and ten runners each did one job, handed over and vanished.

If you try one thing tonight, make it this:

```bash
systemd-analyze critical-chain
```
