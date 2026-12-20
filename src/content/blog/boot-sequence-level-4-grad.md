---
author: nihalebr
pubDatetime: 2026-12-26T09:00:00+05:30
title: "The Boot Sequence in 5 Levels, Level 4: Explained to a Grad Student 🔌"
postSlug: boot-sequence-level-4-grad
featured: false
tags:
  - linux
  - boot
  - systemd
  - RHEL
  - boot-sequence-5-levels
description: "Why the boot is built the way it is: UEFI phases, PID 1, cpio archives, switch_root, systemd ordering and rd.break. Part 4 of 5."
---

[Level 3](/posts/boot-sequence-level-3-college) named all ten runners. This level is about why each handoff is built the way it is, and how to interrupt it on purpose.

This post is part of a five-part series that explains the boot sequence five times, like WIRED's 5 Levels videos, each level going deeper than the last:

- [Level 1: Child](/posts/boot-sequence-level-1-child)
- [Level 2: Teenager](/posts/boot-sequence-level-2-teenager)
- [Level 3: College student](/posts/boot-sequence-level-3-college)
- **Level 4: Grad student** (you are here)
- Level 5: Expert, out Dec 27

## Table of contents

## Level 4: Grad student

At this level the question is less "what happens" and more "why is it built this way".

### UEFI has its own boot sequence

UEFI firmware boots in phases.

![UEFI phases: SEC, PEI, DXE and BDS run in firmware, then the OS loader calls ExitBootServices and only runtime services remain](/images/boot-sequence/uefi-phases.svg)

 **SEC** runs first, before DRAM works, using the CPU cache as temporary RAM. **PEI** initializes and trains memory. **DXE** loads drivers for the rest of the platform, including option ROMs on add-in cards. **BDS** (boot device selection) reads the `BootOrder` and `Boot####` variables from NVRAM and picks something to run. The OS loader then calls `ExitBootServices()`, and from that moment the firmware gives up control of the hardware. A small set of runtime services stays behind, which is exactly how `efibootmgr` can edit boot entries from a running Linux system.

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

![Services start in parallel and attach to targets: sysinit.target, basic.target, multi-user.target, graphical.target](/images/boot-sequence/systemd-targets.svg)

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

The last level, out Dec 27, is about the two things experts actually argue about: trust and time.
