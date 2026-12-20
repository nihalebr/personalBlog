---
author: nihalebr
pubDatetime: 2026-12-24T09:00:00+05:30
title: "The Boot Sequence in 5 Levels, Level 3: Explained to a College Student 🔌"
postSlug: boot-sequence-level-3-college
featured: false
tags:
  - linux
  - boot
  - systemd
  - boot-sequence-5-levels
description: "All ten runners of a Linux boot, from PS_ON# to PAM, with commands to see each one on your own machine. Part 3 of 5."
---

So far the boot has been a relay race ([Level 1](/posts/boot-sequence-level-1-child)) and five steps ([Level 2](/posts/boot-sequence-level-2-teenager)). Now we name every runner on a Linux machine and watch each one work.

This post is part of a five-part series that explains the boot sequence five times, like WIRED's 5 Levels videos, each level going deeper than the last:

- [Level 1: Child](/posts/boot-sequence-level-1-child)
- [Level 2: Teenager](/posts/boot-sequence-level-2-teenager)
- **Level 3: College student** (you are here)
- Level 4: Grad student, out Dec 26
- Level 5: Expert, out Dec 27

## Table of contents

## Level 3: College student

Now let's name all ten runners. On a typical Linux machine they are: the power supply, UEFI firmware, Secure Boot, the boot loader, the kernel, the initramfs, switch_root, systemd, udev and the login manager.

![The ten runners grouped by where they live: the motherboard, the disk's boot partitions, RAM, and the real root disk](/images/boot-sequence/ten-runners.svg)

**1. Power supply.** Pressing the button pulls a signal called `PS_ON#` low. The power supply brings up its 12V, 5V and 3.3V rails, and once they are steady it asserts a "power good" signal. Only then is the CPU released from reset. An x86 CPU always fetches its first instruction from the same address, the reset vector `0xFFFFFFF0`, which is mapped to the SPI flash chip that holds the firmware. Your SSD is still fully asleep at this point.

**2. UEFI firmware.** The firmware trains the RAM (works out its timings and size), wakes up the other CPU cores, walks every PCIe slot to see what is plugged in, and writes ACPI tables that describe the hardware for the operating system to read later. Then it checks its boot entries, which live in NVRAM on the motherboard (`efibootmgr -v` shows them), finds the EFI System Partition, a small FAT32 partition on your disk, and loads one `.efi` file from it, for example `\EFI\ubuntu\shimx64.efi`. A legacy BIOS does this differently: it reads the first 512 bytes of the disk, the MBR, and jumps into whatever code is there.

**3. Secure Boot.** This is the only bouncer in the whole chain. Before running that `.efi` file, the firmware checks its signature against the keys it trusts. An unsigned or tampered loader gets a "Security Violation" and goes nowhere. On most distros the firmware first loads a small program called shim, which is signed by Microsoft's key, and shim then checks GRUB using the distro's own key. `mokutil --sb-state` tells you whether Secure Boot is on.

**4. Boot loader.** GRUB reads its config from `/boot` (`grub.cfg`), shows the menu nobody reads, and then loads two files into RAM: the kernel (`vmlinuz`) and the initramfs. It also passes the kernel a command line, something like `root=UUID=8f2c... ro quiet`. You can see the command line your system booted with in `/proc/cmdline`.

**5. Kernel.** `vmlinuz` is compressed, so the first thing the kernel does is unpack itself, like a zip file that opens itself. Then it sets up memory management, starts the scheduler and brings up all the CPU cores. But there is a chicken and egg problem: the kernel may not be able to read your root disk yet. The driver for your NVMe disk, your LVM setup or your disk encryption is often a module stored on that very disk.

**6. initramfs.** This is how the kernel gets around that problem. The initramfs is a tiny temporary filesystem that GRUB already loaded into RAM, holding just enough drivers and tools to find the real root filesystem. Think of it as a rented room you stay in until you can get into your own house. It loads the storage drivers, assembles LVM, unlocks LUKS encryption (that passphrase prompt you see at boot comes from here), and mounts the real root filesystem at `/sysroot`.

**7. switch_root.** Now the system moves house. The real root filesystem becomes `/`, the memory used by the initramfs is handed back, and `/sbin/init` on the real disk takes over. The interesting part is that it is still the same process, PID 1. Same seat, new person.

![The initramfs in RAM loads drivers, unlocks LUKS and mounts the real root at /sysroot. switch_root then makes it / and execs systemd, still as PID 1.](/images/boot-sequence/initramfs-switch-root.svg)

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

In Level 4, out Dec 26, the question changes from what happens to why it is built this way.
